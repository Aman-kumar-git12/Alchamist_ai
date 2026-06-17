import { ProtocolMessage } from '../types/protocol';

export class ProtocolEngine {
  private highestProcessedSeq: number = 0;
  private processedSeqSet: Set<number> = new Set();
  private pendingMessageBuffer: Map<number, ProtocolMessage> = new Map();
  private onMessageReady: (msg: ProtocolMessage) => void;

  constructor(onMessageReady: (msg: ProtocolMessage) => void) {
    this.onMessageReady = onMessageReady;
  }

  public processIncoming(message: ProtocolMessage): void {
    const { seq } = message;

    // 1. Deduplicate
    if (this.processedSeqSet.has(seq) || seq <= this.highestProcessedSeq) {
      console.warn(`[ProtocolEngine] Dropping duplicate or old message seq: ${seq}`);
      return;
    }

    // 2. Buffer out-of-order messages
    if (seq > this.highestProcessedSeq + 1) {
      console.log(`[ProtocolEngine] Buffering out-of-order msg seq: ${seq} (expected ${this.highestProcessedSeq + 1})`);
      this.pendingMessageBuffer.set(seq, message);
      return;
    }

    // 3. Process sequential message
    if (seq === this.highestProcessedSeq + 1) {
      this.deliverMessage(message);
      this.flushBuffer();
    }
  }

  private deliverMessage(message: ProtocolMessage): void {
    this.highestProcessedSeq = message.seq;
    this.processedSeqSet.add(message.seq);
    
    // We can also clean up old processed seqs to prevent unbounded memory growth in long sessions
    // For a real prod system, maybe keep only the last N items.
    if (this.processedSeqSet.size > 10000) {
      // Find smallest and remove (simplified cleanup)
      const smallest = Math.min(...Array.from(this.processedSeqSet));
      this.processedSeqSet.delete(smallest);
    }

    this.onMessageReady(message);
  }

  private flushBuffer(): void {
    // Try to deliver any pending messages that are now sequential
    while (this.pendingMessageBuffer.has(this.highestProcessedSeq + 1)) {
      const nextSeq = this.highestProcessedSeq + 1;
      const nextMsg = this.pendingMessageBuffer.get(nextSeq)!;
      this.pendingMessageBuffer.delete(nextSeq);
      this.deliverMessage(nextMsg);
    }
  }

  public getHighestProcessedSeq(): number {
    return this.highestProcessedSeq;
  }

  public resetState(highestSeq: number = 0): void {
    this.highestProcessedSeq = highestSeq;
    this.pendingMessageBuffer.clear();
    if (highestSeq === 0) {
      this.processedSeqSet.clear();
      return;
    }

    for (const seq of Array.from(this.processedSeqSet)) {
      if (seq <= highestSeq) {
        this.processedSeqSet.delete(seq);
      }
    }
  }
}
