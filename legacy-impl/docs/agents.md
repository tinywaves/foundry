# Agent orchestration

## Scope

The Instructions Web page composes saved instructions into external agent
instruction files. The feature is available in the Web UI, local API, and
`foundry agents` CLI command group.

Agents are registered through fixed adapters. The current registrations are:

| ID | Name | Instruction file | Icon |
| --- | --- | --- | --- |
| `chatgpt` | ChatGPT | `~/.codex/AGENTS.md` | OpenAI |
| `claude-code` | Claude Code | `~/.claude/CLAUDE.md` | Claude Code |

`~` is the operating system user home directory. The API never accepts an
arbitrary output path.

## Web page

At `#/library/instructions`, desktop layouts show the saved instruction list on
the left and the two agent cards on the right. Narrow layouts stack the two
regions. The instruction list shows each saved name and supports dragging into
an agent.

An agent card shows its icon, name, fixed file path, apply switch, and Reapply
action. The file path opens that existing file through the local operating
system. Dragging from the instruction list adds an instruction to the end of the
agent's ordered assignment and ignores duplicates within that agent. Assigned
rows can be removed individually or reordered by drag; the visible number is
the order used when composing the file.

Assigning instructions only changes Foundry state. The external file is not
modified while the switch is off. With the switch on, adding, removing, or
reordering instructions rewrites the managed block immediately. Turning the
switch off removes the managed block. Removing the final assigned instruction
also turns the switch off and removes the block. Reapply is available only while
the switch is on and rewrites the current block to recover from manual or
malformed edits.

Editing an instruction updates the stored instruction and immediately rewrites
the managed block for every enabled agent that uses it. Disabled agents remain
unchanged. Reapply is still available to repair manual or malformed changes to
a managed block.

Deleting an instruction removes its ID from every agent assignment. Enabled
agents are rewritten immediately with their remaining instructions; when the
deleted instruction was the last assignment, the agent is disabled and its
managed block is removed. Deleting an instruction never requires clearing agent
assignments first.

## API

`packages/shared/src/agents.ts` defines the shared response and input contracts.

| Method and path | Result |
| --- | --- |
| `GET /api/agents` | Ordered registered-agent array with capabilities, enabled state and instruction IDs |
| `PUT /api/agents/:id/instructions` | Replace the ordered assignment; body `{ "instructionIds": string[] }` |
| `PUT /api/agents/:id/enabled` | Apply or remove the block; body `{ "enabled": boolean }` |
| `POST /api/agents/:id/reapply` | Rewrite the block for an enabled agent |
| `GET /api/agents/:id/skills` | List installed agent skills with `isManaged` and optional `originPath` |
| `GET /api/agents/:id/skills/:directoryName` | Read an installed skill's metadata, body, and complete file tree without changing it |
| `POST /api/agents/:id/skills/:directoryName/bring-in` | Copy an installed skill into Foundry if needed and replace the agent entry with a Foundry symlink |
| `DELETE /api/agents/:id/skills/:directoryName` | Unlink a symbolic-link entry or delete an ordinary file or folder, then clear the agent's saved assignment |

Instruction files open through the shared `POST /api/open-path` endpoint. It
accepts `{ "path": string }`, validates the target against Foundry-owned paths
and installed Skill link targets, and asks the server host to open it.

Errors use the standard Foundry JSON envelope. Relevant codes are
`AGENT_NOT_FOUND` (`404`), `OPEN_PATH_NOT_FOUND` (`404`),
`OPEN_PATH_NOT_ALLOWED` (`403`), `INVALID_OPEN_PATH` (`400`),
`AGENT_HAS_NO_INSTRUCTIONS` (`400`), `UNKNOWN_INSTRUCTION` (`400`),
`DUPLICATE_INSTRUCTION` (`400`), and `AGENT_DISABLED` (`409`).

## CLI

The CLI maps directly to the API operations:

