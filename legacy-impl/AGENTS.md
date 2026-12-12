# AGENTS.md

Project guidance for coding agents working on Foundry.

## Product Contract

Foundry is a local personal workbench distributed as a CLI, not as a JavaScript
library. The current Web UI implements Instructions, Skills, and Settings. The CLI
provides `instructions`, `agents`, `skills`, and `settings` business command groups.
Preserve the main layout, sidebar, titlebar, and placeholder routes. Other
backend feature services and APIs remain available; work on one feature does
not imply changing those features or removing the shell.

The CLI provides `instructions new`, `instructions list`, `instructions get`,
`instructions edit`, `instructions delete`, `agents list`,
`agents instructions list`,
`agents instructions assign`, `agents instructions enable`,
`agents instructions disable`, `agents instructions reapply`,
`agents instructions open`, `agents skills list [agent]`,
`agents skills installed [agent]`,
`agents skills open <agent> --skill <directoryName>`,
`agents skills bring-in <agent> --skill <name>`,
`agents skills assign/unassign/delete <agent> --skill <name>`,
`agents skills batch bring-in/delete <agent> (--skills <names> | --all)`,
`agents skills batch assign/unassign --skills <names> --agents <ids>`,
`skills list`, `skills get <name>`, `skills save <name> --file <path|->`,
`skills batch delete (--skills <names> | --all)`, `settings get [key]`,
`settings set <key> <value>`, config-folder opening, encrypted export/import,
and bundled Skill installation. Document instruction input and allowed setting
keys and values in CLI help and the bundled Skill rather than adding a discovery
API. `foundry web` initializes storage, starts Hono, serves the bundled Web UI,
and opens the browser unless `--no-open` is supplied.

- Keep `bin` pointed at `dist/index.mjs`.
- Publish only `dist`.
- Keep `exports` limited to `./package.json` unless the product requirement
  explicitly changes.
- Do not add a package-level JavaScript entry point.
- Keep the Node shebang in the `tsdown` banner, not in source.
- Running bare `foundry` must fall back to help without initializing storage or
  starting the Web UI.

The `foundry web` startup sequence is part of the product contract:

1. Parse CLI arguments with citty.
2. Initialize JSON storage in `<home>/.foundry`.
3. Recover interrupted JSON file transactions.
4. Prepare feature services and settings synchronization.
5. Serve the API and bundled Web UI on `127.0.0.1:11111`.
6. Print the URL and open the browser unless `--no-open` is used.

Do not serve the production Web UI before storage initialization succeeds.

## Architecture

```text
app/web/
|-- src/app.tsx            Hash router and application providers
|-- src/app/               Main and Settings layouts, navigation definitions
|-- src/features/          Feature pages, dialogs, API adapters, and types
|-- src/components/        Shared feature-level UI
|-- src/i18n/              Translations and locale providers
|-- src/lib/               Browser helpers and query client
|-- src/styles/globals.css shadcn preset tokens and Tailwind entry
`-- vite.config.ts         Vite, Tailwind CSS, and development proxy

packages/shared/           Private contracts shared by server and Web

src/
|-- cli/
|   |-- index.ts           CLI executable entry
|   |-- main.ts            Root command composition
|   |-- commands/          Feature and Web subcommands
|   `-- open-browser.ts    Platform-specific browser opening
|-- features/
|   |-- agents/            Agent assignments and managed instruction blocks
|   |-- data-export/       Current app data collection and encrypted export
|   |-- data-import/       Direct encrypted backup replacement
|   |-- instructions/      Instruction Markdown repository, validation, routes
|   |-- providers/         Provider repository, model discovery, routes
|   `-- settings/          Settings, synchronization, bundled Skill copy, routes
|-- lib/                   Small server-side utilities, shared backup ZIP and crypto
|-- server/
|   |-- api.ts             API composition and feature route mounting
|   |-- app.ts             API plus static Web UI and SPA fallback
|   |-- dev.ts             Standalone API development server
|   |-- runtime.ts         Feature services, event wiring, and background startup
|   |-- start.ts           Production HTTP server
|   `-- web-root.ts        Bundled Web UI resolution
`-- storage/
    |-- index.ts           Default JSON storage initialization
    |-- store.ts           JSON records, process locking and redo recovery
    |-- models.ts          JSON record contracts and format version
    |-- directories.ts     Storage tree directory registry
    |-- files.ts           Atomic private file writes
    `-- paths.ts           User-home Foundry paths and POSIX permissions

skills/foundry/             Agent-facing Foundry CLI usage manual and references
test/                      Behavioral tests using temporary storage
```

