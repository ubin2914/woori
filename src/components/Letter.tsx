import { useEffect, useState } from 'react';
import { haptic, hapticTrigger } from '../lib/haptics';
import { X } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import type { DateRequest, Member } from '../data/types';
import { fmtDate, fmtShort, parts } from '../lib/date';

const HEART = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';

// flat pastel envelopes in the sender's colour: closed = unread, open = read
const ENV = import.meta.glob('../assets/envelope/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const envUrl = (color: Member['color'], open: boolean, small: boolean) => ENV[`../assets/envelope/${open ? 'open' : 'closed'}-${color}${small ? '-small' : ''}.svg`];

export function Envelope({ color, open }: { color: Member['color']; open?: boolean }) {
  return <img className={`envelope${open ? ' open' : ''}`} src={envUrl(color, !!open, false)} width={110} alt="" aria-hidden="true" draggable={false} />;
}

// small envelope for a calendar cell or the legend
export function MiniEnvelope({ color, open }: { color: Member['color']; open?: boolean }) {
  return <img className="mini-env" src={envUrl(color, !!open, true)} width={20} alt="" aria-hidden="true" draggable={false} />;
}

function useEscape(fn: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fn();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [fn]);
}

// A letter has arrived: tap the envelope and the window crossfades into the letter.
// view: read again later (sent or already answered) - no answer buttons, nothing to edit
export function LetterWin({ req: req0, view, onClose, onAccepted }: { req: DateRequest; view?: boolean; onClose?(): void; onAccepted?(): void }) {
  const s = useStore();
  const req = s.requests.find((r) => r.id === req0.id) ?? req0;
  const from = memberById(s, req.requesterId);
  const me = memberById(s, s.meId);
  const fromName = from.nickname || from.name;
  // several days sent together read as one letter
  const days = req.batch ? s.requests.filter((r) => r.batch === req.batch && r.status === req.status).map((r) => r.date).sort() : [];
  const all = days.length ? days : [req.date];
  const more = all.length > 1 ? ` 외 ${all.length - 1}일` : '';
  const dayList = all.map((d, i) => { const [, m, dd] = parts(d); return i && parts(all[i - 1])[1] === m ? `${dd}일` : `${m}월 ${dd}일`; }).join(' · ');
  const [reading, setReading] = useState(!!view);
  const close = onClose ?? s.closeSheet;
  useEscape(close);

  const open = () => { setReading(true); void s.readLetter(req.id); };
  const answer = async (yes: boolean) => {
    haptic();
    if (!(await s.respond(req.id, yes))) return;
    s.showToast(yes ? '우리의 데이트가 확정됐어요' : `${fromName}에게 다른 날 만나자고 전했어요`);
    if (yes && onAccepted) return onAccepted(); // straight to the title + memo window
    close();
  };

  return (
    <>
      <div className="scrim" onClick={close} />
      {!reading ? (
        <div key="env" className="win letter-win" role="dialog" aria-modal="true" aria-label="데이트 요청 편지">
          <div className="win-h">
            <span className="win-date">{fmtShort(all[0])}{more}</span>
            <button className="x-btn" onClick={close} aria-label="닫기"><X /></button>
          </div>
          <h3 className="letter-t">{fromName}에게 데이트 요청이 왔어요!</h3>
          <button className="env-btn" onClick={open} aria-label="편지 열기"><Envelope color={from.color} /></button>
          <p className="letter-hint">{req.readAt ? '편지를 눌러 다시 읽어보세요.' : '편지를 눌러 열어보세요.'}</p>
        </div>
      ) : (
        <div key="paper" className="win letter-read" role="dialog" aria-modal="true" aria-label="편지">
          <article className={`paper paper-${from.color}`}>
            <div className="paper-h"><span>{all.length > 1 ? dayList : fmtDate(req.date)}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="#E5484D" stroke="#E5484D" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={HEART} /></svg></div>
            <h2>{all.length > 1 ? '이 날들 우리 만날까?' : '이날 우리 만날까?'}</h2>
            <p className="body">{req.message || '이날 같이 보내고 싶어.'}</p>
            <p className="from">From. {fromName}</p>
          </article>
          {view ? <div className="letter-acts one"><button className="btn" onClick={close}>닫기</button></div> : <div className="letter-acts">
            <button ref={hapticTrigger} className={`btn me-${me.color}`} disabled={s.busy} onClick={() => answer(true)}>수락</button>
            <button ref={hapticTrigger} className="btn offb" disabled={s.busy} onClick={() => answer(false)}>거절</button>
          </div>}
        </div>
      )}
    </>
  );
}
