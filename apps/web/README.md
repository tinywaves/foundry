# Foundry Web

[Foundry](../../README.md) · [Desktop](../desktop/README.md) · [Settings reference](../../packages/contracts/README.md#appearance-settings)

The browser and Electron render the same React app. Shared navigation,
settings, and theme changes belong here.

The desktop layout needs a viewport at least **960 CSS pixels** wide.
The [window guard](src/components/shell/window-guard.tsx) uses
[`useMediaQuery`](src/hooks/use-media-query.ts) to check the [minimum width](../window-size.ts)
on the first render and when the viewport crosses the threshold.
Narrower windows show a localized [notice](src/components/shell/window-too-small.tsx).
Widen the window to return to the same URL and any open draft without reloading.

## Run Web

Run these commands from the repository root.

| Task | Command |
| --- | --- |
| Start Vite and the API | `pnpm dev` or `pnpm dev:web` |
| Start Web through the CLI without opening a browser | `pnpm dev:cli web --no-open` |
| Build the static files in `apps/web/dist` | `pnpm build:web` |
| Serve the built app | `pnpm start` or `pnpm start:web` |

During development, open [127.0.0.1:5173](http://127.0.0.1:5173).
[Vite](../../scripts/web.ts) serves modules, styles and hot updates. It forwards
page requests, `/api` requests and the event stream to Hono on `11112`.
For built output, run `pnpm build` first.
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
Soft deletion retains the API key in the selected database.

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
The protocol menu opens below the field when space allows.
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
[PasswordInput](src/components/password-input/index.tsx) hides the key by default. Select
**Show API key** to reveal it. Clearing the field hides the next key you type.
Leave the key untouched to keep it, type a replacement, or select all and
delete to remove it on save. Changing the server origin requires replacing
or removing the saved key.
Local agent configurations are unaffected.

[PageLayout](src/components/shell/page-layout.tsx) gives every page a 40px
header. The header and scroll area share 12px side padding. The scroll area
also has 8px of top and bottom padding. Pass `toolbar={{ left, right }}`
for optional page actions. The sidebar header displays the Foundry logo
on the left and the **Settings** and sidebar toggle buttons on the right.
On macOS both headers support window dragging outside the buttons except
during a sidebar preview. Select menus remain clickable where they overlap
the draggable headers.

## Settings

The gear opens a shadcn/ui [sidebar-13](https://ui.shadcn.com/blocks/sidebar#sidebar-13)
dialog. The sidebar and routes use the same [panel registry](src/features/settings/panels/index.ts).

- **Workspace** contains [Appearance](#appearance), [Notifications](#notifications),
  [Keyboard shortcuts](#keyboard-shortcuts), [Language & region](#language--region)
  and [Advanced](#advanced).
- **Features** contains [Library](#library-settings).

Appearance opens first with Color theme and Typography. Press **Escape**
or click outside the dialog to return to the page that opened it.
The [macOS Settings command](../desktop/README.md#settings) opens the same
dialog over an active provider editor without saving or discarding its draft.

## Library settings

Open [Features → Library](http://127.0.0.1:5173/settings/features/library)
to choose the model for **Sites**. The panel loads models from all enabled
providers in parallel so it can show the saved name before you open **Use model**.
Selecting a provider lists model names on the right and refreshes the
cached list in the background. Long names end in an ellipsis when they
do not fit on one line. If a model has no separate name, its ID serves
as its name. Use the refresh icon next to **Models** to reload
the current provider’s list. Choosing a model saves both IDs together.
Use **↑** and **↓** within a column and **Enter** to select an item.
Press **Tab** to move from the provider to the refresh button and model list.
**Escape** dismisses the picker without changing the selection.

Reopen the picker to change the selection, or use the **×** button in the
field to clear it. If discovery fails, saved custom models remain
available. If the provider is disabled or the picker cannot find the saved
provider or model, the field shows only **Unavailable**. You can still
clear the selection or choose another model.

## Appearance

Open [Appearance](http://127.0.0.1:5173/settings/workspace/appearance)
and open the **Color theme** menu. Choose **Light**, **Dark** or **System**
with the mouse or use the arrow keys and Enter. Escape closes the menu
without changing the theme. System follows the operating system's color scheme.

The window previews the selection immediately. Changes save in order. If a
write fails, the window restores the last saved choice and reports the
error through in-app notifications when enabled.
Other windows refresh when the [client](../../packages/client/README.md#live-updates)
receives an event or reconnects.

Under **Typography**, choose installed fonts for the interface and code.
Each menu previews its choices. **System** uses the operating system's
interface or monospace font. If a saved font is missing, the menu marks it
as unavailable and the app falls back to the corresponding system font.
Retry a failed font lookup without changing either saved choice.

The text preview uses the interface font. The [shadcn/ui Code Block](https://ui.shadcn.com/docs/components/base/code-block)
uses the monospace font. The panel loads Shiki and the TypeScript grammar on
demand. The sample remains readable and copyable while highlighting loads.

## Reading settings

Each window keeps the [settings cache](src/app/data/settings.ts) in memory for
its lifetime. The client validates the server response and the query indexes
values by setting key. All readers share the same TanStack Query entry.

- Call `useTheme()` to read or preview the color theme. Use `useSetting(interfaceFont)` to subscribe to a saved setting.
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
to configure each channel and send a test. By default, in-app notifications
appear at the top center of the window and disappear after three seconds.
Choose **Until dismissed** to keep them visible until you close them.
Desktop notifications and sound start off. A desktop test skips the focus
check and uses the saved sound and preview settings. Turning off a channel
preserves its other preferences.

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
for all toasts, including Provider changes and errors. They share one
[Sonner viewport](src/features/notifications/index.tsx) that follows the app
theme and notification settings. Pass the same `id` to update an existing toast.
Send action results through `notifications.inApp` only. Turning off in-app
notifications suppresses these messages. Field validation, previews,
loading states and retry controls remain available in the form.
Keep notifications short. State the outcome and, for failures, suggest
the next step. Map error codes to localized messages and keep raw errors,
stack traces and full file paths out of notifications.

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
is hidden. The sidebar opens at 240px. Drag the right edge to resize it
between 240px and 420px. When the divider has focus,
use the arrow keys, Home or End.

In [Keyboard shortcuts](http://127.0.0.1:5173/settings/workspace/shortcuts),
each key appears in a separate [Kbd](https://ui.shadcn.com/docs/components/kbd).
Click the keycaps or tab to them and press a new combination to save it
immediately. Press Escape or move focus away to stop recording without
closing Settings.

Select **Clear shortcut** or press Backspace or Delete while recording to
remove the binding. You can immediately record a replacement or press Escape
to leave the shortcut **Unassigned**. **Reset to default** appears only when
the binding differs from the default. Changes apply to connected Web and
Desktop windows.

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

**Time format** defaults to `YYYY-MM-DD HH:mm:ss`. The preview below it
shows the effective zone and the current time in the selected format.
The clock updates every second. The date-only format changes at midnight
in the selected zone.

## Advanced

Open [Advanced](http://127.0.0.1:5173/settings/workspace/advanced) under
**Workspace**. Desktop shows [Software updates](../desktop/README.md#software-updates)
above Network. **Include beta releases in update checks** applies to both
manual and automatic checks. To check immediately, use **Check for Updates…** in
the desktop menu. To download an available update, use the icon next to Settings.
If saving this switch fails, it keeps its previous value and reports the
error through in-app notifications when enabled.
Browser windows do not display desktop update controls or download installers.

In **Network**, turn on **Use system proxy** to apply the
[server host's proxy settings](../../packages/core/README.md#system-proxy)
to Foundry's outbound HTTP and HTTPS requests. The switch defaults to off. Changing it in Web,
Desktop or the CLI refreshes open model lists and draft previews.

### Data sources

In **Settings → Advanced → Data**, use **Data sources** to choose where
Foundry reads and writes your data. The selector shows the active connection.
Local SQLite is the default and works offline. You can
rename it. Foundry keeps one local database per data home.

1. In the selector, open **Add data source** and choose **Cloudflare D1 SQLite Database**.
   In **Manage data sources**, you can also click **Add data source** at the
   bottom of the list to expand the available types in place.
   Enter a name, Cloudflare account ID and API token with read and write access to the database.
   Once **Account ID** and **API Token** are both filled in, Foundry automatically
   fetches the database list 500 ms after you stop editing either field.
   Use **Refresh databases** next to the **Database ID** label to fetch it again.
   If the lookup fails, the list stays empty and a red warning icon appears
   beside the refresh button. Hover over the icon or focus it to see the message.
   Foundry sends no notification and makes no automatic retries.
2. Enter the **Database ID** manually at any time or open the dropdown with
   the arrow button or **↓** to select a database by name and ID. Use a dedicated
   empty database or a compatible database initialized by Foundry.
   **Test connection** checks access without initializing the database.
   **Add** runs the same check with the current values, initializes an empty
   database if needed and saves the connection only on success. Your current
   source stays active.
   If either operation fails, the notification shows the reason. Correct
   the form and try again.
3. Select a saved name to switch all windows and CLI operations on this
   Foundry server. Each source has its own providers and settings, including
   language and appearance. Switching leaves the data in both databases in place.
4. Select the gear to open **Manage data sources**. A circle with a slash
   marks the active source. Select another row's checkmark to switch sources.
   The database column shows `foundry.db` for Local SQLite or the last eight
   characters of the database ID for Cloudflare D1 SQLite Database. Hover over
   the ID or focus it with Tab to see the source type and full ID.
   Choose **Test connection** on any row to check access without switching sources.
   For Local SQLite this reads the existing database without creating or migrating it.
5. Choose **Edit** to rename Local SQLite or change any of the four fields
   for Cloudflare D1 SQLite Database. The saved API token is filled in and
   hidden until you select the eye button. You can type a database ID or
   select one from the list for the account. **Test connection** checks the
   local file or the current remote settings without saving edits.
   **Save** checks the remote connection again
   and initializes an empty target just as **Add** does. If the check fails
   or another connection already uses that database, the old connection stays in place.
   Edits keep the connection ID and list position. Changing the active
   connection's target or token reloads the workspace.
   No data moves between databases.
6. Switch away from a connection before choosing **Remove**. Confirm in the
   popover beside the row or press Escape to cancel. Removing a connection
   leaves the remote database intact.

Cloudflare D1 SQLite Database requires network access and receives queries directly from the Foundry server.
If the database is unreachable, retry or explicitly choose another source.
Other devices connected to that database see changes on their next read.
Both databases store provider API keys in plaintext. Anyone who can read
the database can read the keys. Foundry saves the connection's API token in plaintext
in the local `config.json`. Protect this file and only use trusted databases.

### Backup and restore

In **Advanced → Data**, choose **Create backup…** to download an encrypted
`.foundry` file. It contains all providers, including their custom models,
icons and API keys, plus all saved settings. Keep the password separately.
Foundry cannot recover it. Files are limited to 64 MiB.

Backup and restore hide passwords by default. Use the eye button in each
field to reveal or hide its value independently.

On the same or a new device, choose **Choose backup…**, enter the password
and select **Preview backup**. Check the counts and any providers that will
be removed. Nothing changes until you confirm. Restore replaces the entire
workspace, including settings that return to their defaults when absent
from the file. Switching sources or changing the selected connection's
account or database requires a new preview.

To move data, create a backup, switch sources, then check the destination shown in the restore dialog. Connections and the active selection stay on this device.

If the selected source already has data, Foundry saves a [recovery copy](../../packages/core/README.md#portable-backups)
before replacing it. The in-app notification names the `backups` folder.
Find the copy under `<FOUNDRY_HOME>/backups/` (by default, `~/.foundry/backups/`).
To undo the replacement, restore that copy with the same password you just used.

## Where to make changes

The [app entry point](src/app/index.tsx) composes the global providers,
window guard and routes. Use the `#app` imports in [package.json](package.json)
to access shared modules from features, for example `#app/data/settings`
and `#app/theme/use-theme`.

| Task | Files |
| --- | --- |
| Change the app shell or routes | [Shell](src/components/shell/), [routes](src/app/routes/index.tsx), [paths](src/app/routes/paths.ts) and [Web routes](../server/src/routes/web.ts) |
| Change an Agents page | [Agents](src/features/agents/), including [Providers](src/features/agents/providers/) |
| Change model selection | [Model selector](src/components/model-selector/), [shared provider query](src/app/data/provider-list.ts) and [Library settings](src/features/settings/panels/features/library/) |
| Change a Library page | [Library](src/features/library/), including [Sites](src/features/library/sites.tsx) |
| Change the sidebar header | [Navigation](src/components/shell/navigation/index.tsx) and [Settings button](src/components/shell/navigation/settings-button.tsx) |
| Change the settings dialog | [Dialog](src/features/settings/dialog/index.tsx) and [settings sidebar](src/features/settings/dialog/settings-sidebar.tsx) |
| Add a settings panel | Register the panel in its group in [panels/index.ts](src/features/settings/panels/index.ts). |
| Change a panel | [Appearance](src/features/settings/panels/workspace/appearance/index.tsx), [Notifications](src/features/settings/panels/workspace/notifications/index.tsx), [Keyboard shortcuts](src/features/settings/panels/workspace/keyboard-shortcuts/index.tsx), [Language & region](src/features/settings/panels/workspace/language-region/index.tsx), [Advanced](src/features/settings/panels/workspace/advanced/index.tsx) or [Library](src/features/settings/panels/features/library/index.tsx) |
| Translate the interface | [Language catalogs](src/app/i18n/locales/), [provider](src/app/i18n/language-provider.tsx), [locale hook](src/app/i18n/use-locale.ts) and [language matching](src/app/i18n/utils/match-language.ts) |
| Change fonts and previews | [Typography previews](src/features/settings/panels/workspace/appearance/typography/font-previews.tsx), [font families](src/lib/font-family.ts), [font settings](src/app/theme/use-fonts.ts) and [fonts](src/app/theme/fonts.css) |
| Change the layout of settings cards or rows | [Shared components](src/features/settings/shared/) |
| Trace a read or write | [Settings cache](src/app/data/settings.ts), [form mutations](src/features/settings/shared/use-save-setting.ts), [client setup](src/app/data/client.ts) and [live updates](src/app/data/live-updates.ts) |

Keep each panel's `index.tsx`, `index.browser.test.tsx` and private components
together under [panels](src/features/settings/panels/). Register the component
alongside its stable panel ID, label and icon.

Use `useTranslation()` from `react-i18next` for Foundry labels, including
custom component text and accessible names. Group keys by feature,
such as `t('settings.language.description')`. Add the key to
[English](src/app/i18n/locales/en.ts) and the other four catalogs. Use
`{{name}}` for a variable and pass its value to `t` in the options object.

The [language provider](src/app/i18n/language-provider.tsx) keeps
[i18next](src/app/i18n/i18next.ts) and the document’s `lang` attribute in sync.
Pass translated labels and options directly to shadcn/ui components.
Keep routes, setting values and user content independent of display text.

## Browser tests

For Vitest Browser Mode, install the Playwright Chromium headless shell
once. If you already have Chrome, set `FOUNDRY_BROWSER_CHANNEL=chrome` and
skip the installation.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --only-shell
pnpm test:browser
```

The [dialog tests](src/features/settings/dialog/index.browser.test.tsx)
cover the layout, translated navigation and deep links. The [panel tests](src/features/settings/panels/)
mount the app through the [shared test setup](src/features/settings/test-utils.tsx).
For a live server check, follow the [CLI walkthrough](../../README.md#try-the-cli-with-the-app-open).

## shadcn/ui

Web uses [preset `b1D0eCxc`](https://ui.shadcn.com/create?preset=b1D0eCxc)
with Base UI, Mira, Neutral and Hugeicons. The
[configuration](components.json) and [stylesheet](src/app/theme/shadcn.css) come
from `shadcn init --template vite --preset b1D0eCxc`. To inspect the preset
or add a component, run these commands from the repository root.

```sh
pnpm --filter @foundry/web exec shadcn info
pnpm --filter @foundry/web exec shadcn add card --dry-run
pnpm --filter @foundry/web exec shadcn add card
```

The [shell](src/components/shell/) adapts [sidebar-07](https://ui.shadcn.com/blocks/sidebar#sidebar-07)
to Foundry's navigation and Settings shortcut.
The [sidebar components](src/components/ui/sidebar.tsx) use a desktop-only
provider with per-window state. The shortcut comes from Foundry settings.
The [Providers page](src/features/agents/providers/index.tsx) uses shadcn/ui
for the toolbar, [provider rows](src/features/agents/providers/row/) and
[editor](src/features/agents/providers/dialog/). When the list is empty,
the page shows an icon and the **No providers yet** heading.
The editor uses the same dialog and fields for adding and editing a provider.

[SelectContent](src/components/ui/select.tsx) defaults to
`alignItemWithTrigger={false}` so menus open below the field and can flip
above it when space is limited. Preserve this default when regenerating Select.

Import [Button](src/components/ui/button.tsx) from `#components/ui/button`
and [cn](src/lib/utils.ts) from `#lib/utils`. Apply `className="shadcn"`
to a new surface to use the selected interface font, foreground, background
and border defaults. Tailwind Preflight
provides the document reset. Paragraphs inherit typography from their
parent. Both the preset colors and `dark:` utilities follow the Light, Dark
and System choices in [Appearance](#appearance).

The [theme provider](src/app/theme/theme-provider.tsx) and [useTheme](src/app/theme/use-theme.ts)
adapt [shadcn's Vite guide](https://ui.shadcn.com/docs/dark-mode/vite).
[Hono](../server/src/routes/web.ts) reads the saved theme from Core and sets
the color scheme in the HTML. The [entry document](index.html) applies the
`light` or `dark` class before the first paint. The provider keeps that
scheme while settings load. Standalone `vite preview` needs the built server
running on `11111` or the configured `FOUNDRY_PORT` to serve pages.
Foundry stores the preference in `workspace.appearance.default.color-theme`
so Web, Desktop and CLI share a single value.

The Web bundle includes the [shadcn license](public/licenses/shadcn.txt).
