import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, CalendarPlus, Heart, Lock } from 'lucide-react';
import { memberById, useStore, visibleEvents } from '../data/store';
import { anniversariesBetween } from '../lib/anniversaries';
import { dday, fmtShort, parts } from '../lib/date';
import { dayInfo } from '../lib/dayKind';
import { Sheet } from './Sheet';
import { josa } from '../lib/josa';
import { useAnnivInput, useToday } from './hooks';
import { LetterWin } from './Letter';

type Pop = null | 'date' | 'off';

// Depth 1: date title + three cards + that day's events.
// Depth 2: a centred popup above it (date request / unavailable). 일정 추가 opens the editor popup.
export function DaySheet() {
  const s = useStore();
  const today = useToday();
  const d = s.selected!;
  const inp = useAnnivInput();
  const info = dayInfo(d, visibleEvents(s), s.requests, s.unavailable, anniversariesBetween(inp, d, d), s.members);
  const me = memberById(s, s.meId);
  const partner = s.members.find((m) => m.id !== s.meId)!;
  const pName = partner.nickname || partner.name;
  const req = info.request;
  const myOff = info.unavailableBy.includes(me.id);
  const partnerOff = info.unavailableBy.includes(partner.id);
  const past = d < today;
  const [pop, setPop] = useState<Pop>(null);
  // a received letter keeps its window until closed, even after answering
  const [letter] = useState(req?.status === 'pending' && req.requesterId !== me.id ? req : null);
  const [, m, day] = parts(d);

  // short status line under the title
  const status = req?.status === 'confirmed' ? '데이트 확정'
    : req?.status === 'pending' ? (req.requesterId === me.id ? `${pName}의 답을 기다리는 중` : `${pName}에게 데이트 요청이 왔어요!`)
    : s.requests.some((r) => r.date === d && r.status === 'declined' && r.requesterId === me.id) ? `${josa(pName, '이', '가')} 다른 날 만나자고 했어요`
    : info.unavailableBy.length ? (myOff && partnerOff ? '둘 다 못 만나는 날' : myOff ? '내가 못 만나는 날' : `${josa(pName, '이', '가')} 못 만나는 날`)
    : '';

  if (letter) return <LetterWin req={letter} />;

  return (
    <Sheet title={<>{fmtShort(d)}<span className="day-sub">{dday(today, d)}{status && ` · ${status}`}</span></>} onClose={s.closeSheet} center>
      {info.annivs.length > 0 && <div className="annivs">{info.annivs.map((a) => <p key={a.name} className="anniv-line"><b>{a.name}</b>{a.desc && ` · ${a.desc}`}</p>)}</div>}

      <div className="cards3">
        <button className={`card3 me-${me.color}${req ? ' on' : ''}`} onClick={() => setPop('date')}><Heart />데이트 요청</button>
        <button className="card3" onClick={() => s.openEvent(null)}><CalendarPlus />일정 추가</button>
        <button className={`card3 off${myOff ? ' on' : ''}`} onClick={() => setPop('off')}><Ban />{myOff ? '못 만나 해제' : '이날은 못 만나'}</button>
      </div>

      <h4 className="day-h">일정</h4>
      {info.events.length === 0 ? <p className="muted small" style={{ margin: '4px 2px 0' }}>이날 일정이 없어요</p> : (
        <ul className="rows ev-list">
          {info.events.map((e) => {
            const a = memberById(s, e.authorId);
            return (
              <li key={e.id}><button className="ev" onClick={() => s.openEvent(e.id)}>
                <i className={`dot ${a.color}`} />
                <span className="ev-t"><b>{e.title}</b></span>
                {e.visibility === 'private' && <Lock className="ev-lock" aria-label="나만 보기" />}
                <span className="muted small">{e.allDay ? (e.startDate === e.endDate ? '종일' : `~ ${parts(e.endDate)[1]}. ${parts(e.endDate)[2]}`) : e.startTime}</span>
              </button></li>
            );
          })}
        </ul>
      )}

      {pop === 'date' && <DatePop d={d} m={m} day={day} past={past} info={info} close={() => setPop(null)} />}
      {pop === 'off' && <OffPop d={d} past={past} myOff={myOff} close={() => setPop(null)} />}
    </Sheet>
  );
}

function Popup({ icon, tone, title, text, quote, extra, children, close }: { icon: React.ReactNode; tone: string; title: string; text?: string; quote?: 'pink' | 'blue'; extra?: React.ReactNode; children: React.ReactNode; close(): void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [close]);
  // portal: the depth-1 window is transformed, which would trap a fixed child inside it
  return createPortal(
    <>
      <div className="scrim top" onClick={close} />
      <div className="modal pop2" role="dialog" aria-modal="true" aria-label={title}>
        <span className={`pop-ic ${tone}`}>{icon}</span>
        <h3>{title}</h3>
        {text && <p className={quote ? `quote paper-${quote}` : undefined}>{text}</p>}
        {extra}
        <div className="two-btn">{children}</div>
      </div>
    </>,
    document.body,
  );
}

