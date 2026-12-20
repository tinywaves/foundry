import { BlockList, isIP } from 'node:net';
import path from 'node:path';
import { invalidProxy, readProxySettings } from './proxy-settings';

const loopback = new BlockList();
loopback.addSubnet('127.0.0.0', 8);
loopback.addAddress('::1', 'ipv6');

function isExcluded(host: string, port: string, exception: string) {
  const rule = exception.trim().toLowerCase();
  if (rule === '<local>') {
    return !host.includes('.') && !isIP(host);
  }
  if (rule.includes('/')) {
    const [ip, bits] = rule.split('/', 2);
    const version = isIP(ip);
    if (!version || !isIP(host) || !(/^\d+$/).test(bits) || Number(bits) > (version === 6 ? 128 : 32)) {
      return false;
    }
    const subnet = new BlockList();
    subnet.addSubnet(ip, Number(bits), version === 6 ? 'ipv6' : 'ipv4');
    return subnet.check(host, isIP(host) === 6 ? 'ipv6' : 'ipv4');
  }
  const separator = rule.lastIndexOf(':');
  const hasPort = separator !== -1 && !isIP(rule) && !rule.endsWith(']');
  if (hasPort && rule.slice(separator + 1) !== port) {
    return false;
  }
  const pattern = (hasPort ? rule.slice(0, separator) : rule).replaceAll(/^\[|\]$/g, '');
  return pattern.startsWith('.')
    ? host === pattern.slice(1) || host.endsWith(pattern)
    : pattern === host || (pattern.includes('*') && path.matchesGlob(host, pattern));
}

export async function systemProxyFor(url: URL, signal: AbortSignal): Promise<URL | undefined> {
  const host = url.hostname.replaceAll(/^\[|\]$|\.$/g, '');
  const version = isIP(host);
  if (host === 'localhost' || host.endsWith('.localhost') || (version && loopback.check(host, version === 6 ? 'ipv6' : 'ipv4'))) {
    return;
  }
  let settings;
  try {
    settings = await readProxySettings(signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'INVALID_PROXY') {
      throw error;
    }
    throw Object.assign(new Error('Could not read system proxy', { cause: error }), { code: 'SYSTEM_PROXY_UNAVAILABLE' });
  }
  const server = url.protocol === 'https:' ? settings.https : settings.http;
  const port = url.port || (url.protocol === 'https:' ? '443' : '80');
  if (!server || settings.bypass.some((rule) => isExcluded(host, port, rule))) {
    return;
  }
  const proxy = URL.parse(server.includes('://') ? server : `http://${server}`);
  if (!proxy || !['http:', 'https:'].includes(proxy.protocol) || proxy.pathname !== '/' || proxy.search || proxy.hash) {
    throw invalidProxy();
  }
  return proxy;
}
