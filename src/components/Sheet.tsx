import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Keep centred popups inside the visible area when the phone keyboard opens. */
export function useKeyboardSafe() {
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const fit = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty('--kb', `${kb}px`);
    };
    fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); document.documentElement.style.setProperty('--kb', '0px'); };
  }, []);
}

export function Sheet({ title, onClose, children, full, aside, popup, center }: { title: ReactNode; onClose(): void; children: ReactNode; full?: boolean; aside?: ReactNode; popup?: boolean; center?: boolean }) {
  useEffect(() => {
    // a popup on top handles Escape itself; the sheet underneath waits
    const k = (e: KeyboardEvent) => e.key === 'Escape' && (popup || !document.querySelector('.modal')) && onClose();
    addEventListener('keydown', k);
    if (popup) return () => removeEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose, popup]);
  useKeyboardSafe();
  if (popup) return (
    <>
      <div className="scrim top" onClick={onClose} />
      <div className="modal pop" role="dialog" aria-modal="true">
        <div className="win-h" style={{ marginBottom: 12 }}>
          <h3>{title}</h3>
          <button className="x-btn" onClick={onClose} aria-label="닫기"><X /></button>
        </div>
        {children}
      </div>
    </>
  );
  if (center) return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="win" role="dialog" aria-modal="true">
        <div className="win-h">
          <h3>{title}</h3>
          <button className="x-btn" onClick={onClose} aria-label="닫기"><X /></button>
        </div>
        {children}
      </div>
    </>
  );
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className={`sheet${full ? ' full' : ''}`} role="dialog" aria-modal="true">
        <div className="sheet-in">
          <div className="grab" />
          <div className="sheet-h">
            <h3>{title}</h3>
            <div style={{ display: 'flex', gap: 8 }}>{aside}<button className="icon-btn" onClick={onClose} aria-label="닫기"><X /></button></div>
          </div>
          {children}
        </div>
      </div>
    </>
  );
}

export function Confirm({ text, actions, onClose }: { text: string; actions: { label: string; onClick(): void; tone?: string }[]; onClose(): void }) {
  return (
    <>
      <div className="scrim top" onClick={onClose} />
      <div className="modal" role="alertdialog" aria-modal="true">
        <p>{text}</p>
        <div className="acts">
          {actions.map((a) => <button key={a.label} className={`btn block ${a.tone ?? ''}`} onClick={a.onClick}>{a.label}</button>)}
          <button className="btn ghost block" onClick={onClose}>그대로 두기</button>
        </div>
      </div>
    </>
  );
}
