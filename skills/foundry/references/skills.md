# Skills

Use this reference to create a skill in the Foundry library from its metadata.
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

## Errors and scope

- `INVALID_SKILL_INPUT`: fix the name or description and retry.
- `SKILL_NAME_CONFLICT`: choose another name. Existing directories, including
  incomplete skill directories, are preserved.
- Missing required flags produce CLI argument errors.

`manual` is currently the only implemented creation source. Local and URL
import menu entries are UI placeholders. Creation does not assign or install
the skill into an agent. Skills are currently outside encrypted backup payloads.

## Web UI

At `#/library/skills`, select **New skill → Create manually**, enter the same
metadata, and submit. Success opens `#/library/skills/<name>`. The page displays
the name, description, and `SKILL.md` body; a new skill shows an empty-content
state. The library list can reopen an existing skill. History, content editing,
and supporting-file management are not implemented yet.
