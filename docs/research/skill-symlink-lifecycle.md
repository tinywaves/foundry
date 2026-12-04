# Skill symlink lifecycle

Research date: 2026-12-02. This note separates filesystem behavior from agent
discovery and session state. The filesystem observations below were reproduced
on macOS (Darwin) using temporary directories; no developer Skill or agent files
were modified.

## Findings

| Source operation | Existing directory symlink | Required link operation |
| --- | --- | --- |
| Change `SKILL.md` description or Markdown body at the same path | Subsequent reads see the new file content | None |
| Atomically replace `SKILL.md` at the same path | Subsequent reads see the replacement file | None |
| Rename the source Skill directory | The link retains its old target path and becomes dangling | Retarget the link; rename its destination entry too if its name must follow the Skill name |
| Delete the source Skill directory | The link entry remains and becomes dangling | Explicitly unlink the destination entry |
| Rename only the destination symlink | Its stored target is unchanged | Source files are unaffected |

A symlink contains a pathname string rather than a permanent reference to the
source directory. POSIX `symlink()` creates the link with the supplied string;
the target need not exist. Consequently, moving the source does not update
other directory entries that contain its previous pathname. Removing the
source also does not remove those entries. `unlink()` on the link removes the
link itself and leaves its target intact. These properties are defined by
[POSIX symlink()](https://pubs.opengroup.org/onlinepubs/9799919799/functions/symlink.html),
[rename()](https://pubs.opengroup.org/onlinepubs/9799919799/functions/rename.html), and
[unlink()](https://pubs.opengroup.org/onlinepubs/9799919799/functions/unlink.html).

An atomic replacement changes which file occupies a pathname. A subsequent
lookup through a directory symlink still resolves `SKILL.md` at that pathname,
so it sees the replacement. An already open file descriptor, or content already
loaded into an agent's context, is separate from a new filesystem read. The
filesystem operation alone does not replace text already loaded in memory.
POSIX documents the visibility of replacement directory entries in
[rename()](https://pubs.opengroup.org/onlinepubs/9799919799/functions/rename.html).

Both absolute and relative symlinks require a valid target pathname. A relative
target is resolved relative to the directory containing the link, not Foundry's
current working directory. Changing a source's path therefore cannot be made
safe merely by choosing a relative link. A newly created file or directory at
the old target pathname would be followed by the old link; it does not retain
the identity of the original Skill.

## Agent behavior

### Codex

The official [Codex Skills guide](https://developers.openai.com/codex/skills)
explicitly says that Codex supports symlinked Skill folders and follows their
targets while scanning Skill locations. It lists `~/.agents/skills` as the
personal Skill location. It also says Codex detects Skill changes automatically
and recommends restarting Codex when an update does not appear.

This establishes supported directory links and rediscovery of changed Skills.
It does not promise that renaming or deleting a source directory rewrites or
unlinks any symlink; those are filesystem operations that Foundry or the user
must perform. This research did not run a live Codex session to measure the
latency or exact cache behavior of an external symlink target change.

### Claude Code

The official [Claude Code Skills guide](https://code.claude.com/docs/en/skills)
explicitly supports symlinked folders in enterprise, personal, and project
locations: Claude Code reads `SKILL.md` from the target and loads it once even
when several locations point to the same target. Personal Skills live under
`~/.claude/skills`.

The guide's [live change detection section](https://code.claude.com/docs/en/skills#live-change-detection)
says that Claude Code watches its personal, project, and added-directory Skill
locations, except in bare mode, and picks up additions, edits, and removals in
the current session. It recommends `/reload-skills` when a new Skill does not
appear. The documented guarantee does not explicitly describe watcher behavior
for every external target of a symlink. If external-target edits are not
rediscovered, reload the Skills or restart the session; do not interpret a
successful disk update as proof that an existing session has refreshed.

The guide's [command-name section](https://code.claude.com/docs/en/skills#how-a-skill-gets-its-command-name)
also distinguishes the folder name from frontmatter `name`: frontmatter `name`
sets the command shown in the menu, while the directory name can also invoke
the Skill. Updating frontmatter does not rename a symlink's directory entry.
Keeping destination names and metadata consistent avoids obsolete aliases and
confusing naming across agents. This is independent of whether the link resolves.

## Reproducible filesystem experiment

Run this Python script. All writes are contained in an automatically removed
temporary directory. The assertions passed on Darwin on the research date.

```python
import os
import shutil
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory(prefix="skill-symlink-research-") as temporary:
    root = Path(temporary)
    source = root / "foundry" / "test"
    source.mkdir(parents=True)
    destination = root / "agent"
    destination.mkdir()
    document = source / "SKILL.md"
    document.write_text("before")
    link = destination / "test"
    link.symlink_to(source, target_is_directory=True)
    original_target = os.readlink(link)

    document.write_text("edited")
    assert (link / "SKILL.md").read_text() == "edited"

    replacement = source / ".SKILL.md.tmp"
    replacement.write_text("atomic replacement")
    replacement.replace(document)
    assert (link / "SKILL.md").read_text() == "atomic replacement"

    renamed = source.with_name("renamed")
    source.rename(renamed)
    assert os.readlink(link) == original_target
    assert link.is_symlink() and not link.exists()

    link.unlink()
    link.symlink_to(renamed, target_is_directory=True)
    assert link.name == "test"
    assert (link / "SKILL.md").read_text() == "atomic replacement"

    shutil.rmtree(renamed)
    assert link.is_symlink() and not link.exists()
    link.unlink()
    assert not os.path.lexists(link)
```

The experiment also tested a direct file symlink to `test/SKILL.md`. It observed
new content after the atomic file replacement and became dangling after the
source folder rename. Skill distribution should link the directory so scripts,
references, and assets remain accessible together; direct file links do not
distribute supporting files.

## Foundry integration after the research

Sources live at `<home>/.foundry/skills/<name>`. The later implementation follows
the user's requested registry-based policy:

- Creation remains local. Agent records persist `skills.skillNames`; existing
  matching links are imported once for records without Skill state. Metadata
  edits refresh links only for assigned agents, preserving explicit deselection.
- Rename updates saved assignments, moves the complete source folder and updates metadata, establishes the
  new-name links, then unlinks the old entries only when their stored target
  resolves to the previous source path.
- Delete clears saved assignments, removes the source folder, and explicitly unlinks matching entries.
- Metadata edits, rename, delete, and imported configuration application preserve
  unrelated entries; conflicting new destinations are rejected before source changes.
- Explicit assign adds the name once to the selected saved record and replaces
  the same-name agent entry with a symlink. Explicit unassign removes the saved
  name and any same-name symlink, accepting missing names, links, and sources;
  ordinary files/directories remain intact on unassign. These writes do not
  discover assignments from other external links.
- Only the conventional `<agent-skill-directory>/<skill-name>` entries are
  considered. Arbitrary external links and aliases are not scanned.
- A replacement link is created at a temporary sibling path and renamed over
  the current matching symlink. This is preferable to unlink-then-link because
  failure to create the replacement leaves the current entry in place. Rename
  and unlink synchronization intent is stored with source changes in Foundry's
  redo journal for recovery after interruption.

The destination set comes from `agentRegistry.supporting('skills')`; adding an
adapter automatically includes that agent. Settings' bundled Foundry Skill copy
is a separate operation. Agent context reload still follows the official agent
rules above; disk link refresh does not rewrite existing conversation context.
