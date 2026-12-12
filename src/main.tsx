import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// service worker: push notifications + home-screen install (skipped in dev)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
}

// phone keyboard: expose its height as --kb and keep the focused field above it
{
  const vv = window.visualViewport;
  const fit = () => {
    const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    document.documentElement.style.setProperty('--kb', `${kb}px`);
  };
  if (vv) { fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  const lift = (el: Element) => {
    if (!vv || !(el instanceof HTMLElement)) return;
    const r = el.getBoundingClientRect();
    const bottom = vv.offsetTop + vv.height - 16;
    if (r.bottom > bottom || r.top < vv.offsetTop) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  document.addEventListener('focusin', (e) => {
    const t = e.target as Element;
    if (!t.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select')) return;
    [120, 350, 600].forEach((ms) => setTimeout(() => document.activeElement === t && lift(t), ms));
  });
}
