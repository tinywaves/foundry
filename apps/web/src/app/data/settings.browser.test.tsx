import { afterEach, expect, expectTypeOf, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { QueryClientProvider } from '@tanstack/react-query';
import { colorTheme, desktopEnabled, inAppDuration, interfaceFont } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { client, queryClient } from './client';
import { getSetting, hasLoadedSettings, saveSetting, useSetting } from './settings';
import { subscribeToUpdates } from './live-updates';

afterEach(() => {
  vi.restoreAllMocks();
  queryClient.clear();
});

it('shares one indexed settings cache across React and imperative reads', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const list = vi.spyOn(client.settings, 'list').mockReturnValue(read.promise);
  expect(hasLoadedSettings()).toBe(false);
  expect(getSetting(colorTheme)).toBe('system');
  expect(list).not.toHaveBeenCalled();
  const { result, unmount } = await renderHook(() => ({
    color: useSetting(colorTheme),
    font: useSetting(interfaceFont),
  }), {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  expectTypeOf(result.current.color).toEqualTypeOf<'system' | 'light' | 'dark'>();
  expectTypeOf(result.current.font).toEqualTypeOf<string>();
  expectTypeOf(getSetting(desktopEnabled)).toEqualTypeOf<'on' | 'off'>();
  expectTypeOf(getSetting(inAppDuration)).toEqualTypeOf<'3' | '5' | '10' | 'manual'>();
  expect(result.current.color).toBe('system');
  read.resolve([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await expect.poll(() => result.current.color).toBe('light');
  expect(hasLoadedSettings()).toBe(true);
  expect(getSetting(colorTheme)).toBe('light');
  expect(getSetting(interfaceFont)).toBe('system');
  vi.spyOn(client.settings, 'set').mockResolvedValue({ key: colorTheme, value: 'dark', updatedAt: 2 });
  await saveSetting({ key: colorTheme, value: 'dark' });
  expect(getSetting(colorTheme)).toBe('dark');
  await expect.poll(() => result.current.color).toBe('dark');
  await unmount();
  expect(getSetting(colorTheme)).toBe('dark');
  expect(list).toHaveBeenCalledOnce();
});

it('refreshes subscribers on live updates and keeps cached values through a failed refresh', async () => {
  const subscribe = vi.spyOn(client, 'subscribe').mockReturnValue(vi.fn());
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const renders = vi.fn();
  const { result } = await renderHook(() => {
    renders();
    return useSetting(colorTheme);
  }, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  await expect.poll(hasLoadedSettings).toBe(true);
  const unsubscribe = subscribeToUpdates();
  const refresh = subscribe.mock.calls[0][0];
  list.mockResolvedValue([{ key: colorTheme, value: 'dark', updatedAt: 1 }]);
  refresh();
  await expect.poll(() => result.current).toBe('dark');
  const count = renders.mock.calls.length;
  list.mockResolvedValue([
    { key: colorTheme, value: 'dark', updatedAt: 1 },
    { key: inAppDuration, value: '5', updatedAt: 2 },
  ]);
  refresh();
  await expect.poll(() => getSetting(inAppDuration)).toBe('5');
  list.mockRejectedValueOnce(new Error('Offline'));
  refresh();
  await expect.poll(() => queryClient.isFetching()).toBe(0);
  expect(getSetting(colorTheme)).toBe('dark');
  expect(renders).toHaveBeenCalledTimes(count);
  list.mockResolvedValue([{ key: colorTheme, value: 'system', updatedAt: null }]);
  refresh();
  await expect.poll(() => result.current).toBe('system');
  expect(getSetting(inAppDuration)).toBe('3');
  unsubscribe();
});

it('reconciles a late write response with a newer change from another window', async () => {
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  const { result } = await renderHook(() => useSetting(colorTheme), {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  await expect.poll(hasLoadedSettings).toBe(true);
  const pending = saveSetting({ key: colorTheme, value: 'light' });
  list.mockResolvedValue([{ key: colorTheme, value: 'dark', updatedAt: 2 }]);
  await queryClient.invalidateQueries();
  await expect.poll(() => result.current).toBe('dark');
  write.resolve({ key: colorTheme, value: 'light', updatedAt: 1 });
  await pending;
  expect(getSetting(colorTheme)).toBe('dark');
});
