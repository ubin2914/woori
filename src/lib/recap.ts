// 우리의 연말결산: turns one year of our own records into the story's content.
// Everything is worked out on the phone from what is already loaded; nothing is sent anywhere.
// No randomness, so both people see the same story.
import type { AlbumPhoto, DateRequest, DateWord, DayShot } from '../data/types';
import { anniversariesBetween, dayCount, type AnnivInput } from './anniversaries';
import { diffDays, parts, type Ymd } from './date';

export interface RecapPhoto { id: string; url: string; thumb: string; label: string; title: string }
/** One day in the photo sequence: one photo, or both of ours side by side. */
export interface Slide { key: string; label: string; title: string; pics: { p: RecapPhoto; authorId: string }[] }
export interface Line { id: string; authorId: string; text: string; letter?: boolean }
export interface Talk { date: Ymd; title: string; lines: Line[] }
export interface Keyword { text: string; w: number }
export interface RecapData {
  year: number; first: boolean; days: number; dates: number; annivs: number;
  photoCount: number; photos: RecapPhoto[]; slides: Slide[];
  dayMarks: { total: number; from: number; to: number; dates: number[] };
  months: number[]; best: { month: number; n: number; titles: string[]; photos: RecapPhoto[] } | null;
  talks: Talk[]; keywords: Keyword[]; line: string; hue: number;
}
export interface RecapInput {
  year: number; today: Ymd; anniv: AnnivInput;
  requests: DateRequest[]; shots: DayShot[]; albumPhotos: AlbumPhoto[]; albumName(id: string): string; words: DateWord[];
}

/** Opens on December 31 of that year and stays open afterwards. */
export const recapReady = (year: number, startedOn: Ymd, today: Ymd) => `${year}-12-31` <= today && startedOn <= `${year}-12-31`;
export function recapYears(startedOn: Ymd, today: Ymd): number[] {
  const out: number[] = [];
  for (let y = parts(today)[0]; y >= parts(startedOn)[0]; y--) if (recapReady(y, startedOn, today)) out.push(y);
  return out;
}

// what a year was about, read from the titles we wrote. hue = the background colour that suits it
const THEMES: { key: string; label: string; re: RegExp; hue: number; line: string }[] = [
  { key: 'trip', label: '여행', re: /여행|바다|해변|펜션|캠핑|글램핑|호캉스|호텔|제주|부산|강릉|속초|여수|경주|전주|드라이브/, hue: 205, line: '여기저기 함께 떠난' },
  { key: 'eat', label: '맛집', re: /맛집|밥|고기|곱창|치킨|피자|파스타|초밥|스시|횟집|떡볶이|국수|라멘|돈까스|삼겹|갈비|버거|저녁|점심|브런치|먹/, hue: 28, line: '맛있는 걸 나눠 먹은' },
  { key: 'cafe', label: '카페', re: /카페|커피|디저트|빵|케이크|베이글|빙수/, hue: 34, line: '마주 앉아 오래 이야기한' },
  { key: 'show', label: '영화와 전시', re: /영화|무비|전시|미술|뮤지컬|연극|공연|콘서트|페스티벌|박물관/, hue: 262, line: '같은 장면을 함께 본' },
  { key: 'walk', label: '산책', re: /산책|한강|공원|피크닉|벚꽃|단풍|등산|숲|꽃|자전거|야경/, hue: 130, line: '나란히 오래 걸은' },
  { key: 'play', label: '놀이', re: /놀이|롯데월드|에버랜드|게임|보드|방탈출|노래방|볼링|야구|축구|스키|수영|쇼핑/, hue: 338, line: '신나게 놀고 많이 웃은' },
  { key: 'home', label: '집데이트', re: /집데이트|집콕|요리|넷플|홈/, hue: 48, line: '편하게 붙어 지낸' },
];

/** k items spread evenly over the list, first and last included. */
export function spread<T>(list: T[], k: number): T[] {
  if (list.length <= k) return list;
  if (k <= 1) return list.slice(-k || list.length);
  return Array.from({ length: k }, (_, i) => list[Math.round((i * (list.length - 1)) / (k - 1))]);
}

