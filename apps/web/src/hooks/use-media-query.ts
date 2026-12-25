import { useCallback, useMemo, useSyncExternalStore } from 'react';

// eslint-disable-next-line unicorn/consistent-boolean-name -- Keep the conventional React hook name.
export function useMediaQuery(query: string) {
  const media = useMemo(() => matchMedia(query), [query]);
  const subscribe = useCallback((notify: () => void) => {
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }, [media]);
  return useSyncExternalStore(subscribe, () => media.matches);
}
