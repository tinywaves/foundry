# Foundry CLI

[Foundry](../../README.md) · [Settings reference](../../packages/contracts/README.md#appearance-settings) · [Server lifecycle](../../packages/runtime/README.md#server-lifecycle)

Use the CLI to launch the Web UI, probe a running server, or manage settings
from a terminal or an agent. Run the examples from the repository root.

Run `foundry --version` or `foundry -v` to print the installed version offline.

## Discover commands

Both commands work offline. The first prints the command catalog, including
setting keys, choices, and defaults. The second prints the JSON Schema for
a settings change.

```sh
pnpm dev:cli --llms
pnpm dev:cli settings --schema
```

## Commands

Prefix these commands with `pnpm dev:cli` to run from source. Use
`pnpm start:cli` after building. Pass `--port <number>` to select the API
port for one invocation. By default, `pnpm dev:cli` connects to the development
server on `11112`. The built and installed CLI use `11111`.

| Command | Behavior |
| --- | --- |
| `web [--no-open]` | Start or reuse Web and print the URL. Use `--no-open` to skip opening a browser. |
| `ping` | Check a running server's identity and API version without starting one. |
| `open data-directory` | Open the running server's data directory in the system file manager. |
| `open server-log` | Open the running server's current UTC log in its default application. |
| `pick <kind> [--extensions png,jpg] [--title <title>]` | Open the server host's file picker for a file, directory or macOS file-or-directory selection. |
| `providers list` | List provider IDs, names and usage status. |
| `providers get <id>` | Read one provider including its saved API key. |
| `providers add --file <path>` | Create from a JSON file. Use `-` to read stdin. |
| `providers edit <id> --file <path>` | Update the fields in a JSON file or stdin. Arrays replace the previous list. |
| `providers enable <id>` | Enable one provider. |
| `providers disable <id>` | Disable one provider. |
| `providers delete <id> --confirm` | Soft-delete one provider, retaining its encrypted key. |
| `providers models <id>` | Discover live models with custom names taking precedence. |
| `server info` | Show the running API's URL and its resolved data directory. |
| `settings list` | List all settings with their effective values. |
| `settings fonts` | List installed font families for both font settings. |
| `settings get <key>` | Read one setting. |
| `settings set <key> <value>` | Save a value and notify connected windows if the record changes. |
| `settings reset <key>` | Clear the saved value and return the default. |

The `open`, `pick` and `server` commands require a running server. They use the
selected port even when the CLI's own `FOUNDRY_HOME` differs.
`open` accepts only the two named targets above. It reports `INVALID_TARGET`
for an unknown target and `OPEN_FAILED` when it cannot launch the application
or reach the server. For example, `foundry open server-log --json` returns
`{"data":{"opened":"server-log"}}` on success.

Like **View logs** in Web and Desktop, `open server-log` resolves
`logs/server-YYYY-MM-DD.log` using the UTC date at the time of the request.
The server creates an empty file if the day has just started.
When the server is unreachable, `server info` exits nonzero with `SERVER_INFO_FAILED`.

Settings and provider commands reuse a running server or start one for the duration of
the command. The saved values persist after that process exits.

Use `system` for the platform default or pass an exact family name from
`settings fonts`. Quote names containing spaces. The example assumes
the machine has Arial installed.

```sh
pnpm dev:cli settings list --json
pnpm dev:cli settings fonts --json
pnpm dev:cli settings set workspace.appearance.typography.monospace-font Arial --json
pnpm dev:cli settings get workspace.appearance.typography.monospace-font --json
pnpm dev:cli settings reset workspace.appearance.typography.monospace-font --json
```

To change [notification preferences](../../packages/contracts/README.md#notification-settings),
use the same commands. Connected windows refresh automatically. The CLI
does not request system permissions or send a notification.

```sh
pnpm dev:cli settings set workspace.notifications.in-app.position top-right
pnpm dev:cli settings set workspace.notifications.in-app.duration 3
pnpm dev:cli settings set workspace.notifications.desktop.enabled on
```

To change [Toggle sidebar](../../packages/contracts/README.md#keyboard-shortcuts),
use a lowercase binding, `off` to disable it, or reset to restore `mod+b`.

```sh
pnpm dev:cli settings set workspace.keyboard-shortcuts.default.toggle-sidebar mod+shift+b
pnpm dev:cli settings set workspace.keyboard-shortcuts.default.toggle-sidebar off
pnpm dev:cli settings reset workspace.keyboard-shortcuts.default.toggle-sidebar
```

To change the [interface language](../../packages/contracts/README.md#language-and-region),
choose `zh-Hans`, `zh-Hant`, `en`, `ja`, or `ko`. Use `system` or reset to
follow each window's preferred languages. The CLI keeps its English messages
and stable JSON values.

```sh
pnpm dev:cli settings set workspace.language-region.language.language zh-Hant --json
pnpm dev:cli settings get workspace.language-region.language.language --json
pnpm dev:cli settings reset workspace.language-region.language.language --json
```

Use a listed [time zone and time format](../../packages/contracts/README.md#language-and-region)
to update the live preview in connected windows. Quote patterns containing
spaces. Resetting the time zone restores `system`.

```sh
pnpm dev:cli settings set workspace.language-region.region.time-zone Asia/Singapore --json
pnpm dev:cli settings set workspace.language-region.region.time-format 'DD/MM/YYYY HH:mm:ss' --json
pnpm dev:cli settings reset workspace.language-region.region.time-zone --json
```

## System proxy

Enable the [system proxy](../../packages/core/README.md#system-proxy) for Foundry's
outbound HTTP and HTTPS requests or reset it to the default direct connection.
No restart is needed.

```sh
pnpm dev:cli settings set workspace.advanced.network.use-system-proxy on --json
pnpm dev:cli settings get workspace.advanced.network.use-system-proxy --json
pnpm dev:cli settings reset workspace.advanced.network.use-system-proxy --json
```

## Sites model

Use `providers list` to find a provider ID and `providers models <id>`
to get its model IDs. Replace the placeholders with those IDs.

```sh
pnpm dev:cli settings set features.library.sites.model '<provider-id>:<model-id>' --json
pnpm dev:cli settings get features.library.sites.model --json
pnpm dev:cli settings reset features.library.sites.model --json
```

## Providers

`providers list` prints `id`, `name` and `inUse` in both output formats, omitting
icon data and connection settings. `providers get <id>` prints the saved API
key in plain text in both standard and `--json` output. Keep this output out
of shared logs and transcripts.

`providers enable` and `providers disable` return the ID and enabled state.
Both use a dedicated endpoint without reading the saved API key.
`providers delete` requires `--confirm` and returns the removed ID.
Omitting confirmation exits nonzero with `CONFIRMATION_REQUIRED`.
When `inUse` is true, disabling or deleting the provider exits nonzero with
`PROVIDER_IN_USE`. This also applies to `providers edit` with `enabled: false`.
Choose a different provider for Sites or run
`foundry settings reset features.library.sites.model` first.

Use the [provider fields](../../packages/contracts/README.md#providers) in a
JSON file. Supply secrets via stdin or a protected file. To try an endpoint
without credentials, run the following commands in a POSIX shell.

```sh
echo '{"name":"Local","protocol":"ollama","baseUrl":"http://localhost:11434"}' | pnpm dev:cli providers add --file - --json
pnpm dev:cli providers list --json
```

Discovery reports `remoteAvailable: false` when only custom models are
available after a failed remote request.

## JSON output

Use `--json` with `ping`, `open`, `pick`, `providers`, `server` and `settings`. For scripts that parse stdout, invoke
the built entry point directly. Run `pnpm build` first and keep a server
running for this probe.

```sh
node apps/cli/dist/index.mjs ping --json
```

On success, the CLI exits with status `0` and wraps the result in `data`.

```json
{"data":{"service":"foundry","status":"ok","apiVersion":1}}
```

On failure, the CLI exits with status `1`. Branch on `error.code` and use
`error.message` for diagnostics. For example, an invalid color theme returns
the following error.

```json
{"error":{"code":"INVALID_SETTING","message":"Expected one of: system, light, dark"}}
```

If `ping` reports `PING_FAILED`, check the [API port](../../packages/runtime/README.md#configuration)
and confirm that the server is running. A successful `settings list` alone
does not tell you whether a long-lived server exists.

## Build and extend the CLI

`pnpm build:cli` produces `apps/cli/dist/index.mjs`. To start a server on
demand, build Server too. The `web` command also needs the Web build.

Register each Citty command in [command.ts](src/command.ts). Keep handlers
in [commands](src/commands) and shared options, output, and errors in
[lib](src/lib). Update the [command catalog](src/lib/discovery.ts) and the
[CLI tests](../../tests/cli.test.ts) when you add a command.
