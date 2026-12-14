import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../data/store';

type Step = { at: () => Element[] | null; title: string; text: string; round?: boolean; page2?: boolean; drag?: boolean };

const cells = () => [...document.querySelectorAll('.cal-grid .cell')]; // whole weeks, so index / 7 is the row
const todayCell = () => { const c = cells(); const i = c.findIndex((e) => e.classList.contains('today')); return { c, i: i < 0 ? 0 : i }; };

/** The five tips the user chose (2026-12-14). Line breaks are set by hand so they wrap nicely. */
const STEPS: Step[] = [
  { at: () => { const { c, i } = todayCell(); return c[i] ? [c[i]] : null; }, title: '날짜를 눌러 보세요', text: '데이트 요청, 일정 추가,\n못 만나는 날까지 기록할 수 있어요.' },
  {
    at: () => {
      const { c, i } = todayCell(); if (!c.length) return null;
      // three days in one week row, starting at today when it fits
      const row = Math.floor(i / 7) * 7; const from = Math.min(i, row + 4);
      return c.slice(from, from + 3).length === 3 ? c.slice(from, from + 3) : c.slice(0, 3);
    },
    drag: true, title: '길게 눌러 끌면 여러 날', text: '여러 날을 한 번에 골라\n편지 한 통으로 보내요.',
  },
  { at: () => { const e = document.querySelector('[data-tour="wish"]'); return e ? [e] : null; }, title: '이번 달 우리 위시', text: '우리가 함께 하고 싶은 걸\n적어 둬요.', round: true },
  { at: () => { const e = document.querySelector('[data-tour="album"]'); return e ? [e] : null; }, title: '우리의 앨범', text: '데이트한 날 저녁,\n각자 한 장씩 올려 채워요.', page2: true },
  { at: () => { const e = document.querySelector('[data-tour="settings"]'); return e ? [e] : null; }, title: '설정', text: '프로필, 알림, 우리 리포트는\n여기서 봐요.', round: true },
];

const EVT = 'woori-tour';
export const startTour = () => window.dispatchEvent(new Event(EVT));
const seenKey = (id: string) => `woori-tour-done:${id}`;

type Box = { l: number; t: number; w: number; h: number };

/** First-run feature tips: dim the screen, light up one spot, a small flat card says what it does. */
export function Tour() {
  const meId = useStore((s) => s.meId);
  const sheet = useStore((s) => s.sheet);
  const [i, setI] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; arrow: number; below: boolean } | null>(null);

  const steps = useRef<Step[]>(STEPS);
  const [tick, setTick] = useState(0);
  const [finger, setFinger] = useState<{ x: number; y: number; on: boolean } | null>(null);
  const end = useCallback(() => { setI(-1); setBox(null); window.scrollTo({ top: 0 }); try { localStorage.setItem(seenKey(meId), '1'); } catch { /* private mode */ } }, [meId]);

  // start: once per person on this phone, or any time from the ? button
  useEffect(() => {
    const go = (e?: Event) => { if (e) useStore.getState().closeSheet(); steps.current = STEPS.filter((s) => s.at()); setI(0); };
    window.addEventListener(EVT, go);
    let t: number | undefined;
    if (meId) { let seen = false; try { seen = !!localStorage.getItem(seenKey(meId)); } catch { seen = true; } if (!seen) t = window.setTimeout(() => go(), 600); }
    return () => { window.removeEventListener(EVT, go); clearTimeout(t); };
  }, [meId]);

  // place the light on the current step's target (after scrolling to its page)
  useEffect(() => {
    if (i < 0) return;
    const st = steps.current[i]; if (!st) { end(); return; }
    setBox(null); setTipPos(null);
    const els0 = st.at();
    if (st.page2 && els0?.[0]) els0[0].scrollIntoView({ block: 'center' }); else window.scrollTo({ top: 0 });
    const measure = () => {
      const els = st.at(); if (!els?.length) return;
      const rs = els.map((e) => e.getBoundingClientRect());
      const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
      const r = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
      const pad = st.round ? 4 : 6;
      setBox({ l: l - pad, t: t - pad, w: r - l + pad * 2, h: b - t + pad * 2 });
    };
    const tm = window.setTimeout(measure, st.page2 ? 450 : 80);
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, { passive: true });
    return () => { clearTimeout(tm); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure); };
  }, [i, end]);

  // drag step: a finger presses day 1, then slides over day 2 and 3 while they fill in, over and over until 다음
  useEffect(() => {
    const st = steps.current[i];
    if (i < 0 || !st?.drag || !box) return;
    const els = st.at() ?? [];
    const FR = [0, 1, 2, 3, 4, 4, -1]; // how many days are picked in each beat; -1 = finger lifted
    let k = 0;
    const paint = () => {
      const n = FR[k % FR.length];
      els.forEach((e, j) => e.classList.toggle('tour-pick', n > 0 && j < Math.min(n, 3)));
      const at = els[Math.max(0, Math.min(n, 3) - 1)]?.getBoundingClientRect();
      if (at) setFinger({ x: at.left + at.width / 2, y: at.top + at.height / 2 + 6, on: n >= 0 });
      setTick(k);
      k++;
    };
    paint();
    const iv = window.setInterval(paint, 420);
    return () => { clearInterval(iv); els.forEach((e) => e.classList.remove('tour-pick')); setFinger(null); };
  }, [i, box]);

  // card below the light when it fits, otherwise above; arrow points at the light
  useLayoutEffect(() => {
    if (!box || !tipRef.current) return;
    const W = window.innerWidth, H = window.innerHeight, tw = tipRef.current.offsetWidth, th = tipRef.current.offsetHeight;
    const cx = box.l + box.w / 2;
    const left = Math.min(Math.max(cx - tw / 2, 16), W - tw - 16);
    const below = box.t + box.h + 12 + th < H - 16;
    setTipPos({ left, top: below ? box.t + box.h + 12 : box.t - 12 - th, arrow: Math.min(Math.max(cx - left - 6, 16), tw - 28), below });
  }, [box]);

  if (i < 0 || sheet) return null;
  const st = steps.current[i]; if (!st) return null;
  const last = i === steps.current.length - 1;
  const next = () => (last ? end() : setI(i + 1));
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="사용법 안내">
      <div className="tour-block" onClick={(e) => e.stopPropagation()} />
      {box && <div className={`tour-spot${st.round ? ' round' : ''}`} style={{ left: box.l, top: box.t, width: box.w, height: box.h }} onClick={next} />}
      {finger && steps.current[i]?.drag && <span className={`tour-finger${finger.on ? '' : ' up'}${tick % 7 === 1 ? ' press' : ''}`} style={{ left: finger.x, top: finger.y }} aria-hidden="true" />}
      {box && (
        <div key={i} ref={tipRef} className="tour-tip" style={tipPos ? { left: tipPos.left, top: tipPos.top } : { visibility: 'hidden', left: 0, top: 0 }}>
          {tipPos && <span className="tour-ar" style={{ left: tipPos.arrow, [tipPos.below ? 'top' : 'bottom']: -6 }} />}
          <b>{st.title}</b>
          <p>{st.text}</p>
          <div className="tour-f">
            {!last && <button type="button" className="tour-end" onClick={end}>종료</button>}
            <button type="button" className="tour-next" onClick={next}>{last ? '우리 시작하기' : '다음'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
