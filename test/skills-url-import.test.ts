import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import yazl from 'yazl';

import { SKILL_FILE_MAX_BYTES, SKILL_IMPORT_MAX_BYTES } from '../packages/shared/src/skills';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

const markdown = '---\nname: url-skill\ndescription: Imported URL skill\nlicense: MIT\n---\n# Original body\r\n';

async function archive(files: Record<string, string | Buffer>) {
  const zip = new yazl.ZipFile();
  for (const [file, content] of Object.entries(files)) {
    zip.addBuffer(Buffer.from(content), file);
  }
  zip.end();
  const chunks: Buffer[] = [];
  for await (const chunk of zip.outputStream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function setup(routes: Record<string, (response: ServerResponse) => void> = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-url-skill-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'), home);
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(request.url ?? '');
    const route = routes[request.url ?? ''];
    if (Object.hasOwn(routes, request.url ?? '')) {
      route(response);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Missing server port');
  }
  const base = `http://127.0.0.1:${address.port}`;
  onTestFinished(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    storage.close();
    await rm(home, { recursive: true, force: true });
    vi.restoreAllMocks();
  });
  const app = createApiApp(storage);
  const importUrl = (url: unknown) => app.request('/api/skills/import/url', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  return { storage, requests, importUrl, base };
}

it('downloads raw SKILL.md, uses its metadata name, preserves bytes and refuses overwrites', async () => {
  const { storage, importUrl, base } = await setup({ '/SKILL.md?raw=1': (res) => res.end(markdown) });
  const response = await importUrl(`${base}/SKILL.md?raw=1`);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ imported: [{ name: 'url-skill', description: 'Imported URL skill', content: '# Original body\r\n' }], skipped: [] });
  expect(await readFile(path.join(storage.path, 'skills/url-skill/SKILL.md'), 'utf8')).toBe(markdown);
  const repeated = await importUrl(`${base}/SKILL.md?raw=1`);
  expect(repeated.status).toBe(409);
  expect(storage.all('agents')).toEqual([]);
});

it.each(['skill', 'zip'])('imports a downloaded .%s archive using the local rules and preserves resources', async (extension) => {
  const bytes = await archive({ 'wrapper/SKILL.md': markdown, 'wrapper/assets/data.bin': Buffer.from([0, 255, 128]) });
  const { storage, importUrl, base } = await setup({ [`/other.${extension}`]: (res) => res.end(bytes) });
  const response = await importUrl(`${base}/other.${extension}`);
  expect(response.status).toBe(201);
  expect(await readFile(path.join(storage.path, 'skills/url-skill/assets/data.bin'))).toEqual(Buffer.from([0, 255, 128]));
});

it('uses root SKILL.md rather than discovering nested skills in downloaded archives', async () => {
  const bytes = await archive({ 'SKILL.md': markdown, 'child/SKILL.md': markdown.replace('url-skill', 'child-skill') });
  const { importUrl, base } = await setup({ '/root.zip': (res) => res.end(bytes) });
  const response = await importUrl(`${base}/root.zip`);
  expect(await response.json()).toMatchObject({ imported: [{ name: 'url-skill' }], skipped: [] });
});

it('continues after invalid or conflicting archive candidates and returns all-skipped results', async () => {
  const bytes = await archive({ 'first/SKILL.md': markdown, 'invalid/SKILL.md': '# Invalid', 'deep/child/SKILL.md': markdown });
  const { importUrl, base } = await setup({ '/collection.zip': (res) => res.end(bytes) });
  const response = await importUrl(`${base}/collection.zip`);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ imported: [{ name: 'url-skill' }], skipped: [{ source: 'invalid' }, { source: 'deep' }] });
  const repeat = await importUrl(`${base}/collection.zip`);
  expect(repeat.status).toBe(200);
  expect(await repeat.json()).toMatchObject({ imported: [], skipped: [{ code: 'SKILL_NAME_CONFLICT' }, { source: 'invalid' }, { source: 'deep' }] });
});

