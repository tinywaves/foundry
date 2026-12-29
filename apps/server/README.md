# Foundry Server

[Foundry](../../README.md) · [TypeScript client](../../packages/client/README.md) · [Core](../../packages/core/README.md) · [Configuration](../../packages/runtime/README.md#configuration)

The Hono server exposes the local HTTP API for Web, Desktop, and the CLI.
It starts [Core](../../packages/core/README.md) before accepting requests.

## Run the server

From the repository root, run `pnpm dev:server` to start Hono without Vite.
Node watches the source and restarts the server on changes. Hono serves the
API and the HTML entry point. Use `pnpm dev` to also serve the modules and
styles through Vite on `5173`. In a second terminal, read the current color theme.

```sh
curl http://127.0.0.1:11112/api/v1/settings/workspace.appearance.default.color-theme
```

The HTTP API returns the result directly. The [CLI](../cli/README.md#json-output)
adds its own `data` wrapper.

```json
{"key":"workspace.appearance.default.color-theme","value":"system","updatedAt":null}
```

`pnpm build:server` bundles the server and copies the SQL migrations.
`pnpm start:server` runs the built server. To serve the UI at the same
address, build [Web](../web/README.md) too. The [Web routes](src/routes/web.ts)
serve the app entry point for direct links to `/agents/providers`, `/library/sites`,
and Settings.

## HTTP API

The default base URL is `http://127.0.0.1:11112` in development and
`http://127.0.0.1:11111` for the built server. Replace `:key` with a
[setting key](../../packages/contracts/README.md#appearance-settings).

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/v1/data-sources` | Active ID, saved connections without secrets, and startup status |
| GET | `/api/v1/data-sources/:id` | One connection for editing, including its saved API token when applicable. The response uses `Cache-Control: no-store`. |
| POST | `/api/v1/data-sources/d1/databases` | For Cloudflare D1 SQLite Database, send `{ accountId, apiToken }` in the JSON body to list the account's databases as `{ id, name }` pairs. No connection is saved or opened. |
| POST | `/api/v1/data-sources` | Execute a [source action](../../packages/contracts/src/data-sources.ts) and return updated status. |
| GET | `/api/v1/backup` | Counts of providers and saved settings |
| POST | `/api/v1/backup/create` | Send `{ password }` to receive an encrypted archive and metadata. |
| POST | `/api/v1/backup/inspect` | Send `{ archive, password }` to get the comparison, removed provider names and revision. |
| POST | `/api/v1/backup/restore` | Send `{ archive, password, revision }` to replace all data and get the restored counts and optional recovery path. |
| GET | `/api/v1/providers` | List [provider summaries](../../packages/contracts/README.md#providers) without credentials |
| POST | `/api/v1/providers` | Create a provider and return its redacted configuration (201) |
| GET | `/api/v1/providers/:id` | Read the configuration including the saved API key or null. The response uses `Cache-Control: no-store`. |
| PUT | `/api/v1/providers/:id` | Replace the configuration using the [provider input](../../packages/contracts/README.md#providers) |
| PUT | `/api/v1/providers/:id/enabled` | Send only `{"enabled":false}` or `{"enabled":true}`. Returns `{ id, enabled }`. |
| DELETE | `/api/v1/providers/:id` | Soft-delete the provider and return `{ id }`. The API key stays in the selected database. |
| POST | `/api/v1/providers/models` | Preview remote models for a [draft connection](../../packages/contracts/README.md#providers) without saving or publishing events. |
| GET | `/api/v1/providers/:id/models` | Merge custom and live models. A failed lookup returns custom models with `remoteAvailable: false`. |
| GET | `/api/v1/settings` | All effective settings, including defaults |
| GET | `/api/v1/settings/fonts` | Sorted, unique font family names installed on the server host |
| GET | `/api/v1/settings/:key` | One effective setting |
| PUT | `/api/v1/settings/:key` | Saved setting. Send only `{"value":"dark"}` for the dark theme. |
| DELETE | `/api/v1/settings/:key` | Default value with `updatedAt: null` |
| GET | `/api/v1/events` | Server-sent events for committed changes |
| POST | `/api/v1/diagnostics` | Submit [Web diagnostics](#logs) from the same origin |

Source management stays available while the remote database is offline. Business requests can
pin a source by echoing the `X-Foundry-Source` response header. Its value
identifies the connection and the database address. A stale selection returns 409
(`SOURCE_CHANGED`). `sources.changed` tells clients to refresh connections or
reload the workspace when `reload` is true. Only Backup and Restore move data
between databases.

Use `test` with a saved connection ID, including `local`, or `test-config`
with a proposed Cloudflare D1 SQLite Database connection. Both are read-only.
Switching to the current source does not publish an event or reopen the
connection unless the server is recovering from a connection problem.

An `edit` action takes an `id` and `changes` with a required `name`. Remote
connections also accept `accountId`, `databaseId` and `apiToken`. The server
tests the resulting connection before saving it under the same source ID.
Changing the account or database invalidates requests and restore previews
for the old address. List and action responses omit API tokens.

Database discovery, `test`, `test-config`, `add` and `edit` requests map common [Cloudflare errors](https://developers.cloudflare.com/d1/observability/debug-d1/#api-error-codes)
to the following codes.

| Cloudflare error | Foundry code |
| --- | --- |
| Invalid token or insufficient permissions | `SOURCE_AUTH` |
| 7003 (no matching route) | `SOURCE_D1_ROUTE` |
| 7404 (database not found) | `SOURCE_D1_NOT_FOUND` |
| 7406 (database limit reached) | `SOURCE_D1_LIMIT` |
| 7429 (database overloaded) | `SOURCE_D1_OVERLOADED` |

For other Cloudflare errors, `SOURCE_D1_ERROR` carries the provider's
message with the API token redacted.
Network failures without a provider message return `SOURCE_UNAVAILABLE`.

[Backup requests](src/routes/backup.ts) use JSON and carry the encrypted
file as a string. Use the revision from inspection for the same archive.
A committed restore emits one `backup.restored` event. Refresh both
providers and settings when it arrives.

Send JSON for provider POST and PUT requests. Web reads provider icons locally
and includes the encoded image in the provider configuration. Provider writes publish
`providers.changed` with the ID after the commit. An unchanged enabled flag
emits no event. Operations on a deleted ID return 404.
When `settings.changed` reports a change to `features.library.sites.model`,
refresh the provider list to get the current `inUse` flags.

A settings response includes `key`, `value`, and `updatedAt`. The
[event stream](src/routes/events.ts) sends the changed key. Clients
read the current value again when they receive the event.

## Logs

Server writes [local application logs](../../packages/logging/README.md)
alongside the CLI, Desktop and updater. Use the response headers
`X-Foundry-Trace-Id` and `X-Foundry-Request-Id` to find related records.
Server accepts a UUID v4 trace ID from a client and generates a fresh ID
when it is missing or invalid. Each HTTP request gets a distinct request ID.

`POST /api/v1/diagnostics` accepts [Web diagnostics](../../packages/contracts/src/diagnostics.ts)
from the same origin only. The endpoint accepts up to eight typed events per
JSON array, 4 KiB per request and 60 requests per 10 seconds across windows.
It returns 204 on success. Invalid payloads, origins, sizes and rates return
400, 403, 413 and 429 respectively. Reports never trigger live updates.
There is no HTTP endpoint for reading logs.

## Errors

API errors include `error.code` and `error.message`. Check the
[application log](../../packages/logging/README.md) for diagnostics.

| Status | Code | Cause |
| --- | --- | --- |
| 400 | `INVALID_JSON` or `INVALID_SETTING` | Invalid content type, malformed JSON, extra fields, or an invalid value |
| 400 | `INVALID_BACKUP`, `UNSUPPORTED_BACKUP` | Invalid request, file or password, or an unsupported format |
| 400, 413 | `BACKUP_TOO_LARGE` | The generated archive or request exceeds the size limit |
| 409 | `BACKUP_CHANGED` | The archive or local data changed since the preview |
| 500 | `BACKUP_FAILED`, `RECOVERY_FAILED` | Foundry could not create a full backup or write the recovery file |
| 400 | `INVALID_PROVIDER`, `INVALID_PROVIDER_ID`, `INVALID_ICON`, `REENTER_CREDENTIALS` | Invalid provider input |
| 404 | `PROVIDER_NOT_FOUND` | Unknown provider |
| 409 | `PROVIDER_DISABLED` | Discovery is disabled |
| 409 | `PROVIDER_IN_USE` | The requested edit, switch or deletion would disable or remove the provider used by Sites |
| 403 | `FORBIDDEN` | A nonlocal host or a browser origin that differs from the request origin |
| 404 | `SETTING_NOT_FOUND` or `NOT_FOUND` | Unknown setting key or API endpoint |
| 500 | `INTERNAL_ERROR` | An unexpected error during the request |

[app.ts](src/app.ts) registers the routes and [local request checks](src/middleware/local.ts).
Keep HTTP validation and status codes in [routes](src/routes). The
[settings tests](../../tests/settings.test.ts) cover invalid requests,
repeated writes, resets, and change notifications.
