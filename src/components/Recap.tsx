import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import { buildRecap, type RecapData, type RecapPhoto } from '../lib/recap';
import { photoHue } from '../lib/photoHue';
import { LogoMotion } from './LogoMotion';
import { useAnnivInput, useToday } from './hooks';

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = (s: number): CSSProperties => ({ animationDelay: `${s}s` });
const tone = (h: number, s = 62, l = 85) => ({ bg: `hsl(${h} ${s}% ${l}%)`, ink: `hsl(${h} 38% 24%)`, deep: `hsl(${h} 46% 62%)` });
// a colour for each month, so the busiest month wears its own season
const MONTH_HUE = [212, 338, 96, 340, 128, 158, 196, 204, 42, 26, 18, 222];

interface Scene { key: string; ms: number; tone: ReturnType<typeof tone>; pills: [number, number, number][]; body: ReactNode }

/** 우리의 연말결산: a short story that plays by itself. Tap right/left to move, hold to pause, swipe down to close. */
export function Recap() {
  const s = useStore();
  const today = useToday();
  const anniv = useAnnivInput();
  const year = s.recapYear ?? Number(today.slice(0, 4));
  const d = useMemo(() => buildRecap({
    year, today, anniv, requests: s.requests, shots: s.shots, albumPhotos: s.albumPhotos, words: s.words,
    albumName: (id) => s.albums.find((a) => a.id === id)?.name ?? '',
  }), [year, today, anniv, s.requests, s.shots, s.albumPhotos, s.albums, s.words]);

  // background of the photo scenes: the colour the photos themselves share
  const [hue, setHue] = useState<number | null>(null);
  const thumbs = d.photos.map((p) => p.thumb).join('\n');
  useEffect(() => {
    let live = true;
    if (thumbs) photoHue(thumbs.split('\n')).then((h) => { if (live) setHue(h); });
    return () => { live = false; };
  }, [thumbs]);
  // have the big photos ready before their scene comes
  const big = [...d.photos, ...(d.best?.photos ?? [])].map((p) => p.url).join('\n');
  useEffect(() => { for (const u of new Set(big.split('\n'))) if (u) new Image().src = u; }, [big]);

  const [i, setI] = useState(0);
  const [run, setRun] = useState(0); // bumps on replay so the same scene starts over
  const [held, setHeld] = useState(false);
  const close = s.closeSheet;
  const replay = useCallback(() => { setI(0); setRun((r) => r + 1); }, []);
  const scenes = buildScenes(d, hue, { close, replay }, s);
  const n = scenes.length;
  const cur = scenes[Math.min(i, n - 1)];
  const last = i >= n - 1;
  const next = useCallback(() => { setI((x) => Math.min(x + 1, n - 1)); }, [n]);
  const prev = useCallback(() => { setI((x) => Math.max(x - 1, 0)); setRun((r) => r + 1); }, []);

  // the clock: fills the bar on top and moves on; stops while held or when the app is in the background
  const bar = useRef<HTMLElement>(null);
  const spent = useRef(0);
  useEffect(() => { spent.current = 0; }, [i, run]);
  useEffect(() => {
    let id = 0, t0 = performance.now();
    const step = (t: number) => {
      const dt = Math.min(t - t0, 100); t0 = t;
      if (!held) spent.current += dt;
      const f = Math.min(1, spent.current / cur.ms);
      if (bar.current) bar.current.style.transform = `scaleX(${f})`;
      if (f >= 1) { if (!last) next(); return; }
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [i, run, held, cur.ms, last, next]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
    const was = meta?.content;
    return () => { document.body.style.overflow = ''; if (meta && was) meta.content = was; };
  }, []);
  useEffect(() => { const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]'); if (m) m.content = cur.tone.bg; }, [cur.tone.bg]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'Escape') close(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [next, prev, close]);

  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = down.current; down.current = null; setHeld(false);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (dy > 90 && dy > Math.abs(dx)) return close();
    if (Math.abs(dx) > 45) return dx < 0 ? next() : prev();
    if (Math.abs(dy) > 20 || performance.now() - p.t > 350) return; // that was a hold
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.32) prev(); else next();
  };
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div className="rc" role="dialog" aria-modal="true" aria-label={`${year} 우리의 연말결산`} style={{ '--rc-bg': cur.tone.bg, '--rc-ink': cur.tone.ink, '--rc-deep': cur.tone.deep } as CSSProperties}>
      <div className={`rc-stage${held ? ' held' : ''}`}
        onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; e.currentTarget.setPointerCapture?.(e.pointerId); setHeld(true); }}
        onPointerUp={up} onPointerCancel={() => { down.current = null; setHeld(false); }} onContextMenu={(e) => e.preventDefault()}>
        {/* the two pills of our logo travel behind every scene */}
        {cur.pills.map(([x, y, r], k) => <i key={k} className="rc-pill" aria-hidden="true" style={{ transform: `translate(${x}cqw, ${y}cqh) rotate(${r}deg)` }} />)}
        <div className="rc-top">
          <div className="rc-bars" aria-hidden="true">{scenes.map((x, k) => <span key={x.key}>{k === i ? <i key={`${i}-${run}`} ref={bar} style={{ transform: 'scaleX(0)' }} /> : <i style={{ transform: `scaleX(${k < i ? 1 : 0})` }} />}</span>)}</div>
          <button type="button" className="rc-x" onPointerDown={stop} onPointerUp={stop} onClick={close} aria-label="닫기"><X /></button>
        </div>
        <section key={`${cur.key}-${run}`} className={`rc-s rc-${cur.key}`} aria-live="polite">{cur.body}</section>
      </div>
    </div>
  );
}

