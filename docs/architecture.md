# Foundry architecture

Foundry is a local-first desktop and browser application with the same operations available to automation. A single local HTTP server owns a data directory. The renderer and CLI never open SQLite. The desktop shell, provider list, provider editor and settings dialog use shadcn/ui. In-app notifications use Sonner and desktop notifications use the native Notification API. Web and Electron share the [minimum content width](../apps/window-size.ts). Below that width, Web shows a shadcn/ui notice. There is no separate UI package.

## Runtime and builds

| Application | Development | Built output |
| --- | --- | --- |
| Server | Hono serves HTML and the API on 11112 | Hono serves HTML, the API and built assets on 11111 |
| Web | Vite on 5173 serves modules and styles and proxies pages and API requests to Hono | Static bundle served by Server |
| Desktop | Watched Electron main process and Vite renderer | Sandboxed Electron window on Server |
| CLI | Citty commands run through tsx | Node executable |

Each application builds into its own dist directory. Build dependencies before launching built clients. The root scripts coordinate processes and shut down only the ones they started. A foreground launcher owns its server. For development, keep the API and Vite ports distinct. Use a separate FOUNDRY_HOME and ports for parallel test runs.

## Dependency boundaries

- packages/contracts publishes Zod schemas, stable identifiers, paths and event types. Browser-safe code only.
- packages/logging owns event levels, safe fields, error codes, trace context and local log writers. Its browser entry point sends bounded diagnostics to Server.
- packages/client owns HTTP transport, response validation, structured errors and event subscriptions. Both CLI and UI use this SDK.
- packages/runtime owns home paths, server discovery, startup and lifecycle. It checks compatibility through the shared client.
- packages/core composes services in create-core.ts. Organize domain code under biz/<feature>, including its repository. Put shared infrastructure under infra, including SQLite and events.
- apps/server adapts HTTP to Core. Keep validation and status codes at the boundary. Emit an event only after a successful change. Log operations without request bodies or setting values.
- apps/cli registers commands by file under commands. Keep output, errors and common options under lib. JSON is machine-readable on stdout. Diagnostics go to stderr. Failed operations exit nonzero.
- apps/web groups routing, data access, theming and localization under [app](../apps/web/src/app/). The [shell](../apps/web/src/components/shell/) handles window size and navigation. Features own the business UI. React Router resolves deep links using the same [panel registry](../apps/web/src/features/settings/panels/index.ts) as the settings sidebar. TanStack Query owns server state. SSE invalidates affected queries, including after a reconnect.
- apps/desktop owns windows and platform capabilities. Add a restricted preload bridge only when a native interaction requires it.

## Server identity and live updates

The launcher checks the versioned HTTP `Server` header on `HEAD /` before
reusing a development or built server. The check also works when the
Web build is missing and the root returns 404.

Web subscribes directly to the event stream. Each connection refreshes
the provider list and settings. EventSource handles transient interruptions.
The client reopens a permanently closed stream after five seconds.

CLI, Desktop, Server and the native updater append to the same
[structured log](../packages/logging/README.md) by UTC date. Web reports
through a same-origin endpoint. A trace follows each operation across
processes. The server assigns each request its own ID and scopes asynchronous
Core work to that request. Core reports handled failures at the fallback.
Propagated failures preserve their cause for Server to log once at the request boundary.

## Settings and storage

The [Hono page handler](../apps/server/src/routes/web.ts) reads Color theme
directly from Core on each page request. It uses the source HTML with the
Vite client during development and the built HTML in preview and production.
The document applies the scheme before loading CSS. Electron waits for the first
frame before showing the window. The shared [theme provider](../apps/web/src/app/theme/theme-provider.tsx)
keeps that initial preference until the settings cache loads, then follows the cache.
System follows the local media query in each window.
The [Appearance panel](../apps/web/src/features/settings/panels/workspace/appearance/)
previews pending selections while the provider saves changes in order.

The data home defaults to `~/.foundry-dev` in development and `~/.foundry` in built and installed apps. Only the new data, logs, backups and runtime locations belong to this application. Do not import older JSON files, rewrite existing links or scan other resource directories. Run tracked Drizzle migrations on startup before accepting requests. Generate and review SQL with pnpm db:generate. Ship the SQL and journal with Server. Keep released migrations immutable. Back up an existing DB before an upgrade and reject unknown migration history. Never run schema push on a user's database.

A setting's identity is the composite primary key (module, panel, card, row). Use stable lowercase identifiers independent of display labels. Joined with dots, these form the public setting key. Use `default` for the card segment whenever a setting has no named card. For example, Color theme uses `workspace.appearance.default.color-theme`.

All business tables include created_at, updated_at and nullable deleted_at as integer Unix milliseconds. Store raw Date.now() values. Localize only for display. Reset writes a tombstone. A subsequent write reactivates the row. Missing and deleted rows resolve to the contract default.

## Evolution

Cross-device sync is a business-layer concern. Use a change feed and explicit per-resource conflict policies when a remote provider is selected. Keep device paths, credentials, logs and runtime state local. Do not copy a live SQLite file between devices. Local SSE currently distributes invalidations to connected clients only. Database migration revisions, HTTP protocol versions and future remote sync revisions evolve independently.

Distribution is separate from the application builds. Both packages preserve
the relative paths to Server, its migrations, and Web. The npm package adds
CLI and declares runtime dependencies. The desktop installer adds Electron
and installs runtime dependencies in an isolated staging directory. See the
[release guide](releasing.md) for the tag and publication workflow.

## Example request flow

1. The Appearance form or Citty receives a setting key and a proposed value. Both use the same catalog in `packages/contracts/src/settings.ts`.
2. The client sends `PUT /api/v1/settings/:key` with a JSON body such as `{"value":"dark"}`. The server rejects an unknown address with 404, an invalid value with 400 and a foreign browser origin with 403.
3. The settings service validates the value, skips identical writes and upserts the row in SQLite. A changed row emits `settings.changed` with the key. Neither events nor logs include the value.
4. The API returns the effective `{key, value, updatedAt}`. The client checks the response schema. The CLI emits a result or a structured error. Connected windows subscribe to `GET /api/v1/events` and refetch the current settings on notification.
5. `GET /api/v1/settings` lists effective settings, including defaults. `GET /api/v1/settings/:key` reads one. `DELETE /api/v1/settings/:key` resets one. A default without an active row has a null `updatedAt`.

A UI-only action, such as opening a dialog, lives in the renderer. A durable change must also be reachable through the CLI. For a new setting, add its stable key, choices or dynamic source and default to the catalog, add its control to the matching panel and cover the API, CLI and UI. New rows in the current value model require no schema migration.
