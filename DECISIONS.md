# Architectural Decisions

## 1. Virtualization vs Standard Rendering

**Decision**: Use `@tanstack/react-virtual` for both the Chat UI and the Agent Trace Timeline.
**Rationale**: In an AI console where streams can produce thousands of individual tokens or protocol events per minute, standard React mapping over arrays would trigger deep re-renders and freeze the browser (layout thrashing). Virtualization guarantees only the visible ~20 items are rendered in the DOM, maintaining a strict 60fps framerate regardless of history size.

## 2. Protocol Sequencing Engine

**Decision**: Create a custom `ProtocolEngine` class outside the React component lifecycle.
**Rationale**: WebSocket connections on distributed systems are prone to dropping out-of-order messages due to packet routing. Relying solely on `onmessage` would corrupt the chat stream or timeline. The Engine buffers any message where `seq > highestProcessedSeq + 1` and replays them perfectly in order. 

## 3. Context Inspector

**Decision**: Implement a custom recursive, lazily-expanded `JsonNode` component instead of `react-json-view`.
**Rationale**: Libraries like `react-json-view` had dependency conflicts with React 19, and often struggle with massive payloads. By building a custom recursive component that only conditionally renders children if `expanded === true`, we get pseudo-virtualization that can instantly parse a 500KB JSON payload without freezing the main thread.

## 4. State Management

**Decision**: Zustand slices over React Context.
**Rationale**: React Context propagates re-renders to all consumers whenever the value changes. Since tokens arrive 20-50 times a second, a Context provider would destroy performance. Zustand allows components to subscribe specifically to a microscopic part of the state (e.g., `useChatStore(s => s.messages.find(m => m.id === id))`), bypassing parent re-renders.

## 5. Token Batching in Timeline

**Decision**: Group subsequent `TOKEN` events in the `timelineSlice` rather than pushing 1 event per character.
**Rationale**: Pushing an event per character to the timeline clutters the trace and makes it impossible to read. The Timeline combines sequential `TOKEN` messages into a single `TOKEN_GROUP` block.
