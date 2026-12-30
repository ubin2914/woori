import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import { buildRecap, type RecapData, type RecapPhoto } from '../lib/recap';
import { photoHue } from '../lib/photoHue';
import { useAnnivInput, useToday } from './hooks';

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = (s: number): CSSProperties => ({ animationDelay: `${s}s` });
const INK = '#14151C';
/** Vivid, but greens and yellows are held back: at full strength they glare. */
const hot = (h: number) => (h > 75 && h < 185 ? `hsl(${h} 56% 62%)` : h > 35 && h <= 75 ? `hsl(${h} 88% 62%)` : `hsl(${h} 92% 67%)`);
// a colour for each month, so the busiest month wears its own season
const MONTH_HUE = [204, 336, 96, 340, 140, 170, 196, 210, 44, 24, 16, 352];
/** Giant type that still fits: the longest word decides. */
const fit = (t: string, max: number, min = 9) => { const w = Math.max(...t.split(/\s+/).map((x) => x.length)); if (t.length <= 7) return Math.min(max, 84 / t.length); return Math.max(min, Math.min(max, 82 / Math.max(1, w), max * Math.sqrt(16 / Math.max(16, t.length)))); };

interface Scene { key: string; ms: number; bg: string; fg?: string; body: ReactNode }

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
  const big = [...d.photos, ...d.slides.flatMap((x) => x.pics.map((q) => q.p)), ...(d.best?.photos ?? [])].map((p) => p.url).join('\n');
  useEffect(() => { for (const u of new Set(big.split('\n'))) if (u) new Image().src = u; }, [big]);

  const [i, setI] = useState(0);
  const [run, setRun] = useState(0); // bumps on replay so the same scene starts over
  const [held, setHeld] = useState(false);
  const close = s.closeSheet;
  const replay = useCallback(() => { setFrom(null); setI(0); setRun((r) => r + 1); }, []);
  const scenes = buildScenes(d, hue, { close, replay }, s);
  const n = scenes.length;
  const cur = scenes[Math.min(i, n - 1)];
  const last = i >= n - 1;
  // the scene we came from stays underneath while the new one opens over it
  const [from, setFrom] = useState<{ i: number; run: number } | null>(null);
  const go = useCallback((to: number) => { if (to === i && to > 0) return; setFrom(to === i ? null : { i, run }); setI(to); setRun((r) => r + 1); }, [i, run]);
  const next = useCallback(() => go(Math.min(i + 1, n - 1)), [go, i, n]);
  const prev = useCallback(() => go(Math.max(i - 1, 0)), [go, i]);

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
  useEffect(() => { const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]'); if (m) m.content = cur.bg; }, [cur.bg]);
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

  const layer = (x: Scene, r: number, cls: string) => <section key={`${x.key}-${r}`} className={`rc-s ${cls}`} aria-hidden={cls === 'under' || undefined} style={{ '--bg': x.bg, '--ink': x.fg ?? INK } as CSSProperties}>{x.body}</section>;

  return (
    <div className="rc" role="dialog" aria-modal="true" aria-label={`${year} 우리의 연말결산`} style={{ '--fg': cur.fg ?? INK } as CSSProperties}>
      <div className={`rc-stage${held ? ' held' : ''}`}
        onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; e.currentTarget.setPointerCapture?.(e.pointerId); setHeld(true); }}
        onPointerUp={up} onPointerCancel={() => { down.current = null; setHeld(false); }} onContextMenu={(e) => e.preventDefault()}>
        {from && scenes[from.i] && layer(scenes[from.i], from.run, 'under')}
        {layer(cur, run, from ? (from.i < i ? 'in' : 'in back') : '')}
        <div className="rc-top">
          <div className="rc-bars" aria-hidden="true">{scenes.map((x, k) => <span key={x.key}>{k === i ? <i key={`${i}-${run}`} ref={bar} style={{ transform: 'scaleX(0)' }} /> : <i style={{ transform: `scaleX(${k < i ? 1 : 0})` }} />}</span>)}</div>
          <button type="button" className="rc-x" onPointerDown={stop} onPointerUp={stop} onClick={close} aria-label="닫기"><X /></button>
        </div>
      </div>
    </div>
  );
}

const Heart = ({ style }: { style?: CSSProperties }) => <svg viewBox="0 0 24 24" aria-hidden="true" style={style}><path d="M12 21 3.6 12.6a5.6 5.6 0 0 1 0-7.9 5.6 5.6 0 0 1 7.9 0l.5.5.5-.5a5.6 5.6 0 0 1 7.9 7.9Z" /></svg>;
const Pic = ({ p }: { p: RecapPhoto }) => <img src={p.url} alt={p.title || p.label} draggable={false} style={{ backgroundImage: `url("${p.thumb}")` }} />;
const Up = ({ t, children }: { t: number; children: ReactNode }) => <span className="mask"><span style={at(t)}>{children}</span></span>;

