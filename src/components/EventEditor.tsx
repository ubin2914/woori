import { useState } from 'react';
import { haptic, hapticTrigger } from '../lib/haptics';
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
  const [allDay] = useState(ex?.allDay ?? true); // new events are all-day; older timed ones keep their time
  const [start, setStart] = useState(ex?.startDate ?? base);
  const [end, setEnd] = useState(ex?.endDate ?? s.rangeEnd ?? base);
  const [st] = useState(ex?.startTime ?? '12:00');
  const [et] = useState(ex?.endTime ?? '');
  const [memo, setMemo] = useState(ex?.memo ?? '');
  const [del, setDel] = useState(false);
  const [warn, setWarn] = useState(false);
  const myColor = s.members.find((m) => m.id === s.meId)?.color ?? 'pink';
  const mine = !ex || ex.authorId === s.meId;
  const author = ex ? s.members.find((m) => m.id === ex.authorId) : undefined;
  const authorName = author ? author.nickname || author.name : '';
  const err = !title.trim() ? '제목을 적어 주세요' : end < start ? '끝나는 날이 시작보다 빨라요' : '';

  const save = async () => {
    if (!mine) return; // only the author changes an event (also enforced by RLS)
    if (!title.trim()) { haptic(2); setWarn(true); setTimeout(() => setWarn(false), 400); return; }
    if (err) return s.showToast(err);
    const done = await s.saveEvent({ id: ex?.id, title: title.trim(), memo, visibility: vis, allDay, startDate: start, endDate: end, startTime: allDay ? null : st, endTime: allDay || !et ? null : et });
    if (done) { s.showToast('저장했어요'); s.closeSheet(); }
  };

  return (
    <Sheet title={!mine ? '일정' : ex ? '일정 수정' : '일정 추가'} onClose={s.closeSheet} popup={!!s.selected}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <fieldset className="ev-fs" disabled={!mine}>
        <label className="field"><span>제목</span><input className={`input${warn ? ' warn' : ''}`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="무슨 일정인가요?" maxLength={60} aria-invalid={warn || undefined} /></label>
        <div className="two">
          <label className="field"><span>시작</span><input className="input" type="date" value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} /></label>
          <label className="field"><span>끝</span><input className="input" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        <label className="field"><span>메모</span><input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="짧게 메모 (선택)" maxLength={40} /></label>
 <div className="vis-row">
          <span className="muted small">{vis === 'shared' ? '둘 다 보고, 상대에게 알림이 가요' : '나만 보고, 알림은 가지 않아요'}</span>
          <label className="vis-t"><span>함께 보기</span>
            <button type="button" className="toggle" role="switch" aria-checked={vis === 'shared'} aria-label="함께 보기" disabled={!mine} onClick={() => setVis(vis === 'shared' ? 'private' : 'shared')} />
          </label>
        </div>
        </fieldset>
        {!mine ? <p className="muted small ev-ro">{authorName ? `${authorName}의 일정이라 볼 수만 있어요` : '볼 수만 있는 일정이에요'}</p> :
        <button ref={hapticTrigger} className={`btn block ${title.trim() ? `me-${myColor}` : 'save-off'}`} type="submit" disabled={s.busy}>{s.busy ? '저장 중…' : '저장'}</button>}
        {ex && ex.authorId === s.meId && <button type="button" className="btn ghost block" onClick={() => setDel(true)}>일정 삭제</button>}
      </form>
      {del && <Confirm text="이 일정을 삭제할까요?" actions={[{ label: '삭제', tone: 'pinkt', onClick: async () => { setDel(false); if (await s.deleteEvent(ex!.id)) s.closeSheet(); } }]} onClose={() => setDel(false)} />}
    </Sheet>
  );
}
