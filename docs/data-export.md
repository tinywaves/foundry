# Data export and import

## Scope and entry points

Settings > Advanced hosts Export and Import. The API uses `POST /api/data-export`
and `POST /api/data-import`; the CLI uses `foundry settings export` and
`foundry settings import <file>`. Both compose the same feature services.

Version-4 backups contain the supported local files:

```text
manifest.json
settings.json
instructions/<id>.md
skills/<name>/SKILL.md
skills/<name>/...resources
agents/<agent-id>.json
```

Instruction and Skill Markdown, extra frontmatter, resource bytes, empty
folders, and Agent JSON files are preserved. Settings use `normalizeSettings`.
Skill resources are not subject to the editor's text-file size limit. Export
rejects symlinks, special files, and unsupported paths instead of silently
omitting them. Only the supported source trees are traversed. Providers,
transaction journals, locks, temporary files, external agent instruction files,
and Agent Skill links are excluded.

## File replacement

Import decrypts and extracts into a private temporary directory, verifies the
manifest and every entry, then validates instruction identities, Skill
frontmatter/directory names, registered Agent IDs, and assignment references.
All referenced instructions and Skills must exist in the backup. Settings are
normalized with the same defaults used by runtime reads.

After validation, one storage transaction replaces `instructions/`, `skills/`,
`agents/`, and settings. Local entries absent from those backed-up trees are
removed. Source files use their original bytes; settings are normalized. The
redo journal owns the replacement bytes until completion, including binary
resources. An interrupted tree replacement is rebuilt from the journal before
normal reads resume. POSIX directories use `0700` and files use `0600`.

Import does not proactively write or clean external Agent documents or links.
An existing Skill link may consequently read newly imported source contents or
become dangling when its source is removed. This follows the existing link
mechanism and does not trigger automatic cleanup.

## Agent confirmation

A successful API import returns `{ status: "imported", agentRevision }`.
The Web dialog then asks whether to apply imported Agent configuration. It sends
`POST /api/data-import/agents` with `{ apply, agentRevision }`:

- `apply: false`: clear instruction assignments, enabled state, and Skill
  assignments in supported Agent records. Preserve valid record structures and
  explicit empty Skill namespaces so link discovery cannot restore old state.
  External documents and links remain untouched.
- `apply: true`: retain imported assignments and enabled states. Apply enabled
  instruction blocks, remove Foundry blocks for disabled/unassigned agents, and
  synchronize Skill links at the current machine's registered locations. Remove
  only links belonging to this Foundry library; preserve unrelated entries and
  reject occupied Skill destinations. Existing outside instruction text remains.

Closing the second dialog follows the false branch. A page interruption before
that request leaves imported Agent records in place without applying external
changes. There is no automatic external application on startup. A revision
check rejects a confirmation if the saved Agent records have changed, preventing
an older dialog from clearing or applying newer configuration. This is not a
staged import session or a transfer lock; file replacement is already complete.

Apply preflights all Skill conflicts before journaling changes. Batched links
and instruction writes share the storage recovery journal; a durable Apply can
be replayed after interruption. Filesystem errors after durable commit may
require fixing permissions or a concurrent destination conflict before recovery
can complete. Apply errors are reported separately from successful file import.

The CLI defaults to the false branch. `foundry settings import <file>
--apply-agents` explicitly selects the true branch. Both return
`{ "status": "imported" }` when replacement and the selected action succeed.

## Archive and compatibility

The `.foundry-backup` AES-256-GCM envelope and scrypt derivation remain unchanged.
The decrypted ZIP manifest uses format `foundry.data`, archive version `4`, app
version, creation time, `files` (path, byte length, SHA-256), and `directories`.
Actual archive entries must exactly match the manifest, including empty folders.
Paths are restricted to supported roots and local relative paths. Symlink ZIP
entries, duplicates, misplaced entries, invalid references, and checksum
mismatches reject the backup before replacement. There is no app-version gate
or application file-size cap; memory and disk availability bound operations.

Legacy `foundry.data` version-2 archives containing `data/foundry.json` remain
readable. Their replacement preserves local Skills and assignments as before;
Agent confirmation still applies afterward. Version-1, `foundry.snapshot`, and
SQLite archives remain unsupported. The archive version is independent of the
JSON storage format version.

## Transfer and refresh

Web export posts a passphrase and downloads an octet-stream attachment. Web
import uploads an octet-stream with the passphrase URI-encoded in
`x-foundry-passphrase`. CLI operations accept `--passphrase` or
`FOUNDRY_PASSPHRASE`; export uses `--output` and requires `--force` to overwrite
an existing destination. Temporary plaintext files use private operating-system
temporary directories and are removed in `finally`; cleanup failures do not
turn a committed replacement into a failed import.

After the second choice completes, the Web client navigates without its hash
route and starts with fresh query state at Dashboard. Settings notifications
continue through the existing realtime path. Independent imports remain last
successful write wins; the revision check concerns only subsequent Agent
confirmation.

## Source map

- `packages/shared/src/data-export.ts`: version-4 manifest and legacy payload
- `src/features/data-export/`: source collection and encryption orchestration
- `src/features/data-import/`: validation, file replacement, Agent confirmation
- `src/lib/backup/`: ZIP, checksum, crypto, temporary cleanup
- `src/storage/store.ts`: tree replacement and batched external recovery journal
- `app/web/src/features/data-import/`: import and Agent-choice dialog
- `src/cli/commands/backups.ts`: CLI transfer and `--apply-agents`
