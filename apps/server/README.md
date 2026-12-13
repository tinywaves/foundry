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
address, build [Web](../web/README.md) too.

## HTTP API

The default base URL is `http://127.0.0.1:11112` in development and
`http://127.0.0.1:11111` for the built server. Replace `:key` with a
[setting key](../../packages/contracts/README.md#appearance-settings).

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/v1/ping` | Service identity, status, and API version |
| GET | `/api/v1/settings` | All effective settings, including defaults |
| GET | `/api/v1/settings/fonts` | Sorted, unique font family names installed on the server host |
| GET | `/api/v1/settings/:key` | One effective setting |
| PUT | `/api/v1/settings/:key` | Saved setting. Send only `{"value":"dark"}` for the dark theme. |
| DELETE | `/api/v1/settings/:key` | Default value with `updatedAt: null` |
| GET | `/api/v1/events` | Server-sent events for committed changes |

A settings response includes `key`, `value`, and `updatedAt`. The
[event stream](src/routes/events.ts) sends the changed key. Clients
read the current value again when they receive the event.

## Errors

API errors include `error.code` and `error.message`. Check the
[server log](../../packages/runtime/README.md#local-data) for diagnostics.

| Status | Code | Cause |
| --- | --- | --- |
| 400 | `INVALID_JSON` or `INVALID_SETTING` | Malformed JSON, extra fields, or an invalid value |
| 403 | `FORBIDDEN` | A nonlocal host or a browser origin that differs from the request origin |
| 404 | `SETTING_NOT_FOUND` or `NOT_FOUND` | Unknown setting key or API endpoint |
| 500 | `INTERNAL_ERROR` | An unexpected error during the request |

[app.ts](src/app.ts) registers the routes and [local request checks](src/middleware/local.ts).
Keep HTTP validation and status codes in [routes](src/routes). The
[settings tests](../../tests/settings.test.ts) cover invalid requests,
repeated writes, resets, and change notifications.