```bash
foundry agents list
foundry agents instructions list [agent]
foundry agents instructions assign chatgpt --instructions <id1>,<id2>
foundry agents instructions enable chatgpt
foundry agents instructions disable chatgpt
foundry agents instructions reapply chatgpt
foundry agents instructions open chatgpt
```

`agents list` reports registered agents, their capabilities and raw assignment state.
`agents instructions list` optionally filters to one agent and resolves the
ordered assignment into `{ id, name }` entries; `name` is `null` if the
referenced instruction file is missing.

`agents instructions assign` replaces the ordered assignment for one agent; the
comma-separated order is the composition order. Passing an empty string clears
the assignment. Duplicate or unknown instruction IDs are rejected. Assigning
does not write the external file while the agent is disabled.
`agents instructions enable` writes the block and fails when the assignment is
empty; `disable` removes only Foundry's managed block; `reapply` rewrites the
block for an enabled agent. `open` opens an existing instruction file through
the operating system.

## Adding an agent

Add one TypeScript file under `src/agents/adapters/`, export an `AgentAdapter`,
and import it into the `agentAdapters` array in `src/agents/adapters/index.ts`.
Registering a built-in adapter is a source change: rebuild the CLI and Web UI
and restart development servers after changing registrations.

```ts
import type { AgentAdapter } from '../adapter';

export const exampleAgent = {
  id: 'example-agent',
  name: 'Example Agent',
  icon: { name: 'openai', invertInDark: true },
  capabilities: {
    instructions: { file: ['.example-agent', 'RULES.md'] },
    skills: { directory: ['.example-agent', 'skills'] },
  },
} satisfies AgentAdapter;
```

Instructions are a required part of every agent registration. The adapter
contract requires the instruction file configuration, and the registry rejects
incomplete registrations. CLI, server and Web consumers use the registered
agents directly without separate instruction-support checks. Skills are
optional; a feature that needs an optional capability can select registrations
through `agentRegistry.supporting('skills')`. Paths are fixed segments relative
to `os.homedir()`. The registry rejects duplicate or invalid IDs and invalid
relative path segments. Callers cannot provide paths. A future feature adds its
capability contract and implementation once, with agent-specific configuration
declared in each adapter.

The registry drives CLI help and listing, API metadata, instruction file
resolution and deletion cleanup, backup support checks, and Web cards.
`GET /api/agents` and `agents list` include a `capabilities` object with
home-relative display paths. Existing top-level instruction fields remain for
compatibility. Every registered agent has an instruction file path and appears
in instruction CLI listings and Web cards. Unknown IDs return `AGENT_NOT_FOUND`
(`404`).

Icons use an installed `@lobehub/icons-static-svg` asset name. An optional `asset`
selects a different SVG filename while preserving the API icon identifier (for
example `claudecode` uses `claudecode-color`). The Web build generates imports
from the registry through `app/web/plugins/agent-icons.ts`; there is no second Web
agent/icon list. Unknown icon identifiers from a mismatched server use the
generic bot mark.

The existing IDs `chatgpt` and `claude-code` remain stable so stored assignments,
CLI commands and backups keep working. The Skills capability supplies the
destination used when editing or deleting library Skills. Every edit refreshes
links only for assigned agents; rename updates saved names and removes matching
old entries, and deletion clears saved assignments and explicitly unlinks
matching entries. Unrelated destinations are preserved.
The Skill library also supports individual assignment through
`GET /api/skills/agents/assignments` and
`PUT /api/skills/:name/agents/:id` with `{ "assigned": true | false }`.
The response reads saved `skills.skillNames` from each agent record. Reading
assignments imports existing matching links once for records without a `skills`
namespace; explicit writes operate directly on the selected saved record.
Agent targets and icons come from the registry's Skills capability;
Instructions' enabled state controls only instruction application.

