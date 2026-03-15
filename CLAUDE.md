# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

```bash
# Install all dependencies (from root)
npm install

# Build MCP server
npm run build -w packages/mcp-server

# Build Chrome extension
npm run build -w packages/chrome-extension

# Dev mode (MCP server with tsx)
npm run dev -w packages/mcp-server

# Watch mode (Chrome extension, rebuilds on change)
npm run watch -w packages/chrome-extension
```

No test framework is configured yet.

## Architecture

Two-package npm workspace: an MCP server and a Chrome extension that communicate via WebSocket.

```
AI Client --(stdio/MCP)--> MCP Server + HTTP/WS Bridge (localhost:9876)
                                        |  WebSocket
                                        v
                                Chrome Extension (MV3)
                                  chrome.debugger + CDP Fetch domain
```

**MCP Server** (`packages/mcp-server/`) — Node.js, ESM, TypeScript compiled with `tsc`.
- `index.ts` — Entry point. Creates RulesStore, starts Bridge (HTTP+WS on port from `INTERCEPTOR_BRIDGE_PORT` env, default 9876), connects MCP server via stdio.
- `server.ts` — Registers 4 MCP tools: `add_rule`, `list_rules`, `remove_rule`, `toggle_rule`. Uses zod for parameter validation.
- `bridge.ts` — HTTP server (`GET /health`, `GET /rules`) + WebSocket server. Broadcasts rule changes to all connected extension clients.
- `rules-store.ts` — In-memory Map<id, InterceptionRule> with EventEmitter. Emits `rule_added`, `rule_removed`, `rule_toggled`.

**Chrome Extension** (`packages/chrome-extension/`) — MV3, bundled with esbuild via `build.mjs`.
- `background/service-worker.ts` — Orchestrator. Wires BridgeClient, DebuggerManager, and Interceptor together. Handles messages from popup.
- `background/bridge-client.ts` — WebSocket client with auto-reconnect (3s interval) to the MCP bridge.
- `background/debugger-manager.ts` — Manages `chrome.debugger` attach/detach per tab. Enables CDP `Fetch` domain to intercept at response stage.
- `background/interceptor.ts` — Matches paused requests against rules. Uses `Fetch.fulfillRequest` to substitute response or `Fetch.continueRequest` to pass through.
- `shared/rule-matcher.ts` — Converts URL wildcard patterns (`*`) to regex for matching.
- `popup/` — Simple status UI showing connection state, rules list, and attach/detach debugger button.

**Why chrome.debugger:** MV3's `declarativeNetRequest` can't modify response bodies; `webRequest` is observe-only. CDP `Fetch.requestPaused`/`Fetch.fulfillRequest` is the only MV3-compatible way to fully replace responses. Trade-off: shows Chrome's "debugging" banner.

## Key Type

`InterceptionRule` (defined in both `packages/mcp-server/src/types.ts` and `packages/chrome-extension/src/shared/types.ts`):
- `id`, `urlPattern`, `method?`, `enabled`, `responseBody?`, `responseStatusCode?`, `responseHeaders?`, `createdAt`, `updatedAt`

These two type definitions must stay in sync manually.

## Loading the Extension

Build, then load `packages/chrome-extension/dist/` as unpacked extension in `chrome://extensions` (developer mode).
