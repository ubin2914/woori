import { describe, expect, it } from 'vitest';
import { addDays, dday, diffDays, monthGrid, sameDayInYear, todaySeoul, weekday, addMonths, msToSeoulMidnight } from './date';
import { anniversariesBetween, dayCount, nextAnniversary } from './anniversaries';

describe('date', () => {
  it('adds and diffs across months and leap years', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
    expect(diffDays('2024-12-31', '2025-01-01')).toBe(1);
  });
  it('weekday', () => { expect(weekday('2026-12-12')).toBe(6); expect(weekday('2026-11-29')).toBe(0); });
  it('Feb 29 falls back in common years', () => {
    expect(sameDayInYear('2024-02-29', 2025)).toBe('2025-02-28');
    expect(sameDayInYear('2024-02-29', 2028)).toBe('2028-02-29');
  });
  it('Seoul today ignores device zone', () => {
    expect(todaySeoul(new Date('2026-12-11T15:30:00Z'))).toBe('2026-12-12');
    expect(todaySeoul(new Date('2026-12-11T14:59:00Z'))).toBe('2026-12-11');
  });
  it('ms to midnight', () => {
    const ms = msToSeoulMidnight(new Date('2026-12-11T14:59:00Z'));
    expect(ms).toBeGreaterThan(59e3); expect(ms).toBeLessThan(61e3 + 1000);
  });
  it('month grid starts on Sunday, 42 cells', () => {
    const g = monthGrid('2026-12');
    expect(g.length).toBe(42); expect(weekday(g[0])).toBe(0); expect(g).toContain('2026-12-31');
  });
  it('addMonths', () => { expect(addMonths('2026-12', 1)).toBe('2027-01'); expect(addMonths('2026-01', -1)).toBe('2025-12'); });
  it('dday', () => { expect(dday('2026-12-12', '2026-12-12')).toBe('D-DAY'); expect(dday('2026-12-12', '2026-12-19')).toBe('D-7'); });
});

describe('anniversaries', () => {
  const inp = { startedOn: '2025-06-01', birthdays: [{ name: '지민', date: '2000-02-29' }], prefs: {} };
  it('start day is D+1', () => { expect(dayCount('2025-06-01', '2025-06-01')).toBe(1); });
  it('100 days counts the start day', () => {
    const a = anniversariesBetween(inp, '2025-09-01', '2025-09-30').find(x => x.kind === 'hundred');
    expect(a?.date).toBe('2025-09-08'); expect(a?.name).toBe('100일');
  });
  it('yearly on calendar date', () => {
    expect(anniversariesBetween(inp, '2026-06-01', '2026-06-01').map(x => x.name)).toContain('1주년');
  });
  it('leap birthday', () => {
    expect(anniversariesBetween(inp, '2027-02-28', '2027-02-28').map(x => x.name)).toContain('지민 생일');
  });
  it('general days and hiding', () => {
    expect(anniversariesBetween(inp, '2026-12-25', '2026-12-25').map(x => x.name)).toEqual(['크리스마스']);
    expect(anniversariesBetween({ ...inp, prefs: { xmas: false } }, '2026-12-25', '2026-12-25')).toEqual([]);
  });
  it('next anniversary', () => { expect(nextAnniversary(inp, '2026-12-12')?.name).toBe('허그데이'); });
});
