import type { IncomingMessage, ServerResponse } from 'node:http';

export const webPages = ['/', '/index.html', '/agents/providers', '/library/sites', '/settings'];

export function webProxy(target: string) {
  return {
    '/api': { target },
    '/': {
      target,
      bypass(req: IncomingMessage, res?: ServerResponse) {
        const route = req.url?.split('?', 1)[0] ?? '';
        if (!webPages.includes(route) && !route.startsWith('/settings/')) {
          return req.url;
        }
        // The launcher checks this header before reusing a running Vite server.
        res?.setHeader('X-Foundry-API', target);
      },
    },
  };
}
