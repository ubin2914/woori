import { useEffect, useMemo, useRef, useState } from 'react';
import { haptic } from '../lib/haptics';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { memberById, useStore, visibleEvents } from '../data/store';
import { MiniEnvelope } from './Letter';
import { anniversariesBetween } from '../lib/anniversaries';
import { annivIcon } from '../lib/annivIcons';
import { addMonths, monthGrid, parts, ymOf } from '../lib/date';
import { dayInfo } from '../lib/dayKind';
import { useAnnivInput, useToday } from './hooks';

const WD = ['일', '월', '화', '수', '목', '금', '토'];

export function Calendar() {
  const today = useToday();
  const s = useStore();
  const { month, setMonth, goToday, openDay, selected, sheet } = s;
  const grid = useMemo(() => monthGrid(month), [month]);
  const inp = useAnnivInput();
  const annivs = useMemo(() => anniversariesBetween(inp, grid[0], grid[41]), [inp, grid]);
  const events = visibleEvents(s);
  const [y, m] = month.split('-').map(Number);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  // long-press a day, then drag across days to pick a range
  const gridRef = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<{ a: string; b: string } | null>(null);
  const pickRef = useRef<{ a: string; b: string } | null>(null);
  const openRange = useStore((st) => st.openRange);
  useEffect(() => {
    const el = gridRef.current; if (!el) return;
    let timer = 0, sx = 0, sy = 0, startDay = '';
    const dayAt = (x: number, y: number) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-day]')?.dataset.day;
    const set = (v: { a: string; b: string } | null) => { pickRef.current = v; setPick(v); };
    const start = (e: TouchEvent) => {
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY; startDay = dayAt(sx, sy) ?? '';
      if (!startDay) return;
      timer = window.setTimeout(() => { set({ a: startDay, b: startDay }); haptic(); swipe.current = null; }, 400);
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!pickRef.current) { if (Math.hypot(t.clientX - sx, t.clientY - sy) > 8) clearTimeout(timer); return; }
      e.preventDefault();
      const d = dayAt(t.clientX, t.clientY); if (d && d !== pickRef.current.b) set({ a: pickRef.current.a, b: d });
    };
    const end = (e: TouchEvent) => {
      clearTimeout(timer);
      const p = pickRef.current; if (!p) return;
      e.preventDefault(); set(null); swipe.current = null;
      openRange(p.a, p.b);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', () => { clearTimeout(timer); set(null); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return () => { clearTimeout(timer); el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); };
  }, [openRange]);
  // while dragging use the live pick; after release keep the chosen range lit while its window is open
  const span = pick ?? (s.sheet === 'day' && s.selected && s.rangeEnd ? { a: s.selected, b: s.rangeEnd } : null);
  const lo = span ? (span.a < span.b ? span.a : span.b) : '', hi = span ? (span.a < span.b ? span.b : span.a) : '';
  const inPick = (d: string) => !!span && d >= lo && d <= hi;
  const pickCount = pick ? Math.round((Date.parse(hi) - Date.parse(lo)) / 864e5) + 1 : 0;

  return (
    <section className="sec cal-sec" aria-label="캘린더"
      onTouchStart={(e) => { const t = e.touches[0]; swipe.current = { x: t.clientX, y: t.clientY }; }}
      onTouchEnd={(e) => {
        const st = swipe.current; swipe.current = null; if (!st || pickRef.current) return;
        const t = e.changedTouches[0]; const dx = t.clientX - st.x, dy = t.clientY - st.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) setMonth(addMonths(month, dx < 0 ? 1 : -1));
      }}>
      <div className="cal-h">
        <h2>{y}. {m}</h2>
        {pickCount > 1 && <span className="pick-count" aria-live="polite">{pickCount}일 선택</span>}
        <div className="cal-nav">
          {month !== ymOf(today) && <button className="btn ghost" onClick={goToday}>오늘</button>}
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="이전 달"><ChevronLeft /></button>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="다음 달"><ChevronRight /></button>
        </div>
      </div>
      <div className="cal-board">
      <div className="cal-wd">{WD.map((w, i) => <span key={w} className={i === 0 ? 'sun' : ''}>{w}</span>)}</div>
      <div className="cal-grid" ref={gridRef}>
        {grid.map((d, i) => {
          const info = dayInfo(d, events, s.requests, s.unavailable, annivs, s.members);
          const out = ymOf(d) !== month;
          const sel = sheet && selected === d;
          const rq = info.request;
          const incoming = rq?.status === 'pending' && rq.requesterId !== s.meId;
          // several days in one letter: the envelope sits on the first day only, the dashed outline stays on every day
          const firstOfBatch = !rq?.batch || !s.requests.some((r) => r.batch === rq.batch && r.status === rq.status && r.date < rq.date);
          const ours = info.annivs.find((a) => a.kind !== 'general'), special = info.annivs.find((a) => a.kind === 'general');
          const label = [
            d, info.annivs.map((a) => a.name).join(', '), info.request?.status === 'confirmed' ? '우리의 데이트 확정' : incoming ? (info.request!.readAt ? '받은 데이트 편지' : '읽지 않은 데이트 편지') : info.pending ? (info.request?.readAt ? '보낸 편지, 읽음' : '보낸 편지, 안 읽음') : '',
            info.unavailableBy.length ? '만남 불가' : '', info.events.length ? `일정 ${info.events.length}개` : '',
          ].filter(Boolean).join(', ');
          return (
            <button key={d} className={`cell bg-${info.bg}${i % 7 === 0 ? ' sun' : ''}${out ? ' out' : ''}${sel ? ' sel' : ''}${d === today ? ' today' : ''}${info.pending ? ' wait' : ''}${inPick(d) ? ' picking' : ''}`} data-day={d} onClick={() => openDay(d)} aria-label={label}>
              <span className="num">{parts(d)[2]}</span>
              {ours ? <span className="cap">{ours.name}</span> : rq?.status === 'confirmed' && rq.title ? <span className="cap rec-cap">{rq.title}</span> : special && annivIcon(special) ? <img className="cap-ico" src={annivIcon(special)} alt="" aria-hidden="true" width={16} height={16} draggable={false} /> : null}
              {rq?.status === 'pending' && firstOfBatch && <span className={`cell-letter${rq.readAt || !incoming ? '' : ' unread'}`}><MiniEnvelope color={memberById(s, info.request!.requesterId).color} open={!!info.request!.readAt} /></span>}
              <span className="dots">{info.dots.map((c, i) => <i key={i} className={`dot ${c}`} />)}</span>
            </button>
          );
        })}
      </div>
      </div>
      <div className="legend small">
        {[...s.members].sort((a) => (a.id === s.meId ? -1 : 1)).map((m) => <span key={m.id}><i className={`dot ${m.color}`} />{m.nickname || m.name} 일정</span>)}<span><i className="sw date" />데이트</span><span><i className="sw wait" />수락 대기</span><span><i className="sw anniv" />우리 기념일</span><span><i className="sw off" />못 만나</span>
      </div>
    </section>
  );
}
