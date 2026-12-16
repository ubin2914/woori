import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Mail, MessageCircle, MoreHorizontal, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import type { DayShot } from '../data/types';
import { addMonths, parts, todaySeoul, ymOf } from '../lib/date';
import { useAnnivInput, useToday } from './hooks';
import { anniversariesBetween } from '../lib/anniversaries';
import { diffDays } from '../lib/date';

/** Past (and today's) confirmed dates, newest first, each with my and the partner's photo. */
export function useShotDays() {
  const today = useToday();
  const s = useStore();
  const partner = s.members.find((m) => m.id !== s.meId);
  const dates = [...new Set(s.requests.filter((r) => r.status === 'confirmed' && r.date <= today).map((r) => r.date))].sort().reverse();
  return dates.map((d) => ({
    date: d,
    title: s.requests.find((r) => r.date === d && r.status === 'confirmed')?.title ?? '',
    mine: s.shots.find((x) => x.date === d && x.authorId === s.meId),
    theirs: partner ? s.shots.find((x) => x.date === d && x.authorId === partner.id) : undefined,
  }));
}
export type ShotDay = ReturnType<typeof useShotDays>[number];

const Half = ({ x }: { x?: DayShot }) => (x?.url ? <div><img src={x.thumb ?? x.url} alt="" loading="lazy" decoding="async" /></div> : <div className="none">＋</div>);
export const Tile = ({ day }: { day: ShotDay }) => <div className="tile"><Half x={day.mine} /><Half x={day.theirs} /></div>;
const md = (d: string) => { const [, m, x] = parts(d); return `${m}월 ${x}일`; };

// which folder was open, so coming back from a day keeps it
let lastView: View = { k: 'top' };
type View = { k: 'top' } | { k: 'month'; ym: string } | { k: 'custom'; id: string };

/** A folder: up to three photos fanned behind a label. */
function Folder({ pics, title, sub, onClick, add }: { pics: (string | null)[]; title: string; sub: string; onClick(): void; add?: boolean }) {
  const real = pics.filter((x): x is string => !!x).slice(0, 3); // only photos that exist, max 3
  return (
    <button type="button" className={`mf${add ? ' add' : ''}`} onClick={onClick}>
      <span className={`mf-stack n${real.length}`} aria-hidden="true">
        {add ? <span className="mf-plus"><Plus /></span> : real.map((src, k) => <img key={k} className={`mf-p mf${k}`} src={src} alt="" loading="lazy" />)}
      </span>
      <b>{title}</b>
      <span>{sub}</span>
    </button>
  );
}