Keep CLI and server responsibilities separate:

- CLI code may compose the server, but must not contain API routes or
  static-file serving.
- Server code must not parse CLI arguments or open browsers.
- Put CLI subcommands in `src/cli/commands`; call feature services instead of
  reimplementing repository or business logic.
- Settings CLI actions compose their required services directly. Server startup
  and background execution belong to `foundry web`.
- Keep `skills/foundry/SKILL.md` as the product-level entry point with common CLI
  conventions and feature routing. Put command details and allowed values in
  feature references under `skills/foundry/references`; Settings belongs in
  `references/settings.md`. Add future features as peer references.
- Put API route composition in `src/server/api.ts`.
- Keep production composition in `src/server/start.ts`.
- Keep standalone API development composition in `src/server/dev.ts`.

## Feature Boundaries

- Keep route handlers thin. Put business rules in feature services and JSON
  persistence access in repositories through `FoundryStorage`.
- Keep request/response validation in feature `contracts.ts` files.
- Mount new feature routes from `src/server/api.ts`.
- Return API errors as `{ "error": { "code": string, "message": string } }`
  with a deliberate HTTP status. Unknown `/api/*` routes must remain JSON 404s.
- Retained local APIs return stored provider API keys. Preserve that contract
  even though the current UI does not expose provider forms. Do not log credentials.
- Keep contracts shared by the server and Web UI in `packages/shared`; do not
  duplicate API payload or settings types in either app.
- Store each instruction as one Markdown file under
  `<home>/.foundry/instructions/<id>.md`. Keep its identity, name, and timestamps
  in YAML frontmatter and its Markdown body unchanged. The filename must match
  the frontmatter ID; do not add a separate instruction index or database.
- Store each skill in `<home>/.foundry/skills/<name>/SKILL.md`, with `name` and
  `description` in YAML frontmatter and the Markdown body unchanged. Manual
  creation starts with an empty body. The directory name matches the validated
  skill name; an existing directory is a conflict and must not be overwritten.
  Use `SkillsService` for API and CLI mutations, and `FoundryStorage` text-file
  and skill-directory transactions for writes and recovery. Renaming moves the
  entire source directory; editing preserves body, extra metadata, and assets.
  Persist Skill assignments under each agent record’s `skills.skillNames`.
  Editing refreshes links only for assigned agents; renaming also updates saved names.
  Renaming removes matching old links; deleting removes the source folder and
  explicitly unlinks matching agent entries. Preserve unrelated files, folders,
  and symlinks during metadata edits, rename, delete, and imported configuration
  application; reject occupied new destinations before committing those operations.
  Explicit assign replaces the same-name agent entry with the source link and adds
  the name once to the selected saved record. Explicit unassign removes the saved
  name and any same-name agent symlink, succeeding when the link or source is missing;
  ordinary files/directories remain intact on unassign. Source and link changes share
  the recovery journal. `foundry skills edit` requires a current name, `--name`,
  and `--description`; `foundry skills delete` accepts the current name.
  `foundry skills create manual` accepts
  `--name` and `--description`; future creation sources are peer subcommands.
  CLI `skills list` returns name/description summaries; `skills get <name>`
  returns the complete detail. `skills save <name> --file <path|->` reads JSON
  from a file or stdin, applies only its `files` tree, and returns saved detail.
  `agents skills list [agent]` reads saved assignments; `assign/unassign <agent>
  --skill <name>` changes only the selected saved record and named agent entry
  through `SkillsService`; it does not discover other external assignments.
  `agents skills installed [agent]` scans registered agent Skills directories
  through `AgentsService` and does not read or change saved assignments.
  `agents skills open <agent> --skill <directoryName>` opens the direct
  symbolic-link target through `OpenPathService`; non-link entries return
  `SKILL_ORIGIN_NOT_FOUND`. Batch commands accept comma-separated skill and
  agent selections and return `{ completed, failed }`; installed-skill
  `--all` selects unmanaged entries for bring-in and every entry for delete,
  and `skills batch delete --all` selects every library Skill. Each batch item
  still runs through `SkillsService`.
  `GET /api/skills/:name` returns the complete nested `files` tree. Files carry
  `path` and `content`; folders carry `path` and `children`. File additions,
  edits, and deletions stay in a Web draft until `PUT /api/skills/:name` with
  `{ files }` commits the entire tree in one storage transaction. Read and save
  complete file text verbatim, including `SKILL.md` frontmatter; validate metadata
  and require its name to match the directory. Use the metadata rename action to
  rename a Skill. Opaque file content is null. Reuse the shared lazy Monaco editor
  for Instructions and Skills; infer file language from
  the model path. Skill editing supports explicit save and unsaved navigation protection.
  Encrypted backups include complete Skill source trees and Agent assignments.
  Import replaces local source files without touching external Agent files or
  links; a separate confirmation applies imported configuration or clears saved
  Agent configuration. See `docs/data-export.md`.
