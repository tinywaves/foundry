# Releasing Foundry

## Prepare a release

Ask the [Release Notes skill](../.agents/skills/release-notes/SKILL.md) to
recommend a version and draft the English notes. Request a beta explicitly
when needed. Review `releases/vX.Y.Z.md` or `releases/vX.Y.Z-beta.1.md`.
Keep the title, installation links, comparison link, and resources out of
the draft. CI supplies them from the tag and built files.

Use an up-to-date checkout of main with all tags. Commit the product changes
first. Only the selected notes file may have pending changes. Before the
first release, verify that npm trusts GitHub Actions for `tinywaves/foundry`,
workflow `publish.yml`, with no environment restriction. The workflow uses
OIDC and provenance.

## Publish

**Confirming the prompt pushes to origin and starts public distribution.**
Run `pnpm release` when there is one unpublished note. If several committed
drafts exist, select one with `pnpm release vX.Y.Z`. The filename determines
the version. Bumpp updates the root package version, commits it with the
notes, and creates an annotated tag. Git pushes main and that tag atomically.

The [workflow](../.github/workflows/publish.yml) validates the version and
notes, runs checks, and installs the npm tarball in isolation. Desktop jobs
build macOS arm64 and x64 DMGs, a Windows x64 NSIS installer, and Linux x64
AppImage and deb packages. Each checks SQLite with the packaged Electron
runtime. See [code signing](../README.md#desktop-code-signing).

After all builds pass, CI creates a draft titled exactly like the tag, uploads
installers and SHA256SUMS, publishes the tested tarball, and makes the release
public. Stable releases update npm latest and GitHub Latest. Versions ending
in `-alpha.N`, `-beta.N`, or `-rc.N` use the matching npm channel and GitHub
pre-release status. Start N at 1.

## Inspect or recover

- `pnpm build:npm` prepares `dist/npm`. `pnpm pack:desktop` builds installers
  for the current platform in `dist/installers`. Neither command publishes.
- If the atomic push fails, inspect the local release commit, tag, and remote
  state before retrying the push. Do not bump the version again.
- For transient CI failures, rerun failed jobs on the same tag. The workflow
  reuses a draft and replaces its matching assets. It skips npm publication
  only when an existing version has the same tarball integrity. Investigate a
  mismatch before proceeding. Published GitHub releases are left intact.
