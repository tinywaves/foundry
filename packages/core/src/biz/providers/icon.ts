import { Buffer, isUtf8 } from 'node:buffer';
import { iconLimit } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';

function invalid() {
  return new ServiceError('INVALID_ICON', 'Expected a PNG, JPEG, WebP, GIF or SVG icon up to 1 MiB', 400);
}

function isSvg(bytes: Buffer) {
  if (!isUtf8(bytes) || bytes.includes(0)) {
    return false;
  }
  const xml = bytes.toString('utf8')
    .replaceAll(/<!--(?:[^-]|-(?!-))*-->/g, '')
    .trim()
    .replace(/^<\?xml\s[^?]*\?>\s*/, '')
    .replace(/^<!DOCTYPE\s+svg\b[^<>[]*>\s*/, '');
  const root = (/^<svg\s[^<>]*>/).exec(xml)?.[0];
  const namespace = /\sxmlns\s*=\s*(["'])http:\/\/www\.w3\.org\/2000\/svg\1/;
  if (!root || !namespace.test(root)) {
    return false;
  }
  return root.endsWith('/>') ? xml === root : (/<\/svg\s*>$/).test(xml);
}

function encode(bytes: Buffer) {
  if (bytes.length > iconLimit || bytes.length < 12) {
    throw invalid();
  }
  const prefix = bytes.subarray(0, 12).toString('hex');
  let type;
  if (prefix.startsWith('89504e470d0a1a0a')) {
    type = 'png';
  } else if (prefix.startsWith('ffd8ff')) {
    type = 'jpeg';
  } else if ((/^474946383[79]61/).test(prefix)) {
    type = 'gif';
  } else if (prefix.startsWith('52494646') && prefix.endsWith('57454250')) {
    type = 'webp';
  } else if (isSvg(bytes)) {
    type = 'svg+xml';
  } else {
    throw invalid();
  }
  return `data:image/${type};base64,${bytes.toString('base64')}`;
}

export function validateIcon(icon: string) {
  const data = icon.slice(icon.indexOf(',') + 1);
  if (encode(Buffer.from(data, 'base64')) !== icon) {
    throw invalid();
  }
}
