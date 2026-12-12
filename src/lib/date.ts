// All calendar dates are plain 'YYYY-MM-DD' strings in Asia/Seoul. No Date-with-timezone math.
export type Ymd = string;
export type Ym = string; // 'YYYY-MM'

const pad = (n: number) => String(n).padStart(2, '0');

export function ymd(y: number, m: number, d: number): Ymd {
  return `${y}-${pad(m)}-${pad(d)}`;
}
export function parts(s: Ymd): [number, number, number] {
  const [y, m, d] = s.split('-').map(Number);
  return [y, m, d];
}
/** Today in Seoul, regardless of device time zone. */
export function todaySeoul(now: Date = new Date()): Ymd {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(now); // en-CA gives YYYY-MM-DD
}
/** Milliseconds until next Seoul midnight. */
export function msToSeoulMidnight(now: Date = new Date()): number {
  const seoulNow = now.getTime() + 9 * 3600e3;
  const next = Math.floor(seoulNow / 864e5 + 1) * 864e5;
  return next - seoulNow + 500;
}
const toDays = (s: Ymd) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; };
const fromDays = (n: number): Ymd => { const t = new Date(n * 864e5); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };

export const addDays = (s: Ymd, n: number): Ymd => fromDays(toDays(s) + n);
/** b - a in days */
export const diffDays = (a: Ymd, b: Ymd): number => toDays(b) - toDays(a);
export const weekday = (s: Ymd): number => ((toDays(s) % 7) + 7 + 4) % 7; // 1970-01-01 was Thursday
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Same month/day in year y; Feb 29 falls back to Feb 28 in common years. */
export function sameDayInYear(s: Ymd, y: number): Ymd {
  const [, m, d] = parts(s);
  return ymd(y, m, Math.min(d, daysInMonth(y, m)));
}

export const ymOf = (s: Ymd): Ym => s.slice(0, 7);
export function addMonths(ym: Ym, n: number): Ym {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}
/** 6x7 grid of dates starting on Sunday. */
export function monthGrid(ym: Ym): Ymd[] {
  const first = `${ym}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export function inRange(s: Ymd, a: Ymd, b: Ymd) { return s >= a && s <= b; }

const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function fmtDate(s: Ymd): string {
  const [y, m, d] = parts(s);
  return `${y}. ${m}. ${d} (${WD[weekday(s)]})`;
}
export function fmtShort(s: Ymd): string {
  const [, m, d] = parts(s);
  return `${m}월 ${d}일 ${WD[weekday(s)]}요일`;
}
export function dday(from: Ymd, to: Ymd): string {
  const n = diffDays(from, to);
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`;
}
