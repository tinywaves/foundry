import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { ensureServer, serverURL } from '../packages/runtime/src';

export async function startWeb(api = serverURL(), shouldOpen = false) {
  const web = serverURL(process.env.FOUNDRY_WEB_PORT ?? '5173');
  if (web === api) {
    throw new Error('Web and API ports must differ');
  }
  process.once('SIGINT', () => process.exit(130));
  process.once('SIGTERM', () => process.exit(143));
  const child = await ensureServer(
    api,
    new URL('../apps/server/src/dev.ts', import.meta.url),
    true,
  );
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
      headers: {
        'X-Foundry-API': api,
      },
      proxy: { '/api': { target: api } },
    },
  });
  await vite.listen();
  vite.printUrls();
  return web;
}
