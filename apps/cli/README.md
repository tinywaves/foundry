# Foundry CLI

[Foundry](../../README.md) · [Settings reference](../../packages/contracts/README.md#appearance-settings) · [Server lifecycle](../../packages/runtime/README.md#server-lifecycle)

Use the CLI to launch the Web UI, back up and restore data, or manage providers
and settings from a terminal or an agent. Run the examples from the repository root.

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
| `data source list` | Show the active source, saved connections and any startup problem. |
| `data source get <id>` | Read one connection, including its saved API token when applicable. |
| `data source d1-databases --file <path\|->` | List Cloudflare D1 SQLite Database IDs and names without saving a connection. |
| `data source add --file <path\|->` | Add a remote connection and keep the current selection. |
| `data source edit <id> --file <path\|->` | Rename Local SQLite or update a Cloudflare D1 SQLite Database connection. |
| `data source test <id>` | Check Local SQLite or a saved Cloudflare D1 SQLite Database connection. |
| `data source test --file <path\|->` | Check a proposed remote connection without saving it or initializing the database. |
| `data source switch <id>` | Switch all clients on the server without copying data. |
| `data source remove <id> --confirm` | Forget an inactive remote connection. |
| `data source repair --confirm` | Save a copy of malformed config.json and restore the Local default. |
| `data backup [--file <path>]` | Save an encrypted backup. The output file must be new. |
| `data inspect <file>` | Verify a backup and compare it with the current workspace without writing. |
| `data restore <file> --confirm` | Replace all providers and saved settings with the backup. |
| `providers list` | List provider IDs, names and usage status. |
| `providers get <id>` | Read one provider including its saved API key. |
| `providers add --file <path>` | Create from a JSON file. Use `-` to read stdin. |
| `providers edit <id> --file <path>` | Update the fields in a JSON file or stdin. Arrays replace the previous list. |
| `providers enable <id>` | Enable one provider. |
| `providers disable <id>` | Disable one provider. |
| `providers delete <id> --confirm` | Soft-delete one provider, retaining its API key. |
| `providers models <id>` | Discover live models with custom names taking precedence. |
| `settings list` | List all settings with their effective values. |
| `settings fonts` | List installed font families for both font settings. |
| `settings get <key>` | Read one setting. |
| `settings set <key> <value>` | Save a value and notify connected windows if the record changes. |
| `settings reset <key>` | Clear the saved value and return the default. |

Data, provider and settings commands reuse a running server or start one for
the duration of the command. The saved values persist after that process exits.

For `data source remove`, `data source repair`, `data restore` and `providers delete`,
pass `--confirm` once as a standalone flag. Omit it to decline. The CLI rejects
values such as `--confirm false` and `--confirm=0` before making changes.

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
pnpm dev:cli settings set workspace.notifications.in-app.position bottom-center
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

## Data sources

Run `foundry data source list --json` for saved connection IDs. The built-in ID is `local`.
Use `foundry data source get <id>` to read one connection. For a remote
connection, both plain and JSON output include the saved API token. Keep
this output out of shared logs. Lists and action results omit tokens.

Use `test` with either a saved ID or a proposed connection file. The file
uses the same JSON format as `add`. Neither test changes the active source.
The Local SQLite check opens the existing database read-only and verifies
its compatibility without applying migrations. If the CLI starts a server
with Local SQLite active, normal startup can initialize or migrate the
database before the check runs.

```sh
foundry data source test local
foundry data source test "$source_id" --json
foundry data source test --file connection.json
foundry data source test --file - --json < connection.json
```

To find a Cloudflare D1 SQLite Database ID, pass a JSON object containing only
`accountId` and `apiToken` in a file or via stdin. This read-only lookup returns each
database's `id` and `name`. It leaves saved connections and the active source
unchanged. Use the returned `id` as `databaseId` when adding a connection.

```sh
foundry data source d1-databases --file - --json < credentials.json
```

To add a connection, pass a JSON object with `name`, `from` set to `cloudflare-d1`, and a `config`
object containing `accountId`, `databaseId` and `apiToken`.
Use `--file -` to read JSON from stdin. Keep secrets out of shell history.
Adding a connection runs a fresh read-only check before initializing a
dedicated empty database or opening an existing compatible database.
Each device can use its own API token. Protect the local `config.json`,
which contains the API token in plaintext.

To edit a connection, pass a JSON object with `name`. Local SQLite accepts
only that field. For Cloudflare D1 SQLite Database, you can also supply
`accountId`, `databaseId` and `apiToken` at the top level. Foundry keeps
omitted values and tests the resulting connection before saving it. Set
`source_id` to the ID from `foundry data source list` and pass the edits
from a file or stdin.

```sh
foundry data source edit "$source_id" --file - --json < changes.json
```

Edits preserve the source ID, even when you change the account or database.
Reuse `$source_id` for subsequent commands. Connected windows reload when
you change the active source's account, database or token. Editing an
inactive source leaves it inactive.

Use `foundry data source switch <id>` to select the [data source](../web/README.md#data-sources)
for subsequent commands. Selecting the current source again skips the reconnect
and window reload unless the server has recorded a connection problem.
Backup and restore act on the selected source.

## Backups

```sh
foundry data backup --file workspace.foundry
foundry data inspect workspace.foundry
foundry data restore workspace.foundry --confirm
```

Enter the password at the hidden prompt. For automation, supply a single
line on stdin. Without `--file`, creation writes a timestamped `.foundry`
file in the current directory. The [same files work in Web and Desktop](../web/README.md#backup-and-restore).

Review the comparison before using `--confirm`. Restore verifies the file
again and returns `recoveryFile` if there was existing data. Restore that
file with the same password to recover the previous workspace.

## Beta updates

**Include beta releases in update checks** controls [Desktop updates](../desktop/README.md#software-updates).
Reset restores the default value of `off` on all builds.
This preference does not change the installed npm package.

```sh
pnpm dev:cli settings set workspace.advanced.software-update.include-beta on --json
pnpm dev:cli settings get workspace.advanced.software-update.include-beta --json
pnpm dev:cli settings reset workspace.advanced.software-update.include-beta --json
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

## Diagnostics

Run a command and find its `cli.started` event in the [local application log](../../packages/logging/README.md).
Use the same `traceId` to inspect server discovery, requests and the command
result. Offline discovery and help do not need a server or create log files.

## JSON output

Use `--json` with `data`, `providers` and `settings`. For scripts that parse stdout, run
`pnpm build` first and invoke the built entry point directly.

```sh
node apps/cli/dist/index.mjs settings get workspace.appearance.default.color-theme --json
```

On success, the CLI exits with status `0` and wraps the result in `data`.

```json
{"data":{"key":"workspace.appearance.default.color-theme","value":"system","updatedAt":null}}
```

On failure, the CLI exits with status `1`. Branch on `error.code` and use
`error.message` for diagnostics. For example, an invalid color theme returns
the following error.

```json
{"error":{"code":"INVALID_SETTING","message":"Expected one of: system, light, dark"}}
```

## Build and extend the CLI

`pnpm build:cli` produces `apps/cli/dist/index.mjs`. To start a server on
demand, build Server too. The `web` command also needs the Web build.

Register each Citty command in [command.ts](src/command.ts). Keep handlers
in [commands](src/commands) and shared options, output, and errors in
[lib](src/lib). Update the [command catalog](src/lib/discovery.ts) and the
[CLI tests](../../tests/cli.test.ts) when you add a command.