/** 우리의 앨범: 전체 = month folders + albums we made; 채울 날 = days still missing a photo. */
export function Album() {
  const s = useStore();
  const days = useShotDays();
  const [tab, setTab] = useState<'all' | 'fill'>(() => (days.some((x) => x.mine || x.theirs) || s.albums.length ? 'all' : 'fill'));
  const [view, setView_] = useState<View>(() => (s.shotDate ? lastView : { k: 'top' })); // back from a day: same folder
  const setView = (v: View) => { lastView = v; setView_(v); };
  const [making, setMaking] = useState(false);
  const year = todaySeoul().slice(0, 4);
  const label = (d: string) => { const [y, m] = parts(d); return String(y) === year ? `${m}월` : `${y}년 ${m}월`; };
  const close = () => { lastView = { k: 'top' }; s.closeSheet(); };

  if (view.k === 'custom') {
    const a = s.albums.find((x) => x.id === view.id);
    if (a) return <CustomAlbum id={a.id} back={() => setView({ k: 'top' })} />;
  }
  if (view.k === 'month') {
    const list = days.filter((x) => (x.mine || x.theirs) && ymOf(x.date) === view.ym);
    return (
      <div className="page album-page" role="dialog" aria-modal="true" aria-label={label(`${view.ym}-01`)}>
        <header className="page-h inbox-h">
          <button className="icon-btn sq" onClick={() => setView({ k: 'top' })} aria-label="우리의 앨범으로"><ChevronLeft /></button>
          <h1>{label(`${view.ym}-01`)}</h1>
          <span className="inbox-h-sp" />
        </header>
        <div className="page-b">
          <div className="al-grid">{list.map((x) => <DayTile key={x.date} x={x} />)}</div>
        </div>
      </div>
    );
  }

  const shown = days.filter((x) => x.mine || x.theirs);
  const months: { ym: string; list: ShotDay[] }[] = [];
  for (const x of shown) { const ym = ymOf(x.date); const g = months[months.length - 1]; if (g && g.ym === ym) g.list.push(x); else months.push({ ym, list: [x] }); }
  const fill = days.filter((x) => !x.mine || !x.theirs);
  const fillGroups: { label: string; list: ShotDay[] }[] = [];
  for (const x of fill) { const l = label(x.date); const g = fillGroups[fillGroups.length - 1]; if (g && g.label === l) g.list.push(x); else fillGroups.push({ label: l, list: [x] }); }
  // an album moves up when it is made or gets a new photo
  const lastAt = (id: string, at: string) => s.albumPhotos.reduce((m, p) => (p.albumId === id && p.at > m ? p.at : m), at);
  const picsOf = (list: ShotDay[]) => list.flatMap((x) => [x.mine && (x.mine.thumb ?? x.mine.url), x.theirs && (x.theirs.thumb ?? x.theirs.url)]).filter(Boolean).slice(0, 3) as string[];

  return (
    <div className="page album-page" role="dialog" aria-modal="true" aria-label="우리의 앨범">
      <header className="page-h">
        <button className="icon-btn sq" onClick={close} aria-label="뒤로"><ChevronLeft /></button>
      </header>
      <div className="page-b">
        <h1 className="large">우리의 앨범</h1>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>전체</button>
          <button role="tab" aria-selected={tab === 'fill'} className={tab === 'fill' ? 'on' : ''} onClick={() => setTab('fill')}>채울 날</button>
        </div>
        {tab === 'all' ? <>
          <h4 className="al-m">우리의 한장</h4>
          {!months.length ? <p className="muted small al-none">아직 우리 사진이 없어요</p> : (
            <div className="mf-grid">{months.map((g) => <Folder key={g.ym} pics={picsOf(g.list)} title={label(`${g.ym}-01`)} sub={`${g.list.length}일`} onClick={() => setView({ k: 'month', ym: g.ym })} />)}</div>
          )}
          <h4 className="al-m" style={{ marginTop: 22 }}>우리가 만든 앨범</h4>
          <div className="mf-grid">
            {[...s.albums].sort((x, y) => (lastAt(x.id, x.at) < lastAt(y.id, y.at) ? 1 : -1)).map((a) => { const ps = s.albumPhotos.filter((p) => p.albumId === a.id).sort((x, y) => (x.at < y.at ? 1 : -1)); return (
              <Folder key={a.id} pics={ps.slice(0, 3).map((p) => p.thumb ?? p.url)} title={a.name} sub={`${ps.length}장`} onClick={() => setView({ k: 'custom', id: a.id })} />
            ); })}
            <Folder add pics={[]} title="앨범 만들기" sub="인생네컷 등" onClick={() => setMaking(true)} />
          </div>
        </> : <>
          {!fillGroups.length && <p className="muted small inbox-empty">채울 날이 없어요</p>}
          {fillGroups.map((g) => (
            <section key={g.label} className="al-g">
              <h4 className="al-m">{g.label}</h4>
              <div className="al-grid">{g.list.map((x) => <DayTile key={x.date} x={x} />)}</div>
            </section>
          ))}
        </>}
      </div>
      {making && <NameBox title="새 앨범" initial="" onCancel={() => setMaking(false)} onSave={async (n) => { const id = await s.createAlbum(n); setMaking(false); if (id) setView({ k: 'custom', id }); }} />}
    </div>
  );
}

function DayTile({ x }: { x: ShotDay }) {
  const s = useStore();
  return (
    <button type="button" className="tl" onClick={() => s.openShot(x.date, true)}>
      <Tile day={x} />
      <b>{md(x.date)}</b>
      <span>{x.title || '\u00a0'}</span>
    </button>
  );
}

