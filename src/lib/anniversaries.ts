import { addDays, diffDays, parts, sameDayInYear, ymd, type Ymd } from './date';

export type AnnivKind = 'start' | 'hundred' | 'year' | 'birthday' | 'general';
export interface Anniversary { date: Ymd; name: string; kind: AnnivKind; key: string }

export const GENERAL_DAYS: { md: string; name: string; key: string }[] = [
  { md: '01-01', name: '새해', key: 'newyear' },
  { md: '01-14', name: '다이어리데이', key: 'diary' },
  { md: '02-14', name: '발렌타인데이', key: 'valentine' },
  { md: '03-03', name: '삼겹살데이', key: 'samgyeopsal' },
  { md: '03-14', name: '화이트데이', key: 'white' },
  { md: '04-14', name: '블랙데이', key: 'black' },
  { md: '05-14', name: '로즈데이', key: 'rose' },
  { md: '06-14', name: '키스데이', key: 'kiss' },
  { md: '07-14', name: '실버데이', key: 'silver' },
  { md: '08-14', name: '그린데이', key: 'green' },
  { md: '09-14', name: '포토데이', key: 'photo' },
  { md: '10-14', name: '와인데이', key: 'wine' },
  { md: '10-31', name: '핼러윈', key: 'halloween' },
  { md: '11-11', name: '빼빼로데이', key: 'pepero' },
  { md: '11-14', name: '무비데이', key: 'movie' },
  { md: '12-14', name: '허그데이', key: 'hug' },
  { md: '12-24', name: '크리스마스이브', key: 'xmaseve' },
  { md: '12-25', name: '크리스마스', key: 'xmas' },
  { md: '12-31', name: '올해의 마지막 날', key: 'yearend' },
];

/** Keys shown in settings. Couple + birthday kinds plus each general day. */
export type AnnivPrefs = Record<string, boolean>;
export const isShown = (prefs: AnnivPrefs, key: string) => prefs[key] !== false;

/** Day count: the start day is day 1. */
export const dayCount = (start: Ymd, today: Ymd) => diffDays(start, today) + 1;

export interface AnnivInput { startedOn: Ymd; birthdays: { name: string; date: Ymd | null }[]; prefs: AnnivPrefs }

/** All anniversaries with a date in [from, to]. */
export function anniversariesBetween(inp: AnnivInput, from: Ymd, to: Ymd): Anniversary[] {
  const out: Anniversary[] = [];
  const { startedOn: s, prefs } = inp;
  const [fy] = parts(from), [ty] = parts(to);
  const push = (a: Anniversary) => { if (a.date >= from && a.date <= to) out.push(a); };

  if (isShown(prefs, 'start')) push({ date: s, name: '처음 사귄 날', kind: 'start', key: 'start' });
  if (isShown(prefs, 'hundred')) {
    const lo = Math.max(1, Math.ceil(dayCount(s, from) / 100));
    for (let k = lo; ; k++) {
      const d = addDays(s, k * 100 - 1);
      if (d > to) break;
      push({ date: d, name: `${(k * 100).toLocaleString()}일`, kind: 'hundred', key: 'hundred' });
    }
  }
  const [sy] = parts(s);
  for (let y = fy; y <= ty; y++) {
    if (isShown(prefs, 'year') && y > sy) push({ date: sameDayInYear(s, y), name: `${y - sy}주년`, kind: 'year', key: 'year' });
    if (isShown(prefs, 'birthday')) for (const b of inp.birthdays) if (b.date) push({ date: sameDayInYear(b.date, y), name: `${b.name} 생일`, kind: 'birthday', key: 'birthday' });
    for (const g of GENERAL_DAYS) if (isShown(prefs, g.key)) { const [m, d] = g.md.split('-').map(Number); push({ date: ymd(y, m, d), name: g.name, kind: 'general', key: g.key }); }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Nearest anniversary on or after today (looks up to 2 years ahead). */
export function nextAnniversary(inp: AnnivInput, today: Ymd): Anniversary | undefined {
  return anniversariesBetween(inp, today, addDays(today, 731))[0];
}
