import { useEffect, useState } from 'react';

const INTERVAL_MS = 15_000;

/** The current time, updated often enough for "in 5 minutes" to stay true. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
