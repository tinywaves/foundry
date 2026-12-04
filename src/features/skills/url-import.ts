import { Buffer } from 'node:buffer';
import { SKILL_FILE_MAX_BYTES, SKILL_IMPORT_MAX_BYTES } from '@dhzh/foundry-shared';

import { parseSkillUrl, SkillFileError } from './contracts';
import { readArchivedSkills } from './local-import';
import type { SkillImportSource } from './local-import';

const DOWNLOAD_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 5;

// Download endpoints may supply their filename in Content-Disposition instead of the URL.
function responseFilename(response: Response, url: URL): string {
  const disposition = response.headers.get('content-disposition') ?? '';
  const encoded = (/(?:^|;)\s*filename\*=UTF-8''([^;]*)/iu).exec(disposition)?.[1];
  const plain = (/(?:^|;)\s*filename=("[^"]*"|[^;]*)/iu).exec(disposition);
  try {
    return encoded === undefined
      ? (plain ? plain[1].trim().replaceAll(/^"|"$/gu, '') : decodeURIComponent(url.pathname.split('/').at(-1) ?? ''))
      : decodeURIComponent(encoded.trim());
  } catch {
    throw new SkillFileError('SKILL_IMPORT_UNSUPPORTED_URL_FILE', 'Use a .skill, .zip, or SKILL.md file URL', 400);
  }
}

export async function readUrlSkills(source: string): Promise<SkillImportSource> {
  let url = parseSkillUrl(source);
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response = await fetch(url, { signal, redirect: 'manual' });
      try {
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location');
          if (!location || redirects === MAX_REDIRECTS) {
            throw new SkillFileError('SKILL_IMPORT_DOWNLOAD_FAILED', 'The download redirected too many times or has no destination', 400);
          }
          url = parseSkillUrl(location, url);
          continue;
        }
        if (!response.ok || !response.body) {
          throw new SkillFileError('SKILL_IMPORT_DOWNLOAD_FAILED', 'Unable to download the skill file', 400);
        }
        const filename = responseFilename(response, url);
        const isMarkdown = filename === 'SKILL.md';
        if ((!isMarkdown && !(/\.(?:skill|zip)$/iu).test(filename))
          || (/text\/html|application\/xhtml\+xml/iu).test(response.headers.get('content-type') ?? '')) {
          throw new SkillFileError('SKILL_IMPORT_UNSUPPORTED_URL_FILE', 'Use a direct .skill, .zip, or SKILL.md file URL, not a folder or HTML page', 400);
        }
        const maxBytes = isMarkdown ? SKILL_FILE_MAX_BYTES : SKILL_IMPORT_MAX_BYTES;
        const assertSize = (size: number): void => {
          if (size > maxBytes) {
            throw new SkillFileError(isMarkdown ? 'SKILL_IMPORT_SKILL_MD_TOO_LARGE' : 'SKILL_IMPORT_TOO_LARGE', isMarkdown ? 'SKILL.md must be at most 2 MiB' : 'Skills must be at most 32 MiB', 413);
          }
        };
        assertSize(Number(response.headers.get('content-length') ?? 0));
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of response.body) {
          const buffer = Buffer.from(chunk);
          size += buffer.length;
          assertSize(size);
          chunks.push(buffer);
        }
        const bytes = Buffer.concat(chunks);
        return isMarkdown
          ? { isBatch: false, candidates: [{ source: 'SKILL.md', entries: [{ path: 'SKILL.md', contents: bytes.toString('base64') }] }] }
          : await readArchivedSkills(bytes);
      } finally {
        // Also stop unused redirect/error bodies so connections and downloads do not linger.
        if (!response.body?.locked) {
          try {
            await response.body?.cancel();
          } catch { /* Preserve the download or validation error. */ }
        }
      }
    }
  } catch (error) {
    if (error instanceof SkillFileError) {
      throw error;
    }
    throw new SkillFileError(signal.aborted ? 'SKILL_IMPORT_DOWNLOAD_TIMEOUT' : 'SKILL_IMPORT_DOWNLOAD_FAILED', signal.aborted ? 'The download timed out; try again or import the file locally' : 'Unable to download the skill file', 400);
  }
  throw new SkillFileError('SKILL_IMPORT_DOWNLOAD_FAILED', 'Unable to download the skill file', 400);
}
