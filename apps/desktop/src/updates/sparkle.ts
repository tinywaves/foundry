import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { macBuildVersion } from '../../../../scripts/release-info';
import type { Installer } from '../../../desktop-updates';
import { logUpdate } from './log';
import { releasesURL } from './releases';
import type { RequestUpdate } from './releases';

export async function installWithSparkle(
  helper: string,
  log: string,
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
      throw new Error('Missing Sparkle signature');
    }
    const text = await response.text();
    const signature = text.trim();
    if (!(/^[A-Z0-9+/]{86}==$/i).test(signature)) {
      throw new Error('Invalid Sparkle signature');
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
        void pipeline(createReadStream(file), res, { signal }).catch((error: unknown) => logUpdate('Update transfer failed', error));
      } else if (hasRequestedFile && req.method === 'POST' && req.url === `/${token}/install`) {
        server.close();
        void canRelaunch().then((approved) => res.writeHead(approved ? 204 : 409).end()).catch((error: unknown) => {
          logUpdate('Could not prepare installation', error);
          res.writeHead(500).end();
        });
      } else {
        res.writeHead(404).end();
      }
    });
    const output = await open(log, 'a', 0o600);
    try {
      signal.throwIfAborted();
      const helperProcess = spawn(helper, [`${base}/appcast.xml`, build], {
        detached: true,
        stdio: ['ignore', 'ignore', output.fd],
      });
      helperProcess.unref();
      // On success the helper quits this process before it exits.
      const [code] = await once(helperProcess, 'exit');
      throw new Error(`Sparkle exited before relaunch (${code})`);
    } finally {
      await output.close();
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
