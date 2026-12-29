<picture style="float: right; padding: 8px; border-radius: 28px; color-scheme: light dark; background: light-dark(#eef0f3, transparent);">
  <img src="apps/desktop/assets/icon.png" alt="Foundry icon" align="right" width="112" height="112">
</picture>

# Foundry

A local-first agentic development environment built for humans and AI agents.

[Quick start](#quick-start) · [CLI for agents](apps/cli/README.md) · [Applications](#applications) · [Packages](#packages) · [Architecture](docs/architecture.md) · [Contributing](#contributing)

Foundry's desktop app, browser UI, and CLI share one local server. An agent
can discover commands, change a setting, and read back the result as JSON.
You see the change in every connected window without a reload.

> **Early development.** You can configure providers and customize
> Appearance, Notifications, Keyboard shortcuts, [Language & region](apps/web/README.md#language--region),
> and the [system proxy](apps/web/README.md#advanced).
> [Choose a data source](apps/web/README.md#data-sources) to use the built-in Local SQLite
> database or connect to Cloudflare D1 SQLite Database. Each source retains its own data.
> Use [Backup and Restore](apps/web/README.md#backup-and-restore) to move
> providers and saved settings to a new device.
> Foundry does not yet run agent sessions or sync across devices.

## Quick start

Development uses pnpm 11.18.0 and Node.js 24.22.1. The workspace pins both
tools in `devEngines`. The published CLI supports Node.js 22.x from 22.23.1
and Node.js 24.15.0 or later.

```sh
git clone https://github.com/tinywaves/foundry.git
cd foundry
pnpm install --frozen-lockfile
pnpm dev
```

Open [Foundry](http://127.0.0.1:5173). The **Settings** icon at the top of
the sidebar opens [Appearance](apps/web/README.md#appearance). Choose
**Light**, **Dark** or **System** and set the interface and monospace fonts
under **Typography**. Use the [CLI](apps/cli/README.md) for
the other settings during the migration.
To run the desktop app alongside the browser, run `pnpm dev:desktop` in another terminal.

### Try the CLI with the app open

Open [Providers](http://127.0.0.1:5173/agents/providers).
In another terminal at the repository root, run this command.

```sh
pnpm dev:cli settings set workspace.appearance.default.color-theme dark --json
```

The window switches to the dark theme. Change it to light and read the
saved value back in the terminal.

```sh
pnpm dev:cli settings set workspace.appearance.default.color-theme light --json
pnpm dev:cli settings get workspace.appearance.default.color-theme --json
```

The result includes `"value":"light"`. Set the value to `system` to follow
your operating system's theme again.

## Applications

Run commands from the repository root. Each application guide covers its
own startup requirements and usage.

| Guide | Run from source | Build | Run built output |
| --- | --- | --- | --- |
| [Web UI and settings](apps/web/README.md) | `pnpm dev:web` | `pnpm build:web` | `pnpm start:web` |
| [Desktop and Electron](apps/desktop/README.md) | `pnpm dev:desktop` | `pnpm build:desktop` | `pnpm start:desktop` |
| [CLI commands and JSON output](apps/cli/README.md) | `pnpm dev:cli --llms` | `pnpm build:cli` | `pnpm start:cli --llms` |
| [Server and HTTP API](apps/server/README.md) | `pnpm dev:server` | `pnpm build:server` | `pnpm start:server` |

`pnpm dev` starts Web and the API directly from source. Use `pnpm dev:all`
to launch Desktop and Web together. The CLI runs on demand.

Development uses API port `11112` and `~/.foundry-dev`. Installed and built
apps use `11111` and `~/.foundry`. You can run both at once. Each environment
has its own settings and live updates.

To try the built app, run `pnpm build`, then `pnpm start`. Each app builds
into its own `apps/<name>/dist` directory.
See [configuration and local data](packages/runtime/README.md#configuration)
to change ports or run a second instance.

### Desktop code signing

Only download installers from [Foundry releases](https://github.com/tinywaves/foundry/releases).
Check the installer's SHA-256 hash against the release's `SHA256SUMS` file.

macOS builds use an ad hoc signature without Developer ID or Apple notarization.
If macOS cannot verify the developer on first launch, open **System Settings →
Privacy & Security** and choose **Open Anyway** for Foundry if available.
If macOS reports that the app is damaged, stop and check the download.

Windows builds lack a publisher signature, so Windows may warn you or block
the app from opening.

## Packages

| Reference | Where to start |
| --- | --- |
| [Contracts](packages/contracts/README.md) | Look up setting keys, allowed values, and API schemas. |
| [Client](packages/client/README.md) | Call the API from TypeScript and subscribe to changes. |
| [Core](packages/core/README.md) | Trace a write, inspect the SQLite schema, or generate a migration. |
| [Logging](packages/logging/README.md) | Find local logs and trace requests, model discovery, startup and desktop updates. |
| [Runtime](packages/runtime/README.md) | Find local files and understand which process owns the server. |

The [architecture guide](docs/architecture.md) explains the module boundaries
and [traces a settings change](docs/architecture.md#example-request-flow)
through the system.

## Contributing

Read the [repository guidelines](AGENTS.md) and [set up the browser tests](apps/web/README.md#browser-tests).
Run the following checks before submitting changes.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:browser
pnpm build
git diff --check
```

The install step sets up Git hooks with prek. Before each commit, lint-staged
runs ESLint on staged files and commitlint checks the message against
Conventional Commits. Keep body lines within 100 characters.

Use `pnpm lint-fix` for automatic ESLint fixes.

## License

[Apache-2.0](LICENSE)
