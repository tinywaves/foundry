# @foundry/logging

[Foundry](../../README.md) · [Local data](../runtime/README.md#local-data) · [HTTP API](../../apps/server/README.md#http-api)

Foundry writes one JSON object per line to
`FOUNDRY_HOME/logs/foundry-YYYY-MM-DD.log`. The date and `time` use UTC.
The default home is `~/.foundry-dev` during development and `~/.foundry`
in installed and built apps. Midnight starts a new file without a restart.
Previous daily files and older server and updater logs stay on disk.

## Diagnose a failure

Start with the UTC time of the incident. Search for warnings, errors and
fatal events in the relevant file. Copy a `traceId` to see the entire
operation, including successful steps before and after the failure.
For example, with jq in a POSIX shell, run the following from the logs directory.

```sh
jq -c 'select(.level == "warn" or .level == "error" or .level == "fatal")' foundry-*.log
jq -c --arg id 'paste-trace-id-here' 'select(.traceId == $id)' foundry-*.log
```

| Symptom | What to check |
| --- | --- |
| Only custom models appear after HTTP 200 | Find `models.fallback` for the same `requestId`. Check `host`, `protocol`, `viaProxy`, upstream `status`, `errorCode` and `durationMs`. The fallback count is the number of local models. |
| A save has no visible effect | Check for `request.rejected` and its API `code`, or `settings.unchanged`. A changed write emits `settings.changed`. At debug level, follow `stream.sending` by `connectionId`. |
| CLI startup fails | Follow `cli.started`, `runtime.starting`, database initialization and `server.ready` or `runtime.failed`. A reused server emits `runtime.reused` in the launcher. |
| A window loses connectivity | Compare `web.request.failed`, `web.stream.retrying` and `web.stream.reconnected`. Web reports have an `observedAt` timestamp in Unix milliseconds. The log timestamp is when the server received them. |
| A desktop update stops | Follow `update.*` for that attempt. The native macOS helper continues the same trace after Electron quits. Look for `nativeCode` on Sparkle errors. |

The HTTP response headers `X-Foundry-Trace-Id` and `X-Foundry-Request-Id`
identify a request in browser developer tools. A single operation such as
`providers edit` can make multiple requests with different request IDs.
Each line names its `source` and the writing process's `pid`. Server writes
Web reports on behalf of the browser. Launchers and servers with different
home directories write to their respective homes.

## Levels

Set `FOUNDRY_LOG_LEVEL` before starting each process. The default is `info`.
Restart an existing server to change its level. For a detailed development
session run `FOUNDRY_LOG_LEVEL=debug pnpm dev` in a POSIX shell.

| Minimum level | Additional events at this level |
| --- | --- |
| `debug` | Request start, reads, validation, cache hits and misses, proxy routing, pagination, cancellation and SSE delivery attempts |
| `info` | Startup, backup and migration, request results, changes and skipped writes, model counts, connections and update progress |
| `warn` | Rejected API requests, model fallback, connection interruptions and update check failures |
| `error` | Failed operations, HTTP 5xx responses, renderer failures and installation errors |
| `fatal` | Database, server and desktop startup failures |

## Adding diagnostics

Register an event and its severity in [events.ts](src/events.ts). Add any
new field validator in [index.ts](src/index.ts) and any safe system code in
[errors.ts](src/errors.ts). Emit the event at the decision point. Report
a handled fallback there and let a propagated error reach the request boundary.
Use the injected `log` function in Core. The [Node writer](src/node.ts)
owns request context, filtering and file access. The [native adapter](native/updater-log.h)
writes structured records independently of Electron.

Use a stable event name, a route template, counts and approved identifiers.
Never include credentials, request or response bodies, arbitrary headers,
setting values, command arguments, filesystem paths, proxy URLs, raw messages
or stacks. Review logs before sharing them. They can contain upstream
hostnames, provider IDs, setting keys and local ports.

The [browser reporter](src/browser.ts) sends validated events only to the
local server. It retains at most 32 pending events in memory during outages
and retries on a later event. Closing the page can lose unsent events.
Node write failures send the sanitized line to stderr and leave business
operations and CLI stdout intact.
