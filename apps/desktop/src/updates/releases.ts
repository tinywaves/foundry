import type { Log } from '@foundry/logging';
import { isNewerVersion } from '../../../../scripts/release-info';
import type { Installer } from '../../../desktop-updates';

export const releasesURL = 'https://github.com/tinywaves/foundry/releases';
const api = 'https://api.github.com/repos/tinywaves/foundry/releases';
const tagPattern = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(-beta\.[1-9]\d*)?$/;

export type RequestUpdate = (url: string, signal: AbortSignal, method?: 'GET' | 'HEAD') => Promise<Response>;

export function installerSuffix(platform: NodeJS.Platform, arch: string, isAppImage: boolean) {
  if (platform === 'darwin' && (arch === 'arm64' || arch === 'x64')) {
    return `mac-${arch}.dmg`;
  }
  if (platform === 'win32' && arch === 'x64') {
    return 'win-x64.exe';
  }
  if (platform === 'linux' && arch === 'x64') {
    return isAppImage ? 'linux-x64.AppImage' : 'linux-x64.deb';
  }
  return '';
}

export function installerName(version: string, suffix: string) {
  return `Foundry-${version}-${suffix}`;
}

interface Release {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  assets: Array<{ name: string; size: number }>;
}

// The public release feed remains available when the unauthenticated API is rate limited.
async function publicRelease(
  request: RequestUpdate,
  signal: AbortSignal,
  current: string,
  suffix: string,
  shouldIncludeBeta: boolean,
  requiresSignature: boolean,
) {
  // Electron's session.fetch leaves Response.url empty after redirects.
  const latest = await request(`${releasesURL}/latest`, signal);
  const html = await latest.text();
  const tag = (/<meta property="og:url" content="(?:https:\/\/github\.com)?\/tinywaves\/foundry\/releases\/tag\/([^"]+)"/).exec(html)?.[1];
  if (!tag || !latest.ok || !tagPattern.test(tag) || tag.includes('-')) {
    throw Object.assign(new Error('Invalid stable release'), { code: 'INVALID_RELEASE' });
  }
  let version = tag.slice(1);
  if (shouldIncludeBeta) {
    const feed = await request(`${releasesURL}.atom`, signal);
    const text = await feed.text();
    if (!feed.ok || !text.includes('<entry>')) {
      throw Object.assign(new Error('Invalid release feed'), { code: 'INVALID_RELEASE' });
    }
    for (const [, candidate] of text.matchAll(/<id>tag:github.com,2008:Repository\/\d+\/(v[^<]+)<\/id>/g)) {
      if (tagPattern.test(candidate) && isNewerVersion(candidate.slice(1), version)) {
        version = candidate.slice(1);
      }
    }
  }
  if (!isNewerVersion(version, current)) {
    return;
  }
  const url = `${releasesURL}/download/v${version}/${installerName(version, suffix)}`;
  if (requiresSignature) {
    const signature = await request(`${url}.sig`, signal, 'HEAD');
    if (!signature.ok) {
      throw Object.assign(new Error('Missing Sparkle signature'), { code: 'MISSING_SIGNATURE' });
    }
  }
  const asset = await request(url, signal, 'HEAD');
  const size = Number(asset.headers.get('content-length'));
  if (!asset.ok || !Number.isSafeInteger(size) || size <= 0) {
    throw Object.assign(new Error('Missing release installer'), { code: 'INVALID_RELEASE' });
  }
  return { version, size };
}

export async function findUpdate(
  request: RequestUpdate,
  signal: AbortSignal,
  current: string,
  suffix: string,
  shouldIncludeBeta: boolean,
  requiresSignature = false,
  log?: Log,
): Promise<Installer | undefined> {
  if (!suffix) {
    throw new Error('Unsupported desktop platform');
  }
  const response = await request(shouldIncludeBeta ? `${api}?per_page=100` : `${api}/latest`, signal);
  if (response.status === 403 || response.status === 429) {
    log?.('update.fallback', { status: response.status });
    await response.body?.cancel();
    return publicRelease(request, signal, current, suffix, shouldIncludeBeta, requiresSignature);
  }
  if (!response.ok) {
    throw Object.assign(new Error('Could not check for updates'), { code: 'CHECK_FAILED' });
  }
  const data = await response.json();
  const releases: Release[] = shouldIncludeBeta ? data : [data];
  let newest: Installer | undefined;
  for (const release of releases) {
    const tag = release.tag_name;
    const match = tagPattern.exec(tag);
    if (!match || release.draft || (!shouldIncludeBeta && match[1]) || release.prerelease !== Boolean(match[1])) {
      continue;
    }
    const version = tag.slice(1);
    if (!isNewerVersion(version, newest?.version ?? current)) {
      continue;
    }
    const filename = installerName(version, suffix);
    if (requiresSignature && release.assets.every(({ name }) => name !== `${filename}.sig`)) {
      continue;
    }
    const asset = release.assets.find(({ name }) => name === filename);
    if (asset && Number.isSafeInteger(asset.size) && asset.size > 0 && release.assets.some(({ name }) => name === 'SHA256SUMS')) {
      newest = { version, size: asset.size };
    }
  }
  return newest;
}