`GET /api/agents/:id/skills` reports the skills actually installed in that
agent's fixed Skills directory, independent of Foundry assignment state. It
scans direct child directories and symlinked directories, reads each valid
`SKILL.md` frontmatter, and returns the directory name, metadata `name`, and
`description`, plus whether the entry is a symbolic link that resolves directly
to a Skill directory inside the Foundry library. Ordinary directories and links
elsewhere remain unmanaged.
Missing directories return an empty list; entries without valid frontmatter are
ignored. Unknown agent IDs return `AGENT_NOT_FOUND` (`404`).

`GET /api/agents/:id/skills/:directoryName` returns one installed entry's
`directoryName`, metadata, `isManaged`/`originPath`, Markdown body, and complete
`files` tree in the same shape as `/api/skills/:name`. It reads the installed
directory directly, follows a symbolic-link entry, and ignores nested symbolic
links. Missing entries return `SKILL_NOT_FOUND` (`404`). The Web UI uses this
read-only contract for `#/agents/:agentId/skills/:directoryName`; the drawer
opens at `#/agents/:agentId/skills`.

The CLI exposes the same scan through `foundry agents skills installed [agent]`.
It returns an array of `{ id, name, icon, directory, skills }` entries and does
not read or change saved assignment state.
`foundry agents skills open <agent> --skill <directoryName>` opens a
symbolic-link entry's direct target and prints `{ agentId, directoryName, path }`.
Ordinary entries return `SKILL_ORIGIN_NOT_FOUND`.

`POST /api/agents/:id/skills/:directoryName/bring-in` copies the installed
Skill's resolved origin into the Foundry library when that name is absent. If
Foundry already has the name, its version is authoritative and the agent copy
is ignored. The selected agent then receives a Foundry symlink and saved
assignment; other agents stay unchanged. Symlink origins are copied without
modifying the origin. The CLI exposes this as
`foundry agents skills bring-in <agent> --skill <name>`.
`foundry agents skills batch bring-in <agent> --all` processes every installed
entry that can be brought in; `--skills a,b` processes selected directory names.

`DELETE /api/agents/:id/skills/:directoryName` removes one entry from the
selected agent's Skills directory. A symbolic link is unlinked without deleting
its target, while an ordinary file or folder is deleted with all contents. When
the link resolves to the same-name Foundry library Skill, the name is also
removed from that agent's saved assignment. Other links, ordinary entries,
agents, and Foundry library sources stay unchanged. The CLI exposes this as
`foundry agents skills delete <agent> --skill <directoryName>`.
`foundry agents skills batch delete <agent> --all` processes every installed
entry; `--skills a,b` processes selected directory names.

Assign adds the name once to the saved list and replaces the same-name agent
entry with a symlink, including occupied files, directories, and links. Unassign
removes the saved name and any same-name symlink regardless of its target.
Missing saved names, links, or library sources succeed on unassign; ordinary
files/directories are preserved. Other entries and agent records stay unchanged.
These explicit operations share the recovery journal, so interruption replays
the record change and replacement/removal together. A link target is never
recursively removed. An agent directory aliasing the library source is rejected.
`foundry agents skills batch assign/unassign --skills a,b --agents chatgpt,claude-code`
applies every skill-agent combination and returns `{ completed, failed }`.
Unknown agents fail before any item runs; missing skills and per-pair failures
are reported in `failed` while remaining combinations continue.

Removing an external link does not erase an assignment. Assigning again repairs
or replaces it; deselected agents remain deselected after metadata edits. Metadata
edits, rename, delete, and imported configuration application retain matching-link
checks and preserve unrelated entries; conflicting new destinations still return
HTTP 409 for those operations.

