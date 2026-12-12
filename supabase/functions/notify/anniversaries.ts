import { addDays, diffDays, parts, sameDayInYear, ymd, type Ymd } from './date.ts';

export type AnnivKind = 'start' | 'hundred' | 'year' | 'birthday' | 'general';
export interface Anniversary { date: Ymd; name: string; kind: AnnivKind; key: string; desc?: string }

/** Emoji shown in a calendar cell instead of the name, to save space. */
export const DAY_EMOJI: Record<string, string> = {"newyear": "🎍", "diary": "📔", "valentine": "🍫", "samgyeopsal": "🥓", "white": "🍬", "black": "🍜", "rose": "🌹", "kiss": "💋", "silver": "💍", "green": "🌿", "photo": "📸", "wine": "🍷", "halloween": "🎃", "pepero": "🥢", "movie": "🎬", "hug": "🤗", "xmaseve": "🎅", "xmas": "🎄"};

export const GENERAL_DAYS: { md: string; name: string; key: string; desc: string }[] = [
  { md: '01-01', name: '새해', key: 'newyear', desc: '새해 첫날, 올해 소원을 같이 빌어요.' },
  { md: '01-14', name: '다이어리데이', key: 'diary', desc: '서로에게 다이어리를 선물하는 날.' },
  { md: '02-14', name: '발렌타인데이', key: 'valentine', desc: '초콜릿으로 마음을 전하는 날.' },
  { md: '03-03', name: '삼겹살데이', key: 'samgyeopsal', desc: '삼겹살 구워 먹는 날.' },
  { md: '03-14', name: '화이트데이', key: 'white', desc: '사탕으로 마음에 답하는 날.' },
  { md: '04-14', name: '블랙데이', key: 'black', desc: '짜장면 먹는 날, 우리는 같이 먹어요.' },
  { md: '05-14', name: '로즈데이', key: 'rose', desc: '장미꽃을 선물하는 날.' },
  { md: '06-14', name: '키스데이', key: 'kiss', desc: '뽀뽀로 사랑을 전하는 날.' },
  { md: '07-14', name: '실버데이', key: 'silver', desc: '은반지를 나누는 날.' },
  { md: '08-14', name: '그린데이', key: 'green', desc: '함께 숲길을 걷는 날.' },
  { md: '09-14', name: '포토데이', key: 'photo', desc: '같이 사진을 남기는 날.' },
  { md: '10-14', name: '와인데이', key: 'wine', desc: '와인 한잔 기울이는 날.' },
  { md: '10-31', name: '핼러윈', key: 'halloween', desc: '분장하고 같이 놀러 가는 날.' },
  { md: '11-11', name: '빼빼로데이', key: 'pepero', desc: '빼빼로를 주고받는 날.' },
  { md: '11-14', name: '무비데이', key: 'movie', desc: '같이 영화 보는 날.' },
  { md: '12-14', name: '허그데이', key: 'hug', desc: '꼭 안아주는 날.' },
  { md: '12-24', name: '크리스마스이브', key: 'xmaseve', desc: '크리스마스 전날, 둘만의 저녁.' },
  { md: '12-25', name: '크리스마스', key: 'xmas', desc: '함께 보내는 크리스마스.' },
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

  if (isShown(prefs, 'start')) push({ date: s, name: '처음 사귄 날', kind: 'start', key: 'start', desc: '우리가 처음 시작한 날.' });
  if (isShown(prefs, 'hundred')) {
    const lo = Math.max(1, Math.ceil(dayCount(s, from) / 100));
    for (let k = lo; ; k++) {
      const d = addDays(s, k * 100 - 1);
      if (d > to) break;
      push({ date: d, name: `${(k * 100).toLocaleString()}일`, kind: 'hundred', key: 'hundred', desc: `함께한 지 ${(k * 100).toLocaleString()}일 되는 날.` });
    }
  }
  const [sy] = parts(s);
  for (let y = fy; y <= ty; y++) {
    if (isShown(prefs, 'year') && y > sy) push({ date: sameDayInYear(s, y), name: `${y - sy}주년`, kind: 'year', key: 'year', desc: `사귄 지 ${y - sy}년 되는 날.` });
    if (isShown(prefs, 'birthday')) for (const b of inp.birthdays) if (b.date) push({ date: sameDayInYear(b.date, y), name: `${b.name} 생일`, kind: 'birthday', key: 'birthday', desc: `${b.name}의 생일, 축하해 주는 날.` });
    for (const g of GENERAL_DAYS) if (isShown(prefs, g.key)) { const [m, d] = g.md.split('-').map(Number); push({ date: ymd(y, m, d), name: g.name, kind: 'general', key: g.key, desc: g.desc }); }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Nearest anniversary on or after today (looks up to 2 years ahead). */
export function nextAnniversary(inp: AnnivInput, today: Ymd): Anniversary | undefined {
  return anniversariesBetween(inp, today, addDays(today, 731))[0];
}
