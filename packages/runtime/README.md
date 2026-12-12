# @foundry/runtime

[Foundry](../../README.md) · [Server](../../apps/server/README.md) · [CLI](../../apps/cli/README.md)

Runtime resolves local paths and manages the server process for the
launchers. Its [public API](src/index.ts) exports `serverURL`,
`ensureServer`, and `getPaths`.

## Configuration

| Variable | Default | Used for |
| --- | --- | --- |
| `FOUNDRY_PORT` | `11111` | Local API and built Web UI on `127.0.0.1` |
| `FOUNDRY_WEB_PORT` | `5173` | Vite development server |
| `FOUNDRY_HOME` | `~/.foundry` | Root directory for local data |

To run a second instance, choose two distinct unused ports and a separate
absolute data directory. Set the same API port in each client terminal.
The CLI accepts `--port` for a single invocation.

Changing `FOUNDRY_HOME` alone can still connect you to the existing server
on the same port. That server keeps using the data directory it opened
at startup.

## Local data

[getPaths](src/paths.ts) resolves the following locations under
`FOUNDRY_HOME`. The server creates files as needed.

| Path | Contents |
| --- | --- |
| `data/foundry.db` | SQLite settings and migration history |
| `backups/` | [Database backups](../core/README.md#database-migrations) before upgrades |
| `logs/server.log` | Structured server logs without setting values |
| `runtime/server-<port>.json` | Process ID, URL, and start time of a running server |

## Server lifecycle

1. [serverURL](src/launcher.ts) builds a loopback URL using the supplied port or `FOUNDRY_PORT`.
2. `ensureServer` probes that URL through the [client](../client/README.md). A compatible server is reused. An incompatible response stops startup.
3. If the connection is refused, the launcher starts a child process, waits for readiness, and probes it again.

The launcher owns only the child it starts. Keep that launcher open while
other windows use its server. Stop it before switching between development
and built output on the same port.

The [Web launcher](../../scripts/web.ts) also checks that an existing Vite
server points to the requested API. If the Web port belongs to a different
service, select another `FOUNDRY_WEB_PORT`.
