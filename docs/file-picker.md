# Native file picker

The Web UI asks Node to open the operating system's file picker. The picker
returns an absolute local path. A second, feature-specific request uses that
path to perform the actual operation. The picker does not read, upload, import,
copy, or persist selected files.

## Shared contract

`POST /api/file-picker` takes JSON:

```json
{
  "kind": "file-or-directory",
  "title": "Choose a skill",
  "extensions": ["skill", "zip"]
}
```

- `kind` is `file`, `directory`, or `file-or-directory`; selection is single-path.
  The combined mode opens one picker that accepts either type on macOS; other
  platforms currently return `FILE_PICKER_UNAVAILABLE` for that mode.
- `title` is optional, up to 200 characters without control characters.
- `extensions` is optional, with at most 20 alphanumeric extensions of 1–16
  characters without leading dots; directory selection ignores it. These are
  selection filters. The consuming feature must validate the selected source.

Success is `{ "path": "/absolute/local/path" }`. Cancel is HTTP 200 with
`{ "path": null }`; callers stop without sending the business request.
Paths refer to the server's computer, including when the browser is on another
computer. Feature handlers must validate and read paths again because files can
change or disappear between requests.

Only one picker may be open per server runtime. A second request returns
`FILE_PICKER_BUSY` (409). Other errors use the standard JSON error envelope:
`INVALID_FILE_PICKER_INPUT` (400), `FILE_PICKER_UNAVAILABLE` (503), or
`FILE_PICKER_FAILED` (500). Closing or failing a dialog releases the busy state.

## Reuse

Browser callers import `pickLocalPath` from `app/web/src/lib/file-picker.ts`.
Server composition mounts `src/features/file-picker/routes.ts` through
`src/server/api.ts`. `FilePickerService` owns validation, concurrency, and
result handling. Its native adapter accepts shared `FilePickerInput` and
returns `FilePickerResult`; tests inject a picker without opening system UI.

The native implementation uses AppKit `NSOpenPanel` through the system
`osascript` runtime on macOS, Windows Forms through PowerShell on Windows, and
Zenity (falling back to KDialog when Zenity is absent) on Linux. Arguments are
passed without a shell; user strings are data rather than executable scripts.
Linux needs one of those desktop dialog tools installed and a graphical session.

Skills is the first consumer: its local-import menu directly opens the combined
file-or-directory picker. Pick a path, then send `{ path }` to
`POST /api/skills/import/local`. Skills accepts one folder or `.skill` / `.zip` file. Its import handler owns
format validation, recursive resource reading, root-first and direct-child Skill
discovery for folders and archives, conflict detection, and journaled writes. Other
features can reuse the picker while keeping their own path and file rules.
