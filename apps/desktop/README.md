# Foundry Desktop

[Foundry](../../README.md) · [Web UI](../web/README.md) · [Server lifecycle](../../packages/runtime/README.md#server-lifecycle)

Electron owns the desktop window and native behavior. The window loads
the same [React app](../web/src/app/index.tsx) as the browser. Change shared
layouts, routes, and controls in [Web](../web/README.md).

The window opens at 1200 × 800. The minimum content area is 960 × 600.
Electron uses the [same minimum width as Web](../window-size.ts) and adds
the native frame size when setting the window limits.

## Run Desktop

Run `pnpm dev:desktop` from the repository root. The launcher starts or
reuses the local API and Vite, then opens the desktop window. You can
start Desktop with no prior build.

To work in both clients, use `pnpm dev:all`. When the launcher starts
Vite, it also opens a browser. If Vite is already running, open its URL
manually. Change **Color theme** in one window to check that the other
window updates.

**View → Toggle Developer Tools** is available only in `pnpm dev:desktop`
and `pnpm dev:all`. On macOS, press **Option+Command+I** to toggle it.
`pnpm start:desktop` and installed builds disable DevTools and hide the command.

## Run a build

Development and installed windows can start in either order. Development uses
`11112` and `~/.foundry-dev`, while built and installed windows use `11111`
and `~/.foundry`. To run a build from the repository root, use these commands.

```sh
pnpm build
pnpm start:desktop
```

`pnpm build:desktop` compiles the main process to `dist/main.mjs` and the
sandboxed preload to `dist/preload.cjs` under `apps/desktop`.
The built window also needs the Server and
Web builds. It loads the UI from the local server. These commands produce
no installer.

## About Foundry

On macOS, choose **Foundry → About Foundry** to see the project version,
license and copyright. Local builds show the same Foundry version as the
installer, even when launched with the development copy of Electron.

## Software updates

Choose **Foundry → Check for Updates…** on macOS or **Help → Check for Updates…**
on Windows and Linux to check once without leaving the current page.
Foundry also checks at startup, every hour and on resume if an hour has
passed. Checks run silently and never start a download. If a check fails,
any previously found update stays available.

In **Settings → Advanced → Software updates**, **Include beta releases in update checks**
defaults to off, even on beta builds. With this setting off, Foundry
keeps the current installation until a newer stable release is available.
Changing the switch or the [CLI setting](../cli/README.md#beta-updates)
triggers a new check in the running app.

When an update is available, a download icon appears to the left of Settings.
Hover over the icon or focus it with the keyboard to reveal the **What’s new**
link for that version. Opening the link leaves the app unchanged.

Save your work before selecting the icon. Foundry downloads the matching
installer from [GitHub Releases](https://github.com/tinywaves/foundry/releases)
and verifies its size and SHA-256 checksum. A ring shows download progress.
Hover over or focus the ring to cancel.

On macOS, [Sparkle-enabled builds](../../docs/releasing.md#macos-updates)
also verify the Ed25519 signature, install the update and restart automatically.
You can cancel until Foundry starts quitting. Other builds reveal the verified
installer in the file manager for manual installation.
See the [code signing notes](../../README.md#desktop-code-signing).

Cancellation or failure restores the icon. Each attempt waits for the
previous attempt to finish cleaning up and downloads a fresh installer.
Desktop and the macOS installation helper record update steps and failures
in the [shared application log](../../packages/logging/README.md) without
showing an alert. Search for `update.*` events with the same `traceId`.

## Settings

On macOS, choose **Foundry → Settings…** or press **Command+,** to open
Appearance, even with the sidebar collapsed. If Settings is already open,
the current panel stays selected. Press **Escape** to return to the page
or provider draft underneath.

If you assign **Command+,** to **Toggle sidebar**, use the menu to open
Settings. Changing or clearing the sidebar shortcut restores **Command+,**
for Settings automatically. Browser shortcuts stay unchanged.

Use **Advanced → Data** to [back up or restore](../web/README.md#backup-and-restore)
the same workspace used by Web and the CLI.

## App icon

Foundry uses a black mark on white across themes. On macOS, local launches
use a temporary copy of Electron with the same [bundle icon](assets/foundry.icns)
as the installer. macOS controls Dock rendering. The shared Electron installation
stays unchanged.

Edit [foundry.icon](assets/foundry.icon) in Icon Composer. From the repository
root on macOS, run `sh scripts/export-icon.sh` to refresh the ICNS, desktop PNG
and Web favicon together. For standalone Icon Composer, set `ICTOOL` to the
app's `Contents/Executables/ictool` path. Commit the exports with the source
so developers and CI can build without Icon Composer.

## Language

In [Language & region](../web/README.md#language--region), **System** uses
the operating system's preferred languages in order. The window checks
them again on focus. If the native list is unavailable, the renderer uses
its browser preferences. An explicit choice applies to Web and Desktop.

On macOS, the menu bar follows the window's language without a restart,
including changes made in another client. Commands added by macOS itself,
such as window tiling controls, use the system language.

For **Time zone**, **System** keeps the [live preview](../web/README.md#language--region)
on the device’s time zone even when that zone is absent from the menu.

## Notifications

The renderer uses the same [notification API](../web/README.md#notifications)
as Web. On macOS, enabling desktop notifications in Settings sends a silent
confirmation after the preference is saved. This lets macOS handle the
first authorization request even if Electron already grants renderer access.
The OS controls whether alerts appear and whether sound is available.

## Window behavior

- The [development watcher](../../scripts/desktop.ts) rebuilds the main process and restarts Electron when its code changes. Vite handles renderer updates.
- The [main process](src/index.ts) creates a sandboxed window with context isolation and Node integration disabled in the renderer.
- The window blocks new windows and navigation to other origins. Closing the last window quits the app.

For a startup error, check the [ports](../../packages/runtime/README.md#configuration) and [application log](../../packages/logging/README.md).
