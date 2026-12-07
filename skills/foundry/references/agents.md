# Agents

## Overview

Foundry composes saved instructions into external agent instruction files and
distributes library Skills into agent Skill directories. Instruction
orchestration has three layers:

1. **Instruction library**: reusable Markdown records under
   `<home>/.foundry/instructions`.
2. **Assignment**: an ordered list of instruction IDs stored per agent under
   `<home>/.foundry/agents`.
3. **Managed block**: the marked region Foundry writes into the agent's
   instruction file when the agent is enabled.

Assigning instructions changes Foundry state only. Enabling writes the block;
disabling removes the block; reapplying rewrites it. The instruction library
and all text outside Foundry's block remain independent.

Skill distribution is separate: assigning a Skill saves its name on the agent
record and creates or replaces a same-name directory symlink. It does not write
the agent instruction file and is independent of the Instructions apply switch.

Use this reference when the task is to inspect or change agent assignments,
write instruction files, or manage installed Skill links. Read
[Instructions](instructions.md) or [Skills](skills.md) when the artifact does
not exist yet.

## Supported agents

The agents and output paths are fixed:

| Agent ID | Name | Instruction file | Skills directory |
| --- | --- | --- | --- |
| `chatgpt` | ChatGPT | `~/.codex/AGENTS.md` | `~/.agents/skills` |
| `claude-code` | Claude Code | `~/.claude/CLAUDE.md` | `~/.claude/skills` |

`~` is the operating system user home directory. No command accepts an
arbitrary output path. Skill links live directly under the Skills directory;
the Foundry library remains at `<home>/.foundry/skills`.

## When to use

Use `foundry agents` when the user wants to:

- See which instructions each agent currently receives.
- Make one or more instructions active for ChatGPT or Claude Code.
- Change the order in which instructions are concatenated.
- Temporarily stop Foundry from writing to an agent file without losing the
  assignment.
- Repair the managed block after a manual or malformed edit.
- Open the external file for inspection.
- See which Skills are installed or assigned for an agent.
- Assign or unassign Skills individually or in batches.
- Bring an installed Skill into Foundry, delete an installed entry, or open a
  link origin.

Do not hand-edit instruction or Skill assignment JSON to achieve these
outcomes. Use the commands so the external files, links, and stored state stay
consistent.

## Inspect assignments

### Raw agent state

```bash
foundry agents list
```

Prints the fixed agents with `id`, `name`, `icon`, `instructionFile`,
`enabled`, and the ordered `instructionIds`.

### Resolved assignment view

```bash
foundry agents instructions list
foundry agents instructions list chatgpt
```

The optional agent ID filters the output to one agent. Each record resolves the
ordered IDs into names:

```json
[
  {
    "id": "chatgpt",
    "name": "ChatGPT",
    "instructionFile": "~/.codex/AGENTS.md",
    "enabled": false,
    "instructions": [
      { "id": "0a5fab1b-df3c-4721-8b0c-63ee87856292", "name": "Release checklist" },
      { "id": "d24f45f8-5be2-4f4c-8d3a-e1a7f0d6f1c2", "name": "Review rules" }
    ]
  }
]
```

The array order is the composition order. `name` is `null` when the assignment
references an instruction file that is missing; the record still appears so the
broken assignment is visible. Use `foundry instructions list` when the full
instruction content is needed.

## Assign and reorder

```bash
foundry agents instructions assign chatgpt --instructions <id1>,<id2>
```

`--instructions` replaces the entire ordered assignment for that agent. The
comma-separated order is the order the contents are concatenated.

- Adding an instruction: include all existing IDs plus the new ID in the
  desired position.
- Reordering: pass the same IDs in the new order.
- Removing one instruction: pass the remaining IDs.
- Clearing: pass an empty string.

```bash
foundry agents instructions assign chatgpt --instructions ""
```

Rules:

- The same instruction cannot appear twice in one agent.
- Unknown IDs fail with `UNKNOWN_INSTRUCTION`.
- Duplicate IDs fail with `DUPLICATE_INSTRUCTION`.
- Assigning while the agent is disabled does not write the external file.
- Assigning while the agent is enabled rewrites the managed block immediately.
- Clearing the final instruction also turns the agent off and removes the
  managed block.
