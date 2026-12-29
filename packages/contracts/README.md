# @foundry/contracts

[Foundry](../../README.md) · [HTTP API](../../apps/server/README.md#http-api) · [TypeScript client](../client/README.md)

This package defines the paths, Zod schemas, and TypeScript types shared
by the server and its clients. Keep the [public exports](src/index.ts)
usable in the browser.

## Providers

[Provider input](src/providers.ts) requires `name`, `protocol`, and an HTTP(S)
`baseUrl` without credentials, query, or fragment. The base includes the API
version where applicable. These examples show how discovery resolves paths.

| Protocol | Example base URL | Appended path |
| --- | --- | --- |
| `openai-chat`, `openai-responses` | `https://api.openai.com/v1` | `/models` |
| `anthropic` | `https://api.anthropic.com/v1` | `/models` |
| `google` | `https://generativelanguage.googleapis.com/v1beta` | `/models` |
| `ollama` | `http://localhost:11434` | `/api/tags` |

Optional fields are `enabled` (default true), `description`, `website`, `icon`
(Base64 image data URL or null), `models` (custom entries with a unique
`modelId` and optional `name`), and `apiKey`. Blank model names default to
the trimmed model ID. A detail read returns the saved `apiKey` or null.
Create and update responses indicate key presence with `hasApiKey`. On edit,
omit `apiKey` to retain it or send null to clear it.

Each list entry is a `ProviderSummary` with `id`, `name`, `icon`, `protocol`,
`baseUrl`, `enabled`, `inUse`, and `customModelCount`. The count covers saved custom
models only. Listing providers does not fetch remote models or read API keys.
The read-only `inUse` flag indicates that the saved Sites model references
this provider. Disabling or deleting it returns HTTP 409 with `PROVIDER_IN_USE`.

The enabled endpoint accepts only `{ enabled: boolean }` and returns
`{ id, enabled }`. Deletion returns `{ id }`. Deleted IDs return
`PROVIDER_NOT_FOUND` on subsequent reads and writes.

Icons accept PNG, JPEG, WebP, GIF, or SVG up to 1 MiB before Base64 encoding.
For SVG, use `data:image/svg+xml;base64,` followed by the Base64-encoded
UTF-8 file. The root `<svg>` must declare `xmlns="http://www.w3.org/2000/svg"`.

Model previews take `protocol`, `baseUrl`, and optional `apiKey` and `providerId`.
A stored key can be reused only for the same origin. Previews return remote
models only. Discovery for a saved provider merges them with its custom models,
giving custom names precedence for matching IDs.

## Appearance settings

A setting has a stable `module.panel.card.row` key. Use `default` for the
card segment when a row has no named card. Display labels can change
without changing the key.

| Control | Key | Accepted values |
| --- | --- | --- |
| Color theme | `workspace.appearance.default.color-theme` | `system`, `light`, `dark` |
| Interface font | `workspace.appearance.typography.interface-font` | `system` or an installed family name |
| Monospace font | `workspace.appearance.typography.monospace-font` | `system` or an installed family name |

All three default to `system`. The [settings catalog](src/settings.ts)
exports the keys as `colorTheme`, `interfaceFont`, and `monospaceFont`.
Each definition has a default and fixed `choices`, a dynamic `source`,
or a validation `pattern`. For `source: 'fonts'`, use `client.settings.fonts()` or
`foundry settings fonts` to list installed families.
Agents can discover the same catalog with `pnpm dev:cli --llms`.

## Sites model

`features.library.sites.model` defaults to `none`. A selection is a single
string containing the provider UUID, a colon, and the full model ID. Split
only at the first colon. A model ID can contain additional colons.

For `source: 'provider-models'`, use `client.providers.list()` and
`client.providers.models(id)`. Writes require an enabled provider and one
of its custom or discovered models. Reads preserve the saved value even
when the provider is unavailable.

## Notification settings

| Key | Accepted values | Default |
| --- | --- | --- |
| `workspace.notifications.in-app.enabled` | `on`, `off` | `on` |
| `workspace.notifications.in-app.position` | `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, `bottom-right` | `top-center` |
| `workspace.notifications.in-app.duration` | `3`, `5`, `10` seconds or `manual` | `3` |
| `workspace.notifications.desktop.enabled` | `on`, `off` | `off` |
| `workspace.notifications.desktop.when` | `always`, `unfocused` | `unfocused` |
| `workspace.notifications.desktop.sound` | `on`, `off` | `off` |
| `workspace.notifications.desktop.message-preview` | `on`, `off` | `on` |

Turning off a channel preserves its other settings. Browser and OS
permissions are local to the client and independent of these preferences.

## Keyboard shortcuts

`workspace.keyboard-shortcuts.default.toggle-sidebar` defaults to `mod+b`.
Use `off` to disable it. A binding starts with `mod+` (Command on macOS,
Ctrl elsewhere), optionally followed by `alt+` and then `shift+`. End it
with a lowercase ASCII letter or digit. Comma, period and slash are also
accepted without Shift. The pattern in `foundry settings --schema` excludes
common browser, editing and window shortcuts. The OS or browser may reserve
additional combinations.

## Language and region

The `language` key is `workspace.language-region.language.language`.
It accepts `system` (the default), `zh-Hans`, `zh-Hant`, `en`, `ja`, or `ko`.
The API and CLI return the saved preference. Each window resolves `system`
locally using its [preferred languages](../../apps/web/README.md#language--region).
Regional tags such as `zh-TW` are valid device preferences but cannot be stored
as explicit language settings.

| Key | Accepted values | Default |
| --- | --- | --- |
| `workspace.language-region.region.time-zone` | `system`, `America/Los_Angeles`, `America/New_York`, `Asia/Shanghai`, `Asia/Singapore`, `Asia/Taipei`, `Asia/Tokyo`, `UTC` | `system` |
| `workspace.language-region.region.time-format` | `YYYY-MM-DD HH:mm:ss`, `YYYY-MM-DD`, `YYYY/MM/DD HH:mm:ss`, `DD/MM/YYYY HH:mm:ss`, `MM/DD/YYYY hh:mm:ss A`, `HH:mm:ss` | `YYYY-MM-DD HH:mm:ss` |

The catalog exports these keys as `timeZone` and `timeFormat`. Each window
resolves `system` to its local time zone, including zones outside the catalog.
The stored preference stays `system`. Timestamps in the API remain Unix
milliseconds regardless of the display format.

## Advanced settings

| Key | Choices | Default |
| --- | --- | --- |
| `workspace.advanced.software-update.include-beta` | `on`, `off` | `off` |
| `workspace.advanced.network.use-system-proxy` | `on`, `off` | `off` |

The beta setting includes newer beta releases alongside stable releases in Desktop.
Download progress stays in the desktop process. For the proxy, only the switch
is stored. Foundry reads the [proxy settings](../core/README.md#system-proxy)
from the server host for outbound HTTP and HTTPS requests.

## Schemas

| Source | Exports | Purpose |
| --- | --- | --- |
| [Server](src/server.ts) | `serverIdentity` | Identify the HTTP server. |
| [Diagnostics](src/diagnostics.ts) | `traceHeader`, `requestHeader`, `webDiagnostic`, `diagnosticsBatch` | Correlate requests and validate local Web reports. |
| [Settings](src/settings.ts) | `settingKey`, `settingValue`, `settingChange` | Validate a key, a PUT body, or a complete change. |
| [Settings](src/settings.ts) | `settingResponse`, `settingsResponse` | Validate one effective setting or a list. |
| [Providers](src/providers.ts) | `providerInput`, `providerSummary`, `providerResponse`, `providerDetail`, `providerPreview`, `providerModels` | Configure providers and discover models. |
| [Provider actions](src/providers.ts) | `providerEnabledInput`, `providerEnabledResponse`, `providerDeleteResponse` | Change the enabled state or delete one provider. |
| [Data sources](src/data-sources.ts) | `sourceAction`, `sourceEdit`, `sourceDetail`, `sourceStatus`, `d1Credentials`, `d1Databases` | Validate connection operations and Cloudflare D1 SQLite Database discovery. Only a single connection detail includes its saved token. |
| [Backups](src/backup.ts) | `backupCreate`, `backupInspect`, `backupRestore` | Validate the password, encrypted archive and preview revision. |
| [Backups](src/backup.ts) | `backupSummary`, `backupCreated`, `backupPreview`, `backupRestored` | Validate counts, archive metadata, comparison and restore results. |
| [Events](src/events.ts) | `eventsPath`, `serverEvent` | Report a changed setting, provider or full workspace restore. |
| [Errors](src/errors.ts) | `errorResponse` | Read a structured error code and message. |

A `SettingChange` contains `key` and `value`. In an HTTP PUT request, the
key goes in the URL and the value goes in the body. A `Setting` also has
`updatedAt`, an integer Unix timestamp in milliseconds. A missing or reset
row returns its default value with `updatedAt: null`.

## Add a setting

1. Define a stable key in [settings.ts](src/settings.ts) and include it in `settingKey`.
2. Add its choices, source or pattern and default to `definitions`. The [CLI schema](../../apps/cli/src/lib/discovery.ts) reads these definitions.
3. Add the [Web control](../../apps/web/README.md#where-to-make-changes). Check the [API](../../tests/settings.test.ts), [CLI](../../tests/cli.test.ts), and [browser](../../apps/web/README.md#browser-tests) behavior.

A new key that uses the existing text value format fits the current
[settings table](../core/README.md#settings-storage).