- Keep instruction validation in `src/features/instructions/contracts.ts` and
  persistence in its repository. API routes list, read, create, and update
  instructions; CLI actions call `InstructionsService` rather than
  reimplementing storage.
- Agent definitions and instruction-file paths are fixed. `chatgpt` targets
  `<home>/.codex/AGENTS.md`, and `claude-code` targets
  `<home>/.claude/CLAUDE.md`; never accept arbitrary filesystem paths.
- Store agent capability state in `<home>/.foundry/agents/<agent-id>.json`,
  using the registry ID as the filename. Migrate legacy hashed filenames
  transactionally. Each record has a stable top-level `id` and capability
  namespaces; instruction state belongs under `instructions`.
  Instruction assignment changes rewrite the external instruction file only
  when instruction application is enabled.
- Agent orchestration is available in the Web UI, API, and CLI. CLI actions call
  `AgentsService` rather than reimplementing assignment or file behavior.
- Foundry owns only its managed block in an agent instruction file. Use the
  exact `<!-- foundry:instructions:start -->` and
  `<!-- foundry:instructions:end -->` markers, keep at most one block, and
  preserve all other text. Enabling and reapplying overwrite the managed block;
  disabling removes the entire block. See `docs/agents.md`.
- Skill copy targets are fixed user-level keys: `agents` maps to
  `<home>/.agents/skills/foundry`, and `claude` maps to
  `<home>/.claude/skills/foundry`, where `<home>` is `os.homedir()` (`~` on
  POSIX and `%USERPROFILE%` on Windows). Do not expose arbitrary filesystem
  paths through the API or CLI for this feature.
- Treat `.foundry-backup` archive versions and manifest validation as
  compatibility contracts. Change them only with focused validation and
  round-trip tests.

## Web UI Rules

- The active Web UI lives in `app/web` and uses React, Vite, Tailwind CSS v4,
  and shadcn/ui with preset `b1D0dv72` (`base-mira`, neutral, Inter, Lucide).
- Keep feature code under `app/web/src/features`; each feature owns its pages,
  dialogs, adapters, and types.
- Keep hash-router composition and application providers in `app/web/src/app.tsx`;
  layouts and navigation definitions live under `app/web/src/app`.
- The root route opens Dashboard. The default Appearance category applies only
  within Settings. Full-screen return navigation follows `docs/settings.md`.
- Instructions lives at `#/library/instructions` in the Library section. Page
  actions mount through `PageHeaderActions` at the right side of the page header.
  The desktop page has an instruction list on the left and agent orchestration
  cards on the right; narrow layouts stack them. The instruction list renders
  names sorted by name with loading, empty, and error states. Selecting a row
  opens the shared create/edit dialog directly with a fixed-height Markdown
  editor. Each row exposes Edit and Delete through an actions menu and a
  right-click menu; Delete detaches the instruction from every agent. The Web UI
  edits Markdown source and does not render Markdown.
