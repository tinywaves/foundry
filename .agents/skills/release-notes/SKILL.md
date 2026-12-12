---
name: release-notes
description: Prepare Foundry Release Notes when the user is getting ready to ship a new version, requests a changelog, or wants a version recommendation and a draft. Infer the version when omitted. This skill only prepares notes for review.
---

# Prepare Foundry Release Notes

## Review the changes

1. Inspect the root package version, working tree, and reachable SemVer tags on the release branch. Check for existing target tags and notes. Resolve discrepancies before reusing a version. Use committed changes through HEAD and flag pending work separately.
2. Compare with the last stable release for a stable draft, including changes shipped in intervening betas. For a subsequent beta compare with the previous beta of the same target. For the first beta use the stable baseline.
3. Review commit subjects and actual diffs, including tests and docs. Exclude `legacy-impl/` from every lookup and follow the repository's history restrictions. Verify user-visible behavior in the current implementation. Group related commits by outcome, drop reverted work, and omit internal churn.
4. Check compatibility of CLI commands, JSON output, APIs, settings, stored data, runtime requirements and installation. Identify removed features and any verified upgrade steps. Flag uncertainty to the reviewer instead of inventing migration instructions.

## Choose the version and filename

Default to a stable version. Do not require the user to supply a number. Recommend
the smallest SemVer bump justified by the cumulative changes since the stable
baseline. Breaking changes take a major bump, compatible features a minor bump,
and compatible fixes a patch bump. Explain the decisive change. If there is
nothing releasable, report that instead of inventing a bump.

Only choose a beta when explicitly requested. Start at `vX.Y.Z-beta.1` or
increment the highest existing beta number for that target. When graduating
a beta, use the stable target without another bump. Honor an explicit unused
version and flag any mismatch with the recommendation.

Write `releases/<tag>.md` using the recommended or explicitly requested tag,
for example `releases/v12.1.0.md` or `releases/v12.1.0-beta.2.md`. Update an
existing draft in place, preserving manual edits. Never overwrite published notes.

## Release composition

The GitHub Release title is the exact tag, such as `v12.1.0`. Omit the title
from the file. Write the following body in English, in order, skipping empty
sections and avoiding repetition. A patch may need only a short summary and fixes.

Keep each prose paragraph and list item on one source line. Let GitHub wrap text
to the available width. Preserve line breaks in code blocks and tables.

- Open with a concise summary of what changed for users.
- `## Highlights` covers the most important outcomes in larger releases.
- `## Breaking Changes` explains who is affected and what stops working.
- `## What's New` describes new capabilities. Use Desktop, Web, and CLI subheadings only when helpful.
- `## Improvements` describes observable improvements to existing behavior.
- `## Bug Fixes` identifies symptoms and the conditions under which they occurred.
- `## Upgrade Notes` gives concrete steps, prerequisites, and data precautions when needed.

Reserve the following footer for CI, outside the authored file. Append
`## Installation` with links to actual desktop assets by platform and
architecture and the version-pinned npm install command, then a Full Changelog
link labeled with the comparison range (e.g. `v11.10.0...v12.0.0-beta.1`) and Resources links to documentation,
npm, and the issue tracker. Never promise unbuilt artifacts.

## Hand off for review

Report the proposed version, rationale, comparison range, draft path, and
any unresolved upgrade questions in Simplified Chinese. Stop for review.
Do not change package versions, stage, commit, tag, push, or publish.
