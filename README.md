# AI Agent Console

A production-grade, distributed systems frontend for interacting with AI Agents via WebSockets.

## Features

- **Robust Protocol Engine**: Handles out-of-order messages, duplicated sequences, and connection drops.
- **Connection FSM**: Deterministic Finite State Machine managing WebSocket states with exponential backoff.
- **Virtualized UI**: Uses `@tanstack/react-virtual` to maintain 60fps even with 10k+ timeline events or massive chat histories.
- **Streaming Chat**: Token-by-token rendered text that supports freezing during `TOOL_CALL` and resuming upon `TOOL_RESULT` without layout shifts.
- **Context Inspector**: Custom, lazily-rendered recursive JSON tree to view 500KB+ payloads.
- **Strict Architecture**: Separation of concerns across Hooks, Protocol Engine, FSM, Global Zustand Store, and View Layer.

## Tech Stack

- **Next.js 15 (App Router)**
- **TypeScript (Strict Mode)**
- **Zustand** (Global State)
- **TanStack Virtual** (High-performance lists)
- **Tailwind CSS**
- **Vitest** (Unit Testing)

## Running the Project

```bash
npm install
npm run dev
```

To run unit tests:
```bash
npm run test
```

## Mock Controls

In development mode, you can toggle "Mock Tools" in the header to simulate incoming WebSocket events and test the UI layout and state transitions without an actual backend.