function DatePop({ d, m, day, past, info, close }: { d: string; m: number; day: number; past: boolean; info: ReturnType<typeof dayInfo>; close(): void }) {
  const s = useStore();
  const me = memberById(s, s.meId);
  const partner = s.members.find((x) => x.id !== s.meId)!;
  const pName = partner.nickname || partner.name;
  const req = info.request;
  const tone = `me-${me.color}`;
  const [msg, setMsg] = useState('');
  const run = async (p: Promise<boolean>, toast?: string) => { if (await p) { if (toast) s.showToast(toast); close(); } };

  if (req?.status === 'confirmed') return (
    <Popup icon={<Heart />} tone="red" title={`${m}월 ${day}일은 데이트 날이에요`} text={req.message || '둘 다 보고 싶은 날이에요.'} quote={req.message ? memberById(s, req.requesterId).color : undefined} close={close}>
      <button className="btn" onClick={close}>닫기</button>
      <button className="btn" disabled={s.busy} onClick={() => run(s.cancelRequest(req.id), '데이트를 취소했어요')}>데이트 취소</button>
    </Popup>
  );
  if (req?.status === 'pending' && req.requesterId === me.id) return (
    <Popup icon={<Heart />} tone={tone} title="응답을 기다리는 중" text={`${josa(pName, '이', '가')} 아직 답하지 않았어요.`} close={close}>
      <button className="btn" onClick={close}>닫기</button>
      <button className="btn" disabled={s.busy} onClick={() => run(s.cancelRequest(req.id), '요청을 취소했어요')}>요청 취소</button>
    </Popup>
  );
  const why = past ? '지난 날에는 요청할 수 없어요.' : info.unavailableBy.length ? '못 만나는 날로 표시돼 있어서 요청할 수 없어요.' : '';
  if (why) return (
    <Popup icon={<Heart />} tone={tone} title="데이트 요청" text={why} close={close}>
      <button className="btn" style={{ gridColumn: '1 / -1' }} onClick={close}>닫기</button>
    </Popup>
  );
  return (
    <Popup icon={<Heart />} tone={tone} title={`${m}월 ${day}일에 데이트 요청할까요?`} text={`${pName}에게 편지로 전해져요. 수락하면 달력이 연보라색으로 바뀌어요.`} close={close}
      extra={<textarea className="input letter-in" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={`${pName}에게 한마디 (선택)`} maxLength={500} rows={3} />}>
      <button className="btn" onClick={close}>취소</button>
      <button className={`btn ${tone}`} disabled={s.busy} onClick={() => run(s.requestDate(d, msg), `${pName}에게 편지를 보냈어요`)}>데이트 요청하기</button>
    </Popup>
  );
}

function OffPop({ d, past, myOff, close }: { d: string; past: boolean; myOff: boolean; close(): void }) {
  const s = useStore();
  const inp = useAnnivInput();
  const info = dayInfo(d, visibleEvents(s), s.requests, s.unavailable, anniversariesBetween(inp, d, d), s.members);
  const req = info.request;
  const done = async (ok: boolean) => { if (ok) close(); };

  if (myOff) return (
    <Popup icon={<Ban />} tone="off" title="못 만나는 날을 해제할까요?" text="내가 표시한 것만 해제돼요." close={close}>
      <button className="btn" onClick={close}>취소</button>
      <button className="btn" disabled={s.busy} onClick={async () => done(await s.setUnavailable(d, false))}>해제하기</button>
    </Popup>
  );
  if (past) return (
    <Popup icon={<Ban />} tone="off" title="이날은 못 만나" text="지난 날은 바꿀 수 없어요." close={close}>
      <button className="btn" style={{ gridColumn: '1 / -1' }} onClick={close}>닫기</button>
    </Popup>
  );
  const mine = req?.requesterId === s.meId;
  const conflict = req?.status === 'confirmed' ? { text: '이날은 데이트가 확정돼 있어요. 데이트를 취소하고 못 만나는 날로 바꿀까요?', label: '취소하고 바꾸기' }
    : req?.status === 'pending' ? (mine ? { text: '보낸 데이트 요청이 있어요. 요청을 취소하고 못 만나는 날로 바꿀까요?', label: '취소하고 바꾸기' } : { text: '받은 데이트 요청이 있어요. 요청을 거절하고 못 만나는 날로 바꿀까요?', label: '거절하고 바꾸기' })
    : null;
  return (
    <Popup icon={<Ban />} tone="off" title="이날은 못 만나요" text={conflict?.text ?? '달력에 회색으로 표시되고, 이날은 데이트 요청을 받을 수 없어요.'} close={close}>
      <button className="btn" onClick={close}>{conflict ? '그대로 두기' : '취소'}</button>
      <button className="btn offb" disabled={s.busy} onClick={async () => {
        if (req) {
          const ok = req.status === 'pending' && !mine ? await s.respond(req.id, false) : await s.cancelRequest(req.id);
          if (!ok) return;
        }
        done(await s.setUnavailable(d, true));
      }}>{conflict?.label ?? '못 만나로 표시'}</button>
    </Popup>
  );
}
