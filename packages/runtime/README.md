# @foundry/runtime

[Foundry](../../README.md) · [Server](../../apps/server/README.md) · [CLI](../../apps/cli/README.md)

Runtime resolves local paths and manages the server process for the
launchers. Development entry points call [configureDevelopment](src/development.ts)
before resolving the server URL and data directory.

## Configuration

| Variable | Development | Built and installed |
| --- | --- | --- |
| `FOUNDRY_PORT` | `11112` (API and HTML) | `11111` (API and Web) |
| `FOUNDRY_WEB_PORT` | `5173` (Vite) | Unused |
| `FOUNDRY_HOME` | `~/.foundry-dev` | `~/.foundry` |
| `FOUNDRY_LOG_LEVEL` | `info` | `info` |

Explicit environment variables override these defaults. Development starts
with its own settings and leaves existing data in `~/.foundry` untouched.

To run a second development instance, choose two distinct unused ports and
a separate absolute data directory. Set the same API port in each client terminal.
The CLI accepts `--port` for a single invocation.

Changing `FOUNDRY_HOME` alone can still connect you to the existing server
on the same port. That server keeps using the data directory it opened
at startup.

## Local data

[getPaths](src/paths.ts) resolves the following locations under
`FOUNDRY_HOME`. The applications create files as needed.

| Path | Contents |
| --- | --- |
| `config.json` | Active source ID and saved connections. API tokens for Cloudflare D1 SQLite Database are stored in plaintext. |
| `data/foundry.db` | SQLite settings, providers, and migration history |
| `backups/` | [Database backups](../core/README.md#database-migrations) before upgrades and encrypted [recovery copies](../core/README.md#portable-backups) before restore |
| `logs/foundry-YYYY-MM-DD.log` | [Shared application logs](../logging/README.md) by UTC date |
| `runtime/server-<port>.json` | Process ID, URL, and start time of a running server |

## Server lifecycle

1. [serverURL](src/launcher.ts) builds a loopback URL using the supplied port or `FOUNDRY_PORT`.
2. `ensureServer` checks the HTTP `Server` header with `HEAD /` through the
   [client](../client/README.md). The expected identity is [versioned](../contracts/src/server.ts).
   A server without a Web build can return 404 for the root page and still
   supply this header. A missing or incompatible identity stops startup.
3. If the connection is refused, the launcher starts a child process, waits
   for readiness, and checks the server identity again.

The launcher owns only the child it starts. Keep that launcher open while
other windows use its server. Use distinct API ports for development and
built apps so a built window always has access to its static files.

The [Web launcher](../../scripts/web.ts) also checks that an existing Vite
server points to the requested API. If the Web port belongs to a different
service, select another `FOUNDRY_WEB_PORT`.
