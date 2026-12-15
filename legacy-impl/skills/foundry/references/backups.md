# Encrypted backups

## Overview

The backup API exports and restores encrypted `.foundry-backup` archives.
Import replaces the supported local files. The CLI has no backup commands.

Version-4 archives preserve raw Instruction Markdown,
complete Skill source directories, and Agent JSON configuration. Runtime locks,
journals, providers, and external Agent files/links are excluded.

| Data | Included in backup |
| --- | --- |
| Instructions, including Markdown content and timestamps | Yes |
| Agent instruction assignments, order, and enabled state | Yes |
| Skill source files, binary resources, empty folders, and assignments | Yes |
| External `~/.codex/AGENTS.md` and `~/.claude/CLAUDE.md` files | No |
| Provider records | No |

## Replacement and confirmation

Backups can move the instruction library, Skills, and agent assignments to
another installation.

External agent files and provider records require a separate, explicitly chosen
backup process.

Import validates the manifest, checksums, file paths, and references before
replacing local files. The server leaves external Agent documents and links
untouched during replacement.

A separate confirmation chooses whether to apply imported Agent configuration.
Declining clears saved assignments and preserves external documents and links.
Applying updates only Foundry-managed instruction blocks and links. A conflict
can prevent application after the file import has completed. Existing Skill
links may already point to newly restored sources.

Version-2 backups remain readable and preserve local Skill sources during file
replacement. The selected Agent action still runs afterward. Earlier formats
remain unsupported. Symbolic links in source trees are rejected on export.

## Failure modes

| Code | Meaning | Data changed? |
| --- | --- | --- |
| `INVALID_PASSPHRASE` | Wrong passphrase or corrupted encrypted content | No |
| `INVALID_BACKUP` | Invalid manifest, checksum, structure, records, or references | No |
| `IMPORT_FAILED` | Unexpected import/completion failure | Replacement may already have completed |
| `AGENT_APPLY_FAILED` | External Agent apply failed | Source data has already been imported; resolve file access or link conflicts |
| `IMPORT_CHANGED` | Saved Agent records changed before confirmation | This confirmation made no changes |

Successful export does not verify that the archive can be decrypted with a
different copy of the passphrase; store the passphrase securely.

## Related

- [Instructions](instructions.md): backed-up instruction records and deletion.
- [Agents](agents.md): assignment state and reapplying external files.
