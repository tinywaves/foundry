import { randomUUID } from 'node:crypto';
import { sourceTarget } from '@foundry/contracts';
import type { D1Credentials, DataSource, SourceAction, SourceDetail, SourceInput, SourceStatus } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';
import { configuration } from '../../infra/database/config';
import type { Configuration } from '../../infra/database/config';
import { adapters, connect } from '../../infra/database/registry';
import type { Connection } from '../../infra/database/registry';
import type { DatabaseOptions } from '../../infra/database/connection';

function invalid(): never {
  throw new ServiceError('INVALID_SOURCE', 'Check the data source and try again', 400);
}

function isSameDatabase(left: SourceInput['config'], right: SourceInput['config']) {
  return left.accountId === right.accountId && left.databaseId === right.databaseId;
}

export function createSourceService<T>(
  options: DatabaseOptions,
  bind: (connection: Connection, target: string) => T,
  notify: (shouldReload: boolean) => void,
) {
  const config = configuration(options);
  let live: { connection: Connection; workspace: T } | undefined;
  let problem: string | null = config.invalid ? 'SOURCE_CONFIG' : null;
  let pending: Promise<void> | undefined;
  let isBusy = false;
  let isSwitching = false;
  let requests = 0;
  let idle: (() => void) | undefined;
  let isClosed = false;
  function activeTarget() {
    const { active, sources } = config.current;
    return sourceTarget(active, sources[active]);
  }
  function status(): SourceStatus {
    const { active, sources } = config.current;
    return {
      active,
      problem,
      sources: Object.entries(sources).map(([id, entry]): DataSource => entry.from === 'local-sqlite'
        ? { id: 'local', name: entry.name, from: entry.from, config: {} }
        : { id, name: entry.name, from: entry.from, config: { accountId: entry.config.accountId, databaseId: entry.config.databaseId } }),
    };
  }
  function checkRunning() {
    if (isClosed) {
      invalid();
    }
  }
  function checkOpen() {
    if (isClosed || config.invalid) {
      throw new ServiceError('SOURCE_CONFIG', 'Check the data source configuration', 503);
    }
  }
  async function start() {
    checkOpen();
    const { active, sources } = config.current;
    try {
      const connection = await connect(options, sources[active], 'open');
      if (isClosed) {
        connection.close();
        return;
      }
      live = { connection, workspace: bind(connection, sourceTarget(active, sources[active])) };
      problem = null;
    } catch (error) {
      problem = error instanceof ServiceError ? error.code : 'SOURCE_UNAVAILABLE';
      throw error;
    }
  }
  function workspace() {
    if (!live) {
      throw new ServiceError(problem ?? 'SOURCE_UNAVAILABLE', 'Check the current data source', 503);
    }
    return live.workspace;
  }
  async function access(source: string | undefined, action: () => Promise<void>) {
    if (isSwitching || (source && source !== activeTarget())) {
      throw new ServiceError('SOURCE_CHANGED', 'The active data source changed. Reload and try again', 409);
    }
    requests++;
    try {
      if (!live) {
        pending ??= start();
        const opening = pending;
        try {
          await opening;
        } finally {
          if (pending === opening) {
            pending = undefined;
          }
        }
      }
      await action();
    } finally {
      requests--;
      if (!requests) {
        idle?.();
      }
    }
  }

  async function test(entry: Configuration['sources'][string]) {
    const connection = await connect(options, entry, 'test');
    connection.close();
    checkRunning();
  }

  async function change(input: SourceAction) {
    const next = structuredClone(config.current);
    const { sources, active } = next;
    if (input.action === 'repair') {
      if (!config.invalid) {
        invalid();
      }
    } else {
      checkOpen();
    }
    if (input.action === 'test-config') {
      return test(input.source);
    }
    const id = 'id' in input ? input.id : (input.action === 'repair' ? 'local' : randomUUID());
    let entry = sources[id];
    if ('id' in input && !Object.hasOwn(sources, id)) {
      invalid();
    }
    if (input.action === 'test') {
      return test(entry);
    }
    if (!problem && id === active && input.action === 'switch') {
      return;
    }
    if (input.action === 'remove') {
      if (id === 'local' || id === active) {
        invalid();
      }
      delete sources[id];
      config.save(next);
      notify(false);
      return;
    }
    const shouldActivate = input.action === 'switch' || input.action === 'repair' || (input.action === 'edit' && id === active);
    let isNewTarget = input.action === 'add';
    if (input.action === 'add') {
      entry = structuredClone(input.source);
    } else if (input.action === 'edit') {
      const { name, ...changes } = input.changes;
      let isNameOnly = true;
      if (entry.from === 'cloudflare-d1') {
        const previous = entry.config;
        entry.config = { ...previous, ...changes };
        isNewTarget = !isSameDatabase(previous, entry.config);
        isNameOnly = !isNewTarget && entry.config.apiToken === previous.apiToken;
        if (isNameOnly) {
          await test(entry);
        }
      } else if (Object.keys(changes).length > 0) {
        invalid();
      }
      if (isNameOnly && entry.name === name) {
        return;
      }
      entry.name = name;
      if (isNameOnly) {
        config.save(next);
        notify(false);
        return;
      }
    }
    if (isNewTarget && entry.from === 'cloudflare-d1' && Object.entries(sources).some(([savedId, saved]) =>
      savedId !== id && saved.from === 'cloudflare-d1' && isSameDatabase(saved.config, entry.config))) {
      throw new ServiceError('SOURCE_DUPLICATE', 'This database is already connected', 409);
    }
    const connection = await connect(options, entry, isNewTarget ? 'add' : 'open');
    try {
      checkRunning();
      sources[id] = entry;
      if (!shouldActivate) {
        config.save(next);
        notify(false);
        return;
      }
      isSwitching = true;
      if (requests) {
        const drain = Promise.withResolvers<undefined>();
        idle = () => drain.resolve(undefined);
        await drain.promise;
      }
      checkRunning();
      const workspace = bind(connection, sourceTarget(id, entry));
      next.active = id;
      config.save(next, input.action === 'repair');
      const previous = live;
      live = { connection, workspace };
      problem = null;
      previous?.connection.close();
      notify(true);
    } finally {
      isSwitching = false;
      idle = undefined;
      if (live?.connection !== connection) {
        connection.close();
      }
    }
  }
  return {
    status,
    get(id: string): SourceDetail {
      checkOpen();
      const { sources } = config.current;
      if (!Object.hasOwn(sources, id)) {
        invalid();
      }
      const entry = structuredClone(sources[id]);
      return entry.from === 'local-sqlite' ? { id: 'local', ...entry } : { id, ...entry };
    },
    d1Databases(credentials: D1Credentials, signal?: AbortSignal) {
      checkRunning();
      return adapters['cloudflare-d1'].list(credentials, signal);
    },
    get active() {
      return config.current.active;
    },
    get target() {
      return activeTarget();
    },
    workspace,
    access,
    async initialize() {
      // Remote availability must never block the management API or the shell.
      if (!config.invalid && config.current.active === 'local') {
        await start();
      }
    },
    async execute(input: SourceAction) {
      if (isBusy) {
        throw new ServiceError('SOURCE_BUSY', 'Another data source operation is in progress', 409);
      }
      isBusy = true;
      try {
        await change(input);
        return status();
      } finally {
        isBusy = false;
      }
    },
    close() {
      isClosed = true;
      live?.connection.close();
    },
  };
}