Codex uses `~/.agents/skills` as its user-level scan directory and Claude Code uses
`~/.claude/skills`. See the [Codex skills guide](https://developers.openai.com/codex/skills).
Settings' bundled Foundry Skill installation continues to use the independent
`.agents` and `.claude` copy-target contract.

A symbolic link stores a target path. Renaming a Foundry Skill directory leaves
existing links dangling; removing the directory leaves the links in place.
Foundry explicitly updates or removes matching links in registered agent
directories with the source change. It preserves unrelated entries and does not
search arbitrary locations or aliases. Description edits also refresh each
assigned agent’s link even though the source path stays unchanged. The current
source location is `.foundry/skills/<name>`.

## Assignment storage

Each agent has one JSON profile:

```text
<home>/.foundry/agents/<agent-id>.json
```

The profile keeps the stable agent `id` at the top level and capability state in
named objects. The current record format is:

```json
{
  "id": "chatgpt",
  "instructions": {
    "instructionIds": [
      "instruction-id-1",
      "instruction-id-2"
    ],
    "enabled": true,
    "createdAt": 1795824000000,
    "updatedAt": 1795824000000
  },
  "skills": {
    "skillNames": ["test"],
    "createdAt": 1795824000000,
    "updatedAt": 1795824000000
  }
}
```

The fixed agent definitions supply names, icons, and file paths; the record
stores only mutable capability state. Legacy hashed filenames migrate to the
registry ID on the next storage operation, preserving the existing record.
Instruction state is included in encrypted backup export and replacement import.
Skill sources and assignment state remain local and survive backup import.
External Agent instruction files are excluded from backups. After file import,
the user chooses whether to apply imported configuration. Applying writes the
managed blocks and Skill links; declining clears saved configuration while
preserving external files and links. See [data export and import](data-export.md).
Timestamps are Unix epoch milliseconds, not ISO strings.

The record remains agent-centric because ordering is per agent. Putting the
assignment list into each instruction file's frontmatter would duplicate shared
instructions across agents, make reorder operations rewrite many files, and
still require a separate agent-level `enabled` state. A top-level agent profile
also leaves room for future sibling capability objects without coupling them to
instruction Markdown bodies.

## Managed block

Foundry writes one block at the end of the external instruction file:

```md
<!-- foundry:instructions:start -->

...assigned instruction Markdown in assignment order...

<!-- foundry:instructions:end -->
```

The marker text is exactly `<!-- foundry:instructions:start -->` and
`<!-- foundry:instructions:end -->`. Before writing, Foundry removes all
recognized Foundry marker blocks and malformed Foundry marker comment lines, so
the final file contains one current block. Stray end markers are removed;
an unmatched start marker removes content through the end of the file.
Malformed marker comments without a usable direction are also removed. Text
outside recognized Foundry marker regions is otherwise preserved. Existing line
endings are kept; a file without a trailing newline gains the single line break
required before the marker.

Disabling removes complete managed blocks and Foundry marker comments, leaving
the rest of the file unchanged. If the external file does not exist, enabling
creates it with only the managed block, while disabling does not create a file.

Writes replace the external file atomically. Existing file permissions are
preserved; a newly created file uses `0600`, and a newly created parent
directory uses `0700` on POSIX.

## Source map

- `src/agents/adapter.ts`: agent capability interface
- `src/agents/adapters/`: one fixed adapter per agent and its registration
- `src/agents/registry.ts`: registry, capability selection and path resolution
- `src/features/agents/definitions.ts`: resolved instruction-capable definitions
- `src/features/agents/document.ts`: block rendering and cleanup rules
- `src/features/agents/external-file.ts`: external document writes
- `src/features/agents/detach.ts`: instruction deletion cleanup across agents
- `src/features/agents/service.ts`: orchestration and external file updates
- `src/features/agents/repository.ts`: assignment record persistence
- `src/features/agents/routes.ts`: API routes
- `src/cli/commands/agents.ts`: `foundry agents` command group
- `src/cli/commands/agent-skills.ts`: `foundry agents skills` command group
- `packages/shared/src/agents.ts`: shared Web/server contracts
- `app/web/src/features/agents/`: browser adapter, query state, cards, and icons
- `app/web/src/features/instructions/`: instruction list, page, dialog, and drag source
- `test/agents.test.ts`: service, file, API, and block cleanup behavior
- `test/agent-adapters.test.ts`: registration across CLI, API, cleanup and backups
