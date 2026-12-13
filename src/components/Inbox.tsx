import { Camera, CalendarHeart, ChartColumn, ChevronLeft, Mail, MessageCircle } from 'lucide-react';
import { useStore } from '../data/store';
import { addDays, todaySeoul } from '../lib/date';
import type { InboxItem } from '../data/types';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
// Seoul calendar day of an ISO timestamp
const seoulDay = (iso: string) => {
  const t = new Date(new Date(iso).getTime() + 9 * 36e5);
  return { day: t.toISOString().slice(0, 10), wd: WD[t.getUTCDay()], time: t.toISOString().slice(11, 16) };
};
const dayLabel = (d: string, wd: string) => {
  const today = todaySeoul();
  if (d === today) return '오늘';
  if (d === addDays(today, -1)) return '어제';
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 (${wd})`;
};
const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 6e4);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  return seoulDay(iso).time;
};
const icon = (n: InboxItem) => n.kind === 'anniversary_on' ? <CalendarHeart /> : n.url.includes('shot=') ? <Camera /> : n.url.includes('report=') ? <ChartColumn /> : n.title.includes('한마디') ? <MessageCircle /> : <Mail />;

/** Full-screen notification list: cards grouped by day, newest first; a red dot until each one is opened. */
export function Inbox() {
  const items = useStore((s) => s.inbox);
  const close = useStore((s) => s.closeSheet);
  const open = useStore((s) => s.openInboxItem);
  const groups: { label: string; list: InboxItem[] }[] = [];
  for (const n of items) {
    const { day, wd } = seoulDay(n.at);
    const label = dayLabel(day, wd);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.list.push(n); else groups.push({ label, list: [n] });
  }
  return (
    <div className="page inbox-page" role="dialog" aria-modal="true" aria-label="알림">
      <header className="page-h inbox-h">
        <button className="icon-btn sq" onClick={close} aria-label="뒤로"><ChevronLeft /></button>
        <h1>알림</h1>
        <span className="inbox-h-sp" />
      </header>
      <div className="page-b">
        {!groups.length && <p className="muted small inbox-empty">아직 알림이 없어요</p>}
        {groups.map((g) => (
          <section key={g.label} className="inbox-g">
            <h4 className="inbox-d">{g.label}</h4>
            {g.list.map((n) => (
              <button key={n.id} type="button" className="inbox-card" onClick={() => open(n)}>
                <span className={`inbox-ic ${n.kind === 'anniversary_on' ? 'an' : 'dt'}`}>{icon(n)}</span>
                <span className="inbox-t">
                  {n.body ? <><small>{n.title}</small><b>{n.body}</b></> : <b>{n.title}</b>}
                </span>
                <span className="inbox-side"><time>{ago(n.at)}</time>{!n.readAt && <i className="inbox-new" aria-label="안 읽음" />}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
