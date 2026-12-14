import { useEffect, useState } from 'react';
import { memberById, useStore } from '../data/store';
import { MONTH_EN } from '../lib/date';
import { Sheet } from './Sheet';
import { Wishlist } from './Wishlist';

/** Outline note (calendar page) with a heart, in the design system's thin line style. */
function WishNoteIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="5.5" width="16" height="15" rx="3" />
      <path d="M8.5 3.5v4M12 3.5v4M15.5 3.5v4" />
      <path d="M12 17.4 9.3 14.8a1.75 1.75 0 0 1 2.5-2.5l.2.2.2-.2a1.75 1.75 0 0 1 2.5 2.5Z" />
    </svg>
  );
}

/**
 * Floating wishlist button, bottom right of the home screen. Opens the month being viewed in a centred popup
 * that uses the same wishlist data as the section on the page. Floats gently (with a "우리 뭐 할까?" bubble
 * that fades away) only while this month's list is empty; hidden while a popup or the keyboard is open.
 */
export function WishFab() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [kb, setKb] = useState(false);
  const [bubble, setBubble] = useState(true);
  const me = memberById(s, s.meId);
  const [, m] = s.month.split('-').map(Number);
  const empty = !s.wishes.some((w) => w.month === s.month);

  useEffect(() => {
    // keyboard open: a field has focus, or the visible viewport shrank
    const vv = window.visualViewport;
    const check = () => setKb(!!(document.activeElement as HTMLElement | null)?.matches?.('input, textarea, select') || (!!vv && window.innerHeight - vv.height > 120));
    document.addEventListener('focusin', check); document.addEventListener('focusout', () => setTimeout(check, 50));
    vv?.addEventListener('resize', check);
    return () => { document.removeEventListener('focusin', check); vv?.removeEventListener('resize', check); };
  }, []);
  // the speech bubble greets on arrival, then quietly fades
  useEffect(() => { const t = setTimeout(() => setBubble(false), 6000); return () => clearTimeout(t); }, []);

  const hidden = open || kb || !!s.sheet;
  return (
    <>
      {!hidden && (
        <div className={`fab-wrap${empty ? ' float' : ''}`}>
          {empty && <span className={`fab-bubble${bubble ? '' : ' gone'}`} aria-hidden={!bubble}>우리 뭐 할까?</span>}
          <button data-tour="wish" className={`fab ink-${me.color}`} onClick={() => setOpen(true)} aria-label={`${MONTH_EN[m - 1]} 위시리스트 열기`}><WishNoteIcon /></button>
        </div>
      )}
      {open && (
        <Sheet title={`${MONTH_EN[m - 1]} Wishlist`} onClose={() => setOpen(false)} center>
          <Wishlist inPop />
        </Sheet>
      )}
    </>
  );
}
