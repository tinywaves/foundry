# Chatbot Local Persistence Research

Date: 2026-10-17

Status: historical research, not the current implementation contract. The text
below records proposals and repository observations from the Electron/SQLite
version. Current Foundry runs as a CLI with a Hono server and React Web UI
and stores its own data in JSON.
Chat persistence is a historical proposal. See the [README](../../README.md)
for architecture and scope.

## SQLite and JSONL

### SQLite as the Primary Store (Recommended)

At the time of this research, the Electron repository initialized
`better-sqlite3` and Drizzle. That observation no longer describes the current
JSON storage implementation. SQLite is a better source of truth for chat records because it provides:

- Transactions for user messages, assistant placeholders, and completion state.
- Indexed conversation, time, and sequence queries with pagination.
- Updates to assistant drafts, failure state, and retry metadata while streaming.
- Crash recovery by finding unfinished records and marking or resuming them.

SQLite is designed for local application and single-file storage. WAL mode can improve read/write concurrency, and a single-user Electron application does not need a separate database service.

Official sources:

- https://www.sqlite.org/whentouse.html
- https://www.sqlite.org/wal.html
- https://www.sqlite.org/json1.html

### JSONL as an Event Log or Export

JSONL is append-friendly, readable, easy to export, and useful for retaining raw chat events. It is a poor sole query store: updates, deletion, pagination, concurrent writes, truncated-tail recovery, and conversation queries all require custom logic. Streaming assistant drafts are especially awkward.

A safer combination is SQLite tables plus optional JSONL append-only events for audit, debugging, or export. If JSONL is ever used alone, store one file per conversation, include `schemaVersion`, `id`, `seq`, and `ts` on every line, flush and fsync appends, and replay on startup while ignoring an incomplete final line.

JSON Lines specification: https://jsonlines.org/

## Recommended MVP Order

1. Create SQLite conversation and message tables; insert an assistant placeholder during streaming and update it on completion or error.
2. Add JSONL append-only events only when audit or export requirements justify them.
