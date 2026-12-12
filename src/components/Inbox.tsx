import { CalendarHeart, Mail } from 'lucide-react';
import { useStore } from '../data/store';
import { Sheet } from './Sheet';
import { addDays, todaySeoul } from '../lib/date';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
// Seoul calendar day and time of an ISO timestamp
const seoul = (iso: string) => {
  const t = new Date(new Date(iso).getTime() + 9 * 36e5);
  return { day: t.toISOString().slice(0, 10), time: t.toISOString().slice(11, 16), wd: WD[t.getUTCDay()] };
};
const dayLabel = (d: string, wd: string) => {
  const today = todaySeoul();
  if (d === today) return '오늘';
  if (d === addDays(today, -1)) return '어제';
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 (${wd})`;
};

export function Inbox() {
  const items = useStore((s) => s.inbox);
  const close = useStore((s) => s.closeSheet);
  const go = useStore((s) => s.openLink);
  // group by the day each notification was sent (newest first)
  const groups: { label: string; list: typeof items }[] = [];
  for (const n of items) {
    const { day, wd } = seoul(n.at);
    const label = dayLabel(day, wd);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.list.push(n); else groups.push({ label, list: [n] });
  }
  return (
    <Sheet title="알림" onClose={close} center>
      {!groups.length && <p className="muted small inbox-empty">아직 알림이 없어요</p>}
      <div className="inbox">
        {groups.map((g) => (
          <section key={g.label}>
            <h4 className="inbox-d">{g.label}</h4>
            {g.list.map((n) => (
              <button key={n.id} type="button" className={`inbox-i${n.readAt ? '' : ' new'}`} onClick={() => go(n.url)}>
                <span className={`inbox-ic ${n.kind === 'anniversary_on' ? 'an' : 'dt'}`}>{n.kind === 'anniversary_on' ? <CalendarHeart /> : <Mail />}</span>
                <span className="inbox-t"><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span>
                <time>{seoul(n.at).time}</time>
              </button>
            ))}
          </section>
        ))}
      </div>
    </Sheet>
  );
}
