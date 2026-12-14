import { Bell, ChevronRight, CircleHelp, Settings } from 'lucide-react';
import { startTour } from './Tour';
import { annivColor, annivIcon } from '../lib/annivIcons';
import { live, useStore } from '../data/store';
import { DAY_EMOJI, anniversariesBetween, dayCount, nextAnniversary } from '../lib/anniversaries';
import { dday, fmtShort } from '../lib/date';
import { useAnnivInput, useToday } from './hooks';

export function Header() {
  const open = useStore((s) => s.openSettings);
  const openInbox = useStore((s) => s.openInbox);
  const unread = useStore((s) => s.inbox.filter((n) => !n.readAt).length);
  return (
    <header className="top">
      <div className="brand"><img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" width="40" height="34" /><span>우리</span><button className="help-btn" onClick={startTour} aria-label="사용법 다시 보기"><CircleHelp /></button></div>
      <div className="top-acts">
        <button className="icon-btn bell" onClick={openInbox} aria-label={unread ? `알림 ${unread}개 안 읽음` : '알림'}><Bell />{unread > 0 && <i className="bell-dot" />}</button>
        <button className="icon-btn" data-tour="settings" onClick={open} aria-label="설정"><Settings /></button>
      </div>
    </header>
  );
}

export function Hero() {
  const today = useToday();
  const start = useStore((s) => s.couple.startedOn);
  const n = dayCount(start, today);
  // one line under the number: today's anniversary and/or today's date; blank on an ordinary day
  const inp = useAnnivInput();
  const ann = anniversariesBetween(inp, today, today).filter((a) => !(a.kind === 'start' && a.date === start));
  const dateToday = useStore((s) => s.requests.some((r) => r.status === 'confirmed' && r.date === today));
  const EMO: Record<string, string> = { hundred: '🎉', year: '🎉', birthday: '🎂', start: '💕' };
  // today's anniversary: our own sticker icon, and the name in the icon's colour
  const a0 = ann[0];
  const annEl = a0 ? (() => { const ic = annivIcon(a0), col = annivColor(a0); return <span style={col ? { color: col } : undefined}>오늘은 {a0.name}{ic ? <img className="hero-ico" src={ic} alt="" aria-hidden="true" width={18} height={18} /> : ` ${DAY_EMOJI[a0.key] ?? EMO[a0.kind] ?? ''}`}</span>; })() : null;
  const parts_ = dateToday ? [ann.length ? '우리의 데이트가 있어요' : '오늘 우리의 데이트가 있어요'] : [];
  return (
    <section className="hero" aria-label="함께한 날">
      <p className="hero-k">우리가 함께한 날</p>
      <h1 className="hero-n">{n > 0 ? `D+${n.toLocaleString()}` : dday(today, start)}</h1>
      <p className="hero-s">{annEl || parts_.length ? <>{annEl}{annEl && parts_.length ? ' · ' : ''}{parts_.join(' · ')}{dateToday && <svg className="hero-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.9 13.6a4.6 4.6 0 0 1 6.5-6.5l.6.6.6-.6a4.6 4.6 0 0 1 6.5 6.5Z" /></svg>}</> : '\u00a0'}</p>
      
    </section>
  );
}

export function NextDate() {
  const today = useToday();
  const req = useStore((s) => s.requests.filter((r) => r.status === 'confirmed' && r.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0]);
  const pending = useStore((s) => s.requests.filter((r) => live(r) && r.status === 'pending' && r.date >= today).length);
  const openDay = useStore((s) => s.openDay);
  return (
    <section className="sec">
      <div className="sec-h"><h2>다음 우리의 데이트</h2>{pending > 0 && <span className="tag wait">대기 {pending}</span>}</div>
      {req ? (
        <button className="next raised" onClick={() => openDay(req.date)}>
          <span className="next-d">{dday(today, req.date)}</span>
          <span className="next-t"><b>{fmtShort(req.date)}</b><span className="muted small">확정된 데이트</span></span>
          <ChevronRight className="chev" />
        </button>
      ) : (
        <div className="next empty raised">
          <span className="next-t"><b>아직 정한 날이 없어요</b><span className="muted small">아래 캘린더에서 보고 싶은 날을 눌러 보세요</span></span>
        </div>
      )}
    </section>
  );
}

export function Upcoming() {
  const today = useToday();
  const inp = useAnnivInput();
  const a = nextAnniversary(inp, today);
  const openDay = useStore((s) => s.openDay);
  if (!a) return null;
  return (
    <section className="sec">
      <div className="sec-h"><h2>다가오는 날</h2></div>
      <button className="upc" onClick={() => openDay(a.date)}>
        {annivIcon(a) && <img className="upc-ico" src={annivIcon(a)} alt="" aria-hidden="true" width={16} height={16} />}<span className="upc-t"><b style={{ color: annivColor(a) }}>{a.name}</b><span className="muted small">{fmtShort(a.date)}</span></span>
        <span className="tag anniv">{dday(today, a.date)}</span>
      </button>
    </section>
  );
}
