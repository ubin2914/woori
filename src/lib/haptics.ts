// Haptic feedback.
// Android: navigator.vibrate from the tap handler (haptic()).
// iPhone (iOS 18+): Safari has no vibrate, and a scripted click no longer ticks. What works is the
// user's own finger landing on a hidden <input switch> label, so hapticTrigger lays one over a button
// (same approach as ios-haptics v3). The tap still reaches the button's own onClick.
const isIOS = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Ref callback: <button ref={hapticTrigger}>. */
export function hapticTrigger(el: HTMLElement | null) {
  if (!el || !isIOS() || el.querySelector(':scope > [data-haptic-trigger]')) return;
  const label = document.createElement('label');
  label.setAttribute('data-haptic-trigger', '');
  label.setAttribute('aria-hidden', 'true');
  Object.assign(label.style, { position: 'absolute', inset: '0', touchAction: 'manipulation', borderRadius: 'inherit' });
  label.style.setProperty('-webkit-tap-highlight-color', 'transparent');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  Object.assign(input.style, { position: 'absolute', width: '1px', height: '1px', margin: '0', visibility: 'hidden' });
  input.addEventListener('click', (e) => e.stopPropagation());
  label.append(input);
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.append(label);
}

/** Android buzz. n = 2 for a soft double tap (warnings). iPhone ticks come from hapticTrigger. */
export function haptic(n: 1 | 2 = 1) {
  try { if (typeof navigator.vibrate === 'function') navigator.vibrate(n === 2 ? [8, 60, 8] : 10); } catch { /* optional */ }
}