- Agent cards show the fixed file path, an apply switch, and Reapply. Dragging an
  instruction into an agent adds it once; assigned rows can be reordered by drag
  and removed individually. Use `@lobehub/icons-static-svg` for OpenAI and Claude
  Code marks. Keep all user-facing copy in the four-language i18n resources.
- React Query owns settings data and requests. Effects may own external
  subscriptions and document updates, not duplicate fetched state. See
  `docs/settings.md` for synchronization and CLI/API representation boundaries.
- Generate shadcn components into `app/web/src/components/ui`; this directory and
  the generated `app/web/src/hooks/use-mobile.ts` are excluded from ESLint.
  Application components and business code must still pass ESLint.
- Use the default button size for application actions: `default` for text
  buttons and `icon` for standalone icon buttons, both `28px`. Reserve smaller
  icon sizes for controls embedded in compact fields or toolbars.
- Mark every required form field with a red `*` in its label through
  `RequiredLabel`; keep required semantics on the field itself.
- Render data-driven empty states with the shared `Empty` component in
  `app/web/src/components/empty.tsx`; pass its icon, title, and optional
  description instead of rebuilding the same centered layout.
- Use the official `@tailwindcss/vite` plugin. Keep preset tokens and the CSS
  entry in `app/web/src/styles/globals.css`; use Tailwind for business styling.
- Preserve existing page composition, responsive behavior, interactions, and
  business rules. Component appearance follows the preset.
- Do not reintroduce Electron-only titlebar drag regions or macOS traffic-light
  padding into the Web UI.
- Do not introduce Next.js. The Web UI is a client-side React application.

See `app/web/AGENTS.md` for additional Web-specific guidance.

## Development and Ports

Development runs as two independent processes:

```bash
pnpm dev:api
pnpm dev:web
```

- Web dev server: `http://localhost:33333`
- API dev server: `http://localhost:22222`
- Production Web UI: `http://localhost:11111`

Vite proxies `/api` from the Web dev server to the API server. Ports are fixed
and strict; do not add environment-variable or CLI port overrides unless
explicitly requested.

There is intentionally no CLI dev command. Test page behavior with the Web and
API development servers. Rebuild `dist` to test production static serving.

## Build and Packaging

`pnpm build` must remain:

1. Build and clean the CLI with `tsdown`.
2. Copy the agent skill into `dist/skills` with `tsdown`.
3. Build the Web UI directly to `dist/web` with Vite.

- Do not add a manual Web UI copy step.
- Keep `app/web/vite.config.ts` `build.outDir` pointed at `../../dist/web`.
- Keep `tsdown.config.ts` `entry` pointed at `src/cli/index.ts`.
- Keep skill copying in `tsdown.config.ts`; packaged CLI builds must not depend
  on the repository `skills/` directory at runtime.
- Keep TypeScript and `@types/node` versions in the pnpm catalog.
- `pnpm start` runs `node dist/index.mjs`; it does not build implicitly.
- Verify packaging with `pnpm pack --dry-run`. The tarball must contain
  `dist/index.mjs`, `dist/web`, and `dist/skills/foundry`.

## Storage

- Runtime data belongs in `<home>/.foundry`, outside the repository and
  `dist`. `<home>` is `os.homedir()` on every supported platform.
- Store settings in `settings.json` and all providers in the `providers.json`
  array. Provider avatars are optional base64 image data URLs.
- Store instructions as individual Markdown files in `instructions/`. Each file
  uses YAML frontmatter for `id`, `name`, `createdAt`, and `updatedAt`, followed
  by the untouched Markdown content. An absent directory means an empty list.
- Deleting an instruction removes its ID from every agent profile. Keep agent
  cleanup and Markdown file removal in one storage transaction. Rewrite enabled
  agent documents immediately, and disable an agent when its last assignment is
  removed.
