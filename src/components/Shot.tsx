import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Words } from './DaySheet';
import { memberById, useStore } from '../data/store';
import type { DayShot } from '../data/types';
import { parts } from '../lib/date';
import { josa } from '../lib/josa';
import { useToday } from './hooks';
import { Cropper } from './Cropper';

const SEEN = 'woori-seen-shot:';
const seen = (id: string) => { try { return localStorage.getItem(SEEN + id) === '1'; } catch { return true; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN + id, '1'); } catch { /* private mode */ } };

/** 우리의 한장 for one date: my half on the left, the partner's on the right. Two photos = done. */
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
  const [file, setFile] = useState<Blob | null>(null);
  const [raw, setRaw] = useState<File | null>(null); // picked, being fitted into 3:4
  const [preview, setPreview] = useState<string | null>(null);
  const [text, setText] = useState(mine?.text ?? '');
  const [ask, setAsk] = useState(false);
  const [edit, setEdit] = useState(false); // saved = finished look; pencil brings the field back
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => { setText(mine?.text ?? ''); }, [mine?.id, mine?.text]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [, m, day] = parts(d);
  const changed = !!file || (!!mine && text.trim() !== mine.text);

  const choose = (f: File | undefined) => { if (f) setRaw(f); };
  const fitted = (b: Blob) => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(b); setPreview(URL.createObjectURL(b)); setRaw(null);
  };
  const save = async () => {
    if (!file && !mine) return pick.current?.click();
    if (await s.saveShot(d, file, text)) {
      setFile(null); setPreview(null); setEdit(false);
      s.showToast(theirs ? '우리의 한장이 완성됐어요' : `${pName}에게 보냈어요`);
    }
  };
  const remove = async () => { if (mine && (await s.deleteShot(mine.id))) { setAsk(false); setText(''); s.showToast('내 사진을 지웠어요'); } };

  if (drop) return <AirDrop shot={drop} name={pName} color={partner.color} hasMine={!!mine}
    onClose={() => { markSeen(drop.id); setDrop(null); }} onLater={() => { markSeen(drop.id); s.closeSheet(); }} />;

  const rec = s.requests.find((r) => r.date === d && r.status === 'confirmed');
  const title = rec?.title ?? '';
  const writing = !mine || edit || !!file;
  const slot = (x: DayShot | undefined, isMine: boolean, color: string) => (
    <figure className="sd-f">
      {isMine ? (
        <button type="button" className="sd-ph" onClick={() => pick.current?.click()} aria-label={mine || preview ? '내 사진 바꾸기' : '내 사진 추가'}>
          {preview || x?.url ? <img src={preview ?? x!.url!} alt="내 사진" style={!preview && x?.thumb ? { background: `center / cover no-repeat url("${x.thumb}")` } : undefined} /> : <span className="sd-plus"><Plus /></span>}
        </button>
      ) : (
        <div className="sd-ph">{x?.url ? <img src={x.url} alt={`${pName} 사진`} style={x.thumb ? { background: `center / cover no-repeat url("${x.thumb}")` } : undefined} /> : <span className="sd-wait">아직 안 올렸어요</span>}</div>
      )}
      <figcaption className={`cap4 sd-cap${(isMine ? mine?.text : x?.text) ? '' : ' empty'}`}><i className={`bg-${color}`} />{isMine ? (writing ? text.trim() || '나' : mine?.text || '나') : (x?.text || pName)}</figcaption>
    </figure>
  );
  if (raw) return <Cropper file={raw} onDone={fitted} onCancel={() => setRaw(null)} />;
  return (
    <div className="page shot-page" role="dialog" aria-modal="true" aria-label="우리의 한장">
      <header className="page-h inbox-h">
        <button className="icon-btn sq" onClick={s.closeSheet} aria-label="뒤로"><ChevronLeft /></button>
        <h1>{m}월 {day}일</h1>
        <span className="inbox-h-sp" />
      </header>
      <div className={`page-b${ok && rec && (mine || theirs) && !edit && !file ? ' sd-fix' : ''}`}>
        <p className="muted small sd-sub">{[title, mine && theirs ? '완성' : '우리의 한장'].filter(Boolean).join(' · ')}</p>
        {!ok ? <p className="muted small" style={{ textAlign: 'center', marginTop: 20 }}>확정된 데이트 날, 그날부터 올릴 수 있어요.</p> : <>
          <div className="sd-pair">
            {slot(mine, true, me.color)}
            {slot(theirs, false, partner.color)}
          </div>
          <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          {writing ? <>
            <input className="input shot-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={20} placeholder="한마디 (20자)" autoFocus={edit} />
            {mine ? (
              <div className="two-btn shot-acts">
                <button className="btn" onClick={() => { setEdit(false); setText(mine.text); if (preview) URL.revokeObjectURL(preview); setFile(null); setPreview(null); }}>취소</button>
                <button className="btn yel" disabled={s.busy || !changed} onClick={save}>저장</button>
              </div>
            ) : (
              <button className="btn yel block shot-acts" disabled={s.busy} onClick={save}>올리기</button>
            )}
          </> : (
            <div className="sd-own">
              {ask ? (
                <span className="word-ask">사진을 삭제할까요?
                  <button type="button" onClick={() => setAsk(false)}>취소</button>
                  <button type="button" className="del" disabled={s.busy} onClick={remove}>삭제</button>
                </span>
              ) : <>
                <button type="button" className="sd-ic" onClick={() => setEdit(true)} aria-label="내 한마디 수정"><Pencil /></button>
                <button type="button" className="sd-ic" onClick={() => setAsk(true)} aria-label="내 사진 삭제"><Trash2 /></button>
              </>}
            </div>
          )}
          {rec && (mine || theirs) && <div className="sd-words"><Words req={rec} hint="댓글 달기" kind="shot" /></div>}
        </>}
      </div>
    </div>
  );
}

/** AirDrop-style arrival: blur, two rings in the sender's colour, "from 이름", then the photo opens out of a circle. */
function AirDrop({ shot, name, color, hasMine, onClose, onLater }: { shot: DayShot; name: string; color: string; hasMine: boolean; onClose(): void; onLater(): void }) {
  return createPortal(
    <div className="ad" role="dialog" aria-modal="true" aria-label={`${name}의 우리의 한장`}>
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
