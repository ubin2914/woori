// One short tap of haptic feedback. Android: navigator.vibrate. iOS 18+ Safari has no vibrate,
// but toggling a hidden <input type="checkbox" switch> through its label gives a light system tick.
let label: HTMLLabelElement | null = null;

function iosTick() {
  if (!label) {
    label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9px;top:-9px';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
  }
  label.click();
}

/** n = 1 for a normal tap, 2 for a soft double tap (warnings). */
export function haptic(n: 1 | 2 = 1) {
  try {
    if (typeof navigator.vibrate === 'function') { navigator.vibrate(n === 2 ? [8, 60, 8] : 10); return; }
    iosTick();
    if (n === 2) setTimeout(iosTick, 90);
  } catch { /* haptics are a nicety */ }
}
