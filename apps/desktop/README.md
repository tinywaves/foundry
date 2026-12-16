# Foundry Desktop

[Foundry](../../README.md) · [Web UI](../web/README.md) · [Server lifecycle](../../packages/runtime/README.md#server-lifecycle)

Electron owns the desktop window and native behavior. The window loads
the same [React app](../web/src/app/app.tsx) as the browser. Change shared
layouts, routes, and controls in [Web](../web/README.md).

## Run Desktop

Run `pnpm dev:desktop` from the repository root. The launcher starts or
reuses the local API and Vite, then opens the desktop window. You can
start Desktop with no prior build.

To work in both clients, use `pnpm dev:all`. When the launcher starts
Vite, it also opens a browser. If Vite is already running, open its URL
manually. Change **Color theme** in one window to check that the other
window updates.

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

## Local Server

Select [Local Server](../web/README.md#local-server) next to **Settings** to
check the connection and copy the API address or data directory. Desktop
and Web use the same local API to open the data directory or `logs/server.log`.
The running server resolves both paths, including when Desktop reuses a
server launched from another terminal.

## macOS icons

Edit [foundry.icon](assets/foundry.icon) in Icon Composer. With Xcode 26
or later selected, `pnpm pack:desktop` compiles this project into the macOS
app bundle. Other macOS build environments use the exported light PNG.

In a native icon build, System leaves the Dock appearance to macOS.
Light and Dark select the corresponding PNG. Development and PNG builds
use the resolved theme for all three settings.

## Language

In [Language & region](../web/README.md#language--region), **System** uses
the operating system's preferred languages in order. The window checks
them again on focus. If the native list is unavailable, the renderer uses
its browser preferences. An explicit choice applies to Web and Desktop.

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

For a startup error, check the [ports and server log](../../packages/runtime/README.md#configuration).
