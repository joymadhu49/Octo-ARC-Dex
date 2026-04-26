/**
 * Poll /api/stats on an interval. Replaces the old socket.io listener.
 *
 * The old code also appended to `recentActivity` from live events; without
 * persistent connections we no longer stream per-event updates. Activity feed
 * now reflects only actions taken by this user during the session.
 */
import { useEffect } from 'react';
import { usePoolStore } from '../store/usePoolStore';

const POLL_MS = 2 * 60_000; // 2 min — pool ratio shifts after every swap

export const useRealtime = () => {
  const setStats = usePoolStore((s) => s.setStats);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch('/api/stats');
        if (!res.ok) return;
        const data = await res.json();
        if (alive) setStats(data);
      } catch {
        /* ignore — transient network errors shouldn't break the UI */
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => { alive = false; clearInterval(id); };
  }, [setStats]);
};
