import { useEffect, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { LogoMotion } from './LogoMotion';

const MAX = 150, GO = 100, HOLD = 84; // px the page moves: limit, release-to-refresh point, resting spot while loading

/** Pull the home screen down from the very top: the heart comes down with it, and on release it plays while reloading. */
export function PullRefresh() {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const st = useRef<{ y: number; on: boolean } | null>(null);
  const pullRef = useRef(0); pullRef.current = pull;
  const busyRef = useRef(false); busyRef.current = busy;

  useEffect(() => {
    const app = document.querySelector<HTMLElement>('.app');
    const start = (e: TouchEvent) => {
      if (busyRef.current || useStore.getState().sheet || window.scrollY > 0 || e.touches.length > 1) { st.current = null; return; }
      if ((e.target as Element).closest('.cal-grid')) { st.current = null; return; } // calendar keeps its own swipes
      st.current = { y: e.touches[0].clientY, on: false };
    };
    const move = (e: TouchEvent) => {
      const s = st.current; if (!s) return;
      const dy = e.touches[0].clientY - s.y;
      if (!s.on && (dy < 8 || window.scrollY > 0)) { if (dy < 0) st.current = null; return; }
      s.on = true;
      e.preventDefault();
      setPull(Math.min(MAX, Math.max(0, dy * 0.5)));
    };
    const end = async () => {
      const s = st.current; st.current = null;
      if (!s?.on) return;
      if (pullRef.current < GO) { setPull(0); return; }
      setBusy(true); setPull(HOLD);
      await Promise.all([useStore.getState().refresh(), new Promise((r) => setTimeout(r, 1200))]);
      setBusy(false); setPull(0);
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      document.removeEventListener('touchstart', start); document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end); document.removeEventListener('touchcancel', end);
      if (app) app.style.transform = '';
    };
  }, []);

  useEffect(() => {
    const app = document.querySelector<HTMLElement>('.app'); if (!app) return;
    const dragging = !!st.current?.on;
    app.style.transition = dragging ? 'none' : 'transform .25s ease';
    app.style.transform = pull ? `translateY(${pull}px)` : '';
    // while pulled, the page must not scroll or snap underneath
    document.documentElement.classList.toggle('ptr-on', pull > 0);
    if (pull > 0 && window.scrollY) window.scrollTo(0, 0);
  }, [pull]);

  if (!pull && !busy) return null;
  const ready = pull >= GO || busy;
  return (
    <div className="ptr" style={{ height: pull, transition: st.current?.on ? 'none' : 'height .25s ease' }} aria-live="polite" aria-label={busy ? '새로 불러오는 중' : undefined}>
      <div className="ptr-logo" style={{ opacity: Math.min(1, pull / 60), transform: `scale(${0.6 + 0.4 * Math.min(1, pull / GO)})` }}>
        <LogoMotion size={44} play={ready} />
      </div>
    </div>
  );
}