function NameBox({ title, initial, onCancel, onSave }: { title: string; initial: string; onCancel(): void; onSave(n: string): void }) {
  const [n, setN] = useState(initial);
  return createPortal(
    <>
      <div className="scrim top" />
      <div className="modal pop2" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <input className="input" value={n} onChange={(e) => setN(e.target.value.slice(0, 20))} placeholder="앨범 이름 (20자)" autoFocus maxLength={20} />
        <div className="two-btn">
          <button className="btn" onClick={onCancel}>취소</button>
          <button className="btn yel" disabled={!n.trim()} onClick={() => onSave(n)}>저장</button>
        </div>
      </div>
    </>,
    document.body,
  );
}

/** An album we made: photos keep their own shape, two columns; add many at once; no notifications. */
function CustomAlbum({ id, back }: { id: string; back(): void }) {
  const s = useStore();
  const a = s.albums.find((x) => x.id === id)!;
  const photos = s.albumPhotos.filter((p) => p.albumId === id).sort((x, y) => (x.at < y.at ? 1 : -1)); // newest first
  const pick = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const [rename, setRename] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [askPhoto, setAskPhoto] = useState(false);
  const mineAlbum = a.createdBy === s.meId;
  const cols: typeof photos[] = [[], []];
  const hgt = [0, 0];
  for (const p of photos) { const c = hgt[0] <= hgt[1] ? 0 : 1; cols[c].push(p); hgt[c] += p.h / p.w; }
  const one = open ? photos.find((p) => p.id === open) : null;
  const idx = one ? photos.indexOf(one) : -1;
  const swipe = useRef<number | null>(null);
  // big view: swipe or arrow keys move through the album in the same order as the grid
  const step = (d: number) => { const n = photos[idx + d]; if (n) { setOpen(n.id); setAskPhoto(false); } };
  useEffect(() => {
    if (!one) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); if (e.key === 'Escape') setOpen(null); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  return (
    <div className="page album-page" role="dialog" aria-modal="true" aria-label={a.name}>
      <header className="page-h inbox-h">
        <button className="icon-btn sq" onClick={back} aria-label="우리의 앨범으로"><ChevronLeft /></button>
        <h1>{a.name}</h1>
        {mineAlbum ? <button className="icon-btn sq" onClick={() => setMenu(!menu)} aria-label="앨범 설정"><MoreHorizontal /></button> : <span className="inbox-h-sp" />}
      </header>
      {menu && <div className="ca-menu">
        <button onClick={() => { setMenu(false); setRename(true); }}><Pencil />이름 바꾸기</button>
        <button className="del" onClick={() => { setMenu(false); setAskDel(true); }}><Trash2 />앨범 삭제</button>
      </div>}
      <div className="page-b">
        <p className="muted small sd-sub">{photos.length}장</p>
        {askDel && <div className="ca-ask">앨범을 삭제할까요? 안의 사진도 같이 지워져요.
          <div className="two-btn"><button className="btn" onClick={() => setAskDel(false)}>취소</button>
          <button className="btn danger-t" disabled={s.busy} onClick={async () => { if (await s.deleteAlbum(id)) back(); }}>삭제</button></div>
        </div>}
        <div className="ca-cols">
          {cols.map((c, k) => <div key={k} className="ca-col">{c.map((p) => (
            <button key={p.id} type="button" className="ca-ph" onClick={() => { setOpen(p.id); setAskPhoto(false); }} style={{ aspectRatio: `${p.w} / ${p.h}` }}>
              {p.url && <img src={p.thumb ?? p.url} alt="" loading="lazy" decoding="async" />}
              {(() => { const n = s.albumComments.filter((c) => c.photoId === p.id).length; return n ? <span className="ca-badge"><MessageCircle />{n}</span> : null; })()}
            </button>
          ))}</div>)}
        </div>
        {!photos.length && <p className="muted small inbox-empty">아직 사진이 없어요</p>}
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={async (e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) { const n = await s.addAlbumPhotos(id, fs); if (n) s.showToast(`${n}장 올렸어요`); } }} />
        <button className="btn yel block ca-add" disabled={s.busy} onClick={() => pick.current?.click()}><Plus />{s.busy ? '올리는 중…' : '사진 추가'}</button>
      </div>
      {rename && <NameBox title="이름 바꾸기" initial={a.name} onCancel={() => setRename(false)} onSave={async (n) => { if (await s.renameAlbum(id, n)) setRename(false); }} />}
      {one && createPortal(
        <div className="ca-view" role="dialog" aria-modal="true">
          <div className="ca-view-top">
            <button className="crop-t" onClick={() => setOpen(null)}>닫기</button>
            {one.authorId === s.meId && (askPhoto
              ? <span className="ca-view-ask">삭제할까요? <button className="crop-t" onClick={() => setAskPhoto(false)}>취소</button><button className="crop-t del" onClick={async () => { if (await s.deleteAlbumPhoto(one.id)) setOpen(null); }}>삭제</button></span>
              : <button className="crop-t" onClick={() => setAskPhoto(true)} aria-label="사진 삭제"><Trash2 /></button>)}
          </div>
          <div className="ca-view-mid"
            onTouchStart={(e) => { swipe.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (swipe.current ?? 0); swipe.current = null; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); }}>
            {idx > 0 && <button className="ca-nav l" onClick={() => step(-1)} aria-label="이전 사진"><ChevronLeft /></button>}
            {one.url && <img key={one.id} src={one.url} alt="" style={one.thumb ? { background: `center / cover no-repeat url("${one.thumb}")` } : undefined} />}
            {idx < photos.length - 1 && <button className="ca-nav r" onClick={() => step(1)} aria-label="다음 사진"><ChevronRight /></button>}
          </div>
          <p className="ca-count">{idx + 1} / {photos.length}</p>
          <StoryComments photoId={one.id} />
        </div>, document.body)}
    </div>
  );
}

