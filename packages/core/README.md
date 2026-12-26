# @foundry/core

[Foundry](../../README.md) · [Settings reference](../contracts/README.md#appearance-settings) · [Local data](../runtime/README.md#local-data)

Core runs inside [Server](../../apps/server/README.md). It owns business
rules, SQLite access, and change notifications. Web and the CLI reach
these operations through the [HTTP client](../client/README.md).

## Service lifecycle

[createCore](src/create-core.ts) receives the database, backup and migration
paths and an optional [`log` function](../logging/README.md#adding-diagnostics). It opens the database and exposes `backup`, `providers`,
`settings`, `subscribe` and `close`. The server calls `close()` on shutdown.

Keep each feature's service and repository together in [biz](src/biz).
Shared [database code](src/infra/database) and [events](src/infra/events)
live in `infra`.

## Providers

The [provider service](src/biz/providers/service.ts) saves custom models and
encoded icons in SQLite. It encrypts API keys with AES-256-GCM
using a local key in `data/providers.key`. Keep the key available when restoring
the database. A database backup alone cannot decrypt the API keys. Access to
both files allows recovery of the secrets.

The [provider repository](src/biz/providers/repository.ts) reads list summaries
in creation order. SQLite counts each provider's saved custom models in the same
query without selecting the credentials or returning model definitions.
The provider service derives `inUse` from the active Sites model setting.
It checks that reference before disabling or deleting a provider, including
when an edit would disable it. Rejected writes emit no events.

Switching a provider updates only `enabled` and `updated_at`. Setting the
same value skips the write and event. Deletion sets `deleted_at` and
`updated_at` together, keeping the encrypted key and configuration in SQLite.
All provider lookups and writes exclude deleted rows. Neither operation
decrypts the stored key.

The provider service checks the size and [image format](../contracts/README.md#providers)
when saving an icon. It checks raster signatures and the root element and namespace of SVG
files. The original bytes are preserved.

## Portable backups

The [backup service](src/biz/backup/service.ts) reads active providers and saved
settings in one transaction. Explicitly saved defaults count as settings.
Reset and deleted rows, logs, caches and the local credential key stay out of
the archive. Provider IDs, custom models, icons, credentials and timestamps
travel together. Restore encrypts credentials with the destination's local key.

The [archive](src/biz/backup/archive.ts) uses a versioned header, scrypt and
AES-256-GCM. Inspection authenticates and validates the snapshot offline.
The preview revision binds it to the current records. Restore checks that
revision again under the SQLite write lock before replacing both tables.

For a nonempty workspace, restore first writes an encrypted copy to
`backups/before-restore-*.foundry` using the incoming backup's password.
A failed copy prevents replacement. An insert failure rolls back both tables.
Only a committed restore clears the model cache and publishes `backup.restored`.

## System proxy

Foundry connects directly by default. When
[`workspace.advanced.network.use-system-proxy`](../contracts/README.md#advanced-settings)
is on, Foundry uses the server host's manual proxy settings for outbound
HTTP and HTTPS requests. Model discovery reads the settings once per lookup
and uses the same connection policy for all pages.

| Platform | Configuration |
| --- | --- |
| macOS | Active system settings from `scutil --proxy` |
| Windows | The current user's Internet Settings in the registry |
| Linux | `http_proxy`, `https_proxy`, `all_proxy` and `no_proxy` or their uppercase equivalents, then GNOME manual settings when no proxy is set in the environment |

Loopback addresses, configured exceptions and destinations without a matching
proxy connect directly. Foundry does not evaluate PAC scripts or discover
proxies with WPAD. A failed proxy lookup or connection preserves custom
models and reports remote discovery as unavailable without retrying directly.

## Settings storage

The [settings table](src/infra/database/schema/settings.ts) uses
`(module, panel, card, row)` as its primary key and stores the value as
text. All application tables use [integer Unix milliseconds](src/infra/database/schema/timestamps.ts)
for `created_at`, `updated_at`, and nullable `deleted_at`.

| Operation | Behavior |
| --- | --- |
| Read | Return the active record or the default from Contracts. |
| Set | Insert or update the row. Reactivate a deleted row by clearing `deleted_at`. |
| Repeat a saved value | Keep the timestamp and skip the event. |
| Reset | Mark the active row as deleted and return the default. Repeating a reset has no effect. |

The [service](src/biz/settings/service.ts) validates changes and publishes
`settings.changed` after the [repository](src/biz/settings/repository.ts)
writes a row. Explicitly saving a default creates a record. Resetting it
removes the saved choice, so a future default change can take effect.

## Local fonts

[Font discovery](src/infra/fonts.ts) reads family names through AppKit on
macOS, Windows PowerShell and PresentationCore on Windows, or Fontconfig's
`fc-list` on Linux. Both font settings accept any listed family. Saving
`system` and resetting a font work even if discovery fails.

## Database migrations

At startup, [Core checks the migration history](src/infra/database/migrate.ts)
against the bundled Drizzle migrations. It initializes an empty database,
backs up a recognized database before an upgrade, and rejects an unknown
history. The [connection](src/infra/database/connection.ts) enables SQLite
write-ahead logging.

For a table change, work from the repository root.

1. Edit the [Drizzle schema](src/infra/database/schema).
2. Run `pnpm db:generate --name=<change>` with a descriptive migration name.
3. Review the SQL and metadata in [migrations](migrations) together. Keep released migrations unchanged.
4. Run `pnpm test`. The [database tests](src/infra/database/database.test.ts) use temporary databases to check persistence, resets, backups, and migration history.

The [Server build](../../apps/server/tsdown.config.ts) copies the migrations
into its output. Never push a schema directly to a user's database.
