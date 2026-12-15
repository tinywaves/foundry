# Encrypted data export and import

Status: the earlier design is superseded by the current
[data export and import contract](../data-export.md).

The old implementation used `foundry.snapshot` version 3, a maintenance gate,
and staged import previews. Those services and routes have been removed. Their
behavior is historical, not a compatibility promise for the current import flow.

The data-export and data-import features share archive and encryption utilities.
They use `foundry.data` version 4 and retain version-2 import support. The
AES-256-GCM envelope is preserved.

The archive contains raw instruction Markdown, complete Skill source trees, and
Agent JSON profiles. Import replaces local files in one transaction. A second
choice applies Agent configuration or clears saved assignments while leaving
external files untouched. External agent instruction files and provider records
are outside the archive.