- Store agent profiles as individual JSON records in `agents/`. The fixed ID is
  top-level; the `instructions` capability contains ordered instruction IDs,
  enabled state, and timestamps. Future capabilities can add sibling namespaces
  without changing the record file. External agent instruction files live
  outside `.foundry` and are not JSON storage records.
- Persist timestamps in Foundry application records as Unix epoch milliseconds
  (`number`, generated with `Date.now()`), never as ISO strings. Use the
  configured time zone only when formatting a timestamp for display.
  Encrypted-backup metadata remains defined by its external format.
- `src/storage/models.ts` owns record contracts and the JSON format version.
- Use `FoundryStorage` transactions for writes. Keep process locking, atomic
  replacement and redo recovery inside the storage module. Read JSON files
  directly on each request; do not introduce cross-request caches or manifests.
- Preserve POSIX `0700` directories and `0600` files.
- New storage starts from default settings and empty JSON collections. Startup
  does not import old SQLite databases.
- Export and import supported local file trees through the encrypted backup
  format. Verify format changes with validation and encrypted round-trip tests.
- Backups include normalized settings, raw Instruction Markdown, complete Skill
  trees, and Agent JSON records. Providers and external Agent files/links stay
  outside the archive. Apply external configuration only after the separate
  import confirmation; declining clears saved configuration and preserves
  external files/links. See `docs/data-export.md`.
- Tests use temporary directories; never run imports or mutating
  commands against the developer's real `<home>/.foundry` data.

## Generated Files

`dist/` is generated output. Change source and build configuration instead of
editing files there.

## Verification

After changing active source files:

```bash
pnpm exec eslint src app/web/src packages/shared/src app/web/vite.config.ts vitest.config.ts tsdown.config.ts package.json
pnpm exec tsc --noEmit
pnpm --filter web exec tsc --noEmit
pnpm build
pnpm test
git diff --check
```

Use targeted ESLint checks for active code when the repository-wide lint scope
includes files outside the current implementation.

Only add tests for meaningful behavior. Prefer API-level, repository-level, or
user-visible behavior over implementation-detail tests. Do not keep placeholder
tests for static-file serving or the health endpoint.

For Web startup, server, or static-serving changes, smoke-test the production
flow:

```bash
pnpm build
node dist/index.mjs web --no-open
curl http://localhost:11111/
curl http://localhost:11111/api/health
```

For feature CLI changes, smoke-test the affected command against temporary
`HOME` storage. Do not point mutating command tests at the developer's real home
directory.

For instruction changes, create one with
`foundry instructions new --name ... --content ...` under temporary `HOME`,
verify the returned JSON and Markdown file, then exercise
`foundry instructions list`, `foundry instructions get`, and
`foundry instructions edit`. Exercise `GET`, `POST`, `PUT`, and `DELETE` on
`/api/instructions` in behavioral tests, including deleting an assigned
instruction and verifying the agent assignment and enabled file are updated.

For agent orchestration changes, use temporary `HOME` and exercise assignment,
enable, reorder, reapply, disable, missing-file creation, and malformed-marker
cleanup. Verify the managed block and all outside text in both target files, and
open the Web page at desktop and narrow widths. Never write to the developer's
real `~/.codex` or `~/.claude` files during tests.

For the agents CLI, smoke-test `agents list`,
`agents instructions list`, `agents instructions assign`,
`agents instructions enable`, `agents instructions reapply`, and
`agents instructions disable` under temporary `HOME`. Verify the printed JSON
and that only the selected agent file changed.

For Skill changes, rebuild and verify `dist/skills/foundry` matches
`skills/foundry`. Smoke-test
`foundry settings download-skill --target .agents,.claude` with temporary
`HOME` and confirm only the selected user-level target directories are written.

For API development changes, also verify the standalone API server:

```bash
pnpm dev:api
curl http://localhost:22222/api/health
```

For Web UI changes, test the real interaction in a browser, including hover,
dialog, empty, loading, error, collapsed-sidebar, and narrow-viewport states
affected by the change. Do not rely on TypeScript or a successful build as proof
that visual behavior is correct.