const place = (t: string) => t.replace(/\s*(여행|데이트|놀러)\s*$/, '').trim();
const hasWord = (t: string) => /[\p{L}\p{N}]/u.test(t);

export function buildRecap(i: RecapInput): RecapData {
  const { year, today } = i;
  const s = i.anniv.startedOn;
  const a = s > `${year}-01-01` ? s : `${year}-01-01`;
  const b = today < `${year}-12-31` ? today : `${year}-12-31`;
  const inYear = (d: Ymd) => d >= `${year}-01-01` && d <= b;
  const first = parts(s)[0] === year;

  const byDate = new Map<Ymd, DateRequest>();
  for (const r of i.requests) if (r.status === 'confirmed' && inYear(r.date)) byDate.set(r.date, r);
  const days = [...byDate.keys()].sort();
  const titleOf = (d: Ymd) => byDate.get(d)?.title?.trim() ?? '';

  // photos: one per day first, so a single busy day can't fill the story
  const md = (d: Ymd) => { const [, m, x] = parts(d); return `${m}월 ${x}일`; };
  const shotPhoto = (x: DayShot): RecapPhoto => ({ id: x.id, url: x.url!, thumb: x.thumb ?? x.url!, label: md(x.date), title: titleOf(x.date) || x.text });
  const shots = i.shots.filter((x) => x.url && inYear(x.date)).sort((p, q) => (p.date + p.id < q.date + q.id ? -1 : 1));
  const perDay = (list: DayShot[]) => { const seen = new Set<Ymd>(); const one: DayShot[] = [], rest: DayShot[] = []; for (const x of list) { (seen.has(x.date) ? rest : one).push(x); seen.add(x.date); } return { one, rest }; };
  const fillUp = (list: DayShot[], k: number) => { const { one, rest } = perDay(list); return [...spread(one, k), ...spread(rest, Math.max(0, k - one.length))].slice(0, k).sort((p, q) => (p.date + p.id < q.date + q.id ? -1 : 1)); };
  const album = i.albumPhotos.filter((x) => x.url && x.at.slice(0, 4) === String(year));
  const fromAlbum = spread([...album].sort((p, q) => (p.at + p.id < q.at + q.id ? -1 : 1)), shots.length ? Math.max(1, 6 - shots.length) : 6)
    .map((x): RecapPhoto => ({ id: x.id, url: x.url!, thumb: x.thumb ?? x.url!, label: i.albumName(x.albumId) || '우리의 앨범', title: '' }));
  const main = fillUp(shots, 6 - Math.min(fromAlbum.length, 6)).map(shotPhoto);
  const photos = [...main.slice(0, -1), ...fromAlbum, ...main.slice(-1)];

  // the sequence: days where both of us left a photo come first when there are too many
  const slideDays = [...new Set(shots.map((x) => x.date))];
  const both = slideDays.filter((x) => shots.filter((y) => y.date === x).length > 1);
  const chosen = new Set(both.length >= 6 ? spread(both, 6) : [...both, ...spread(slideDays.filter((x) => !both.includes(x)), 6 - both.length)]);
  const slides: Slide[] = slideDays.filter((x) => chosen.has(x)).map((x) => ({ key: x, label: md(x), title: titleOf(x), pics: shots.filter((y) => y.date === x).slice(0, 2).map((y) => ({ p: shotPhoto(y), authorId: y.authorId })) }));
  for (const p of fromAlbum.slice(0, Math.max(1, 6 - slides.length))) slides.splice(Math.max(0, slides.length - 1), 0, { key: p.id, label: '우리의 앨범', title: p.label, pics: [{ p, authorId: album.find((x) => x.id === p.id)!.authorId }] });

  // the month we met most (a tie goes to the later month)
  const months = Array.from({ length: 12 }, (_, m) => days.filter((d) => parts(d)[1] === m + 1).length);
  const top = Math.max(...months);
  const bm = months.lastIndexOf(top) + 1;
  const inBest = (d: Ymd) => parts(d)[1] === bm;
  const best = top > 0 ? {
    month: bm, n: top,
    titles: [...new Set(days.filter(inBest).map(titleOf).filter(Boolean))].slice(0, 6),
    photos: fillUp(shots.filter((x) => inBest(x.date)), 8).map(shotPhoto),
  } : null;

  // what we said: letter, photo lines and 한마디 of the same day, read as one small conversation
  const talks: (Talk & { score: number })[] = days.map((d) => {
    const r = byDate.get(d)!;
    const lines: Line[] = [];
    if (r.message.trim() && r.respondedBy && r.respondedBy !== r.requesterId) {
      lines.push({ id: `${r.id}m`, authorId: r.requesterId, text: r.message.trim(), letter: true }, { id: `${r.id}y`, authorId: r.respondedBy, text: '나도 보고 싶어' });
    }
    for (const x of shots) if (x.date === d && x.text.trim()) lines.push({ id: x.id, authorId: x.authorId, text: x.text.trim() });
    for (const w of i.words.filter((x) => x.date === d).sort((p, q) => (p.at < q.at ? -1 : 1))) lines.push({ id: w.id, authorId: w.authorId, text: w.text.trim() });
    const both = new Set(lines.map((l) => l.authorId)).size > 1;
    return { date: d, title: titleOf(d), lines: lines.slice(0, 3), score: lines.length + (both ? 3 : 0) };
  }).filter((t) => t.lines.length);
  const picked = [...talks].sort((p, q) => q.score - p.score || (p.date < q.date ? 1 : -1)).slice(0, 3)
    .sort((p, q) => (p.date < q.date ? -1 : 1)).map(({ date, title, lines }) => ({ date, title, lines }));

  // keywords: what the year was about, then the names we gave our days
  const titles = new Map<string, number>(); // name without "여행" → days
  for (const d of days) { const t = titleOf(d); if (t) titles.set(t, (titles.get(t) ?? 0) + 1); }
  const uniq = [...titles.keys()];
  const themes = THEMES.map((t) => ({ ...t, n: uniq.filter((x) => t.re.test(x)).length })).filter((t) => t.n > 0).sort((p, q) => q.n - p.n);
  const theme = themes[0];
  const kw = new Map<string, number>();
  for (const t of themes) if (t.n >= 2) kw.set(t.label, t.n + 2);
  for (const [t, n] of [...titles].reverse()) { const p = place(t); if (p && hasWord(p) && ![...kw.keys()].some((k) => k.includes(p))) kw.set(p, n); }
  const keywords = [...kw].map(([text, w]) => ({ text, w })).sort((p, q) => q.w - p.w).slice(0, 7);
  if (!keywords.length && days.length) keywords.push({ text: '우리', w: 3 }, { text: '데이트', w: 2 });

  // one line for the year; trips name the first and the last place
  const end = first ? '우리의 첫해' : '우리의 한 해';
  const places = [...new Set(uniq.filter((t) => /여행$/.test(t)).map(place).filter((p) => p && hasWord(p)))];
  const line = theme?.key === 'trip' && places.length >= 2 ? `${places[0]}부터 ${places[places.length - 1]}까지, 함께 떠난 ${end}`
    : theme ? `${theme.line} ${end}`
    : days.length ? `자주 만나고 많이 웃은 ${end}` : `서로가 있어서 좋았던 ${end}`;

  const ours = anniversariesBetween(i.anniv, a, b).filter((x) => byDate.has(x.date));
  return {
    year, first, days: Math.max(0, dayCount(a, b)), dates: days.length, annivs: new Set(ours.map((x) => x.date)).size,
    photoCount: shots.length + album.length, photos, slides,
    dayMarks: { total: diffDays(`${year}-01-01`, `${year}-12-31`) + 1, from: diffDays(`${year}-01-01`, a), to: diffDays(`${year}-01-01`, b), dates: days.map((x) => diffDays(`${year}-01-01`, x)) },
    months, best, talks: picked, keywords, line, hue: theme?.hue ?? 338,
  };
}