- Deleting an instruction removes its ID from every agent assignment and
  rewrites enabled agents with the remaining instructions. Removing the last
  assignment turns that agent off and removes its managed block.

## Apply and remove

| Command | Effect |
| --- | --- |
| `foundry agents instructions enable <agent>` | Write the managed block and mark the agent enabled |
| `foundry agents instructions disable <agent>` | Remove Foundry's managed block and mark the agent disabled |
| `foundry agents instructions reapply <agent>` | Rewrite the block for an already enabled agent |

```bash
foundry agents instructions enable chatgpt
foundry agents instructions disable chatgpt
foundry agents instructions reapply chatgpt
```

Semantics:

- `enable` fails with `AGENT_HAS_NO_INSTRUCTIONS` when the assignment is empty.
- `disable` preserves the ordered assignment. Enabling again restores the same
  block.
- `reapply` fails with `AGENT_DISABLED` when the agent is off.
- `disable` removes complete managed blocks and malformed Foundry markers while
  preserving all other file content.
- Enabling an agent whose file does not exist creates the file with only the
  managed block. Disabling a missing file does not create it.
- Editing an instruction rewrites every enabled agent that uses it. Disabled
  agents and their external files remain unchanged.

## Open the file

```bash
foundry agents instructions open chatgpt
```

Opens the existing instruction file through the local operating system. Fails
with `OPEN_PATH_NOT_FOUND` when the file does not exist. Opening is a
read/inspection action; it does not rewrite the file.

## Common scenarios

### Apply the same instruction to both agents

```bash
foundry agents instructions assign chatgpt --instructions <id1>,<id2>
foundry agents instructions enable chatgpt

foundry agents instructions assign claude-code --instructions <id1>,<id2>
foundry agents instructions enable claude-code
```

Both files now contain the same instructions in the same order, each inside its
own Foundry managed block.

### Pause one agent without losing its order

```bash
foundry agents instructions disable claude-code
```

The Claude Code file loses only Foundry's block. Its stored assignment remains.
Resume later:

```bash
foundry agents instructions enable claude-code
```

### Move an instruction later in the composition

Read the current order, then reassign it explicitly:

```bash
foundry agents instructions assign chatgpt \
  --instructions <second-id>,<first-id>
```

If the agent is enabled, the file is rewritten immediately in the new order.

### Recover after editing inside the managed block

```bash
foundry agents instructions reapply chatgpt
```

Reapply regenerates the block from the current assignment. It does not recover
deleted text outside the block.

### Remove all instructions from one agent

```bash
foundry agents instructions assign chatgpt --instructions ""
```

This clears the assignment, turns the agent off, and removes the managed block.
The instruction records remain in the library and other agents are unchanged.

## Managed block

Foundry writes at most one block using these exact markers:

```md
<!-- foundry:instructions:start -->

...assigned instruction contents in order...

<!-- foundry:instructions:end -->
```

Enabling and reapplying overwrite the managed block. Disabling removes complete
blocks and malformed Foundry markers while preserving text outside them. A
single instruction's content is inserted as stored; Foundry does not rewrite
the Markdown body.

## Skill assignments

Foundry distributes library Skills by creating a directory symlink under each
selected agent's Skills directory. Both the Web UI and CLI support individual
and batch operations:

```bash
foundry agents skills list
foundry agents skills list chatgpt
foundry agents skills installed
foundry agents skills installed chatgpt
foundry agents skills open chatgpt --skill hello
foundry agents skills bring-in chatgpt --skill hello
foundry agents skills delete chatgpt --skill hello
foundry agents skills assign chatgpt --skill hello
foundry agents skills unassign chatgpt --skill hello
foundry agents skills batch bring-in chatgpt --all
foundry agents skills batch delete chatgpt --skills hello,other
foundry agents skills batch assign --skills hello,other --agents chatgpt,claude-code
foundry agents skills batch unassign --skills hello,other --agents chatgpt,claude-code
```

