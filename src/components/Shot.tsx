import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import type { DayShot } from '../data/types';
import { parts } from '../lib/date';
import { josa } from '../lib/josa';
import { Sheet } from './Sheet';
import { useToday } from './hooks';

const SEEN = 'woori-seen-shot:';
const seen = (id: string) => { try { return localStorage.getItem(SEEN + id) === '1'; } catch { return true; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN + id, '1'); } catch { /* private mode */ } };

/** 오늘의 한장 for one date: my half on the left, the partner's on the right. Two photos = done. */
export function ShotSheet() {
  const s = useStore();
  const today = useToday();
  const d = s.shotDate!;
  const me = memberById(s, s.meId);
  const partner = s.members.find((m) => m.id !== s.meId)!;
  const pName = partner.nickname || partner.name;
  const mine = s.shots.find((x) => x.date === d && x.authorId === me.id);
  const theirs = s.shots.find((x) => x.date === d && x.authorId === partner.id);
  const ok = d <= today && s.requests.some((r) => r.date === d && r.status === 'confirmed');
  // the partner's photo arrives like AirDrop the first time it is opened
  const [drop, setDrop] = useState(() => (theirs && !s.shotBack && !seen(theirs.id) ? theirs : null)); // not when changing my photo from the album
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [text, setText] = useState(mine?.text ?? '');
  const [ask, setAsk] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => { setText(mine?.text ?? ''); }, [mine?.id, mine?.text]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [, m, day] = parts(d);
  const changed = !!file || (!!mine && text.trim() !== mine.text);

  const choose = (f: File | undefined) => {
    if (!f) return;
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f));
  };
  const save = async () => {
    if (!file && !mine) return pick.current?.click();
    if (await s.saveShot(d, file, text)) {
      setFile(null); setPreview(null);
      s.showToast(theirs ? '오늘의 한장이 완성됐어요' : `${pName}에게 보냈어요`);
    }
  };
  const remove = async () => { if (mine && (await s.deleteShot(mine.id))) { setAsk(false); setText(''); s.showToast('내 사진을 지웠어요'); } };

  if (drop) return <AirDrop shot={drop} name={pName} color={partner.color} hasMine={!!mine}
    onClose={() => { markSeen(drop.id); setDrop(null); }} onLater={() => { markSeen(drop.id); s.closeSheet(); }} />;

  return (
    <Sheet title={<>오늘의 한장<span className="day-sub">{m}월 {day}일{mine && theirs ? ' · 완성' : ''}</span></>} onClose={s.closeSheet} center>
      {!ok ? <p className="muted small" style={{ margin: '12px 2px 4px' }}>확정된 데이트 날, 그날 저녁부터 올릴 수 있어요.</p> : <>
        <div className="shot-pair">
          <button type="button" className="shot-half" onClick={() => pick.current?.click()} aria-label={mine || preview ? '내 사진 바꾸기' : '내 사진 고르기'}>
            {preview || mine?.url ? <img src={preview ?? mine!.url!} alt="내 사진" /> : <span className="shot-none">＋</span>}
          </button>
          <div className="shot-half">
            {theirs?.url ? <img src={theirs.url} alt={`${pName} 사진`} /> : <span className="shot-none wait">아직</span>}
          </div>
        </div>
        <p className="shot-note">왼쪽 내 자리 · 오른쪽 {pName} 사진</p>
        {theirs?.text && <p className="cap4"><i className={`bg-${partner.color}`} />{theirs.text}</p>}
        <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
        <input className="input shot-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={20} placeholder="한마디 (20자)" />
        {ask ? (
          <div className="two-btn shot-acts">
            <span className="shot-ask">내 사진을 삭제할까요?</span>
            <button className="btn" onClick={() => setAsk(false)}>취소</button>
            <button className="btn danger-t" disabled={s.busy} onClick={remove}>삭제</button>
          </div>
        ) : (
          <div className="two-btn shot-acts">
            {mine && !changed
              ? <button className="btn" onClick={() => setAsk(true)}>삭제</button>
              : <button className="btn" onClick={() => pick.current?.click()}><ImagePlus />사진 고르기</button>}
            <button className="btn yel" disabled={s.busy || (!!mine && !changed)} onClick={save}>{mine ? '저장' : '올리기'}</button>
          </div>
        )}
      </>}
    </Sheet>
  );
}

/** AirDrop-style arrival: blur, two rings in the sender's colour, "from 이름", then the photo opens out of a circle. */
function AirDrop({ shot, name, color, hasMine, onClose, onLater }: { shot: DayShot; name: string; color: string; hasMine: boolean; onClose(): void; onLater(): void }) {
  return createPortal(
    <div className="ad" role="dialog" aria-modal="true" aria-label={`${name}의 오늘의 한장`}>
      <div className="ad-blur" onClick={onLater} />
      <i className={`ad-ring bd-${color}`} /><i className={`ad-ring b bd-${color}`} />
      <p className="ad-from">{josa(name, '이', '가')} 보냈어요</p>
      <div className="ad-card">
        {shot.url && <img src={shot.url} alt={`${name} 사진`} />}
        <div className="ad-meta">
          {shot.text && <p className="cap4"><i className={`bg-${color}`} />{shot.text}</p>}
          <div className="two-btn">
            {hasMine
              ? <button className="btn yel" style={{ gridColumn: '1 / -1' }} onClick={onClose}>완성 보기</button>
              : <><button className="btn" onClick={onLater}>나중에</button><button className="btn yel" onClick={onClose}>나도 올리기</button></>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
