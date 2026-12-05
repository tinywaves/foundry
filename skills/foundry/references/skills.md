# Skills

Use this reference to list, read, create, edit, delete, or assign a local Skill.
Installing the bundled Foundry usage manual
into another agent uses [Settings](settings.md#install-this-skill).

## List and read

```bash
foundry skills list
foundry skills get hello
```

`list` returns a JSON array of `{ name, description }` summaries, or `[]` for
an empty library. `get` returns one complete Skill with `name`, `description`,
`content`, and nested `files`. Each file has a full skill-relative `path` and
`content`; each folder has `path` and `children`. File content is the complete
source text, including YAML frontmatter in `SKILL.md`. The top-level `content`
contains only the Markdown body. Edit the file entry to save source changes.

## Save file changes

Prefer stdin for agent workflows: read the detail into memory, change its
`files`, and submit the JSON through `--file -`. Foundry reads this input in
memory and does not create an intermediate JSON file. For example, update only
the primary file while retaining every other entry:

```bash
node <<'JS'
const { execFileSync } = require('node:child_process');
const skill = JSON.parse(execFileSync('foundry', ['skills', 'get', 'hello'], { encoding: 'utf8' }));
skill.files.find((file) => file.path === 'SKILL.md').content += '\n# Updated\n';
const saved = execFileSync('foundry', ['skills', 'save', 'hello', '--file', '-'], {
  input: JSON.stringify({ files: skill.files }),
  encoding: 'utf8',
});
process.stdout.write(saved);
JS
```

`--file` is required. An existing JSON file path is also supported, resolved
from the current working directory. That file belongs to the caller: Foundry
neither creates it nor deletes it. Avoid intermediate files in the user's
project or home directory when stdin can carry the input.

Input is `{ "files": [...] }`, or the complete `get` output. Only `files` is
applied; top-level `name`, `description`, and `content` are ignored. Use `edit`
to rename the Skill. Other metadata can be changed in `SKILL.md`. Example file tree:

```json
{
  "files": [
    { "path": "SKILL.md", "content": "---\nname: hello\ndescription: Use when greeting users.\n---\n# Hello\n" },
    {
      "path": "scripts",
      "children": [
        { "path": "scripts/hello.js", "content": "console.log('hello');\n" }
      ]
    },
    { "path": "references", "children": [] }
  ]
}
```

Saving replaces the complete editable tree: new paths are created, included
text is replaced, and omitted entries are deleted. Include every entry you
want to retain. An empty folder uses `children: []`. `SKILL.md` is required;
its `content` replaces the complete file verbatim, including frontmatter.
Frontmatter must contain a valid name matching the directory and a valid
description. Invalid metadata rejects the entire save. Binary or
oversized existing files are returned with `content: null`; retain that entry
unchanged to preserve it, or omit it to delete it. Null cannot create a file.
Child symlinks are hidden from the tree, preserved, and never followed.

Paths use `/` and must be relative to the Skill. Text is limited to 2 MiB per
file and 16 MiB total; the tree supports at most 5,000 entries and 32 folder
levels. The same validation and storage transaction as the Web Save action
apply. Validation failures leave existing files intact. Success prints the
saved complete Skill. Assigned agents see saved contents through their links.

## Create manually

```bash
foundry skills create manual \
  --name hello \
  --description "Use when greeting users."
```

Both options are required:

- `name`: 1–64 Unicode letters or digits, lowercase where applicable, with
  single hyphens between words. Leading, trailing, and consecutive hyphens are
  invalid. Names are normalized with NFKC before validation and storage, and
  must be unique in the Foundry skill library. These rules follow the
  [Agent Skills reference validator](https://github.com/agentskills/agentskills/blob/main/skills-ref/src/skills_ref/validator.py).
- `description`: 1–1024 characters describing when an agent should use the
  skill. Leading and trailing whitespace is removed from both fields.

Success prints JSON:

```json
{"name":"hello","description":"Use when greeting users.","content":""}
```

The file is `<home>/.foundry/skills/hello/SKILL.md`:

```markdown
---
name: hello
description: Use when greeting users.
---
```

Each skill has its own directory. YAML frontmatter holds the metadata, and the
Markdown body starts empty. The name matches the directory. Writes use Foundry
storage transactions and interrupted writes are recovered. POSIX directories
and files use `0700` and `0600` permissions.

## Import from a local path

```bash
foundry skills create local ./my-skill
foundry skills create local ./skills-collection
foundry skills create local ./collection.zip
foundry skills create local ./example.skill
```

Pass one source path, absolute or relative to the current directory. The CLI
reads it directly without opening a picker or starting the Web server. The
same service and validation as Web import apply:

- A folder or archive with root `SKILL.md` is one Skill, including its complete
  resource tree. Root entry presence takes priority even if its metadata is invalid.
- Without root `SKILL.md`, only immediate child folders are candidates; each must
  have its own root `SKILL.md`. Root files are ignored; grandchildren are never
  discovered as separate Skills.
- Metadata `name` determines the destination under `~/.foundry/skills`.
  Existing destinations are never overwritten. Standalone `.md` files are rejected.
- In collection mode, invalid, unreadable, or conflicting candidates are skipped;
  other candidates continue. The CLI does not search deeper for Skills.

Success prints `{ "imported": [...], "skipped": [...] }`. Imported items are
Skills with `name`, `description`, and Markdown `content`; skipped items have
`source`, `code`, and `message`. Partial or all-skipped collection results exit
with code 0; callers must inspect both arrays. An invalid single source or
unreadable/corrupt archive prints the JSON error envelope on stderr and exits
with code 1. Original files, resources, extra metadata, and empty directories
are preserved. Import does not assign Skills to agents.

## Import from a URL

```bash
foundry skills create url https://example.com/example.skill
foundry skills create url https://example.com/collection.zip
foundry skills create url https://example.com/SKILL.md
```

Pass a direct HTTP or HTTPS file URL without embedded credentials. Foundry
follows up to five redirects and downloads the file itself; no Web server is
needed. The final URL filename or download response's `Content-Disposition`
filename must be `.skill`, `.zip`, or exactly `SKILL.md`. Query parameters are
allowed. Use a raw file link rather than a GitHub file preview or directory
page; for folders, supply a ZIP download URL.

Archives follow the local import rules above, including collection discovery,
skipped candidates, conflicts, and JSON results. A standalone `SKILL.md` creates
one Skill using its YAML `name` and `description`; the directory name comes from
`name`, and all original file bytes and extra metadata are preserved. Only that
file is downloaded, so use an archive when the Skill needs sibling resources.
Existing names are never overwritten and import does not assign agents.

Downloads have a 30-second timeout and a 32 MiB limit; expanded archives also
have the local import limits. Standalone `SKILL.md` is limited to 2 MiB. Invalid
URLs, HTML pages, unsupported filenames, download errors, invalid metadata,
and single-Skill conflicts fail with a JSON error on stderr and exit code 1.
Fix the link or download the source and use local import after a network error.

## Edit metadata

```bash
foundry skills edit hello --name hello-again --description "Use when greeting returning users."
```

Both metadata options are required and follow the creation rules. The positional
argument is the existing name. Keeping the same name changes only the metadata.
Changing it moves the entire source directory and updates frontmatter. Existing
Markdown body, extra frontmatter fields, scripts, references, and other files
are preserved. An occupied destination, including an incomplete directory or
dangling symlink, is a conflict. Success prints the updated Skill as JSON.

## Delete

```bash
foundry skills delete hello-again
```

This permanently deletes the source directory and all of its files, and prints
the deleted Skill as JSON. Confirm the user's intent before invoking deletion
if they have not already explicitly requested it. The Web UI asks for a second
confirmation. `SKILL_NOT_FOUND` means the source no longer exists.

## External symbolic links

Both the Web library and CLI can assign each Skill to individual agents:

```bash
foundry agents skills list
foundry agents skills list chatgpt
foundry agents skills installed
foundry agents skills installed chatgpt
foundry agents skills bring-in chatgpt --skill hello
foundry agents skills delete chatgpt --skill hello
foundry agents skills assign chatgpt --skill hello
foundry agents skills unassign chatgpt --skill hello
```

`list` returns an array of registered Skill agents with `id`, `name`, `icon`,
`directory`, and saved `skillNames`; the optional agent ID filters the array.
It shows persisted assignments even if a link was removed externally.
`installed` scans each agent's actual Skills directory and returns an array with
`id`, `name`, `icon`, `directory`, and `skills`; each installed skill contains
`directoryName`, metadata `name`, `description`, and `isManaged`. `isManaged`
is true when the entry resolves to the same directory as the Foundry library
Skill with that directory name. Symbolic-link entries also contain `originPath`,
the direct link target; non-link entries omit it.
It is independent of saved assignments and ignores entries without valid
`SKILL.md` frontmatter. The optional agent ID filters the array.

`bring-in` treats one installed directory name as the Skill name. If Foundry
does not already have that name, it copies the resolved origin into the Foundry
library; a symbolic-link origin is copied without modifying the origin itself.
If Foundry already has the name, the Foundry version wins and the agent version
is not copied. It then saves the assignment for the selected agent only,
replaces that agent's same-name entry with a symlink to the Foundry library, and
prints the complete Foundry Skill. Other agents and entries stay unchanged.
An entry already managed by Foundry returns `SKILL_ALREADY_MANAGED`; metadata
whose name does not match the directory is rejected.

`delete` removes one installed entry from the selected agent's Skills directory.
A symbolic link is unlinked without deleting its target; an ordinary file or
folder is deleted with all contents. Only a link that resolves to the same-name
Foundry library Skill clears that agent's saved assignment. Other links and
ordinary entries leave saved state unchanged. Other entries, agents, and Foundry
library sources stay unchanged.
It prints `{ "agentId", "directoryName", "kind" }`, where `kind` is `link`,
`file`, or `directory`.

`assign` requires an existing library Skill. It adds its name once to the
selected agent record and creates a directory symlink at
`<agent-skill-directory>/<skill-name>`. An existing entry at that exact name
is replaced, including files, directories, stale links, and dangling links.
Other names and agents stay unchanged. Link replacement never deletes a
symlink's target directory.

`unassign` removes the name from the selected saved record and unlinks any
same-name symbolic link, regardless of its target. Missing links, saved names,
and library sources succeed; ordinary files and directories remain intact.
Repeated assign/unassign is safe. Both print `{ "name": "hello", "agentIds": [...] }`
describing that Skill's remaining saved assignments. These writes operate on
saved JSON directly rather than importing other external links.

The UI reads saved `skills.skillNames` from each agent profile at
`~/.foundry/agents/<agent-id>.json`. Reading assignments imports existing matching
links once for a profile without Skill state. External link removal leaves a
saved assignment intact; assigning again repairs or replaces its named entry.
Targets come from the registry's Skills capability. Skill assignment takes
effect immediately and is independent of the Instructions apply switch.

Each edit creates or refreshes directory symlinks only for saved assigned
agents. This includes edits to description only and missing links for those
agents. Unassigned agents stay unassigned. Creation alone does not distribute
the Skill.

Renaming updates saved assignments, moves the source folder, establishes links
under the new name, and
explicitly unlinks the old names if they still point to the previous source.
Deleting removes saved assignments and explicitly unlinks matching entries in
registered locations.
Relative links and dangling links to the expected source are recognized.
Unrelated entries at a new destination cause `SKILL_LINK_CONFLICT` before the
source mutation commits. Unrelated old entries and user-replaced links survive
rename and deletion. Links elsewhere or under aliases are outside this scope.

Refresh creates a temporary symlink beside the destination and atomically
renames it over the existing matching link. This avoids the missing-link window
of unlink-then-link. The assignment record, source mutation, and synchronization
intent share the
redo journal; interrupted work resumes on the next storage operation or startup.
Agent discovery/reload remains separate from filesystem updates. See the
[symlink research](https://github.com/tinywaves/foundry/blob/main/docs/research/skill-symlink-lifecycle.md)
for filesystem behavior and official agent references.

## Errors and scope

- `INVALID_SKILL_INPUT`: fix the name or description and retry.
- `SKILL_NAME_CONFLICT`: the destination already exists. Create/edit flows require
  another name; import leaves the existing directory, including an incomplete
  skill directory, untouched.
- `SKILL_LINK_CONFLICT`: a destination blocks metadata synchronization or rename,
  or an agent directory aliases the library source itself. Resolve that conflict
  before retrying. Explicit assign replaces normal same-name agent entries.
- `SKILL_AGENT_NOT_FOUND`: the agent is not registered with Skills support.
- Missing required flags produce CLI argument errors.
- `skills save` rejects malformed JSON and invalid file trees with the same
  validation errors as the Web. Filesystem read failures such as `ENOENT`
  indicate an invalid `--file` path. Operation errors use the JSON error
  envelope on stderr and exit with code 1.

CLI creation supports `manual`, `local`, and `url`. The Web UI supports the
same creation sources. Creation does not distribute the Skill;
editing refreshes assigned agent links. Skill sources and assignments are
included in version-4 encrypted backups with complete source files and resources.
Import replaces source files first; Agent configuration is applied only by the
subsequent Web choice or CLI `--apply-agents`. Declining clears saved assignments
and preserves external links. See [Backups](backups.md).

## Web UI

Use **New skill → Import from local** to open
a native picker on the computer running Foundry. Select
one folder or one `.skill` / `.zip` archive. Standalone Markdown files and
multiple selection are not supported.

- A selected folder with root `SKILL.md` is one Skill, including its entire
  resource tree. Without root `SKILL.md`, only its immediate child folders are
  checked as candidates; each needs its own root `SKILL.md`. Invalid, unreadable,
  or conflicting candidates are skipped. Root files are ignored and discovery
  never descends to grandchildren.
- An archive with root `SKILL.md` is one Skill. Its frontmatter `name` determines
  the destination directory, independent of the archive filename.
- An archive without root `SKILL.md` checks each immediate child folder as a
  separate candidate. Each must contain its own root `SKILL.md`. Invalid or
  conflicting candidates are skipped and processing continues. Discovery never
  descends to grandchildren; root files are ignored in this mode.

Each accepted candidate is copied into `<home>/.foundry/skills/<name>`, using the
same name/description rules as manual creation. Original Markdown, extra
metadata, binary resources, and empty directories are preserved. Node reads
the source directly; file contents never pass through the browser.

Import validates each candidate before writing it. Invalid UTF-8/frontmatter,
unsafe or duplicate paths, and symbolic links are rejected. Archive corruption,
unsafe archive paths, or archive-wide limits abort the request before any import.
Source-wide entry and byte limits are checked before any import, including
folder collections. Sources support at most 5,000 entries and 32 MiB of file contents;
Skill paths support 32 levels and `SKILL.md` is limited to 2 MiB. An occupied
destination is never overwritten. Each accepted Skill uses its own recovery
transaction; rejected candidates do not undo other successful imports. Import
does not assign Skills to agents.

`POST /api/skills/import/local` accepts JSON `{ "path": "/absolute/source/path" }`.
It returns `{ imported: Skill[], skipped: [{ source, code, message }] }` with
HTTP 201 when any Skill was imported, or HTTP 200 when every candidate was
skipped. A source with no child folder candidates is invalid. Missing/unreadable sources use
`SKILL_IMPORT_READ_FAILED` (400). Single-Skill validation errors use specific
`SKILL_IMPORT_*` codes (400), total-size errors use `SKILL_IMPORT_TOO_LARGE`
(413), `SKILL.md` over 2 MiB uses `SKILL_IMPORT_SKILL_MD_TOO_LARGE` (413), and
occupied names use `SKILL_NAME_CONFLICT` (409). In collection mode,
candidate validation, read, and conflict errors appear in `skipped` instead.

The Web UI shows imported/skipped counts and skipped folder names. One successful
Skill with no skipped items opens its detail page; collections and partial
results stay in the refreshed library list. Cancelling the picker sends no
business request.

Use **New skill → Import from URL** to enter a direct file URL. The backend
performs the download. URL validation disables submission until an HTTP(S) URL
without embedded credentials is entered. The dialog prevents duplicate submits
and closure during download; errors retain the input for retry. Import uses the
same result notifications and navigation as local import.

`POST /api/skills/import/url` accepts JSON `{ "url": "https://example.com/SKILL.md" }`
and returns the same result and statuses as local import. URL-specific failures
use HTTP 400: `SKILL_IMPORT_INVALID_URL`, `SKILL_IMPORT_UNSUPPORTED_URL_FILE`,
`SKILL_IMPORT_DOWNLOAD_FAILED`, and `SKILL_IMPORT_DOWNLOAD_TIMEOUT`.
Download and expanded-content size failures use the existing 413 codes.
Downloads are bounded in memory and do not leave temporary files.

At `#/library/skills`, select **New skill → Create manually**, enter the same
metadata, and submit. Success opens `#/library/skills/<name>`. The detail page
has file navigation on the left and a Monaco source editor on the right,
including for an empty `SKILL.md` body. Save with the toolbar button or Cmd/Ctrl+S.
`GET /api/skills/:name` returns metadata and the complete nested `files` tree.
Files contain `path` and `content`; folders contain `path` and `children`.
All editable files contain their full source text, including `SKILL.md` YAML
frontmatter, comments, and whitespace. Save writes that text verbatim after
validating metadata; use Overview to rename the Skill. Binary and large
files use `content: null` and remain unchanged unless deleted from the draft.
File additions, edits, and deletions stay local until Save sends `{ files }` to
`PUT /api/skills/:name`. One transaction applies the complete tree. Existing agent
links see the saved files without redistribution. Switching files preserves all
unsaved edits; leaving the Skill prompts before discarding the whole draft.
Overview opens the shared metadata edit dialog; save the file draft first.
On desktop, the blank tree area and folder menus offer new files and folders.
Creation inserts an inline name field at the target directory: Enter or blur
confirms, Escape cancels, and blurring an empty field cancels. Duplicate and invalid
names show inline errors; creation stays in the file draft.
File menus offer only Delete, except required `SKILL.md`, which cannot be deleted.
Delete opens a confirmation popover below the selected tree row; confirming
removes the entry from the draft, and Save applies the deletion to disk.
On mobile, Files opens a drawer with always-visible action buttons and a full-width
New menu. The drawer stays open while entering a name and closes after creating
a file so it can be edited. New and deleted
entries are draft changes until Save. The compact library uses a list without a header.
Each row displays its name and muted description in that order on one
line; descriptions truncate to the available width. On desktop, hovering or
focusing a row reveals an actions button with Edit and Delete, reducing the space
available to the text. No button space is reserved otherwise. Mobile and
non-hover devices always show the button. An open menu keeps the button visible.
Desktop rows also always show an agent icon toggle group before the actions
button. Toggle an agent to assign or unassign the Skill immediately. The Assign
menu action opens the same toggle group in a dialog on desktop and mobile.
Right-click opens the same actions. Edit reuses the creation dialog with
prefilled metadata and stays on the list after saving; Delete requires
confirmation and refreshes the list. File history is not implemented yet. The shared editor recognizes registered Monaco languages
from file paths so future file entries can reuse the same editor.
