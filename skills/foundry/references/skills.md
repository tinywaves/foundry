# Skills

Use this reference to create, edit, or delete a skill in the Foundry library.
This creates a new local skill; installing the bundled Foundry usage manual
into another agent uses [Settings](settings.md#install-this-skill).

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

The file is `<home>/.foundry/skill/hello/SKILL.md`:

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

The Web library can assign each Skill to individual agents. Assignment creates
a directory symlink in that registered agent's Skill directory; deselection
unlinks only entries pointing to the current source. The UI reads saved
`skills.skillNames` from each agent profile at
`~/.foundry/agents/<agent-id>.json`. Existing links are imported once for a
profile without Skill state. External link removal leaves the saved assignment
intact; assigning again or editing the Skill repairs a missing link. Available targets
come from the registry's Skills capability; the Instructions apply switch does
not control Skill availability.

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
- `SKILL_NAME_CONFLICT`: choose another name. Existing directories, including
  incomplete skill directories, are preserved.
- `SKILL_LINK_CONFLICT`: an unrelated entry occupies a registered agent
  destination. Preserve that entry and resolve the conflict before retrying.
- `SKILL_AGENT_NOT_FOUND`: the agent is not registered with Skills support.
- Missing required flags produce CLI argument errors.

`manual` is currently the only implemented creation source. Local and URL
import menu entries are UI placeholders. Creation does not distribute the Skill;
editing refreshes assigned agent links. Skill sources and assignments are
outside encrypted backup payloads and remain intact during backup import.

## Web UI

At `#/library/skills`, select **New skill → Create manually**, enter the same
metadata, and submit. Success opens `#/library/skills/<name>`. The page displays
the name, description, and `SKILL.md` body; a new skill shows an empty-content
state. The compact library uses a list without a header.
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
confirmation and refreshes the list. History, content editing, and supporting-file
management are not implemented yet.
