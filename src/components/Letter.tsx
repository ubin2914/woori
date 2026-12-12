import { useEffect, useState } from 'react';
import { Calendar, Heart, X } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import type { DateRequest, Member } from '../data/types';
import { fmtDate, fmtShort } from '../lib/date';
import { josa } from '../lib/josa';

// paper colours per sender colour: body, fold line
const PAPER = {
  blue: { body: '#B0DEF4', line: '#8FC3DC' },
  pink: { body: '#FCD4E2', line: '#E3A9BE' },
} as const;

const HEART = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';

// flat paper envelope: one embossed V fold, faint grain. The flap flips up when opened.
export function Envelope({ color, open }: { color: Member['color']; open?: boolean }) {
  const p = PAPER[color];
  const id = `grain-${color}`;
  return (
    <svg className={`envelope${open ? ' open' : ''}`} width="140" height="98" viewBox="0 0 140 98" aria-hidden="true">
      <defs>
        <filter id={id} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.37  0 0 0 0 0.42  0 0 0 0.16 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <rect x="2" y="2" width="136" height="94" rx="8" fill={p.body} />
      <rect x="2" y="2" width="136" height="94" rx="8" fill={p.body} filter={`url(#${id})`} />
      <g className="flap">
        <path d="M2 10 Q2 2 10 2 H130 Q138 2 138 10 V18 Q70 62 2 18 Z" fill="#FFFFFF" fillOpacity="0.45" />
        <path d="M2 18 Q70 62 138 18" fill="none" stroke={p.line} strokeWidth="1.2" />
        <path transform="translate(63 31) scale(0.583)" d={HEART} fill="#FFFFFF" stroke={p.line} strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// small envelope for a calendar cell
export function MiniEnvelope({ color }: { color: Member['color'] }) {
  const p = PAPER[color];
  return (
    <svg className="mini-env" width="18" height="13" viewBox="0 0 18 13" aria-hidden="true">
      <rect x="0.5" y="0.5" width="17" height="12" rx="1.5" fill={p.body} />
      <path d="M1 1.2 L9 7.2 L17 1.2" fill="none" stroke={p.line} strokeWidth="0.9" strokeLinejoin="round" />
    </svg>
  );
}

function useEscape(fn: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fn();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [fn]);
}

// Depth 1: a letter has arrived. Depth 2 (stacked): the opened letter with the two answers.
export function LetterWin({ req: req0 }: { req: DateRequest }) {
  const s = useStore();
  const req = s.requests.find((r) => r.id === req0.id) ?? req0;
  const from = memberById(s, req.requesterId);
  const me = memberById(s, s.meId);
  const fromName = from.nickname || from.name;
  const [opening, setOpening] = useState(false);
  const [reading, setReading] = useState(false);
  const [hearts, setHearts] = useState(false);
  const close = s.closeSheet;
  useEscape(reading ? () => setReading(false) : close);

  const open = () => {
    if (opening) return;
    setOpening(true);
    void s.readLetter(req.id);
    setTimeout(() => setReading(true), 380);
  };
  const answer = async (yes: boolean) => {
    if (!(await s.respond(req.id, yes))) return;
    if (yes) { setHearts(true); s.showToast('데이트가 확정됐어요'); setTimeout(close, 700); }
    else { s.showToast(`${fromName}에게 다른 날 만나자고 전했어요`); close(); }
  };

  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="win letter-win" role="dialog" aria-modal="true" aria-label="데이트 요청 편지">
        <div className="win-h">
          <span className="win-date">{fmtShort(req.date)}</span>
          <button className="x-btn" onClick={close} aria-label="닫기"><X /></button>
        </div>
        <h3 className="letter-t">{josa(fromName, '이가', '가')} 데이트 요청을 했어요!</h3>
        <button className={`env-btn${req.readAt ? '' : ' arrive'}`} onClick={open} aria-label="편지 열기">
          <Envelope color={from.color} open={opening} />
        </button>
        <p className="letter-hint">{req.readAt ? '편지를 눌러 다시 읽어보세요.' : '편지를 눌러 열어보세요.'}</p>
      </div>

      {reading && (
        <>
          <div className="scrim top" onClick={() => { setReading(false); setOpening(false); }} />
          <div className="letter-pop" role="dialog" aria-modal="true" aria-label="편지">
            <article className={`paper paper-${from.color} rise`}>
              <div className="paper-h"><span>{fmtDate(req.date)}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="#E5484D" stroke="#E5484D" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={HEART} /></svg></div>
              <h2>이날 우리 만날까?</h2>
              <p className="body">{req.message || '이날 같이 보내고 싶어.'}</p>
              <p className="from">From. {fromName}</p>
            </article>
            <div className="letter-acts">
              <button className={`btn me-${me.color}`} disabled={s.busy} onClick={() => answer(true)}><Heart />나도 좋아!</button>
              <button className="btn offb" disabled={s.busy} onClick={() => answer(false)}><Calendar />다른 날 만나자</button>
            </div>
            {hearts && <span className="heart-pop" aria-hidden="true"><Heart /></span>}
          </div>
        </>
      )}
    </>
  );
}
