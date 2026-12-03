# Encrypted backups

## Overview

Foundry can export its supported data to an encrypted `.foundry-backup` archive
and import such an archive as a complete replacement. Import is destructive and
does not merge records.

Version-3 archives preserve normalized settings, raw Instruction Markdown,
complete Skill source directories, and Agent JSON configuration. Runtime locks,
journals, providers, and external Agent files/links are excluded.

| Data | Included in backup |
| --- | --- |
| Normalized workspace settings | Yes |
| Instructions, including Markdown content and timestamps | Yes |
| Agent instruction assignments, order, and enabled state | Yes |
| Skill source files, binary resources, empty folders, and assignments | Yes |
| External `~/.codex/AGENTS.md` and `~/.claude/CLAUDE.md` files | No |
| Provider records | No |

## When to use

Use export/import when the user wants to:

- Move supported Foundry settings to another installation.
- Move the instruction library and agent assignments to another installation.
- Preserve settings before a risky change.
- Replace current settings, instructions, and assignments with a snapshot.

External agent files and provider records require a separate, explicitly chosen
backup process.

Import replaces supported local files first, without proactively modifying
external Agent files or links. The selected Agent action runs afterward:
default import clears saved Agent configuration; `--apply-agents` retains and
applies the imported configuration. Existing external files and links are
preserved by the default branch.

## Export

```bash
foundry settings export --output ./backup.foundry-backup
```

Behavior:

- Writes an encrypted archive with private file permissions (`0600` where
  supported).
- Omitting `--output` creates a timestamped filename in the working directory.
- The `.foundry-backup` extension is appended when absent.
- An existing destination fails with `OUTPUT_EXISTS` unless `--force` is used.
- The response contains the absolute destination:

  ```json
  { "filePath": "/home/alice/backup.foundry-backup" }
  ```

Overwrite only when the user explicitly intends to replace that file:

```bash
foundry settings export \
  --output ./backup.foundry-backup \
  --force
```

## Import

```bash
foundry settings import ./backup.foundry-backup
```

Import:

1. Reads and decrypts the archive.
2. Validates the manifest version, checksum, archive structure, settings,
   instruction records, agent profiles, and instruction references.
3. Normalizes workspace preferences with Foundry's regular enum defaults and
   omits unsupported fields.
4. Replaces settings, Instructions, Skill trees, and Agent JSON files.
5. Clears saved Agent instruction/Skill assignments and enabled state by default,
   preserving existing external Agent files and links. With `--apply-agents`,
   retains imported configuration and applies managed instruction blocks and
   Skill links to the current machine instead.
6. Returns `{ "status": "imported" }`.

There is no preview, merge, or partial apply. The last successful write wins.
Invalid or missing settings fields are normalized rather than rejected field by
field; invalid instruction or agent records are rejected instead. An unreadable
archive, wrong checksum, unsupported version, or wrong passphrase fails before
replacement.

### Verify after import

```bash
foundry settings get
foundry instructions list
foundry agents instructions list
```

Confirm the expected theme, language, time zone, and time format. If the import
was initiated from the Web UI, the page reloads without the hash route and the
normal root route opens Dashboard.

To retain and apply the backup's Agent configuration, select it explicitly:

```bash
foundry settings import ./backup.foundry-backup --apply-agents
```

The Web UI asks the same question after importing files. Choosing not to apply
(or closing that second dialog) clears saved Agent configuration and preserves
external documents and links. Apply updates only Foundry managed instruction
blocks and links; unrelated contents remain. Destination conflicts fail Apply
without undoing the completed file import. Existing Skill links may already
read replaced source files before Apply; importing does not clean those links.

Version-2 backups remain readable and preserve local Skill sources during file
replacement. The selected Agent action still runs afterward. Earlier formats
remain unsupported. Symbolic links in source trees are rejected on export.

## Common scenarios

### Back up current data before a migration

```bash
export FOUNDRY_PASSPHRASE="<secret>"
foundry settings export --output ./before-migration.foundry-backup
```

### Restore a known-good data snapshot

```bash
export FOUNDRY_PASSPHRASE="<secret>"
foundry settings import ./before-migration.foundry-backup
foundry settings get
```

Only run the import after confirming that replacing current data is the user's
intent.

### Export without overwriting an existing file

Use a new filename, or add `--force` only after confirming the destination is
disposable. Without `--force`, the command fails instead of silently replacing
the archive.

## Failure modes

| Code | Meaning | Data changed? |
| --- | --- | --- |
| `PASSPHRASE_REQUIRED` | No passphrase supplied | No |
| `INVALID_PASSPHRASE` | Wrong passphrase or corrupted encrypted content | No |
| `INVALID_BACKUP` | Invalid manifest, checksum, structure, records, or references | No |
| `OUTPUT_EXISTS` | Export destination exists and `--force` was not supplied | No |
| `IMPORT_FAILED` | Unexpected import/completion failure | Replacement may already have completed |
| `AGENT_APPLY_FAILED` | External Agent apply failed | Source data has already been imported; resolve file access or link conflicts |
| `IMPORT_CHANGED` | Saved Agent records changed before confirmation | This confirmation made no changes |
| `IO_ERROR` | Export encryption or filesystem read/write failure | No verified replacement |

Successful export does not verify that the archive can be decrypted with a
different copy of the passphrase; store the passphrase securely.

## Related

- [Settings](settings.md): the CLI-visible preference keys.
- [Instructions](instructions.md): backed-up instruction records and deletion.
- [Agents](agents.md): assignment state and reapplying external files.
