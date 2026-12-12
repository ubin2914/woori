import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../data/store';
import { msToSeoulMidnight, todaySeoul } from '../lib/date';
import type { AnnivInput } from '../lib/anniversaries';

/** Seoul 'today', refreshed at midnight and when the app comes back to the foreground. */
export function useToday() {
  const [t, setT] = useState(todaySeoul());
  useEffect(() => {
    let id = 0;
    const tick = () => { setT(todaySeoul()); id = window.setTimeout(tick, msToSeoulMidnight()); };
    id = window.setTimeout(tick, msToSeoulMidnight());
    const vis = () => document.visibilityState === 'visible' && setT(todaySeoul());
    document.addEventListener('visibilitychange', vis);
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return t;
}

export function useAnnivInput(): AnnivInput {
  const couple = useStore((s) => s.couple);
  const members = useStore((s) => s.members);
  return useMemo(() => ({ startedOn: couple.startedOn, prefs: couple.annivPrefs, birthdays: members.map((m) => ({ name: m.nickname || m.name, date: m.birthday })) }), [couple, members]);
}
