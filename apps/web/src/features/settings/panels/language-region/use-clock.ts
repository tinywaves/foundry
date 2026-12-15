import { useEffect, useState } from 'react';

export function useClock(interval: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setTimeout(refresh, interval - Date.now() % interval);
    addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      removeEventListener('focus', refresh);
    };
  }, [interval, now]);
  return now;
}
