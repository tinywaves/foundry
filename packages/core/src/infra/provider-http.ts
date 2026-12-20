import { Agent, ProxyAgent } from 'undici';
import { systemProxyFor } from './system-proxy';

export async function createProviderHttp(url: URL, shouldUseProxy: boolean, signal: AbortSignal) {
  const proxy = shouldUseProxy ? await systemProxyFor(url, signal) : undefined;
  // Scope the dispatcher to one lookup, including all its pages. Never change the process default.
  const dispatcher = proxy ? new ProxyAgent({ uri: proxy.href, proxyTunnel: false }) : new Agent();
  return {
    viaProxy: Boolean(proxy),
    get(page: URL, headers: Headers) {
      const options = { headers, signal, redirect: 'error' as const, dispatcher };
      return fetch(page, options);
    },
    close: () => dispatcher.destroy(),
  };
}

export type ProviderHttp = Awaited<ReturnType<typeof createProviderHttp>>;
