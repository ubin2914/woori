import { describe, expect, it } from 'vitest';
import type { DateRequest, DateWord, DayShot } from '../data/types';
import { buildRecap, recapReady, recapYears, spread, type RecapInput } from './recap';

let n = 0;
const req = (date: string, title = '', o: Partial<DateRequest> = {}): DateRequest => ({ id: `r${++n}`, date, requesterId: 'a', status: 'confirmed', respondedBy: 'a', message: '', readAt: null, title, memo: '', titleBy: 'a', ...o });
const shot = (date: string, authorId: string, text = ''): DayShot => ({ id: `s${++n}`, date, authorId, path: 'x', text, url: `u${n}`, at: `${date}T10:00:00Z` });
const base = (o: Partial<RecapInput> = {}): RecapInput => ({ year: 2025, today: '2025-12-31', anniv: { startedOn: '2025-03-01', birthdays: [], prefs: {} }, requests: [], shots: [], albumPhotos: [], albumName: () => '', words: [], ...o });

describe('recap', () => {
  it('opens on Dec 31, not before, and past years stay', () => {
    expect(recapReady(2025, '2025-03-01', '2025-12-30')).toBe(false);
    expect(recapReady(2025, '2025-03-01', '2025-12-31')).toBe(true);
    expect(recapYears('2024-05-01', '2025-12-30')).toEqual([2024]);
    expect(recapYears('2024-05-01', '2026-01-01')).toEqual([2025, 2024]);
  });
  it('counts only confirmed dates of the year up to today', () => {
    const r = buildRecap(base({ today: '2025-12-31', requests: [req('2025-04-01'), req('2025-04-01'), req('2025-06-01', '', { status: 'pending' }), req('2026-01-01'), req('2025-12-31')] }));
    expect(r.dates).toBe(2);
    expect(r.days).toBe(306);
    expect(buildRecap(base({ year: 2026, today: '2026-12-31' })).days).toBe(365);
  });
  it('best month: most dates, a tie goes to the later one', () => {
    const r = buildRecap(base({ requests: ['2025-05-01', '2025-05-02', '2025-09-01', '2025-09-08', '2025-10-01'].map((d) => req(d)) }));
    expect(r.best).toMatchObject({ month: 9, n: 2 });
    expect(buildRecap(base()).best).toBeNull();
  });
  it('trips give the line its places and drop the word 여행 from keywords', () => {
    const r = buildRecap(base({ requests: [req('2025-04-01', '통영 여행'), req('2025-04-02', '통영 여행'), req('2025-08-01', '남해 여행')] }));
    expect(r.line).toBe('통영부터 남해까지, 함께 떠난 우리의 첫해');
    expect(r.keywords.map((k) => k.text)).toEqual(['여행', '통영', '남해']);
  });
  it('has something to say in an empty year', () => {
    const r = buildRecap(base());
    expect(r).toMatchObject({ dates: 0, photos: [], talks: [], keywords: [], line: '서로가 있어서 좋았던 우리의 첫해' });
  });
  it('conversations: both voices first; an unanswered letter never shows', () => {
    const w = (date: string, authorId: string, text: string): DateWord => ({ id: `w${++n}`, ref: 'x', date, authorId, text, at: date, kind: 'date' });
    const r = buildRecap(base({
      requests: [req('2025-04-01'), req('2025-05-01'), req('2025-06-01', '', { status: 'pending', message: '비밀 편지' }), req('2025-07-01', '', { respondedBy: 'b', message: '보고 싶어' })],
      shots: [shot('2025-04-01', 'a', '하나'), shot('2025-05-01', 'a', '둘'), shot('2025-05-01', 'b', '셋')], words: [w('2025-05-01', 'a', '넷')],
    }));
    expect(r.talks.map((t) => t.date)).toEqual(['2025-04-01', '2025-05-01', '2025-07-01']);
    expect(r.talks[1].lines.map((l) => l.text)).toEqual(['둘', '셋', '넷']);
    expect(JSON.stringify(r)).not.toContain('비밀 편지');
  });
  it('photos: at most six, in order, no repeats', () => {
    const ds = Array.from({ length: 9 }, (_, i) => `2025-0${i + 1}-15`);
    const r = buildRecap(base({ requests: ds.map((d) => req(d)), shots: ds.flatMap((d) => [shot(d, 'a'), shot(d, 'b')]) }));
    expect(r.photos).toHaveLength(6);
    expect(new Set(r.photos.map((p) => p.id)).size).toBe(6);
    expect(spread([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
  });
});
