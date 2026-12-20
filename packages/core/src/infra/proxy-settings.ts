import { execFile } from 'node:child_process';
import { isIP } from 'node:net';
import process from 'node:process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

interface ProxySettings {
  http?: string;
  https?: string;
  bypass: string[];
}

export function invalidProxy() {
  return Object.assign(new Error('Invalid system proxy'), { code: 'INVALID_PROXY' });
}

function endpoint(host: string | undefined, port: string | undefined) {
  if (!host || !port || !(/^\d+$/).test(port) || Number(port) < 1 || Number(port) > 65_535) {
    throw invalidProxy();
  }
  return `${isIP(host) === 6 ? `[${host}]` : host}:${port}`;
}

export function macProxy(output: string): ProxySettings {
  const fields = new Map<string, string>();
  const bypass: string[] = [];
  let isInExceptions = false;
  for (const line of output.split('\n')) {
    const value = line.trim();
    if (value.startsWith('ExceptionsList :')) {
      isInExceptions = true;
    } else if (value === '}') {
      isInExceptions = false;
    } else {
      const [key, field] = value.split(' : ', 2);
      if (isInExceptions && field) {
        bypass.push(field);
      } else if (field) {
        fields.set(key, field);
      }
    }
  }
  if (fields.get('ExcludeSimpleHostnames') === '1') {
    bypass.push('<local>');
  }
  function proxy(prefix: string) {
    return fields.get(`${prefix}Enable`) === '1'
      ? endpoint(fields.get(`${prefix}Proxy`), fields.get(`${prefix}Port`))
      : undefined;
  }
  return { http: proxy('HTTP'), https: proxy('HTTPS'), bypass };
}

export function windowsProxy(output: string): ProxySettings {
  const fields = new Map<string, string>();
  for (const line of output.split('\n')) {
    const [key, value] = line.trim().split(/\s+REG_\w+\s+/, 2);
    if (value) {
      fields.set(key, value);
    }
  }
  if (Number(fields.get('ProxyEnable')) !== 1) {
    return { bypass: [] };
  }
  const server = fields.get('ProxyServer');
  if (!server) {
    throw invalidProxy();
  }
  const bypass = fields.get('ProxyOverride')?.split(/[;\s]+/) ?? [];
  const entries = server.split(/[;\s]+/);
  const proxy = (protocol: string) => entries.find((item) => item.toLowerCase().startsWith(`${protocol}=`))?.slice(protocol.length + 1);
  const common = entries.find((item) => item && !item.includes('='));
  return { http: proxy('http') ?? common, https: proxy('https') ?? common, bypass };
}

export function gnomeProxy(output: string): ProxySettings {
  const fields = new Map<string, string>();
  for (const line of output.split('\n')) {
    const match = (/^org\.gnome\.system\.proxy(?:\.(\w+))? (\S+) (.+)$/).exec(line);
    if (match) {
      fields.set(`${match[1] || ''}.${match[2]}`, match[3].replaceAll(/^'|'$/g, ''));
    }
  }
  if (fields.get('.mode') !== 'manual') {
    return { bypass: [] };
  }
  function proxy(prefix: string) {
    const host = fields.get(`${prefix}.host`);
    return host ? endpoint(host, fields.get(`${prefix}.port`)) : undefined;
  }
  const http = proxy('http');
  const https = fields.get('.use-same-proxy') === 'true' ? http : proxy('https');
  const bypass = Array.from((fields.get('.ignore-hosts') ?? '').matchAll(/'([^']+)'/g), (match) => match[1]);
  return { http, https, bypass };
}

export function environmentProxy(env: NodeJS.ProcessEnv): ProxySettings | undefined {
  const http = env.http_proxy || env.HTTP_PROXY;
  const https = env.https_proxy || env.HTTPS_PROXY;
  const all = env.all_proxy || env.ALL_PROXY;
  if (!http && !https && !all) {
    return;
  }
  const bypass = (env.no_proxy || env.NO_PROXY || '').split(/[,\s]+/).filter(Boolean);
  return { http: http || all, https: https || all || http, bypass };
}

export async function readProxySettings(signal: AbortSignal): Promise<ProxySettings> {
  const options = { signal, timeout: 3000, windowsHide: true };
  if (process.platform === 'darwin') {
    const { stdout } = await execute('/usr/sbin/scutil', ['--proxy'], options);
    return macProxy(stdout);
  }
  if (process.platform === 'win32') {
    const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
    const { stdout } = await execute('reg.exe', ['query', key], options);
    return windowsProxy(stdout);
  }
  const settings = environmentProxy(process.env);
  if (settings) {
    return settings;
  }
  if (process.env.XDG_CURRENT_DESKTOP?.toLowerCase().includes('gnome')) {
    const { stdout } = await execute('gsettings', ['list-recursively', 'org.gnome.system.proxy'], options);
    return gnomeProxy(stdout);
  }
  return { bypass: [] };
}