/** Home page 2: the month report for the first week of a month, then the newest three album tiles. */
export function AlbumHome() {
  const s = useStore();
  const today = useToday();
  const days = useShotDays();
  const prev = addMonths(ymOf(today), -1);
  const showReport = parts(today)[2] <= 7 && prev >= ymOf(s.couple.startedOn);
  const inp = useAnnivInput();
  // one photo picked at random each time the app opens, with a line that fits what we know about it
  const seed = useMemo(() => Math.random(), []);
  const memory = useMemo(() => {
    const pool = [
      ...s.shots.filter((x) => x.url).map((x) => ({ url: x.thumb ?? x.url!, date: x.date as string | null, album: '' })),
      ...s.albumPhotos.filter((x) => x.url).map((x) => ({ url: x.thumb ?? x.url!, date: null as string | null, album: s.albums.find((a) => a.id === x.albumId)?.name ?? '' })),
    ];
    if (!pool.length) return null;
    const p = pool[Math.floor(seed * pool.length)];
    return { ...p, ...memoryLine(p, today, s.requests.find((r) => r.date === p.date && r.status === 'confirmed')?.title ?? '', p.date ? anniversariesBetween(inp, p.date, p.date)[0]?.name ?? '' : '', seed) };
  }, [seed, s.shots, s.albumPhotos, s.albums, s.requests, today, inp]);
  if (!days.length && !s.albums.length && !showReport) return null;
  return (
    <>
      {showReport && (
        <button type="button" className="next raised rp-in" onClick={() => s.openReport(prev)}>
          <span className="next-t"><b>{parts(`${prev}-01`)[1]}월 리포트 도착 <Mail className="rp-mail" /></b><span className="muted small">{parts(`${prev}-01`)[1] % 12 + 1}월 첫 주에만 보여요</span></span>
          <ChevronRight className="chev" />
        </button>
      )}
      {(days.length > 0 || s.albums.length > 0) && (() => {
        const pick = memory;
        return (
          <section className="sec" data-tour="album">
            <div className="sec-h"><h2>우리의 앨범</h2><button className="link-btn" onClick={s.openAlbum}>전체 보기 ›</button></div>
            {pick ? (
              <button type="button" className="memo-card" onClick={() => (pick.date ? s.openShot(pick.date) : s.openAlbum())} aria-label={`${pick.line} 사진 보기`}>
                <img src={pick.url} alt="" />
                <span className="memo-t"><b>{pick.line}</b><span>{pick.sub}</span></span>
              </button>
            ) : (
              <button type="button" className="folder" onClick={s.openAlbum} aria-label="우리의 앨범 열기">
                <span className="folder-back" aria-hidden="true">
                  {[0, 1, 2].map((k) => <span key={k} className={`fp fp${k} fp-note`}>{k === 0 ? <><small>NOTE</small>우리의 첫 한장</> : ''}</span>)}
                </span>
                <span className="folder-front"><b>우리의 첫 사진을 남겨 보세요</b><span className="folder-y">데이트한 날 한 장 + 한마디</span><ChevronRight className="folder-chev" /></span>
              </button>
            )}
          </section>
        );
      })()}
    </>
  );
}

