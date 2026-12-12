import type { CalEvent, DateRequest, Member, Unavailable } from '../data/types';
import type { Anniversary } from './anniversaries';
import { inRange, type Ymd } from './date';

export type DayBg = 'none' | 'unavailable' | 'date' | 'anniv' | 'pink' | 'blue';
export interface DayInfo {
  bg: DayBg; pending: boolean; events: CalEvent[]; annivs: Anniversary[];
  request?: DateRequest; unavailableBy: string[]; dots: ('pink' | 'blue' | 'anniv' | 'date')[];
}

/** Priority: unavailable > confirmed date > our anniversary; events are dots only. Only data the viewer may see is passed in. */
export function dayInfo(d: Ymd, events: CalEvent[], requests: DateRequest[], unavailable: Unavailable[], annivs: Anniversary[], members: Member[]): DayInfo {
  const evs = events.filter((e) => inRange(d, e.startDate, e.endDate));
  const an = annivs.filter((a) => a.date === d);
  const req = requests.find((r) => r.date === d && (r.status === 'pending' || r.status === 'confirmed'));
  const un = unavailable.filter((u) => u.date === d).map((u) => u.userId);
  const color = (id: string) => members.find((m) => m.id === id)?.color ?? 'pink';
  // Background only for: 못 만나 > 데이트 확정 > 우리 기념일. Personal events and special days never paint the cell.
  const ours = an.some((x) => x.kind !== 'general');
  let bg: DayBg = 'none';
  if (un.length) bg = 'unavailable';
  else if (req?.status === 'confirmed') bg = 'date';
  else if (ours) bg = 'anniv';
  const dots: DayInfo['dots'] = [];
  if (bg !== 'date' && req?.status === 'confirmed') dots.push('date');
  if (bg !== 'anniv' && ours) dots.push('anniv');
  for (const c of [...new Set(evs.map((e) => color(e.authorId)))]) dots.push(c);
  return { bg, pending: req?.status === 'pending', events: evs, annivs: an, request: req, unavailableBy: un, dots: dots.slice(0, 3) };
}
