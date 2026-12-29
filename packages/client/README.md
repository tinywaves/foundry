# @foundry/client

[Foundry](../../README.md) · [HTTP API](../../apps/server/README.md#http-api) · [Contracts](../contracts/README.md)

Web and the CLI use this typed HTTP client. Pass `createClient` the origin
of a running server. In the browser, use `location.origin` so requests go
through the Vite proxy during development.

The [launcher](../runtime/README.md#server-lifecycle) uses
`assertCompatibleServer(origin)` to check the HTTP `Server` header on
`HEAD /` before reusing a running process.

The optional second argument to `createClient` accepts `{ client: 'cli', traceId }`
for a whole command or `{ client: 'web', report }` for browser diagnostics.
Web passes the page's `foundry-source` meta value as `source`. The CLI
reuses the first `X-Foundry-Source` response header within the command.
Both values bind requests to the connection ID and its database address.
The [transport](src/transport.ts) validates responses and reports browser-only
failures with [safe request metadata](../logging/README.md). An EventSource
uses a trace ID in the query string across reconnects.

## Read and change settings

This example runs inside a workspace package that depends on
`@foundry/client` and `@foundry/contracts`. It changes the saved theme.

```ts
import { createClient } from '@foundry/client';
import { colorTheme } from '@foundry/contracts';

const client = createClient('http://127.0.0.1:11111');
const previous = await client.settings.get(colorTheme);
const saved = await client.settings.set({ key: colorTheme, value: 'dark' });
```

[createClient](src/index.ts) returns the following methods. The caller
handles [server startup](../runtime/README.md#server-lifecycle).

| Method | Result |
| --- | --- |
| `sources.list()` | Active ID and saved connections without secrets |
| `sources.get(id)` | One connection for editing, including the saved API token for Cloudflare D1 SQLite Database |
| `sources.d1Databases({ accountId, apiToken }, signal?)` | For Cloudflare D1 SQLite Database, list the account's database names and IDs without saving a connection. |
| `sources.execute(action)` | Test, add, edit, switch, remove or repair a connection |
| `backup.summary()` | Provider and saved setting counts |
| `backup.create(password)` | Encrypted archive, timestamp, app version and counts |
| `backup.inspect({ archive, password })` | Comparison, removed providers and a revision for restore |
| `backup.restore({ archive, password, revision })` | Restored counts and the recovery file path or null |
| `providers.list()` | [Provider summaries](../contracts/README.md#providers) with icons, connection settings, custom model counts and the read-only `inUse` flag |
| `providers.get(id)` | Provider details including the saved API key or null |
| `providers.create(input)`, `providers.update(id, input)` | Saved provider without secrets |
| `providers.setEnabled(id, isEnabled)` | Provider ID and enabled state |
| `providers.delete(id)` | ID of the soft-deleted provider |
| `providers.previewModels(input, signal?)` | Remote models for a draft connection |
| `providers.models(id)` | Merged models and remote availability |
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
`sources.changed`, `settings.changed`, `providers.changed` or `backup.restored` event. The callback receives the event
on changes and no arguments on connection.

EventSource handles transient disconnects. If a proxy closes the stream
permanently, the client retries after five seconds. Unsubscribing cancels
any pending retry. [Web](../../apps/web/src/app/data/live-updates.ts) refreshes settings
and provider queries on each connection.

## Errors

The [transport](src/transport.ts) rejects redirects and sets a 30-second
default timeout. Model discovery allows 20 seconds and source and backup POST requests allow 60 seconds. A structured API error becomes an `ApiError`
with `code` and `message`. A non-JSON HTTP failure uses `HTTP_ERROR`.
Network errors and response validation failures can also reject the call.
See the [connectivity tests](../../tests/connectivity.test.ts) for examples.
