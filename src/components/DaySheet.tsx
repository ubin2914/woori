import { useState } from 'react';
import { CalendarPlus, Lock, Users } from 'lucide-react';
import { memberById, useStore, visibleEvents } from '../data/store';
import { anniversariesBetween } from '../lib/anniversaries';
import { fmtShort } from '../lib/date';
import { dayInfo } from '../lib/dayKind';
import { Confirm, Sheet } from './Sheet';
import { josa } from '../lib/josa';
import { useAnnivInput, useToday } from './hooks';

export function DaySheet() {
  const s = useStore();
  const today = useToday();
  const d = s.selected!;
  const inp = useAnnivInput();
  const info = dayInfo(d, visibleEvents(s), s.requests, s.unavailable, anniversariesBetween(inp, d, d), s.members);
  const me = s.meId;
  const partner = s.members.find((m) => m.id !== me)!;
  const req = info.request;
  const myOff = info.unavailableBy.includes(me);
  const partnerOff = info.unavailableBy.includes(partner.id);
  const past = d < today;
  const [ask, setAsk] = useState<null | 'confirmed' | 'pendingMine' | 'pendingTheirs'>(null);

  const markOff = () => {
    if (req?.status === 'confirmed') return setAsk('confirmed');
    if (req?.status === 'pending') return setAsk(req.requesterId === me ? 'pendingMine' : 'pendingTheirs');
    void s.setUnavailable(d, true);
  };
  const request = async () => { if (await s.requestDate(d)) s.showToast(`${partner.nickname || partner.name}에게 보고 싶다고 보냈어요`); };

  let panel;
  if (req?.status === 'confirmed') {
    panel = (<><div className="st"><span className="tag purple">데이트 확정</span><span className="muted small">둘 다 보고 싶은 날이에요</span></div>
      <button disabled={s.busy} className="btn block" onClick={() => s.cancelRequest(req.id)}>데이트 취소</button></>);
  } else if (req?.status === 'pending' && req.requesterId === me) {
    panel = (<><div className="st"><span className="tag wait">응답 대기</span><span className="muted small">{partner.nickname || partner.name}의 답을 기다리는 중</span></div>
      <button disabled={s.busy} className="btn block" onClick={() => s.cancelRequest(req.id)}>요청 취소</button></>);
  } else if (req?.status === 'pending') {
    const who = memberById(s, req.requesterId);
    panel = (<><div className="st"><span className="tag wait">요청 받음</span><span className="small">{josa(who.nickname || who.name, '이', '가')} 이날 보고 싶대요</span></div>
      <div className="two-btn"><button disabled={s.busy} className="btn accent" onClick={() => s.respond(req.id, true)}>나도 보고 싶어</button><button disabled={s.busy} className="btn" onClick={() => s.respond(req.id, false)}>다른 날 만나자</button></div></>);
  } else {
    const blocked = info.unavailableBy.length > 0 || past;
    panel = (<>
      {info.unavailableBy.length > 0 && <div className="st"><span className="tag off">못 만나는 날</span><span className="muted small">{myOff && partnerOff ? '둘 다 안 돼요' : myOff ? '내가 안 되는 날' : `${josa(partner.nickname || partner.name, '이', '가')} 안 되는 날`}</span></div>}
      <button className="btn block pinkt" disabled={blocked || s.busy} onClick={request}>이날 보고 싶어</button></>);
  }

  return (
    <Sheet title={fmtShort(d)} onClose={s.closeSheet}>
      {info.annivs.length > 0 && <div className="annivs">{info.annivs.map((a) => <span key={a.name} className="tag anniv">{a.name}</span>)}</div>}
      <div className="panel">{panel}</div>

      <div className="sec-h" style={{ marginTop: 28 }}><h2 style={{ fontSize: 16 }}>일정</h2></div>
      {info.events.length === 0 ? <p className="muted small" style={{ margin: '0 0 8px' }}>이날 일정이 없어요</p> : (
        <ul className="rows ev-list">
          {info.events.map((e) => {
            const a = memberById(s, e.authorId);
            return (
              <li key={e.id}><button className="ev" onClick={() => s.openEvent(e.id)}>
                <i className={`dot ${a.color}`} />
                <span className="ev-t"><b>{e.title}</b><span className="muted small">{e.allDay ? (e.startDate === e.endDate ? '종일' : `${fmtShort(e.startDate)} ~ ${fmtShort(e.endDate)}`) : `${e.startTime}${e.endTime ? ` ~ ${e.endTime}` : ''}`} · {a.nickname || a.name}</span></span>
                {e.visibility === 'private' ? <span className="vis"><Lock />나만</span> : <span className="vis"><Users />함께</span>}
              </button></li>
            );
          })}
        </ul>
      )}

      <div className="day-acts">
        <button disabled={s.busy} className="btn" onClick={() => s.openEvent(null)}><CalendarPlus />일정 추가</button>
        {myOff ? <button disabled={s.busy} className="btn" onClick={() => s.setUnavailable(d, false)}>못 만나 해제</button>
          : <button className="btn" onClick={markOff} disabled={past || s.busy}>이날은 못 만나</button>}
      </div>

      {ask && <Confirm
        text={ask === 'confirmed' ? '이날은 데이트가 확정돼 있어요. 데이트를 취소하고 못 만나는 날로 바꿀까요?' : ask === 'pendingMine' ? '보낸 데이트 요청이 있어요. 요청을 취소하고 못 만나는 날로 바꿀까요?' : '받은 데이트 요청이 있어요. 요청을 거절하고 못 만나는 날로 바꿀까요?'}
        actions={[{ label: ask === 'confirmed' ? '데이트 취소하고 바꾸기' : ask === 'pendingMine' ? '요청 취소하고 바꾸기' : '거절하고 바꾸기', tone: 'pinkt', onClick: async () => {
          const done = ask === 'pendingTheirs' ? await s.respond(req!.id, false) : await s.cancelRequest(req!.id);
          if (done) await s.setUnavailable(d, true);
          setAsk(null);
        } }]}
        onClose={() => setAsk(null)} />}
    </Sheet>
  );
}