`list` returns an array of registered Skill agents with `id`, `name`, `icon`,
`directory`, and saved `skillNames`; the optional agent ID filters the array.
It shows persisted assignments even if a link was removed externally.
`installed` scans each agent's actual Skills directory and returns an array with
`id`, `name`, `icon`, `directory`, and `skills`; each installed skill contains
`directoryName`, metadata `name`, `description`, and `isManaged`. `isManaged`
is true only when the entry is a symbolic link that resolves directly to a
Skill directory inside the Foundry library. Ordinary directories and links
elsewhere remain unmanaged. Symbolic-link entries also contain `originPath`,
the direct link target; non-link entries omit it.
It is independent of saved assignments and ignores entries without valid
`SKILL.md` frontmatter. The optional agent ID filters the array.

`open` requires a symbolic-link installed entry and opens its direct target.
Ordinary files and folders return `SKILL_ORIGIN_NOT_FOUND`. Success prints
`{ "agentId", "directoryName", "path" }`.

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

`batch bring-in` and `batch delete` accept either a comma-separated `--skills`
list or `--all`. For bring-in, `--all` selects installed entries that can be
brought in; for delete, `--all` selects every installed entry. Both return
`{ "completed", "failed" }`; completed entries add `agentId` and the operation
`result`, while failed entries add `agentId`, `code`, and `message`. Later items
continue after a failure.

`batch assign` and `batch unassign` accept comma-separated `--skills` and
`--agents` lists and apply every skill-agent combination. They return the same
batch shape, with each completed `result` being the Skill's remaining saved
assignments. Unknown agents fail before any item runs; missing skills appear in
`failed` while other combinations continue.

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

Skill metadata edits, renames, and deletions synchronize or remove these links;
see [Agent links](skills.md#agent-links).

## Storage

Each agent has one JSON profile:

```text
<home>/.foundry/agents/<agent-id>.json
```

The profile keeps the stable agent ID at the top level and instruction state in
an `instructions` namespace:

```json
{
  "id": "chatgpt",
  "instructions": {
    "instructionIds": ["instruction-id-1", "instruction-id-2"],
    "enabled": true,
    "createdAt": 1795824000000,
    "updatedAt": 1795824000000
  }
}
```

The `skills` sibling namespace stores `skillNames` and its own timestamps.
Legacy hashed profile filenames migrate transactionally to `<agent-id>.json`.

Read it through `foundry agents list`, `foundry agents instructions list`, or
`foundry agents skills list`; use the CLI for writes. Timestamps are Unix
epoch milliseconds, not ISO strings.

## Errors

| Code | Meaning | Recovery |
| --- | --- | --- |
| `AGENT_NOT_FOUND` | The agent ID is not `chatgpt` or `claude-code` | Use a supported ID |
| `UNKNOWN_INSTRUCTION` | An assigned instruction ID has no stored record | Create the instruction or remove the ID |
| `DUPLICATE_INSTRUCTION` | The same ID appears twice in one assignment | Pass each ID once |
| `AGENT_HAS_NO_INSTRUCTIONS` | Tried to enable an empty assignment | Assign at least one instruction |
| `AGENT_DISABLED` | Tried to reapply while the agent is off | Enable the agent first |
| `OPEN_PATH_NOT_FOUND` | Tried to open a file that does not exist | Enable the agent or write the file outside Foundry first |
| `INVALID_AGENT_INPUT` | Malformed API/CLI input shape | Correct the argument |
| `SKILL_AGENT_NOT_FOUND` | The agent ID is not registered with Skills support | Use a supported Skills agent |
| `SKILL_NOT_FOUND` | The selected installed or library Skill does not exist | Check `agents skills installed` or `skills list` |
| `SKILL_ORIGIN_NOT_FOUND` | `open` requires a symbolic-link entry | Open only a link entry |
| `SKILL_ALREADY_MANAGED` | `bring-in` entry already resolves to Foundry | Use the Foundry copy or `assign` to repair the link |
| `SKILL_LINK_CONFLICT` | A destination blocks link creation or replacement | Resolve the conflicting entry first |
| `BATCH_SELECTION_INVALID` | Batch command received both or neither selector | Pass exactly one of `--skills` or `--all` |

Operation errors use Foundry's JSON error envelope and exit nonzero.

## Related

- [Instructions](instructions.md): create and list the Markdown records.
- [Skills](skills.md): create, edit, and delete Skill sources and their link side effects.
- [Settings](settings.md): application preferences and Skill installation.
- [Encrypted backups](backups.md): assignments are included; external files are not.
