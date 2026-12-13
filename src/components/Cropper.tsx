import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCw } from 'lucide-react';

/** Fit a photo into a 3:4 frame: drag to move, pinch (or wheel) to zoom, rotate by 90°. Returns a 1200×1600 JPEG. */
export function Cropper({ file, onDone, onCancel }: { file: Blob; onDone(b: Blob): void; onCancel(): void }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  const img = useRef<HTMLImageElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [fw, setFw] = useState(300);
  const [v, setV] = useState({ rot: 0, z: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const el = frame.current; if (!el) return;
    const ro = new ResizeObserver(() => setFw(el.clientWidth));
    ro.observe(el); setFw(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const fh = (fw * 4) / 3;
  const dims = (rot: number) => (!nat ? { ew: 1, eh: 1 } : rot % 180 ? { ew: nat.h, eh: nat.w } : { ew: nat.w, eh: nat.h });
  const base = (rot: number) => { const { ew, eh } = dims(rot); return Math.max(fw / ew, fh / eh); };
  // keep the frame covered: no empty edges
  const clamp = (n: typeof v) => {
    const z = Math.min(5, Math.max(1, n.z));
    const { ew, eh } = dims(n.rot), s = base(n.rot) * z;
    const mx = Math.max(0, (ew * s - fw) / 2), my = Math.max(0, (eh * s - fh) / 2);
    return { rot: n.rot, z, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) };
  };

  const down = (e: React.PointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    const p = pts.current; const old = p.get(e.pointerId); if (!old) return;
    const list = [...p.entries()];
    if (list.length === 1) {
      setV((c) => clamp({ ...c, x: c.x + e.clientX - old.x, y: c.y + e.clientY - old.y }));
    } else if (list.length >= 2) {
      const other = list.find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(old.x - other.x, old.y - other.y), d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const mid = { x: (e.clientX - old.x) / 2, y: (e.clientY - old.y) / 2 };
      if (d0 > 0) setV((c) => clamp({ ...c, z: c.z * (d1 / d0), x: c.x + mid.x, y: c.y + mid.y }));
    }
    p.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const wheel = (e: React.WheelEvent) => setV((c) => clamp({ ...c, z: c.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08) }));
  const rotate = () => setV((c) => clamp({ rot: (c.rot + 90) % 360, z: c.z, x: 0, y: 0 }));

  const done = () => {
    if (!nat || !img.current) return;
    const CW = 1200, CH = 1600, k = CW / fw;
    const c = document.createElement('canvas'); c.width = CW; c.height = CH;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);
    g.translate(CW / 2 + v.x * k, CH / 2 + v.y * k);
    g.rotate((v.rot * Math.PI) / 180);
    const s = base(v.rot) * v.z * k;
    g.scale(s, s);
    g.drawImage(img.current, -nat.w / 2, -nat.h / 2);
    c.toBlob((b) => b && onDone(b), 'image/jpeg', 0.88);
  };

  const s = base(v.rot) * v.z;
  return createPortal(
    <div className="crop" role="dialog" aria-modal="true" aria-label="사진 맞추기">
      <div className="crop-top">
        <button className="crop-t" onClick={onCancel}>취소</button>
        <b>사진 맞추기</b>
        <button className="crop-t done" onClick={done} disabled={!nat}>완료</button>
      </div>
      <div className="crop-mid">
        <div ref={frame} className="crop-frame" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
          {url && <img ref={img} src={url} alt="" draggable={false}
            onLoad={(e) => { const t = e.currentTarget; setNat({ w: t.naturalWidth, h: t.naturalHeight }); }}
            style={nat ? { width: nat.w, height: nat.h, transform: `translate(-50%, -50%) translate(${v.x}px, ${v.y}px) rotate(${v.rot}deg) scale(${s})` } : { opacity: 0 }} />}
          <i className="crop-grid" aria-hidden="true" />
        </div>
      </div>
      <p className="crop-hint">끌어서 옮기기 · 두 손가락으로 크기</p>
      <button className="crop-rot" onClick={rotate} aria-label="90도 돌리기"><RotateCw /></button>
    </div>,
    document.body,
  );
}
