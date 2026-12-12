import { useState } from 'react';
import { useStore } from '../data/store';
import type { Visibility } from '../data/types';
import { Confirm, Sheet } from './Sheet';
import { useToday } from './hooks';

export function EventEditor() {
  const s = useStore();
  const today = useToday();
  const ex = s.events.find((e) => e.id === s.editingId);
  const base = s.selected ?? today;
  const [title, setTitle] = useState(ex?.title ?? '');
  const [vis, setVis] = useState<Visibility>(ex?.visibility ?? 'shared');
  const [allDay, setAllDay] = useState(ex?.allDay ?? true);
  const [start, setStart] = useState(ex?.startDate ?? base);
  const [end, setEnd] = useState(ex?.endDate ?? base);
  const [st, setSt] = useState(ex?.startTime ?? '12:00');
  const [et, setEt] = useState(ex?.endTime ?? '');
  const [memo, setMemo] = useState(ex?.memo ?? '');
  const [del, setDel] = useState(false);
  const mine = !ex || ex.authorId === s.meId;
  const err = !title.trim() ? '제목을 적어 주세요' : end < start ? '끝나는 날이 시작보다 빨라요' : '';

  const save = async () => {
    if (err) return s.showToast(err);
    const done = await s.saveEvent({ id: ex?.id, title: title.trim(), memo, visibility: vis, allDay, startDate: start, endDate: end, startTime: allDay ? null : st, endTime: allDay || !et ? null : et });
    if (done) { s.showToast('저장했어요'); s.closeSheet(); }
  };

  return (
    <Sheet title={ex ? '일정 수정' : '일정 추가'} onClose={s.closeSheet} popup={!!s.selected}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label className="field"><span>제목</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="무슨 일정인가요?" maxLength={60} autoFocus={!ex} /></label>
        <div className="field"><span>공개 범위</span>
          <div className="seg" role="group">
            <button type="button" aria-pressed={vis === 'shared'} onClick={() => setVis('shared')} disabled={!mine}>함께 보기</button>
            <button type="button" aria-pressed={vis === 'private'} onClick={() => setVis('private')} disabled={!mine}>나만 보기</button>
          </div>
          <span className="muted small">{vis === 'shared' ? '둘 다 볼 수 있고, 상대에게 알림이 가요' : '나에게만 보이고, 알림도 가지 않아요'}</span>
        </div>
        <div className="seg" role="group">
          <button type="button" aria-pressed={allDay} onClick={() => setAllDay(true)}>종일</button>
          <button type="button" aria-pressed={!allDay} onClick={() => setAllDay(false)}>시간 지정</button>
        </div>
        <div className="two">
          <label className="field"><span>시작</span><input className="input" type="date" value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} /></label>
          <label className="field"><span>끝</span><input className="input" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        {!allDay && <div className="two">
          <label className="field"><span>시작 시각</span><input className="input" type="time" value={st} onChange={(e) => setSt(e.target.value)} /></label>
          <label className="field"><span>끝 시각 (선택)</span><input className="input" type="time" value={et} onChange={(e) => setEt(e.target.value)} /></label>
        </div>}
        <label className="field"><span>메모 (선택)</span><textarea className="input" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={500} /></label>
        <button className="btn block accent" type="submit" disabled={s.busy}>{s.busy ? '저장 중…' : '저장'}</button>
        {ex && ex.authorId === s.meId && <button type="button" className="btn ghost block" onClick={() => setDel(true)}>일정 삭제</button>}
      </form>
      {del && <Confirm text="이 일정을 삭제할까요?" actions={[{ label: '삭제', tone: 'pinkt', onClick: async () => { setDel(false); if (await s.deleteEvent(ex!.id)) s.closeSheet(); } }]} onClose={() => setDel(false)} />}
    </Sheet>
  );
}