function buildScenes(d: RecapData, photo: number | null, on: { close(): void; replay(): void }, s: ReturnType<typeof useStore.getState>): Scene[] {
  const out: Scene[] = [];
  const main = tone(d.hue);
  out.push({ key: 'intro', ms: 4000, tone: main, pills: [[-30, -20, -45], [60, 62, 45]], body: <>
    <div className="rc-logo"><LogoMotion size={132} once /></div>
    <p className="rc-year rise" style={at(0.9)}>{d.year}</p>
    <h2 className="rise" style={at(1.15)}>우리의 연말결산</h2>
  </> });
  out.push({ key: 'days', ms: 5000, tone: tone(335, 82, 91), pills: [[-20, 50, -45], [36, 50, 45]], body: <>
    <p className="rc-lead rise">{d.first ? '사귄 첫날부터 지금까지' : `${d.year}년, 우리가 함께한 날`}</p>
    <p className="rc-num rise" style={at(0.15)}><Count to={d.days} /><small>일</small></p>
    {d.dates > 0 && <p className="rc-sub rise" style={at(1.7)}>그중 <b>{d.dates}일</b>은 직접 만났고{d.annivs > 0 ? <><br />기념일도 <b>{d.annivs}번</b> 같이 보냈어요</> : <>,<br />매번 반가웠어요</>}</p>}
  </> });
  if (d.photos.length) out.push({ key: 'photos', ms: 1500 + d.photos.length * 1150, tone: photo === null ? main : tone(photo, 42, 84), pills: [[50, -26, 45], [-46, 58, -45]], body: <>
    <h2 className="rise">올해 우리가 모은 사진 {d.photoCount}장</h2>
    <Pile list={d.photos} />
  </> });
  if (d.best) {
    const b = d.best, t = tone(MONTH_HUE[b.month - 1]), top = b.n;
    out.push({ key: 'month', ms: 5200, tone: t, pills: [[48, 4, 0], [-42, -30, 0]], body: <>
      <p className="rc-lead rise">우리가 가장 많이 만난 달</p>
      <p className="rc-num rise" style={at(1.3)}>{b.month}<small>월</small></p>
      <p className="rc-sub rise" style={at(1.7)}>한 달에 <b>{b.n}일</b>이나 만났어요</p>
      <div className="rc-cols" aria-hidden="true">{d.months.map((m, k) => (
        <span key={k} className={k + 1 === b.month ? 'on' : ''}><i style={{ height: `${m ? 12 + (m / top) * 88 : 3}%`, ...at(0.2 + k * 0.07) }} /><em>{k + 1}</em></span>
      ))}</div>
    </> });
    if (b.photos.length || b.titles.length) out.push({ key: 'best', ms: 6200, tone: tone(MONTH_HUE[b.month - 1], 54, 78), pills: [[20, 60, 90], [-20, -30, 90]], body: <>
      <h2 className="rise">{b.month}월의 우리</h2>
      {b.photos.length > 0 && <div className={`rc-grid n${b.photos.length}`}>{b.photos.map((p, k) => <figure key={p.id} style={at(0.3 + k * 0.35)}><Pic p={p} /><figcaption>{p.label}</figcaption></figure>)}</div>}
      {b.titles.length > 0 && <ul className="rc-titles">{b.titles.map((x, k) => <li key={x} className="rise" style={at(0.6 + b.photos.length * 0.35 + k * 0.15)}>{x}</li>)}</ul>}
    </> });
  }
  if (d.talks.length) {
    let k = 0;
    const count = d.talks.reduce((x, t) => x + t.lines.length, 0);
    out.push({ key: 'talk', ms: 3000 + count * 850, tone: tone(207, 88, 90), pills: [[-52, 10, 45], [58, 40, 45]], body: <>
      <h2 className="rise">올해 우리가 나눈 말</h2>
      <div className="rc-talks">{d.talks.map((t) => (
        <div key={t.date} className="rc-tk">
          <small className="rise" style={at(0.4 + k * 0.75)}>{Number(t.date.slice(5, 7))}월 {Number(t.date.slice(8))}일{t.title && ` · ${t.title}`}</small>
          {t.lines.map((l) => <p key={l.id} className={`${l.authorId === s.meId ? 'me ' : ''}${memberById(s, l.authorId)?.color ?? 'blue'}`} style={at(0.5 + k++ * 0.75)}>{l.text}</p>)}
        </div>
      ))}</div>
    </> });
  }
  if (d.keywords.length) out.push({ key: 'words', ms: 5200, tone: tone((d.hue + 40) % 360, 60, 87), pills: [[34, -34, -45], [-34, 66, -45]], body: <>
    <p className="rc-lead rise">올해의 우리를 단어로 고르면</p>
    <ul className="rc-kw">{d.keywords.map((w, k) => <li key={w.text} className={`k${Math.min(k, 4)}`} style={at(0.4 + k * 0.28)}>{w.text}</li>)}</ul>
  </> });
  out.push({ key: 'end', ms: 5200, tone: main, pills: [[-17, 18, -45], [17, 18, 45]], body: <>
    <p className="rc-lead rise">{d.year}년을 한 줄로 남기면</p>
    <h2 className="rc-line">{d.line.split(' ').map((w, k) => <span key={k} style={at(0.5 + k * 0.22)}>{w}{' '}</span>)}</h2>
    <p className="rc-sub rise" style={at(2.4)}>내년에도 우리, 잘 부탁해</p>
    <div className="rc-acts rise" style={at(2.8)} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <button type="button" onClick={on.replay}><RotateCcw />다시 보기</button>
      <button type="button" className="fill" onClick={on.close}>닫기</button>
    </div>
  </> });
  return out;
}

const Pic = ({ p }: { p: RecapPhoto }) => <img src={p.url} alt={p.title || p.label} draggable={false} style={{ backgroundImage: `url("${p.thumb}")` }} />;

const TILT = [-5, 4, -2, 6, -4, 1];
/** Photos land one by one on a pile, like prints dropped on a table. */
function Pile({ list }: { list: RecapPhoto[] }) {
  return <div className="rc-pile">{list.map((p, k) => (
    <figure key={p.id} style={{ '--tilt': `${TILT[k % TILT.length]}deg`, ...at(0.35 + k * 1.15) } as CSSProperties}>
      <Pic p={p} /><figcaption><b>{p.title || '\u00a0'}</b><span>{p.label}</span></figcaption>
    </figure>
  ))}</div>;
}

function Count({ to }: { to: number }) {
  const [v, setV] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) return setV(to);
    let id = 0; const t0 = performance.now();
    const f = (t: number) => { const p = Math.min(1, Math.max(0, t - t0) / 1500); setV(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{v.toLocaleString()}</>;
}
