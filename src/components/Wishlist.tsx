import { useState } from 'react';
import { haptic, hapticTrigger } from '../lib/haptics';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { josa } from '../lib/josa';
import { memberById, useStore } from '../data/store';
import { MONTH_EN, daysInMonth, ymOf } from '../lib/date';
import { useToday } from './hooks';

/** The month's wishlist. On the home page it is a section; in the floating button's popup (inPop) it is the same list, same data. */
export function Wishlist({ inPop = false }: { inPop?: boolean }) {
  const s = useStore();
  const [text, setText] = useState('');
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const items = s.wishes.filter((w) => w.month === s.month).sort((a, b) => Number(a.done) - Number(b.done));
  const undone = items.filter((w) => !w.done).length;
  const [y, m] = s.month.split('-').map(Number);
  const today = useToday();
  const thisMonth = ymOf(today);
  // 옮기기 버튼: 이번 달의 마지막 7일(말일 포함)에만, 지난 달은 언제든
  const lastWeek = s.month < thisMonth || (s.month === thisMonth && Number(today.slice(8, 10)) > daysInMonth(y, m) - 7);

  const add = async () => { const t = text.trim(); if (!t) return; if (await s.addWish(t)) setText(''); };

  return (
    <section className={inPop ? 'wish-pop' : 'sec'} id={inPop ? undefined : 'wishlist'} aria-label="위시리스트">
      {!inPop && <div className="sec-h"><h2 className="wish-title">{MONTH_EN[m - 1]} Wishlist</h2></div>}
      {items.length === 0 ? <p className="muted small">이달의 위시가 아직 없어요</p> : (
        <ul className="rows wishes">
          {items.map((w) => {
            const a = memberById(s, w.authorId);
            if (edit?.id === w.id) return (
              <li key={w.id}><form className="wish-edit" onSubmit={async (e) => { e.preventDefault(); if (edit.text.trim() && !(await s.editWish(w.id, edit.text.trim()))) return; setEdit(null); }}>
                <input className="input" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} autoFocus maxLength={80} />
                <button className="icon-btn" type="submit" aria-label="저장"><Check /></button>
                <button className="icon-btn" type="button" aria-label="삭제" onClick={async () => { if (await s.deleteWish(w.id)) setEdit(null); }}><Trash2 /></button>
                <button className="icon-btn" type="button" aria-label="취소" onClick={() => setEdit(null)}><X /></button>
              </form></li>
            );
            return (
              <li key={w.id} className={w.done ? 'done' : ''}>
                <button ref={hapticTrigger} className="chk" onClick={() => { haptic(); s.toggleWish(w.id); }} aria-pressed={w.done} aria-label={w.done ? '완료 취소' : '완료'} disabled={s.busy}>
                  {w.done && <Check />}
                </button>
                <button className="wish" onClick={() => setEdit({ id: w.id, text: w.text })} aria-label={`${w.text}, 눌러서 수정`}>
                  <span>{w.text}</span>
                </button>
                <i className={`dot ${a.color}`} aria-label={`${a.nickname || a.name}${josa(a.nickname || a.name, '이', '가')} 적음`} />
              </li>
            );
          })}
        </ul>
      )}
      <form className="wish-in below" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="우리 함께 하고 싶은 것" maxLength={80} enterKeyHint="done" />
        <button className="icon-btn" type="submit" aria-label="추가" disabled={!text.trim() || s.busy}><Plus /></button>
      </form>
      {undone > 0 && lastWeek && <button className="btn ghost" style={{ marginTop: 8 }} disabled={s.busy} onClick={async () => { const n = await s.carryOver(); if (n !== null) s.showToast(`${n}개를 다음 달로 옮겼어요`); }}>못 한 {undone}개 다음 달로 옮기기</button>}
    </section>
  );
}
