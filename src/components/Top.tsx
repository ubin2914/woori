import { Bell, ChevronRight, Settings } from 'lucide-react';
import { annivColor, annivIcon } from '../lib/annivIcons';
import { live, useStore } from '../data/store';
import { dayCount, nextAnniversary } from '../lib/anniversaries';
import { dday, fmtShort } from '../lib/date';
import { useAnnivInput, useToday } from './hooks';

export function Header() {
  const open = useStore((s) => s.openSettings);
  const openInbox = useStore((s) => s.openInbox);
  const unread = useStore((s) => s.inbox.filter((n) => !n.readAt).length);
  return (
    <header className="top">
      <div className="brand"><img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" width="40" height="34" /><span>우리</span></div>
      <div className="top-acts">
        <button className="icon-btn bell" onClick={openInbox} aria-label={unread ? `알림 ${unread}개 안 읽음` : '알림'}><Bell />{unread > 0 && <i className="bell-dot" />}</button>
        <button className="icon-btn" onClick={open} aria-label="설정"><Settings /></button>
      </div>
    </header>
  );
}

export function Hero() {
  const today = useToday();
  const start = useStore((s) => s.couple.startedOn);
  const n = dayCount(start, today);
  // next confirmed date, as a short line under the number; blank when none (line height kept)
  const next = useStore((s) => s.requests.filter((r) => r.status === 'confirmed' && r.date >= today).map((r) => r.date).sort()[0]);
  const gap = next ? Math.round((Date.parse(next) - Date.parse(today)) / 864e5) : -1;
  const line = gap === 0 ? '오늘 우리 데이트가 있어요' : gap === 1 ? '내일 우리 데이트가 있어요' : gap > 1 ? `${gap}일 뒤 우리 데이트가 있어요` : '\u00a0';
  return (
    <section className="hero" aria-label="함께한 날">
      <p className="hero-k">우리가 함께한 날</p>
      <h1 className="hero-n">{n > 0 ? `D+${n.toLocaleString()}` : dday(today, start)}</h1>
      <p className="hero-s">{line}</p>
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
      <div className="sec-h"><h2>다음 우리 데이트</h2>{pending > 0 && <span className="tag wait">대기 {pending}</span>}</div>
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
