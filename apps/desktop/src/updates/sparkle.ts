import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { macBuildVersion } from '../../../../scripts/release-info';
import type { Installer } from '../../../desktop-updates';
import type { Logger } from '@foundry/logging/node';
import { releasesURL } from './releases';
import type { RequestUpdate } from './releases';

export async function installWithSparkle(
  helper: string,
  logger: Logger,
  file: string,
  { version, size }: Installer,
  request: RequestUpdate,
  signal: AbortSignal,
  canRelaunch: () => Promise<boolean>,
) {
  // Sparkle requires an HTTP(S) enclosure. Serve only the selected, verified
  // DMG on loopback so the network download still respects Foundry's proxy.
  const server = createServer();
  const token = randomUUID();
  const build = macBuildVersion(version);
  try {
    const response = await request(`${releasesURL}/download/v${version}/${path.basename(file)}.sig`, AbortSignal.any([
      signal,
      AbortSignal.timeout(20_000),
    ]));
    if (!response.ok) {
      throw Object.assign(new Error('Missing Sparkle signature'), { code: 'MISSING_SIGNATURE' });
    }
    const text = await response.text();
    const signature = text.trim();
    if (!(/^[A-Z0-9+/]{86}==$/i).test(signature)) {
      throw Object.assign(new Error('Invalid Sparkle signature'), { code: 'INVALID_SIGNATURE' });
    }
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing update feed address');
    }
    const base = `http://127.0.0.1:${address.port}/${token}`;
    const feed = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel><title>Foundry</title><item>
    <sparkle:version>${build}</sparkle:version>
    <sparkle:shortVersionString>${version}</sparkle:shortVersionString>
    <enclosure url="${base}/Foundry.dmg" length="${size}" type="application/octet-stream" sparkle:edSignature="${signature}"/>
  </item></channel>
</rss>`;
    let hasRequestedFile = false;
    server.on('request', (req, res) => {
      if (req.method === 'GET' && req.url === `/${token}/appcast.xml`) {
        res.writeHead(200, { 'Content-Type': 'application/xml' }).end(feed);
      } else if (!hasRequestedFile && req.method === 'GET' && req.url === `/${token}/Foundry.dmg`) {
        hasRequestedFile = true;
        res.writeHead(200, { 'Content-Length': size, 'Content-Type': 'application/octet-stream' });
        void pipeline(createReadStream(file), res, { signal }).catch((error: unknown) => logger.log('update.transfer.failed', {}, error));
      } else if (hasRequestedFile && req.method === 'POST' && req.url === `/${token}/install`) {
        server.close();
        void canRelaunch().then((approved) => res.writeHead(approved ? 204 : 409).end()).catch((error: unknown) => {
          logger.log('update.prepare.failed', {}, error);
          res.writeHead(500).end();
        });
      } else {
        res.writeHead(404).end();
      }
    });
    signal.throwIfAborted();
    const helperProcess = spawn(helper, [
      `${base}/appcast.xml`,
      build,
      logger.logs,
      logger.current().traceId,
      logger.level,
    ], { detached: true, stdio: 'ignore' });
    helperProcess.unref();
    // On success the helper quits this process before it exits.
    const [code] = await once(helperProcess, 'exit');
    throw Object.assign(new Error(`Sparkle exited before relaunch (${code})`), { code: 'CHILD_EXIT' });
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
