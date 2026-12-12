import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { memberById, useStore, visibleEvents } from '../data/store';
import { MiniEnvelope } from './Letter';
import { anniversariesBetween } from '../lib/anniversaries';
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

  return (
    <section className="sec" aria-label="캘린더">
      <div className="cal-h">
        <h2>{y}. {m}</h2>
        <div className="cal-nav">
          {month !== ymOf(today) && <button className="btn ghost" onClick={goToday}>오늘</button>}
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="이전 달"><ChevronLeft /></button>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="다음 달"><ChevronRight /></button>
        </div>
      </div>
      <div className="cal-wd">{WD.map((w, i) => <span key={w} className={i === 0 ? 'sun' : ''}>{w}</span>)}</div>
      <div className="cal-grid">
        {grid.map((d) => {
          const info = dayInfo(d, events, s.requests, s.unavailable, annivs, s.members);
          const out = ymOf(d) !== month;
          const sel = sheet && selected === d;
          const incoming = info.request?.status === 'pending' && info.request.requesterId !== s.meId;
          const label = [
            d, info.annivs.map((a) => a.name).join(', '), info.request?.status === 'confirmed' ? '데이트 확정' : incoming ? (info.request!.readAt ? '받은 데이트 편지' : '읽지 않은 데이트 편지') : info.pending ? '데이트 응답 대기' : '',
            info.unavailableBy.length ? '만남 불가' : '', info.events.length ? `일정 ${info.events.length}개` : '',
          ].filter(Boolean).join(', ');
          return (
            <button key={d} className={`cell bg-${info.bg}${out ? ' out' : ''}${sel ? ' sel' : ''}${d === today ? ' today' : ''}${info.pending && !incoming ? ' wait' : ''}`} onClick={() => openDay(d)} aria-label={label}>
              <span className="num">{parts(d)[2]}</span>
              {info.annivs[0] && info.bg === 'anniv' && <span className="cap">{info.annivs[0].name}</span>}
              {info.request?.status === 'confirmed' && <Heart className="cell-heart" aria-hidden="true" />}
              {incoming && <span className={`cell-letter${info.request!.readAt ? '' : ' unread'}`}><MiniEnvelope color={memberById(s, info.request!.requesterId).color} /></span>}
              <span className="dots">{info.dots.map((c, i) => <i key={i} className={`dot ${c}`} />)}</span>
            </button>
          );
        })}
      </div>
      <div className="legend small">
        <span><i className="sw date" />데이트</span><span><i className="sw anniv" />기념일</span><span><i className="sw wait" />보낸 요청</span><span><MiniEnvelope color={s.members.find((m) => m.id !== s.meId)?.color ?? 'blue'} />받은 편지</span><span><i className="sw off" />못 만나</span>
      </div>
    </section>
  );
}
