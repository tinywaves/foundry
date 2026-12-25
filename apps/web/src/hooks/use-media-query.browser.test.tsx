import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { renderHook } from 'vitest-browser-react';
import { useMediaQuery } from './use-media-query';

it('reads the first match synchronously and follows a replacement query', async () => {
  await page.viewport(1000, 700);
  const matches = vi.fn();
  const { result, rerender } = await renderHook<string, boolean>((query = '(min-width: 1000px)') => {
    const isMatch = useMediaQuery(query);
    matches(isMatch);
    return isMatch;
  });
  expect(matches).toHaveBeenNthCalledWith(1, true);

  await rerender('(min-height: 720px)');
  expect(result.current).toBe(false);
  await page.viewport(1000, 720);
  await expect.poll(() => result.current).toBe(true);
});
