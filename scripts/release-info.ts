export function releaseInfo(tag: string) {
  const match = (/^v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))(?:-(alpha|beta|rc)\.[1-9]\d*)?$/).exec(tag);
  if (!match) {
    throw new Error(`Invalid release tag: ${tag}`);
  }
  return {
    notes: `releases/${tag}.md`,
    version: tag.slice(1) as `${number}${string}`,
    channel: match.at(2) ?? 'latest',
    base: match[1],
  };
}

export function isNewerVersion(next: string, current: string) {
  const [target, pre] = next.split('-', 2);
  const [base, previous] = current.split('-', 2);
  const order = target.localeCompare(base, 'en', { numeric: true });
  return order === 0
    ? Boolean(previous) && (!pre || pre.localeCompare(previous, 'en', { numeric: true }) > 0)
    : order > 0;
}
