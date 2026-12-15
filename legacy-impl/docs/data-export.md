# Data export and import

## Scope and entry points

Use `POST /api/data-export` to download an encrypted archive and
`POST /api/data-import` to restore it. The Web and CLI entry points have been
removed. Version-4 archives contain these entries.

```text
manifest.json
instructions/<id>.md
skills/<name>/SKILL.md
skills/<name>/...resources
agents/<agent-id>.json
```

Instruction and Skill Markdown, extra frontmatter, resource bytes, empty
folders, and Agent JSON files are preserved.
Skill resources are not subject to the editor's text-file size limit. Export
rejects symlinks, special files, and unsupported paths instead of silently
omitting them. Only the supported source trees are traversed. Providers,
transaction journals, locks, temporary files, external agent instruction files,
and Agent Skill links are excluded.

## File replacement

Import decrypts and extracts into a private temporary directory, verifies the
manifest and every entry, then validates instruction identities, Skill
frontmatter/directory names, registered Agent IDs, and assignment references.
All referenced instructions and Skills must exist in the backup.

After validation, one storage transaction replaces `instructions/`, `skills/`,
and `agents/`. Local entries absent from those backed-up trees are removed.
The redo journal retains the original file bytes until completion, including
binary resources. An interrupted tree replacement is rebuilt from the journal before
normal reads resume. POSIX directories use `0700` and files use `0600`.

Import does not proactively write or clean external Agent documents or links.
An existing Skill link may consequently read newly imported source contents or
become dangling when its source is removed. This follows the existing link
mechanism and does not trigger automatic cleanup.

## Agent confirmation

A successful API import returns `{ status: "imported", agentRevision }`.
Send `POST /api/data-import/agents` with `{ apply, agentRevision }` to confirm
how the server should handle agent assignments.

- `apply: false`: clear instruction assignments, enabled state, and Skill
  assignments in supported Agent records. Preserve valid record structures and
  explicit empty Skill namespaces so link discovery cannot restore old state.
  External documents and links remain untouched.
- `apply: true`: retain imported assignments and enabled states. Apply enabled
  instruction blocks, remove Foundry blocks for disabled/unassigned agents, and
  synchronize Skill links at the current machine's registered locations. Remove
  only links belonging to this Foundry library; preserve unrelated entries and
  reject occupied Skill destinations. Existing outside instruction text remains.

Without confirmation, the imported Agent records remain in place and external
files stay untouched. The server rejects confirmation if the saved records
have changed since import. The file replacement has already completed.

Apply preflights all Skill conflicts before journaling changes. Batched links
and instruction writes share the storage recovery journal; a durable Apply can
be replayed after interruption. Filesystem errors after durable commit may
require fixing permissions or a concurrent destination conflict before recovery
can complete. Apply errors are reported separately from successful file import.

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

## Transfer

Export accepts a passphrase and returns an octet-stream attachment. Import
requires an octet-stream body with the passphrase URI-encoded in
`x-foundry-passphrase`. Temporary plaintext files use private operating-system
directories. Cleanup failures do not undo a completed import.

The last successful import wins. The revision check applies only to the
subsequent Agent confirmation.

## Source map

- `packages/shared/src/data-export.ts`: version-4 manifest and legacy payload
- `src/features/data-export/`: source collection and encryption orchestration
- `src/features/data-import/`: validation, file replacement, Agent confirmation
- `src/lib/backup/`: ZIP, checksum, crypto, temporary cleanup
- `src/storage/store.ts`: tree replacement and batched external recovery journal
