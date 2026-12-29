import { queryOptions, useQuery } from '@tanstack/react-query';
import { definitions, settingKey, sitesModel } from '@foundry/contracts';
import type { SettingChange, SettingKey } from '@foundry/contracts';
import { client, pageSource, queryClient } from './client';
import { providerList } from './provider-list';

type Settings = {
  readonly [K in SettingKey]: typeof definitions[K] extends { choices: ReadonlyArray<infer V> }
    ? V
    : string;
};

const defaults = Object.fromEntries(
  settingKey.options.map((key) => [key, definitions[key].defaultValue]),
) as Settings;

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: async () => {
    const rows = await client.settings.list();
    const values: Record<SettingKey, string> = { ...defaults };
    for (const { key, value } of rows) {
      values[key] = value;
    }
    return values as Settings;
  },
  networkMode: 'always',
  refetchOnWindowFocus: pageSource && pageSource !== 'local' ? 'always' : false,
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
});

export function useSettings() {
  return useQuery(settingsQuery);
}

export function useSetting<K extends SettingKey>(key: K): Settings[K] {
  const { data } = useQuery({ ...settingsQuery, select: (settings) => settings[key] });
  return data ?? defaults[key];
}

export function hasLoadedSettings() {
  return queryClient.getQueryData(settingsQuery.queryKey) !== undefined;
}

export function getSetting<K extends SettingKey>(key: K): Settings[K] {
  return queryClient.getQueryData(settingsQuery.queryKey)?.[key] ?? defaults[key];
}

export async function saveSetting(change: SettingChange | { key: SettingKey; reset: true }) {
  const previous = getSetting(change.key);
  const saved = 'reset' in change
    ? await client.settings.reset(change.key)
    : await client.settings.set(change);
  const current = queryClient.getQueryData(settingsQuery.queryKey);
  if (saved.key === sitesModel && saved.value !== previous) {
    void queryClient.invalidateQueries({ queryKey: providerList.queryKey }, { cancelRefetch: false });
  }
  if (current?.[saved.key] === saved.value) {
    return saved;
  }
  if (current?.[saved.key] === previous) {
    queryClient.setQueryData(settingsQuery.queryKey, { ...current, [saved.key]: saved.value });
  } else {
    // A concurrent change can make a late write response older than the cached value.
    await queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
  }
  return saved;
}
