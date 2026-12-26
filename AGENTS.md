# Legacy implementation

- When implementing requirements, never browse, search, read, or inspect anything
  in `legacy-impl/` unless the user explicitly authorizes it for the current task.
  Exclude this directory from repository-wide searches and automated context
  gathering. Do not use Git history or other indirect sources to bypass this rule.
- If the user explicitly authorizes reference, consult only the permitted material
  for the stated purpose. Always design and write the implementation independently.
  Never copy, port, or reproduce the legacy implementation, even with permission
  to consult it.

# Foundry development

- Read [the architecture](docs/architecture.md) before changing module boundaries.
- Reply in Simplified Chinese. Write repository content, identifiers, UI text, logs, tests and commit messages in English.
- Confirm cross-module refactors, new dependencies, data contracts, business flow changes and destructive operations first. Commit, publish or push only on explicit request.
- Before any change, including fixes, refactors and removals, trace its impact end to end across contracts, Core, persistence and migrations, API, client, CLI (including discovery), Web, Desktop and live updates. Update and verify each affected path, including its tests and documentation. Leave unaffected paths unchanged.
- Keep each CLI command in commands/, shared helpers in lib/, HTTP routes in routes/, and domain services and repositories in packages/core/src/biz/. Shared infrastructure goes in infra/. Never access SQLite from the CLI or renderer.
- Start a business feature with contracts. Wire Core, API, client, CLI and Web to the same behavior. Use structured CLI errors, nonzero failure exits and JSON output. Invalidate live clients after committed writes.
- Use shadcn/ui with the existing preset in `apps/web/components.json`, Tailwind CSS and Hugeicons. Preserve URL navigation, keyboard access and narrow layouts. Keep user settings independent of presentation labels.
- Use `default` as the `card` segment of `module.panel.card.row` whenever a setting has no named card.
- Every application table has created_at, updated_at and nullable deleted_at in integer Unix milliseconds. Generate and review Drizzle SQL migrations. Never rewrite released migrations or push a schema to user data.
- Run servers and CLI integration tests with a fresh temporary FOUNDRY_HOME, isolated HOME and unused ports. Never move, reset, import or migrate real user data during development. Preserve existing ~/.foundry resources and agent symlinks.
- Run pnpm lint, pnpm typecheck, pnpm test, pnpm test:browser for Web changes, pnpm build and git diff --check. Exercise affected Web states in a real browser. Report checks and limitations accurately.

## Web component organization

- Report action results in Web and Desktop through `useNotifications().inApp()`. Use `type: 'error'` for failures. Never render success or failure messages under an item or fall back to inline messages or desktop notifications when in-app notifications are off. Keep field validation, previews, loading states and retry controls next to the relevant inputs.
- Keep notifications brief. State only the outcome and what the user can do next. Never display raw backend errors, stack traces or full file paths. Map known error codes to localized guidance and use a localized fallback specific to the operation for unknown errors.
- Keep shared UI in `apps/web/src/components/` and feature-specific UI in `apps/web/src/features/`. Keep shell layout, navigation and title bar behavior together in `components/shell/`.
- Split components by responsibility. Keep the parent entry point focused on composition and place private child components alongside it.
- Use kebab-case for component files and directories. Keep a single-file component flat, such as `account-section.tsx`.
- When a component needs multiple files, create a directory named after it and use `index.tsx` as its entry point.
- Reuse components in `apps/web/src/components/ui/`. Apply feature-specific styles at the call site with Tailwind utilities and the existing theme tokens.

## Dependency versions

- Use `workspace:*` for internal `@foundry/*` packages.
- Define each shared third-party dependency or package that needs coordinated upgrades once in `pnpm-workspace.yaml`. Use `catalog:<name>` in every consuming `package.json`.
- Use `build` for build tools, `database` for SQLite and Drizzle, `network` for shared HTTP dependencies, `react` for React and its types, and `test` for Vitest and Playwright.
- Keep independent dependencies used by only one workspace in its manifest. When a second workspace adopts one, move its version to a named catalog and update both consumers.
- Upgrade catalog entries in `pnpm-workspace.yaml`. Preserve version ranges when moving dependencies. Run `pnpm install`, review `pnpm-lock.yaml` for unrelated changes, and verify with `pnpm install --frozen-lockfile`.
