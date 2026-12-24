# Foundry Web

[Foundry](../../README.md) · [Desktop](../desktop/README.md) · [Settings reference](../../packages/contracts/README.md#appearance-settings)

The browser and Electron render the same React app. Shared navigation,
settings, and theme changes belong here.

The desktop layout needs a viewport at least **960 CSS pixels** wide.
Below the [minimum width](../window-size.ts), the browser shows a localized
[shadcn/ui notice](src/components/shell/window-too-small.tsx). Widen the
window to return to the same URL without reloading.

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

## Agents and Library

In the sidebar, expand **Agents** to open [Providers](http://127.0.0.1:5173/agents/providers)
or **Library** to open [Sites](http://127.0.0.1:5173/library/sites).
Use **Add provider** to configure a model endpoint for Foundry services.
Each row shows the provider's icon or initials beside its name and
[base URL](../../packages/contracts/README.md#providers). The API protocol
and custom model count stay in separate columns as the window or sidebar
resizes. Long names and URLs are truncated to fit.
Opening the list does not contact any model endpoints.

New providers are enabled by default. Use the switch to enable or disable
one without opening its editor. Select the trash icon and confirm **Delete**
in the attached popover to remove it. **Cancel** and Escape leave it unchanged.
Deletion retains the encrypted API key in local storage.

While Sites uses a provider, its switch and delete button are disabled.
Hover over either control or focus it with the keyboard to see why.
To unlock both actions, choose a different provider or clear the default
AI model in [Library settings](#library-settings). You can still edit the provider.

Click a row or focus it and press Enter to edit the provider, including a
disabled one. Editing preserves the current enabled state.
Switching protocols keeps the other fields. Check the URL before saving.
Adding or saving a provider closes the dialog and shows a confirmation toast.
If the request fails, the dialog keeps the draft for retry. General errors
appear in a toast and field errors appear under the affected controls.

The 640px editor centers the icon above the form. **Name**, **API protocol**
and **Base URL** each occupy a full row.
The protocol menu opens with the selected option over the current value.
The icon button opens a file input on the computer running Web or Desktop.
Choose a PNG, JPEG, WebP, GIF, or [SVG](../../packages/contracts/README.md#providers)
up to 1 MiB. The editor checks the size and previews the image locally.
Cancelling the picker or choosing an invalid image keeps the current icon.
Only **Add** or **Save** sends the image with the provider configuration.

**Models** refreshes automatically after changes to the protocol, base URL or
API key. Select **Refresh models** to fetch the list again without changing
the connection. Remote models appear in gray and custom models in blue.
Hover over a model to see its ID. Select the dashed **Add model** button to enter
a custom ID and optional name. Click a custom model to edit it or use its remove
button. A blank name defaults to the ID. Only custom models are saved. If a
remote lookup fails, you can still edit and save the provider.

The editor loads the saved API key with the provider details.
[KeyInput](src/components/key-input/index.tsx) hides the key by default. Select
**Show API key** to reveal it. Clearing the field hides the next key you type.
Leave the key untouched to keep it, type a replacement, or select all and
delete to remove it on save. Changing the server origin requires replacing
or removing the saved key.
Local agent configurations are unaffected.

[PageLayout](src/components/shell/page-layout.tsx) gives every page a 40px
header. The header and scroll area share 12px side padding. The scroll area
also has 8px of top and bottom padding. Pass `toolbar={{ left, right }}`
for optional page actions. The sidebar header displays the Foundry logo
and a button to collapse or expand the sidebar. On macOS both headers
support window dragging except during a sidebar preview, so the pointer
can reach the expand button.

## Library settings

Open **Settings → Features → [Library](http://127.0.0.1:5173/settings/features/library)**.
The panel loads models from all enabled providers in parallel so **Sites**
can show the saved model name before you open the **Use model** picker.
Selecting a provider lists model names on the right and refreshes the
cached list in the background. Long names end in an ellipsis when they
do not fit on one line. If a model has no separate name, its ID serves
as its name. Use the refresh icon next to **Models** to reload
the current provider’s list. Choosing a model saves both IDs together.
Escape dismisses the picker without changing the selection.

Reopen the picker to change the selection, or use the **×** button in the
field to clear it. If discovery fails, saved custom models remain
available. If the provider is disabled or the picker cannot find the saved
provider or model, the field shows only **Unavailable**. You can still
clear the selection or choose another model.

## Local Server

Choose **Local Server** next to **Settings**. Hover over the status dot
to check the connection.

Use the copy buttons to copy the full API address or data directory.
Both lines follow the selected monospace font. In development the
address shows the API port behind Vite. The folder button opens the
directory in the system file manager.

**Test connection** runs the same probe as `foundry ping`. The sidebar
checks the connection every 30 seconds while visible, on event stream
errors and when the window regains focus. After a failed check it retries
every five seconds. Recovery restores live updates and refreshes open
server details.

**View logs** and [`foundry open server-log`](../cli/README.md#commands)
open the same `logs/server-YYYY-MM-DD.log` in the default application.
The server resolves the current UTC date on each request, even when the
panel stays open overnight. The panel never loads log contents.

## Appearance

Open [Appearance](http://127.0.0.1:5173/settings/workspace/appearance) in
development. Each settings panel has a bookmarkable `/settings/:module/:panel`
URL. React Router keeps the active panel in sync with browser history.
Use the settings sidebar or search field to switch panels.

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

## Reading settings

Each window keeps the [settings cache](src/app/settings.ts) in memory for
its lifetime. The client validates the server response and the query indexes
values by setting key. All readers share the same TanStack Query entry.

- Call `useSetting(colorTheme)` in a component to subscribe to one value.
- Call `getSetting(desktopEnabled)` inside a callback to read the current
  value synchronously, including after an `await`.
- Use `useSettings()` in a settings panel to access the full indexed object
  through `data` and handle loading, errors and retries.

Single-key reads return the catalog default until the first successful
load. Use `hasLoadedSettings()` when an action needs saved preferences
before it can run. A successful write updates the cached value from the
server response. The first SSE connection, subsequent changes and reconnects
refresh the full snapshot to cover changes made while disconnected.
If a refresh fails, readers keep the last successful values.

## Notifications

Open [Notifications](http://127.0.0.1:5173/settings/workspace/notifications)
to configure each channel and send a test. In-app notifications start in
the top right and disappear after three seconds. Desktop notifications and
sound start off. A desktop test skips the focus check and uses the saved
sound and preview settings.

Call [useNotifications](src/features/notifications/use-notifications.ts)
inside a React component. Choose each channel explicitly.

```tsx
const notifications = useNotifications();
function sendInApp() {
  notifications.inApp({ body: 'Example' });
}

async function sendDesktop() {
  await notifications.desktop({ title: 'Foundry', body: 'Example' });
}
```

Each call checks the latest cached [preferences](../../packages/contracts/README.md#notification-settings).
Neither channel forwards messages to the other. Use `notifications.inApp`
for all toasts, including connection results and errors. They share one
viewport and follow the in-app position, duration and visibility settings.
Turning off in-app notifications leaves inline status and errors visible.

Enabling desktop notifications requests permission when needed. Loading
settings or syncing a change from another client never prompts. If the
preference is already on, the next eligible delivery checks permission
again. Browsers can require a user gesture, so use **Send test** if a
background request could not prompt. A blocked or unavailable notification
returns `null` without changing the saved preference. The OS controls final
delivery after the browser creates a `Notification` object.

## Keyboard shortcuts

Press **Command+B** on macOS or **Ctrl+B** elsewhere to toggle the sidebar.
The shortcut pauses in Settings and while typing in a field.

Click **Collapse sidebar** to hide the entire sidebar. Hover over the left
edge of the window to preview it without moving the page. On macOS the
hover area starts below the window controls. Click **Expand sidebar** to
keep it open, or tab to **Show sidebar** and press Enter when the sidebar
is hidden. Drag the right edge to resize
the expanded sidebar between 220px and 420px. When the divider has focus,
use the arrow keys, Home or End.

In [Keyboard shortcuts](http://127.0.0.1:5173/settings/workspace/shortcuts),
focus the shortcut field and press a new combination to save it immediately.
Clearing the field removes the binding and keeps the field ready for a new
shortcut. Press Escape or move focus away to stop recording. An empty field
then shows **Unassigned**. The reset button appears only when the binding
differs from the default. Changes apply to connected Web and Desktop windows.

## Language & region

Open [Language & region](http://127.0.0.1:5173/settings/workspace/language)
and choose **Language**. Each option uses its own language name so you can
switch back even if you cannot read the current interface. The choices are
**System**, Simplified Chinese, Traditional Chinese, English, Japanese, and Korean.

**System** is the default. Web checks the browser's preferred languages
in order and updates on `languagechange`. [Desktop](../desktop/README.md#language)
checks the operating system preferences. The first supported language wins.
English is the fallback if none match. For example, French followed by
Japanese selects Japanese. A Chinese script tag takes priority over the
region. Without a script, `Intl.Locale.maximize()` resolves examples such as
`zh-SG` to Simplified Chinese and `zh-HK` to Traditional Chinese.

Only the [preference](../../packages/contracts/README.md#language-and-region)
is saved. Two windows following **System** can use different languages.
An explicit choice updates all connected windows without a reload.

Under **Region**, **Time zone** defaults to **System**. Each window follows
its device’s time zone, including zones outside the [manual choices](../../packages/contracts/README.md#language-and-region).
Select a city or **UTC** to use the same zone in every window. The preview
shows the active time zone identifier, such as `Asia/Shanghai` or
`America/New_York`, in every interface language.
Only city options show the current UTC offset, including seasonal
changes in Los Angeles and New York.

The menu shows one city for UTC+08. It offers Singapore by default and
keeps Shanghai or Taipei if you already saved that city. **System** still
recognizes all three cities.

**Time format** defaults to `YYYY-MM-DD HH:mm:ss`. The card below it
shows the effective zone and the current time in the selected format.
The clock updates every second. The date-only format changes at midnight
in the selected zone.

## Advanced

Open [Advanced](http://127.0.0.1:5173/settings/workspace/advanced) under
**Workspace**. In **Network**, turn on **Use system proxy** to apply the
[server host's proxy settings](../../packages/core/README.md#system-proxy)
to Foundry's outbound HTTP and HTTPS requests. The switch defaults to off. Changing it in Web,
Desktop or the CLI refreshes open model lists and draft previews.

## Where to make changes

| Task | Files |
| --- | --- |
| Change the app shell or routes | [Shell](src/components/shell/), [app](src/app/app.tsx), [paths](src/app/paths.ts) and [Web routes](../server/src/routes/web.ts) |
| Change an Agents page | [Agents](src/features/agents/), including [Providers](src/features/agents/providers/) |
| Change model selection | [Model selector](src/components/model-selector/), [shared provider query](src/app/provider-list.ts) and [Library settings](src/features/settings/panels/library/) |
| Change a Library page | [Library](src/features/library/), including [Sites](src/features/library/sites.tsx) |
| Change the sidebar footer or Local Server panel | [Footer](src/components/shell/navigation/footer/index.tsx) and [Local Server](src/components/shell/navigation/footer/local-server/) |
| Change the settings layout or navigation | [Dialog](src/features/settings/dialog/index.tsx), [side navigation](src/features/settings/dialog/side-nav.tsx) and [content pane](src/features/settings/dialog/content-pane.tsx) |
| Add a panel or search result | [Panel registry](src/features/settings/panels/index.ts) and [search](src/features/settings/search/use-settings-search.ts) |
| Change a panel | [Appearance](src/features/settings/panels/appearance/index.tsx), [Notifications](src/features/settings/panels/notifications/index.tsx), [Keyboard shortcuts](src/features/settings/panels/keyboard-shortcuts/index.tsx), [Language & region](src/features/settings/panels/language-region/index.tsx) or [Advanced](src/features/settings/panels/advanced/index.tsx) |
| Translate the interface | [Language catalogs](src/app/i18n/locales/), [provider](src/app/i18n/language-provider.tsx), [locale hook](src/app/i18n/use-locale.ts) and [language matching](src/app/i18n/utils/match-language.ts) |
| Change font previews | [Font families](src/features/settings/panels/appearance/font-family.ts) and [fonts](src/app/fonts.css) |
| Change the layout of settings cards or rows | [Shared components](src/features/settings/shared/) |
| Trace a read or write | [Settings cache](src/app/settings.ts), [form mutations](src/features/settings/shared/use-save-setting.ts) and [client setup](src/app/client.ts) |

Keep each panel's `index.tsx`, `index.browser.test.tsx` and private components
together under [panels](src/features/settings/panels/). Register the component
alongside its stable panel ID, label and icon.

Use `useTranslation()` from `react-i18next` for Foundry labels, including
custom component text and labels passed to Astryx. Group keys by feature,
such as `t('settings.language.description')`. Add the key to
[English](src/app/i18n/locales/en.ts) and the other four catalogs. Use
`{{name}}` for a variable and pass its value to `t` in the options object.

The [language provider](src/app/i18n/language-provider.tsx) sets the same
language for [i18next](src/app/i18n/i18next.ts), Astryx and the document.
Astryx supplies its own built-in text, such as the code block's copy button.
Keep routes, setting values and user content independent of display text.

## Browser tests

For Vitest Browser Mode, install the Playwright Chromium headless shell
once. If you already have Chrome, set `FOUNDRY_BROWSER_CHANNEL=chrome` and
skip the installation.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --only-shell
pnpm test:browser
```

The [dialog tests](src/features/settings/dialog/index.browser.test.tsx) exercise
navigation and search. Each panel tests its own controls, loading, retries
and failed saves with the [shared test setup](src/features/settings/test-utils.tsx).
For a live server check, follow the [CLI walkthrough](../../README.md#try-the-cli-with-the-app-open).

## shadcn/ui

Web uses [preset `b1D0eCxc`](https://ui.shadcn.com/create?preset=b1D0eCxc)
with Base UI, Mira, Neutral, Hugeicons and Figtree. The
[configuration](components.json) and [stylesheet](src/app/shadcn.css) come
from `shadcn init --template vite --preset b1D0eCxc`. To inspect the preset
or add a component, run these commands from the repository root.

```sh
pnpm --filter @foundry/web exec shadcn info
pnpm --filter @foundry/web exec shadcn add card --dry-run
pnpm --filter @foundry/web exec shadcn add card
```

The [shell](src/components/shell/) adapts [sidebar-07](https://ui.shadcn.com/blocks/sidebar#sidebar-07)
to Foundry's navigation and local server controls.
The [sidebar components](src/components/ui/sidebar.tsx) use a desktop-only
provider with per-window state. The shortcut comes from Foundry settings.
The [Providers page](src/features/agents/providers/index.tsx) uses shadcn/ui
for the toolbar, [provider rows](src/features/agents/providers/row/) and
[editor](src/features/agents/providers/dialog/). When the list is empty,
the page shows an icon and the **No providers yet** heading.
The editor uses the same dialog and fields for adding and editing a provider.

Import [Button](src/components/ui/button.tsx) from `#components/ui/button`
and [cn](src/lib/utils.ts) from `#lib/utils`. Apply `className="shadcn"`
to a new surface to opt into Figtree, foreground, background and border
defaults. A custom interface font overrides Figtree. Tailwind Preflight
provides the document reset. Paragraphs inherit typography from their
parent. Both the preset colors and `dark:` utilities follow the Light, Dark
and System choices in [Appearance](#appearance).

The Web bundle includes the [shadcn license](public/licenses/shadcn.txt)
and [Figtree license](public/licenses/figtree.txt).

## Astryx templates

Foundry retains Astryx components and the Neutral theme provider while
the UI moves to shadcn. The app loads neither the Astryx component
stylesheet nor the Neutral stylesheet. Settings and notifications temporarily
lack their Astryx layout and styling. The settings dialog adapts the
[Astryx template](https://astryx.atmeta.com/templates?preview=settings-dialog).
See the [template license](ASTRYX-LICENSE).
