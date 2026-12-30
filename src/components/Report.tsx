import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useStore } from '../data/store';
import { DEMO } from '../config';
import { sb } from '../lib/supabase';
import { addMonths, daysInMonth, parts, ymOf, type Ym } from '../lib/date';
import { anniversariesBetween, dayCount, DAY_EMOJI } from '../lib/anniversaries';
import { annivColor, annivIcon } from '../lib/annivIcons';
import { useAnnivInput, useToday } from './hooks';
import { Tile, useShotDays } from './Album';
import { recapYears } from '../lib/recap';

/** Monthly report: days together, how many dates, wishes done, the days we spent, and that month's 우리의 한장. */
export function Report() {
  const s = useStore();
  const today = useToday();
  const inp = useAnnivInput();
  const [ym, setYm] = useState<Ym>(s.reportMonth ?? addMonths(ymOf(today), -1));
  const [y, m] = parts(`${ym}-01`);
  const first = `${ym}-01`;
  const last = `${ym}-${String(daysInMonth(y, m)).padStart(2, '0')}`;
  const end = last < today ? last : today;
  const current = ymOf(today) === ym;

  const datesIn = (a: Ym) => new Set(s.requests.filter((r) => r.status === 'confirmed' && ymOf(r.date) === a && r.date <= today).map((r) => r.date)).size;
  const n = datesIn(ym), prev = datesIn(addMonths(ym, -1));
  // only anniversaries we actually spent together: days that are also a confirmed date
  const ours = new Set(s.requests.filter((r) => r.status === 'confirmed').map((r) => r.date));
  const annivs = anniversariesBetween(inp, first, end).filter((a) => ours.has(a.date));
  const shots = useShotDays().filter((x) => ymOf(x.date) === ym && (x.mine || x.theirs)).reverse();
  const pairs = shots.filter((x) => x.mine && x.theirs).length;

  // that month's wishlist (the store only holds the month on screen)
  const [wish, setWish] = useState<{ done: number; all: number } | null>(null);
  useEffect(() => {
    let live = true;
    setWish(null);
    if (DEMO) { const w = s.wishes.filter((x) => x.month === ym); setWish({ done: w.filter((x) => x.done).length, all: w.length }); return; }
    sb.from('wishes').select('done').eq('month', ym).then((r) => { if (live && !r.error) setWish({ done: r.data.filter((x) => x.done).length, all: r.data.length }); });
    return () => { live = false; };
  }, [ym]); // eslint-disable-line react-hooks/exhaustive-deps

  const started = end >= inp.startedOn;
  const diff = n - prev;
  const recaps = recapYears(inp.startedOn, today);
  return (
    <div className="page report-page" role="dialog" aria-modal="true" aria-label={`${m}월의 우리`}>
      <header className="page-h inbox-h">
        <button className="icon-btn sq" onClick={s.closeSheet} aria-label="뒤로"><ChevronLeft /></button>
        <h1>{m}월의 우리</h1>
        <span className="rp-nav">
          <button className="icon-btn sq" onClick={() => setYm(addMonths(ym, -1))} disabled={ym <= ymOf(inp.startedOn)} aria-label="이전 달"><ChevronLeft /></button>
          <button className="icon-btn sq" onClick={() => setYm(addMonths(ym, 1))} disabled={current} aria-label="다음 달"><ChevronRight /></button>
        </span>
      </header>
      <div className="page-b rp">
        {recaps.map((r) => (
          <button key={r} type="button" className="rp-recap" onClick={() => { useStore.setState({ reportMonth: ym }); s.openRecap(r, true); }}>
            <span><b>{r} 우리의 연말결산</b><small>다시보기</small></span><Play aria-hidden="true" />
          </button>
        ))}
        {current && <p className="muted small rp-live">이번 달은 아직 쌓이는 중이에요</p>}
        <div className="rp-card rp-big">
          <small>우리가 함께한 지</small>
          <b>{started ? `D+${dayCount(inp.startedOn, end).toLocaleString()}` : '-'}</b>
        </div>
        <div className="rp-two">
          <div className="rp-card rp-date">
            <small>우리의 데이트</small>
            <b>{n}번</b>
            <span className="muted small">{diff === 0 ? '지난달과 같아요' : `지난달보다 ${diff > 0 ? '+' : ''}${diff}`}</span>
          </div>
          <div className="rp-card">
            <small>우리가 이룬 위시</small>
            <b>{wish ? `${wish.done}/${wish.all}` : '…'}</b>
            <span className="rp-bar"><i style={{ width: wish && wish.all ? `${(wish.done / wish.all) * 100}%` : 0 }} /></span>
          </div>
        </div>
        <div className="rp-card">
          <h4>우리가 함께한 기념일</h4>
          {!annivs.length ? <p className="muted small">이달엔 함께한 기념일이 없었어요</p> : (
            <ul className="rp-list">
              {annivs.map((a) => (
                <li key={a.date + a.name}>
                  <span className="rp-a">{annivIcon(a) ? <img src={annivIcon(a)} alt="" aria-hidden="true" width={16} height={16} /> : (DAY_EMOJI[a.key] ?? '🎉')}<b style={{ color: annivColor(a) }}>{a.name}</b></span>
                  <span className="muted small">{parts(a.date)[1]}. {parts(a.date)[2]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rp-card">
          <h4>우리의 한장 {pairs}쌍</h4>
          {!shots.length ? <p className="muted small">이달엔 우리 사진이 없어요</p> : (
            <div className="rp-shots">{shots.map((x) => <button key={x.date} type="button" className="tl" onClick={() => s.openShot(x.date)}><Tile day={x} /></button>)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
