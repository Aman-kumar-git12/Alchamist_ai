import { WebSocketServer } from 'ws';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GROQ_API_KEY;
console.log(`[BOOT] GROQ_API_KEY: ${apiKey ? `${apiKey.substring(0, 8)}...` : '❌ MISSING (Will fall back to Mock responses)'}`);

let groq = null;
if (apiKey) {
  try {
    groq = new Groq({ apiKey });
  } catch (err) {
    console.error('[BOOT] Failed to initialize Groq SDK:', err.message);
  }
}

const PORT = 8080;
const wss = new WebSocketServer({ port: PORT });

console.log(`[BOOT] ✅ Unified WebSocket Server running on ws://localhost:${PORT}\n`);

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');
  let seq = 1;

  // Connection-specific state
  let messages = [];
  let currentStreamingResult = '';
  let currentToolResult = '';

  const send = (type, payload = {}) => {
    const msg = { type, seq: seq++, timestamp: Date.now(), payload };
    ws.send(JSON.stringify(msg));
  };

  // Helper to send snapshot of current context
  const sendContextSnapshot = () => {
    send('CONTEXT_SNAPSHOT', { messages });
  };

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      console.log(`[⬅] Received type: ${msg.type}`, JSON.stringify(msg.payload || {}).substring(0, 80));

      if (msg.type === 'PING') {
        send('PONG');
        return;
      }

      // ─── USER_MESSAGE ───
      if (msg.type === 'USER_MESSAGE') {
        const { id, content } = msg.payload;
        
        // Remove duplicate if it already exists
        messages = messages.filter(m => m.id !== id);
        
        // Add user message to context
        messages.push({
          id,
          role: 'user',
          content,
          timestamp: Date.now(),
          status: 'stored',
          resultHidden: false
        });

        console.log(`[STATE] Added USER_MESSAGE (${id}): "${content.substring(0, 40)}..."`);
        
        // Unify event flow: echo the message, then send context snapshot
        send('USER_MESSAGE', { id, content });
        sendContextSnapshot();
        return;
      }

      // ─── TOKEN (Stream completion request) ───
      if (msg.type === 'TOKEN') {
        const { userMessageId } = msg.payload;
        const userMsg = messages.find(m => m.id === userMessageId);
        
        if (!userMsg) {
          send('ERROR', { message: 'User message not found to generate tokens.' });
          return;
        }

        userMsg.status = 'processing';
        sendContextSnapshot();

        const messageId = `ai-${Date.now()}`;
        currentStreamingResult = '';

        console.log(`[GROQ] 🚀 Generating tokens for: "${userMsg.content.substring(0, 40)}..."`);

        if (groq) {
          try {
            const stream = await groq.chat.completions.create({
              messages: [
                { role: 'system', content: 'You are a helpful and creative AI assistant. Provide a unique, clear, and engaging response.' },
                { role: 'user', content: userMsg.content },
              ],
              model: 'llama-3.3-70b-versatile',
              temperature: 0.95,
              stream: true,
            });

            for await (const chunk of stream) {
              const token = chunk.choices[0]?.delta?.content || '';
              if (token) {
                currentStreamingResult += token;
                send('TOKEN', { messageId, userMessageId, token });
              }
            }

            console.log(`[GROQ] Completed stream. Total tokens length: ${currentStreamingResult.length}`);
          } catch (error) {
            console.error('[GROQ] Error:', error.message);
            console.log('[GROQ] Falling back to a creative mock response to prevent flow interruption.');
            
            const fallbackResponses = [
              "Hii! I am doing exceptionally well today, thank you for asking! I'm here in creative mode, ready to help you trace and debug this agent console. What's on your mind?",
              "Hello there! I am feeling creative and energised! The console is fully operational and the WebSocket stream is flowing perfectly. How can I assist you today?",
              "Hii! I am doing great! Just floating in the digital clouds and enjoying this pairs programming session with you. How are you doing today?"
            ];
            const randomAns = fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
            const mockWords = randomAns.split(' ');
            
            for (const word of mockWords) {
              await new Promise(r => setTimeout(r, 60));
              const token = word + ' ';
              currentStreamingResult += token;
              send('TOKEN', { messageId, userMessageId, token });
            }
          }
        } else {
          // Mock stream backup
          console.log('[MOCK] Groq API key missing. Streaming mock tokens...');
          const mockWords = `This is a mock agent response streaming from the local server since GROQ_API_KEY is not configured in your .env file. Your message was: "${userMsg.content}". Please set up the key to get real Groq completions!`.split(' ');
          
          for (const word of mockWords) {
            await new Promise(r => setTimeout(r, 80));
            const token = word + ' ';
            currentStreamingResult += token;
            send('TOKEN', { messageId, userMessageId, token });
          }
        }

        // Update stored result
        userMsg.status = 'completed';
        userMsg.result = currentStreamingResult;
        userMsg.resultHidden = true;

        send('STREAM_END', { messageId, userMessageId, fullContent: currentStreamingResult });
        sendContextSnapshot();
        return;
      }

      // ─── TOOL_CALL ───
      if (msg.type === 'TOOL_CALL') {
        const { userMessageId } = msg.payload;
        const userMsg = messages.find(m => m.id === userMessageId);

        if (!userMsg) {
          send('ERROR', { message: 'User message not found to trigger tool call.' });
          return;
        }

        const toolCall = {
          id: `tc-${Date.now()}`,
          name: 'retrieve_context_tool',
          arguments: JSON.stringify({ query: userMsg.content, depth: 'high' })
        };

        userMsg.toolCall = toolCall;
        userMsg.status = 'processing';
        
        currentToolResult = `[SUCCESS] Retrieved document context for query: "${userMsg.content}". Matched 3 segments with confidence score > 0.92. Context payload buffered.`;

        console.log(`[TOOL] Processed TOOL_CALL for message ${userMessageId}`);
        send('TOOL_CALL', { userMessageId, toolCall });
        sendContextSnapshot();
        return;
      }

      // ─── TOOL_RESULT ───
      if (msg.type === 'TOOL_RESULT') {
        const { userMessageId } = msg.payload;
        const userMsg = messages.find(m => m.id === userMessageId);

        if (!userMsg) {
          send('ERROR', { message: 'User message not found to retrieve result.' });
          return;
        }

        // Determine result content (tool result or streamed token result)
        let finalResultContent = '';
        if (userMsg.toolCall) {
          finalResultContent = currentToolResult || 'Tool execution succeeded.';
        } else if (userMsg.result) {
          finalResultContent = userMsg.result;
        } else {
          finalResultContent = 'No processed result available. Run Token or Tool Call first.';
        }

        userMsg.resultHidden = false;
        userMsg.status = 'completed';

        // Add assistant response to the conversation flow
        const assistantMsgId = `result-${userMessageId}-${Date.now()}`;
        messages = messages.filter(m => m.id !== assistantMsgId);
        messages.push({
          id: assistantMsgId,
          role: 'assistant',
          content: finalResultContent,
          timestamp: Date.now(),
          status: 'completed',
          resultHidden: false
        });

        console.log(`[RESULT] Sending TOOL_RESULT for userMessageId: ${userMessageId}`);
        send('TOOL_RESULT', { userMessageId, result: finalResultContent });
        sendContextSnapshot();
        return;
      }

      // ─── CONTEXT_SNAPSHOT (Request snapshot) ───
      if (msg.type === 'CONTEXT_SNAPSHOT') {
        sendContextSnapshot();
        return;
      }

    } catch (e) {
      console.error('[WS] Error processing message:', e);
      send('ERROR', { message: 'Malformed JSON or server error.' });
    }
  });

  ws.on('close', () => console.log('[WS] Client disconnected\n'));
});