it.each(['attachment; filename="SKILL.md"', 'attachment; filename*=UTF-8\'\'SKILL.md'])('follows redirects and recognizes download filenames (%s)', async (disposition) => {
  const { importUrl, base, requests } = await setup({
    '/start': (res) => res.writeHead(302, { location: '/download' }).end(),
    '/download': (res) => res.writeHead(200, { 'content-disposition': disposition }).end(markdown),
  });
  const response = await importUrl(`${base}/start`);
  expect(response.status).toBe(201);
  expect(requests).toEqual(['/start', '/download']);
});

it.each([undefined, 1, '', 'relative/SKILL.md', 'file:///SKILL.md', 'ftp://example.com/a.zip', 'https://user:pass@example.com/a.zip'])('rejects invalid URLs before downloading (%s)', async (url) => {
  const { storage, importUrl, requests } = await setup();
  const response = await importUrl(url);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_INVALID_URL' } });
  expect(requests).toEqual([]);
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it.each([
  ['/folder/', 'text/html', '<a href="SKILL.md">Skill</a>'],
  ['/SKILL.md', 'text/html', '<html>GitHub file page</html>'],
  ['/README.md', 'text/plain', markdown],
  ['/other.md', 'text/plain', markdown],
])('rejects directory pages, HTML and unsupported filenames (%s)', async (file, contentType, content) => {
  const { storage, importUrl, base } = await setup({ [file]: (res) => res.writeHead(200, { 'content-type': contentType }).end(content) });
  const response = await importUrl(`${base}${file}`);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_UNSUPPORTED_URL_FILE' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it.each(['# Missing frontmatter', '---\nname: Bad Name\ndescription: Invalid\n---\n', '---\nname: missing-description\n---\n', Buffer.from([255])])('validates raw Markdown metadata and UTF-8 before writing (%#)', async (content) => {
  const { storage, importUrl, base } = await setup({ '/SKILL.md': (res) => res.end(content) });
  const response = await importUrl(`${base}/SKILL.md`);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_INVALID_METADATA' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('rejects corrupt archives, HTTP failures, invalid redirects, redirect loops and broken downloads', async () => {
  const { storage, importUrl, base, requests } = await setup({
    '/bad.zip': (res) => res.end('Not a ZIP'),
    '/loop': (res) => res.writeHead(302, { location: '/loop' }).end(),
    '/invalid': (res) => res.writeHead(302, { location: 'file:///tmp/SKILL.md' }).end(),
    '/missing-location': (res) => res.writeHead(302).end(),
    '/broken.zip': (res) => res.destroy(),
  });
  for (const file of ['/bad.zip', '/missing.zip', '/loop', '/invalid', '/missing-location', '/broken.zip']) {
    const response = await importUrl(`${base}${file}`);
    expect(response.status).toBe(400);
  }
  expect(requests.filter((url) => url === '/loop')).toHaveLength(6);
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('bounds advertised and streamed downloads and expanded archive size', async () => {
  const bytes = await archive({ 'SKILL.md': markdown, 'large.bin': Buffer.alloc(SKILL_IMPORT_MAX_BYTES + 1) });
  const { storage, importUrl, base } = await setup({
    '/advertised.zip': (res) => res.writeHead(200, { 'content-length': SKILL_IMPORT_MAX_BYTES + 1 }).end(),
    '/SKILL.md': (res) => {
      res.writeHead(200, { 'transfer-encoding': 'chunked' });
      res.end('x'.repeat(SKILL_FILE_MAX_BYTES + 1));
    },
    '/expanded.zip': (res) => res.end(bytes),
  });
  for (const file of ['/advertised.zip', '/SKILL.md', '/expanded.zip']) {
    const response = await importUrl(`${base}${file}`);
    expect(response.status).toBe(413);
  }
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('times out a stalled response body and returns a stable download error', async () => {
  const { storage, importUrl, base } = await setup({ '/SKILL.md': (res) => {
    res.writeHead(200);
    res.write('---\n');
  } });
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout(50));
  const response = await importUrl(`${base}/SKILL.md`);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_DOWNLOAD_TIMEOUT' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});
