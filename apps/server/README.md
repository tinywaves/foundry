# Foundry Server

[Foundry](../../README.md) · [TypeScript client](../../packages/client/README.md) · [Core](../../packages/core/README.md) · [Configuration](../../packages/runtime/README.md#configuration)

The Hono server exposes the local HTTP API for Web, Desktop, and the CLI.
It starts [Core](../../packages/core/README.md) before accepting requests.

## Run the server

From the repository root, run `pnpm dev:server` to start the API alone.
Node watches the source and restarts the server on changes. In a second
terminal, check the connection.

```sh
curl http://127.0.0.1:11112/api/v1/ping
```

The HTTP API returns the result directly. The [CLI](../cli/README.md#json-output)
adds its own `data` wrapper.

```json
{"service":"foundry","status":"ok","apiVersion":1}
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
| GET | `/api/v1/ping` | Service identity, status, and API version |
| POST | `/api/v1/open` | Open a registered file or directory with the system application |
| POST | `/api/v1/file-picker` | Select one local path or return `{ "path": null }` on cancellation |
| POST | `/api/v1/providers/icon` | Pick and encode an image, returning `{ icon }` or a null icon on cancellation |
| GET | `/api/v1/providers` | List [provider summaries](../../packages/contracts/README.md#providers) without credentials |
| POST | `/api/v1/providers` | Create a provider and return its redacted configuration (201) |
| GET | `/api/v1/providers/:id` | Read the configuration including the decrypted API key or null. The response uses `Cache-Control: no-store`. |
| PUT | `/api/v1/providers/:id` | Replace the configuration using the [provider input](../../packages/contracts/README.md#providers) |
| PUT | `/api/v1/providers/:id/enabled` | Send only `{"enabled":false}` or `{"enabled":true}`. Returns `{ id, enabled }`. |
| DELETE | `/api/v1/providers/:id` | Soft-delete the provider and return `{ id }`. The encrypted key stays in SQLite. |
| POST | `/api/v1/providers/models` | Preview remote models for a [draft connection](../../packages/contracts/README.md#providers) without saving or publishing events. |
| GET | `/api/v1/providers/:id/models` | Merge custom and live models. A failed lookup returns custom models with `remoteAvailable: false`. |
| GET | `/api/v1/server/info` | The running API's loopback `url` and absolute `dataDirectory` (`FOUNDRY_HOME`) |
| GET | `/api/v1/server/logs` | Up to 50 recent sanitized server log entries, newest first |
| GET | `/api/v1/settings` | All effective settings, including defaults |
| GET | `/api/v1/settings/fonts` | Sorted, unique font family names installed on the server host |
| GET | `/api/v1/settings/:key` | One effective setting |
| PUT | `/api/v1/settings/:key` | Saved setting. Send only `{"value":"dark"}` for the dark theme. |
| DELETE | `/api/v1/settings/:key` | Default value with `updatedAt: null` |
| GET | `/api/v1/events` | Server-sent events for committed changes |

Send JSON for picker and provider POST and PUT requests. The picker accepts `kind` (`file`,
`directory`, or macOS-only `file-or-directory`), optional `title`, and optional
`extensions` without leading dots. The icon endpoint accepts only an optional
title and reads the selected image on the server. Provider writes publish
`providers.changed` with the ID after the commit. An unchanged enabled flag
emits no event. Operations on a deleted ID return 404.
When `settings.changed` reports a change to `features.library.sites.model`,
refresh the provider list to get the current `inUse` flags.

The [open route](src/routes/open.ts) accepts an `application/json` body
of `{"target":"data-directory"}` or `{"target":"server-log"}`. The running
server resolves the target and returns its name in `opened`. The request
cannot specify a path or application. Opening a target emits no events.

A settings response includes `key`, `value`, and `updatedAt`. The
[event stream](src/routes/events.ts) sends the changed key. Clients
read the current value again when they receive the event.

## Logs

The server appends JSON lines to `logs/server-YYYY-MM-DD.log` under
`FOUNDRY_HOME`. Both the filename and the ISO 8601 timestamp use UTC.
The date changes at midnight UTC without a restart. Opening `server-log`
resolves the date again and creates an empty file if needed. Older files
remain on disk.

Set `FOUNDRY_LOG_LEVEL` before launching the server to choose a minimum
level. The default is `info`.

| Level | Events |
| --- | --- |
| `debug` | API request method, route template, status and duration |
| `info` | Server lifecycle and committed setting or provider changes |
| `warn` | Remote model discovery fallback and file read failures during icon selection |
| `error` | Failed requests with a 5xx status |
| `fatal` | Database initialization or server startup failures |

Model discovery warnings include the protocol, upstream host, elapsed
milliseconds, error code, and the provider ID and upstream HTTP status
when available. With the system proxy enabled, `viaProxy` reports whether
the request used a proxy once a route was selected. Proxy configuration
errors are logged without proxy addresses or credentials.
Cancelling a preview does not generate a warning.
Logs exclude request bodies, headers, setting values, remote URL paths,
response bodies and raw exception messages.

`GET /api/v1/server/logs` reads up to 64 KiB across daily files, newest first,
then the previous `server.log` if space remains. It returns up to 50 complete
entries matching the [log schema](../../packages/contracts/src/server.ts).
The API reports `time` in Unix milliseconds.

## Errors

API errors include `error.code` and `error.message`. Check the
[server log](../../packages/runtime/README.md#local-data) for diagnostics.

| Status | Code | Cause |
| --- | --- | --- |
| 400 | `INVALID_JSON`, `INVALID_TARGET`, or `INVALID_SETTING` | Invalid content type, malformed JSON, extra fields, or an invalid value |
| 400 | `INVALID_PICKER`, `INVALID_PROVIDER`, `INVALID_PROVIDER_ID`, `INVALID_ICON`, `REENTER_CREDENTIALS` | Invalid selection or provider input |
| 404 | `PROVIDER_NOT_FOUND` | Unknown provider |
| 409 | `FILE_PICKER_BUSY`, `PROVIDER_DISABLED` | A picker is already open or discovery is disabled |
| 409 | `PROVIDER_IN_USE` | The requested edit, switch or deletion would disable or remove the provider used by Sites |
| 500 | `FILE_PICKER_FAILED` | Native selection failed |
| 503 | `FILE_PICKER_UNAVAILABLE` | Unsupported mode or unavailable desktop picker |
| 403 | `FORBIDDEN` | A nonlocal host or a browser origin that differs from the request origin |
| 404 | `SETTING_NOT_FOUND` or `NOT_FOUND` | Unknown setting key or API endpoint |
| 500 | `OPEN_FAILED` | The file or directory could not be opened |
| 500 | `INTERNAL_ERROR` | An unexpected error during the request |

[app.ts](src/app.ts) registers the routes and [local request checks](src/middleware/local.ts).
Keep HTTP validation and status codes in [routes](src/routes). The
[settings tests](../../tests/settings.test.ts) cover invalid requests,
repeated writes, resets, and change notifications.
