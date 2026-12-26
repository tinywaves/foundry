import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { webProxy } from '../apps/web-shell';
import type { Logger } from '../packages/logging/src/node';
import { createLogger } from '../packages/logging/src/node';
import { ensureServer, getPaths, serverURL } from '../packages/runtime/src';

interface WebOptions {
  api?: string;
  shouldOpen?: boolean;
  logger?: Logger;
}

export async function startWeb({ api = serverURL(), shouldOpen = false, logger }: WebOptions = {}) {
  const web = serverURL(process.env.FOUNDRY_WEB_PORT ?? '5173');
  if (web === api) {
    throw new Error('Web and API ports must differ');
  }
  process.once('SIGINT', () => process.exit(130));
  process.once('SIGTERM', () => process.exit(143));
  const child = await ensureServer(api, {
    devEntry: new URL('../apps/server/src/dev.ts', import.meta.url),
    shouldWatch: true,
    logger: logger ?? createLogger(getPaths().logs, 'cli'),
  });
  if (child) {
    console.log(`Foundry API: ${api}`);
  }
  let response;
  try {
    response = await fetch(web, { redirect: 'error', signal: AbortSignal.timeout(3000) });
  } catch (error) {
    if (!(error instanceof Error && (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ECONNREFUSED')) {
      throw error;
    }
  }
  if (response) {
    if (response.headers.get('X-Foundry-API') !== api) {
      throw new Error(`Another service is using ${web}`);
    }
    return web;
  }
  const vite = await createServer({
    root: fileURLToPath(new URL('../apps/web/', import.meta.url)),
    server: {
      open: shouldOpen,
      proxy: webProxy(api),
    },
  });
  await vite.listen();
  vite.printUrls();
  return web;
}
