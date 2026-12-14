import { useEffect, useRef, useState } from 'react';
import { annivColor } from '../lib/annivIcons';
import { haptic, hapticTrigger } from '../lib/haptics';
import { createPortal } from 'react-dom';
import { Ban, CalendarPlus, Camera, Check, Heart, Lock, MessageCircle, Pencil, Send, Trash2, X } from 'lucide-react';
import { memberById, useStore, visibleEvents } from '../data/store';
import type { DateRequest } from '../data/types';
import { anniversariesBetween } from '../lib/anniversaries';
import { addDays, dday, fmtShort, parts } from '../lib/date';
import { dayInfo } from '../lib/dayKind';
import { Sheet, useKeyboardSafe } from './Sheet';
import { josa } from '../lib/josa';
import { useAnnivInput, useToday } from './hooks';
import { LetterWin, MiniEnvelope } from './Letter';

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
  const [letter, setLetter] = useState(req?.status === 'pending' && req.requesterId !== me.id ? req : null);
  const [, m, day] = parts(d);
  // a request letter can be read again (no answering, no editing): sent and waiting, or already accepted. Recorded past days have no letter.
  const hasLetter = !!req && (req.status === 'pending' ? req.requesterId === me.id : req.status === 'confirmed' && req.respondedBy !== req.requesterId);
  const [again, setAgain] = useState(false);
  // a recorded past date (saved by one person, no letter) is listed like an event
  const record = req && req.status === 'confirmed' ? req : null; // every confirmed date can carry a title and a memo
  const words = record ? s.words.filter((w) => w.kind !== 'shot' && w.ref === (record.batch ?? record.id)) : [];

  // short status line under the title
  const status = req?.status === 'confirmed' ? '우리의 데이트 확정'
    : req?.status === 'pending' ? (req.requesterId === me.id ? `${pName}의 답을 기다리는 중` : `${pName}에게 데이트 요청이 왔어요!`)
    : s.requests.some((r) => r.date === d && r.status === 'declined' && r.requesterId === me.id) ? `${josa(pName, '이', '가')} 다른 날 만나자고 했어요`
    : info.unavailableBy.length ? (myOff && partnerOff ? '둘 다 못 만나는 날' : myOff ? '내가 못 만나는 날' : `${josa(pName, '이', '가')} 못 만나는 날`)
    : '';

  // 못 만나: apply right away and go back to the calendar. Only a clash with a date asks first.
  const offNow = async () => {
    haptic();
    if (past) return s.showToast('지난 날은 바꿀 수 없어요');
    if (myOff) {
      const b = s.unavailable.find((u) => u.userId === me.id && u.date === d)?.batch;
      const n = b ? s.unavailable.filter((u) => u.userId === me.id && u.batch === b).length : 1;
      if (await s.setUnavailable(d, false)) { s.showToast(n > 1 ? `함께 표시한 ${n}일을 해제했어요` : '못 만나는 날을 해제했어요'); s.closeSheet(); }
      return;
    }
    if (req) return setPop('off');
    if (await s.setUnavailable(d, true)) s.closeSheet();
  };

  if (letter) return <LetterWin req={letter} onAccepted={() => { setLetter(null); setPop('date'); }} />;
  if (again && req) return <LetterWin req={req} view onClose={() => setAgain(false)} />;
  if (s.rangeEnd) return <RangeWin a={d} b={s.rangeEnd} />;

  return (
    <Sheet title={<>{fmtShort(d)}<span className="day-sub">{dday(today, d)}{status && ` · ${status}`}{hasLetter && <button className="sheet-env" onClick={() => setAgain(true)} aria-label={req!.requesterId === me.id ? (req!.readAt ? '보낸 편지 보기, 읽음' : '보낸 편지 보기, 안 읽음') : '받은 편지 보기'}><MiniEnvelope color={memberById(s, req!.requesterId).color} open={!!req!.readAt} /></button>}</span></>} onClose={s.closeSheet} center>
      {(info.annivs.length > 0 || record?.title) && <div className="annivs">
        {record?.title && <p className="anniv-line"><b className="rec-title">{record.title}</b> · {past ? '데이트 기록' : '우리의 데이트'}</p>}
        {info.annivs.map((a) => <p key={a.name} className="anniv-line"><b style={{ color: annivColor(a) }}>{a.name}</b>{a.desc && ` · ${a.desc}`}</p>)}
      </div>}

      <div className="cards3">
        <button className="card3" onClick={() => s.openEvent(null)}><CalendarPlus />일정 추가</button>
        <button className={`card3 ${req?.status === 'confirmed' || past ? 'date-card' : `me-${me.color}`}${req ? ' on' : ''}`} onClick={() => setPop('date')}>{req?.status === 'confirmed' ? (record?.titleBy && record.titleBy !== me.id ? <MessageCircle /> : <Pencil />) : <Heart />}{req?.status === 'confirmed' ? (record?.titleBy && record.titleBy !== me.id ? '한마디 남기기' : '데이트 수정') : past ? '데이트 기록' : req?.status === 'pending' && req.requesterId === me.id ? '데이트 취소' : '데이트 요청'}</button>
        <button ref={hapticTrigger} className={`card3 off${myOff ? ' on' : ''}`} onClick={offNow}><Ban />{myOff ? '못 만나 해제' : '이날은 못 만나'}</button>
      </div>

      {record && !(d > today) && (() => {
        const n = s.shots.filter((x) => x.date === d).length;
        return <button className="shot-row" onClick={() => s.openShot(d)}><Camera /><span>우리의 한장</span><span className="muted small">{n >= 2 ? '완성' : n === 1 ? (s.shots.some((x) => x.date === d && x.authorId === me.id) ? `${pName} 기다리는 중` : `${josa(pName, '이', '가')} 보냈어요`) : '아직 없어요'}</span></button>;
      })()}

      <h4 className="day-h">일정</h4>
      {info.events.length === 0 && !record?.memo && !words.length ? <p className="muted small" style={{ margin: '4px 2px 0' }}>이날 일정이 없어요</p> : (
        <ul className="rows ev-list">
          {(record?.memo || words.length > 0) && (
            <li><button className="ev ev-record" onClick={() => setPop('date')}>
              <i className="dot date" />
              <span className="ev-t"><b>{record!.memo || record!.title || '데이트'}</b></span>
              {words.length > 0 ? <span className="word-count"><MessageCircle />{words.length}</span> : <span className="muted small">데이트 메모</span>}
            </button></li>
          )}
          {info.events.map((e) => {
            const a = memberById(s, e.authorId);
            return (
              <li key={e.id}><button className={`ev${e.authorId === me.id ? '' : ' ev-other'}`} disabled={e.authorId !== me.id} onClick={() => e.authorId === me.id && s.openEvent(e.id)}>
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
  useKeyboardSafe();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [close]);
  // portal: the depth-1 window is transformed, which would trap a fixed child inside it
  return createPortal(
    <>
      <div className="scrim top" onClick={extra ? undefined : close} /* writing: a tap outside does not throw the text away */ />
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
  const [msg, setMsg] = useState(req?.status === 'confirmed' ? req.memo ?? '' : '');
  const [title, setTitle] = useState(req?.title ?? '');
  // days sent in one letter are cancelled together
  const nBatch = req?.batch ? s.requests.filter((r) => r.batch === req.batch && r.status === req.status).length : 1;
  const run = async (p: Promise<boolean>, toast?: string) => { if (await p) { if (toast) s.showToast(toast); close(); } };

  // a confirmed date: only the person who recorded it edits or deletes it (nobody yet = whoever saves first).
  // The other one reads it and leaves a 한마디.
  if (req?.status === 'confirmed') {
    const head = past ? `${m}월 ${day}일 데이트 기록` : `${m}월 ${day}일 우리의 데이트`;
    if (req.titleBy && req.titleBy !== me.id) return (
      <Popup icon={<MessageCircle />} tone="yel" title={head} close={close}
        extra={<>
          <div className="rec-view">
            {req.title ? <b>{req.title}</b> : <b className="muted">제목 없음</b>}
            {req.memo && <p>{req.memo}</p>}
            <small className="muted">{pName}의 기록 · 볼 수만 있어요</small>
          </div>
          <Words req={req} />
        </>}>
        <button className="btn" style={{ gridColumn: '1 / -1' }} onClick={close}>닫기</button>
      </Popup>
    );
    return (
      <Popup icon={<Pencil />} tone="yel" title={head} text="제목은 달력에 보여요." close={close}
        extra={<><RecFields title={title} setTitle={setTitle} memo={msg} setMemo={setMsg} /><Words req={req} /></>}>
        <button className="btn" disabled={s.busy} onClick={() => run(s.cancelRequest(req.id), nBatch > 1 ? `함께한 ${nBatch}일 데이트를 삭제했어요` : '데이트를 삭제했어요')}>삭제</button>
        <button ref={hapticTrigger} className="btn yel" disabled={s.busy} onClick={() => { haptic(); run(s.updateNote(req.id, title, msg), '저장했어요'); }}>저장</button>
      </Popup>
    );
  }
  if (!past && req?.status === 'pending' && req.requesterId === me.id) return (
    <Popup icon={<Heart />} tone={tone} title="응답을 기다리는 중" text={`${josa(pName, '이', '가')} 아직 답하지 않았어요.`} close={close}>
      <button className="btn" onClick={close}>닫기</button>
      <button className="btn" disabled={s.busy} onClick={() => run(s.cancelRequest(req.id), nBatch > 1 ? `함께 보낸 ${nBatch}일 요청을 취소했어요` : '데이트 요청을 취소했어요')}>데이트 취소</button>
    </Popup>
  );
  const why = info.unavailableBy.length ? `못 만나는 날로 표시돼 있어서 ${past ? '기록' : '요청'}할 수 없어요.` : '';
  if (why) return (
    <Popup icon={<Heart />} tone={tone} title={past ? '데이트 기록' : '데이트 요청'} text={why} close={close}>
      <button className="btn" style={{ gridColumn: '1 / -1' }} onClick={close}>닫기</button>
    </Popup>
  );
  if (past) return (
    <Popup icon={<Heart className="heart-fill" />} tone="yel" title={`${m}월 ${day}일 데이트를 기록할까요?`} text={'제목은 달력에 보여요.'} close={close}
      extra={<RecFields title={title} setTitle={setTitle} memo={msg} setMemo={setMsg} />}>
      <button className="btn icon-only" onClick={close} aria-label="취소"><Trash2 /></button>
      <button ref={hapticTrigger} className="btn icon-only yel" disabled={s.busy} onClick={async () => { haptic(); if (await s.recordDates([d], msg, title)) { s.showToast('우리의 데이트를 기록했어요'); close(); } }} aria-label="기록"><Check /></button>
    </Popup>
  );
  return (
    <Popup icon={<Heart className="heart-fill" />} tone={tone} title={`${m}월 ${day}일에 데이트 요청할까요?`} text={`${pName}에게 편지를 보내요.\n수락하면 달력에 기록되어요.`} close={close}
      extra={<textarea className="input letter-in" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={`${pName}에게 편지 (선택)`} maxLength={500} rows={3} />}>
      <button className="btn icon-only" onClick={close} aria-label="취소"><Trash2 /></button>
      <button ref={hapticTrigger} className={`btn icon-only ${tone}`} disabled={s.busy} onClick={() => { haptic(); run(s.requestDate(d, msg), `${pName}에게 편지를 보냈어요`); }} aria-label="보내기"><Send /></button>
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

// several days picked by long-press and drag
function RangeWin({ a, b }: { a: string; b: string }) {
  const s = useStore();
  const today = useToday();
  const days: string[] = [];
  for (let d = a; d <= b; d = addDays(d, 1)) days.push(d);
  const me = memberById(s, s.meId);
  const partner = s.members.find((x) => x.id !== s.meId)!;
  const pName = partner.nickname || partner.name;
  const future = days.filter((d) => d >= today);
  const allOff = future.length > 0 && future.every((d) => s.unavailable.some((u) => u.userId === me.id && u.date === d));
  const [, am, ad] = parts(a), [, bm, bd] = parts(b);
  const title = am === bm ? `${am}월 ${ad}일 – ${bd}일` : `${am}월 ${ad}일 – ${bm}월 ${bd}일`;
  const allPast = future.length === 0;
  // past days: ask for one title + memo, saved for all the days together
  const [recPop, setRecPop] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rMemo, setRMemo] = useState('');
  const record = async () => {
    haptic();
    const n = await s.recordDates(days, rMemo, rTitle);
    s.showToast(n ? `${n}일을 데이트로 기록했어요` : '기록할 수 있는 날이 없어요');
    s.closeSheet();
  };
  const request = async () => {
    haptic();
    if (allPast) return setRecPop(true);
    setReqPop(true); // write the letter first, like a single day
  };
  const [reqPop, setReqPop] = useState(false);
  const [letterMsg, setLetterMsg] = useState('');
  const send = async () => {
    haptic();
    const n = await s.requestDates(future, letterMsg);
    s.showToast(n ? `${pName}에게 ${n}일 데이트 요청을 보냈어요` : '요청할 수 있는 날이 없어요');
    s.closeSheet();
  };
  const off = async () => {
    haptic();
    const clash = future.filter((d) => s.requests.some((r) => r.date === d && (r.status === 'pending' || r.status === 'confirmed')));
    const ds = future.filter((d) => !clash.includes(d));
    if (!ds.length) return s.showToast('데이트가 잡힌 날은 하루씩 바꿔 주세요');
    if (await s.setUnavailableMany(ds, !allOff)) {
      if (clash.length) s.showToast('데이트가 잡힌 날은 빼고 적용했어요');
      s.closeSheet();
    }
  };
  return (
    <Sheet title={<>{title} · {days.length}일 선택</>} onClose={s.closeSheet} center>
      <div className="cards3">
        <button className="card3" onClick={() => s.openEvent(null)}><CalendarPlus />일정 추가</button>
        <button ref={hapticTrigger} className={`card3 ${allPast ? 'date-card' : `me-${me.color}`}`} disabled={s.busy} onClick={request}><Heart />{allPast ? '데이트 기록' : '데이트 요청'}</button>
        <button ref={hapticTrigger} className="card3 off" disabled={s.busy} onClick={off}><Ban />{allOff ? '못 만나 해제' : '이날은 못 만나'}</button>
      </div>
      {reqPop && (
        <Popup icon={<Heart className="heart-fill" />} tone={`me-${me.color}`} title={`${title}에 데이트 요청할까요?`} text={`${pName}에게 편지 한 통으로 보내요.\n수락하면 달력에 기록되어요.`} close={() => setReqPop(false)}
          extra={<textarea className="input letter-in" value={letterMsg} onChange={(e) => setLetterMsg(e.target.value)} placeholder={`${pName}에게 한마디 (선택)`} maxLength={500} rows={3} />}>
          <button className="btn icon-only" onClick={() => setReqPop(false)} aria-label="취소"><Trash2 /></button>
          <button ref={hapticTrigger} className={`btn icon-only me-${me.color}`} disabled={s.busy} onClick={send} aria-label="보내기"><Send /></button>
        </Popup>
      )}
      {recPop && (
        <Popup icon={<Heart className="heart-fill" />} tone="yel" title={`${title} 데이트를 기록할까요?`} text="제목은 달력에 보여요." close={() => setRecPop(false)}
          extra={<RecFields title={rTitle} setTitle={setRTitle} memo={rMemo} setMemo={setRMemo} />}>
          <button className="btn icon-only" onClick={() => setRecPop(false)} aria-label="취소"><Trash2 /></button>
          <button ref={hapticTrigger} className="btn icon-only yel" disabled={s.busy} onClick={record} aria-label="기록"><Check /></button>
        </Popup>
      )}
    </Sheet>
  );
}

// 한마디 under a confirmed date: everyone reads, either of us writes, only the writer deletes
export function Words({ req, hint = '한마디', kind = 'date' }: { req: DateRequest; hint?: string; kind?: 'date' | 'shot' }) {
  const s = useStore();
  const [t, setT] = useState('');
  const [ask, setAsk] = useState<string | null>(null); // 한마디 waiting for a delete confirmation
  const list = s.words.filter((w) => (w.kind ?? 'date') === kind && w.ref === (kind === 'shot' ? req.id : req.batch ?? req.id));
  const box = useRef<HTMLDivElement>(null);
  // newest at the bottom, right above the field: keep the list scrolled to its end
  const toEnd = () => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; };
  useEffect(toEnd, [list.length]);
  const send = async () => { const v = t; if (!v.trim()) return; setT(''); if (!(await s.addWord(req.id, v, kind))) setT(v); };
  // chat style: mine on the right, theirs on the left; only the colour says who wrote it
  return (
    <div className="words">
      {list.length > 0 && <div className="chat" ref={box}>
        {list.map((w) => { const mine = w.authorId === s.meId; return (
          <div key={w.id} className={`bub-row${mine ? ' mine' : ''}`}>
            <span className={`bub ${memberById(s, w.authorId).color}`}>{w.text}</span>
            {mine && ask !== w.id && <button type="button" className="word-x" onClick={() => setAsk(w.id)} aria-label="한마디 지우기"><X /></button>}
            {mine && ask === w.id && <span className="word-ask">삭제할까요?
              <button type="button" onClick={() => setAsk(null)}>취소</button>
              <button type="button" className="del" onClick={async () => { setAsk(null); await s.deleteWord(w.id); }}>삭제</button>
            </span>}
          </div>
        ); })}
      </div>}
      <div className="chat-in">
        <input className="input" value={t} onChange={(e) => setT(e.target.value.slice(0, 200))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) send(); }} placeholder={hint} maxLength={200} enterKeyHint="send" aria-label={hint} onFocus={() => { setTimeout(toEnd, 300); setTimeout(toEnd, 600); }} />
        {t.trim() && <button type="button" className="chat-send" onClick={send} aria-label="보내기"><Send /></button>}
      </div>
    </div>
  );
}

// date record fields: a short title shown on the calendar, and a longer memo
function RecFields({ title, setTitle, memo, setMemo, titleLocked }: { title: string; setTitle(v: string): void; memo: string; setMemo(v: string): void; titleLocked?: boolean }) {
  return (
    <div className="rec-fields">
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 6))} placeholder="제목 (6자까지)" maxLength={6} disabled={titleLocked} aria-label="제목" />
      <textarea className="input letter-in" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" maxLength={500} rows={3} aria-label="메모" />
    </div>
  );
}
