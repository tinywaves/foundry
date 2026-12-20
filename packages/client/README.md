# @foundry/client

[Foundry](../../README.md) · [HTTP API](../../apps/server/README.md#http-api) · [Contracts](../contracts/README.md)

Web and the CLI use this typed HTTP client. Pass `createClient` the origin
of a running server. In the browser, use `location.origin` so requests go
through the Vite proxy during development.

## Read and change settings

This example runs inside a workspace package that depends on
`@foundry/client` and `@foundry/contracts`. It changes the saved theme.

```ts
import { createClient } from '@foundry/client';
import { colorTheme } from '@foundry/contracts';

const client = createClient('http://127.0.0.1:11111');
await client.ping();
const previous = await client.settings.get(colorTheme);
const saved = await client.settings.set({ key: colorTheme, value: 'dark' });
```

[createClient](src/index.ts) returns the following methods. The caller
handles [server startup](../runtime/README.md#server-lifecycle).

| Method | Result |
| --- | --- |
| `ping()` | The validated service identity, status, and API version |
| `open('data-directory')` or `open('server-log')` | Open the named target on the server host and return `{ opened }` |
| `pick(options)` | Absolute path on the server host, or a null path on cancellation |
| `providers.pickIcon(title?)` | Encoded image or a null icon on cancellation |
| `providers.list()` | [Provider summaries](../contracts/README.md#providers) with icons, connection settings, custom model counts and the read-only `inUse` flag |
| `providers.get(id)` | Provider details including the decrypted API key or null |
| `providers.create(input)`, `providers.update(id, input)` | Saved provider without secrets |
| `providers.setEnabled(id, isEnabled)` | Provider ID and enabled state |
| `providers.delete(id)` | ID of the soft-deleted provider |
| `providers.previewModels(input, signal?)` | Remote models for a draft connection |
| `providers.models(id)` | Merged models and remote availability |
| `server.info()` | The running server's URL and data directory |
| `server.logs()` | Recent sanitized log entries across UTC days, newest first, with diagnostic fields when available |
| `settings.list()` | All effective settings |
| `settings.fonts()` | Installed font family names for both font settings |
| `settings.get(key)` | The current setting or its default |
| `settings.set({ key, value })` | The setting after the write |
| `settings.reset(key)` | The default with a null timestamp |

The [settings client](src/resources/settings.ts) encodes the key in the
URL and validates each response against the [schemas](../contracts/README.md#schemas).
Reset restores the default. To restore a previous custom choice, set its
saved value again.

## Live updates

In a browser, `client.subscribe(refresh)` opens an `EventSource` and
returns a function that closes it. The [subscription](src/events.ts)
calls `refresh` on initial connection, on reconnect, and on each valid
`settings.changed` or `providers.changed` event. The callback receives the event
on changes and no arguments on connection.

Pass an optional second callback to receive `true` when the event stream
opens and `false` on errors. [Web](../../apps/web/src/app/server.ts) checks
the API on stream errors and restores the subscription after recovery.
Changes invalidate the matching settings or provider queries.

## Errors

The [transport](src/transport.ts) rejects redirects and sets a five-second
default timeout. Native pickers wait for user input and model discovery allows 20 seconds. A structured API error becomes an `ApiError`
with `code` and `message`. A non-JSON HTTP failure uses `HTTP_ERROR`.
Network errors and response validation failures can also reject the call.
See the [connectivity tests](../../tests/connectivity.test.ts) for examples.
