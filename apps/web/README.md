# Foundry Web

[Foundry](../../README.md) · [Desktop](../desktop/README.md) · [Settings reference](../../packages/contracts/README.md#appearance-settings)

The browser and Electron render the same React app. Shared navigation,
settings, and theme changes belong here.

## Run Web

Run these commands from the repository root.

| Task | Command |
| --- | --- |
| Start Vite and the API | `pnpm dev` or `pnpm dev:web` |
| Start Web through the CLI without opening a browser | `pnpm dev:cli web --no-open` |
| Build the static files in `apps/web/dist` | `pnpm build:web` |
| Serve the built app | `pnpm start` or `pnpm start:web` |

During development, open [127.0.0.1:5173](http://127.0.0.1:5173).
[Vite](../../scripts/web.ts) proxies `/api` requests and the event stream to
the development server on `11112`. For built output, run `pnpm build` first.
The CLI launches [Server](../server/README.md), which serves the UI and API at
[127.0.0.1:11111](http://127.0.0.1:11111).

## Appearance

Open [Appearance](http://127.0.0.1:5173/settings/workspace/appearance) in
development. Each settings panel has a bookmarkable `/settings/:module/:panel`
URL. React Router keeps the active panel in sync with browser history.

- **Color theme** follows your operating system or uses a fixed light or dark theme.
- **Interface font** controls menus, labels, headings, and other UI text.
- **Monospace font** controls code and terminal text.

Both selectors offer **System** and the same list of installed font families.
Each name previews its own font in the list and after selection.
You can choose any family for either role. **System** lets the platform pick
the UI or monospace font. If a saved font is unavailable, text falls back to
the system font and the selector marks the saved family as unavailable.

Changes save immediately. If a write fails, the panel keeps the saved
selection and displays an error. Other windows refresh their settings
when the [client](../../packages/client/README.md#live-updates) receives an
event or reconnects.

## Where to make changes

| Task | Files |
| --- | --- |
| Change the app shell or routes | [Shell](src/shell.tsx) and [app](src/app/app.tsx) |
| Add a panel or search result | [Panel definitions](src/features/settings/panels.ts), [dialog](src/features/settings/dialog.tsx), and [search](src/features/settings/use-settings-search.ts) |
| Change a control or font preview | [Appearance](src/features/settings/appearance.tsx) and [fonts](src/app/fonts.css) |
| Trace a read or write | [TanStack Query state](src/features/settings/state.ts) and [client setup](src/app/client.ts) |

## Browser tests

For Vitest Browser Mode, install the Playwright Chromium headless shell
once. If you already have Chrome, set `FOUNDRY_BROWSER_CHANNEL=chrome` and
skip the installation.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --only-shell
pnpm test:browser
```

The [settings tests](src/features/settings/settings.browser.test.tsx) exercise
navigation, controls, loading, retries, and failed saves. For a live server
check, follow the [CLI walkthrough](../../README.md#try-the-cli-with-the-app-open).

## Astryx templates

Foundry uses the Astryx Neutral theme and adapts the
[side navigation](https://astryx.atmeta.com/templates?preview=shell-side-nav)
and [settings dialog](https://astryx.atmeta.com/templates?preview=settings-dialog)
templates. See the [template license](ASTRYX-LICENSE).