function buildScenes(d: RecapData, photo: number | null, on: { close(): void; replay(): void }, s: ReturnType<typeof useStore.getState>): Scene[] {
  const out: Scene[] = [];
  const main = hot(d.hue), accent = hot(photo ?? (d.hue + 150) % 360);
  const vars = (v: string) => ({ '--hot': v }) as CSSProperties;
  const word = d.keywords[0]?.text;

  // 1. cover: 2026 cut out of our own photos, changing fast
  const y = String(d.year), cover = d.photos.slice(0, 6);
  const digits = <>{y.slice(0, 2)}<br />{y.slice(2)}</>;
  out.push({ key: 'cover', ms: 3800, bg: main, body: <div className="rc-cover">
    <div className="rc-yr" aria-label={y}>
      <span className="plain">{digits}</span>
      {[...cover, ...cover, ...cover].slice(0, 13).map((p, k) => <span key={k} aria-hidden="true" style={{ backgroundImage: `url("${p.thumb}")`, ...at(0.5 + k * 0.2) }}>{digits}</span>)}
    </div>
    <h2><Up t={0.6}>우리의 연말결산</Up></h2>
  </div> });

  // 2. every day of the year as a dot; the days we met are hearts
  const m = d.dayMarks, met = new Set(m.dates), len = Math.max(1, m.to - m.from), when = (k: number) => 0.5 + ((k - m.from) / len) * 2;
  out.push({ key: 'days', ms: 5200, bg: INK, fg: '#fff', body: <div className="rc-days">
    <div className="rc-dots" aria-hidden="true">{Array.from({ length: m.total }, (_, k) => (met.has(k) ? <Heart key={k} style={at(when(k) + 0.1)} /> : <i key={k} className={k >= m.from && k <= m.to ? 'on' : ''} style={k >= m.from && k <= m.to ? at(when(k)) : undefined} />))}</div>
    <div>
      <p className="l"><Up t={0.4}>{d.first ? '사귄 첫날부터' : '올해 우리가 함께한'}</Up></p>
      <p className="rc-big"><Count to={d.days} delay={500} ms={2000} /><small>일</small></p>
      {d.dates > 0 && <p className="l"><Up t={2.7}>얼굴 본 날은 <b>{d.dates}일</b>{d.annivs > 0 && <>, 기념일 <b>{d.annivs}번</b></>}</Up></p>}
    </div>
  </div> });

  // 3. full-screen photo cuts; a day we both shot splits in two
  if (d.slides.length) {
    const beat = 1.3;
    out.push({ key: 'photos', ms: 500 + d.slides.length * beat * 1000, bg: INK, fg: '#fff', body: d.slides.map((x, k) => {
      const t = 0.15 + k * beat, two = x.pics.length > 1;
      return <div key={x.key} className="rc-slide" style={{ ...vars(k % 2 ? accent : main), ...at(t) }}>
        {x.pics.map(({ p, authorId }, j) => { const who = memberById(s, authorId); return (
          <div key={p.id} className={`rc-half${two ? (j ? ' r' : '') : ' one'}`} style={{ top: j ? '50%' : 0, bottom: two && !j ? '50%' : 0, ...at(t) }}>
            <Pic p={p} />
            {two && <span className={`tag rc-who ${who.color}`} style={{ [j ? 'bottom' : 'top']: j ? 'calc(20px + var(--safe-b))' : 'calc(74px + var(--safe-t))' }}>{who.name || who.nickname}</span>}
          </div>
        ); })}
        <div className="rc-cap" style={two ? { top: '50%', transform: 'translateY(-50%)' } : { bottom: 'calc(8cqh + var(--safe-b))' }}>
          <span className="tag d slam" style={{ '--r': '0deg', ...at(t + 0.25) } as CSSProperties}>{x.label}</span>
          {x.title && <span className="tag t slam" style={{ '--r': k % 2 ? '3deg' : '-3deg', ...at(t + 0.33) } as CSSProperties}>{x.title}</span>}
        </div>
      </div>;
    }) });
  }

  // 4 + 5. the month we met most, then its own wall
  if (d.best) {
    const b = d.best, c = hot(MONTH_HUE[b.month - 1]);
    const reel = Array.from({ length: 12 }, (_, k) => ((b.month + k) % 12) + 1); // ends on the month
    out.push({ key: 'month', ms: 4600, bg: c, body: <div className="rc-month">
      <h2><Up t={0.2}>가장 많이</Up><Up t={0.3}>만난 달은</Up></h2>
      <div className="rc-reel" aria-label={`${b.month}월`}><div style={{ '--to': `${(-11 / 12) * 100}%` } as CSSProperties}>{reel.map((x) => <span key={x} aria-hidden="true">{x}</span>)}</div></div>
      <div>
        <div className="rc-hearts" aria-hidden="true">{Array.from({ length: Math.min(b.n, 24) }, (_, k) => <Heart key={k} style={at(2 + k * 0.08)} />)}</div>
        <p><Up t={2}>{b.month}월, {b.n}일이나 만났어요</Up></p>
      </div>
    </div> });
    if (b.photos.length || b.titles.length) {
      const col = (o: number) => Array.from({ length: 7 }, (_, k) => b.photos[(k * 2 + o) % b.photos.length]);
      out.push({ key: 'best', ms: 3400 + b.titles.length * 550, bg: b.photos.length ? INK : c, fg: b.photos.length ? '#fff' : INK, body: <>
        {b.photos.length > 1 ? <div className="rc-wall">{[0, 1].map((o) => <div key={o}>{col(o).map((p, k) => <Pic key={k} p={p} />)}</div>)}</div>
          : b.photos.length === 1 && <div className="rc-full"><Pic p={b.photos[0]} /></div>}
        <ul className="rc-names" style={vars(c)}>
          <li className="tag h slam" style={{ '--r': '-4deg', alignSelf: 'flex-start', ...at(0.7) } as CSSProperties}>{b.month}월의 우리</li>
          {b.titles.map((x, k) => <li key={x} className="tag slam" style={{ '--r': `${[3, -2, 4, -3, 2, -4][k]}deg`, alignSelf: k % 2 ? 'flex-start' : 'flex-end', ...at(1.3 + k * 0.5) } as CSSProperties}>{x}</li>)}
        </ul>
      </> });
    }
  }

  // 6. our words, one at a time
  const says = d.talks.flatMap((t) => t.lines.map((l) => ({ ...l, day: `${Number(t.date.slice(5, 7))}월 ${Number(t.date.slice(8))}일${t.title ? ` · ${t.title}` : ''}` }))).slice(0, 6);
  if (says.length) {
    let t = 0.1;
    const timed = says.map((l) => { const x = { ...l, t }; t += 1.25 + Math.min(1.6, l.text.length * 0.035); return x; });
    const c0 = memberById(s, says[0].authorId).color;
    out.push({ key: 'talk', ms: t * 1000 + 400, bg: c0 === 'pink' ? '#FDD5E8' : '#BEE1FC', body: timed.map((l) => { const who = memberById(s, l.authorId); return (
      <div key={l.id} className={`rc-say ${who.color}${l.authorId === s.meId ? ' me' : ''}`} style={at(l.t)}>
        <span className="w">{who.name || who.nickname}</span>
        <p className="q" style={{ fontSize: `${fit(l.text, 25)}cqw` }}>{l.text}</p>
        <span className="d">{l.day}</span>
      </div>
    ); }) });
  }

  // 7. keywords run past, one lands
  if (word) {
    const rows = Array.from({ length: 8 }, (_, k) => d.keywords[k % d.keywords.length].text);
    out.push({ key: 'words', ms: 4400, bg: main, body: <>
      <div className="rc-rows" aria-hidden="true">{rows.map((w, k) => <p key={k}>{Array.from({ length: Math.ceil(26 / (w.length + 1)) + 1 }, (_, j) => <span key={j}>{w}</span>)}</p>)}</div>
      <div className="rc-word"><div className="slam" style={at(1.7)}><small>올해의 단어</small><b style={{ fontSize: `${fit(word, 32)}cqw` }}>{word}</b></div></div>
    </> });
  }

  // 8. the year in one line, over a photo
  const back = d.best?.photos[0] ?? d.photos[0];
  out.push({ key: 'line', ms: 4800, bg: INK, fg: '#fff', body: <div className="rc-full rc-line">
    {back && <Pic p={back} />}
    <div className="tx"><p><Up t={0.4}>{d.year}년을 한 줄로 남기면</Up></p><h2>{d.line.replace('한 해', '한\u00a0해').split(' ').map((w, k) => <Up key={k} t={0.8 + k * 0.2}>{w}</Up>)}</h2></div>
  </div> });

  // 9. a card worth a screenshot
  const trio = [d.photos[0], d.photos[Math.floor(d.photos.length / 2)], d.photos.at(-1)].filter((p, k, a): p is RecapPhoto => !!p && a.indexOf(p) === k);
  const stats: [string, string][] = [['함께한 날', `${d.days}일`]];
  if (d.dates) stats.push(['얼굴 본 날', `${d.dates}일`]);
  if (d.best) stats.push(['제일 자주 만난 달', `${d.best.month}월`]);
  if (word) stats.push(['올해의 단어', word]);
  out.push({ key: 'last', ms: 4000, bg: main, body: <div className="rc-last">
    <div className="rc-card slam" style={{ '--r': '-1.5deg', ...at(0.35) } as CSSProperties}>
      {trio.length > 0 && <div className="ph">{trio.map((p) => <Pic key={p.id} p={p} />)}</div>}
      <div className="bd"><h2>{d.year}의 우리</h2><dl>{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd style={{ fontSize: `${Math.min(8.4, 38 / v.length)}cqw` }}>{v}</dd></div>)}</dl></div>
    </div>
    <div className="rc-acts" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <button type="button" onClick={on.replay}><RotateCcw />다시 보기</button>
      <button type="button" className="fill" onClick={on.close}>닫기</button>
    </div>
  </div> });
  return out;
}

function Count({ to, delay = 0, ms = 1500 }: { to: number; delay?: number; ms?: number }) {
  const [v, setV] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) return;
    let id = 0; const t0 = performance.now() + delay;
    const f = (t: number) => { const p = Math.min(1, Math.max(0, t - t0) / ms); setV(Math.round(to * p)); if (p < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [to, delay, ms]);
  return <>{v.toLocaleString()}</>;
}
