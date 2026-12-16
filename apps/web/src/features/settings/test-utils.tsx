import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import '../../app/fonts.css';
import { afterEach, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { definitions, settingKey } from '@foundry/contracts';
import { App } from '../../app/app';
import { client, queryClient } from '../../app/client';

export async function mount(path: string) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [path] });
  vi.spyOn(client, 'subscribe').mockReturnValue(vi.fn());
  await render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

export function mockLanguages(languages: string[]) {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- These tests run in a real browser.
  return vi.spyOn(Navigator.prototype, 'languages', 'get').mockReturnValue(languages);
}

beforeEach(() => {
  mockLanguages(['en-US']);
  vi.spyOn(client, 'ping').mockResolvedValue({ service: 'foundry', status: 'ok', apiVersion: 1 });
  vi.spyOn(client.settings, 'fonts').mockResolvedValue(['Example Sans', 'Example Mono']);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  queryClient.clear();
});

export function mockSettings() {
  const settings = settingKey.options.map((key) => ({ key, value: definitions[key].defaultValue, updatedAt: null }));
  vi
    .spyOn(client.settings, 'list')
    .mockImplementation(() => Promise.resolve(structuredClone(settings)));
  const save = vi.spyOn(client.settings, 'set').mockImplementation((change) => {
    const item = { ...change, updatedAt: Date.now() };
    Object.assign(settings.find(({ key }) => key === item.key)!, item);
    return Promise.resolve(item);
  });
  return save;
}