const POOL = ['다시 봐도 좋은 날!', '이날의 우리, 기억나?', '또 가고 싶은 날!', '웃음이 많았던 하루!', '함께라서 좋았던 날!', '우리만 아는 이야기'];
/** A short line for a remembered photo, from what the app knows: the day, its title, an anniversary, the album. */
function memoryLine(p: { date: string | null; album: string }, today: string, title: string, anniv: string, seed: number) {
  if (!p.date) return { line: `${p.album || '우리의 앨범'}에서 꺼낸 한 장`, sub: '우리가 만든 앨범' };
  const [y, m, d] = parts(p.date), [ty] = parts(today);
  const sub = `${y !== ty ? `${y}년 ` : ''}${m}월 ${d}일${title ? ` · ${title}` : ''}`;
  const ago = diffDays(p.date, today);
  const sameDay = p.date.slice(5) === today.slice(5) && ago > 0;
  const line = sameDay ? `${ty - y}년 전 오늘의 우리`
    : anniv ? `${anniv}에 함께한 우리!`
    : ago === 0 ? '오늘의 우리!'
    : ago <= 7 ? '지난주의 우리'
    : title ? `${title}, 그날의 우리`
    : POOL[Math.floor(seed * 997) % POOL.length];
  return { line, sub };
}

/** Story-style comments under a big photo: a few lines over the dark view and a round field at the bottom. No notifications. */
function StoryComments({ photoId }: { photoId: string }) {
  const s = useStore();
  const list = s.albumComments.filter((c) => c.photoId === photoId);
  const [t, setT] = useState('');
  const [ask, setAsk] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [list.length, photoId]);
  const send = async () => { const v = t; if (!v.trim()) return; setT(''); if (!(await s.addAlbumComment(photoId, v))) setT(v); };
  return (
    <div className="sc">
      {list.length > 0 && <div className="sc-list">
        {list.map((c) => { const mine = c.authorId === s.meId; return (
          <div key={c.id} className="sc-row">
            <i className={`sc-dot ${memberById(s, c.authorId).color}`} />
            <span className="sc-t">{c.text}</span>
            {mine && (ask === c.id
              ? <span className="sc-ask">삭제할까요?<button onClick={() => setAsk(null)}>취소</button><button className="del" onClick={async () => { setAsk(null); await s.deleteAlbumComment(c.id); }}>삭제</button></span>
              : <button className="sc-x" onClick={() => setAsk(c.id)} aria-label="댓글 지우기"><X /></button>)}
          </div>
        ); })}
        <div ref={end} />
      </div>}
      <div className="sc-in">
        <input value={t} onChange={(e) => setT(e.target.value.slice(0, 200))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) send(); }} placeholder="댓글 달기…" maxLength={200} enterKeyHint="send" aria-label="댓글 달기" />
        {t.trim() && <button onClick={send} aria-label="보내기"><Send /></button>}
      </div>
    </div>
  );
}
