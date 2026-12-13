import { useId } from 'react';

/**
 * The heart logo drawn as two pills (blue left, pink right) whose overlap is the white drop.
 * While `play` is on, the tops close into one upright pill and open back into the heart, over and over.
 * SMIL animation is used so the clip (the white overlap) moves together with the pills on iPhone too.
 */
export function LogoMotion({ size = 64, play = true }: { size?: number; play?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) play = false;
  // bottom tip stays put; the two open tops swing in until the pills stand as one upright pill, then open back
  const anim = (deg: number) => play ? (
    <animateTransform attributeName="transform" type="rotate" values={`0 80 110;${deg} 80 110;${deg} 80 110;0 80 110`} keyTimes="0;.42;.58;1" dur="1.4s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;0 0 1 1;.45 0 .55 1" />
  ) : null;
  return (
    <svg className="logo-motion" viewBox="2 16 156 132" width={size} height={size * 132 / 156} aria-hidden="true">
      <defs>
        <rect id={`b${id}`} x="-36" y="-64" width="72" height="128" rx="36" transform="translate(60.2 90.2) rotate(-45)" />
        <rect id={`p${id}`} x="-36" y="-64" width="72" height="128" rx="36" transform="translate(99.8 90.2) rotate(45)" />
        <clipPath id={`c${id}`}><use href={`#b${id}`}>{anim(45)}</use></clipPath>
      </defs>
      <use href={`#b${id}`} fill="#BEE1FC">{anim(45)}</use>
      <use href={`#p${id}`} fill="#FDD5E8">{anim(-45)}</use>
      <g clipPath={`url(#c${id})`}><use href={`#p${id}`} fill="#F7F8FA">{anim(-45)}</use></g>
      {play && (
        // the moment the two pills stand as one, a small yellow heart appears inside
        <path d="M80 92 70.8 83a6.2 6.2 0 0 1 8.8-8.8l.4.4.4-.4a6.2 6.2 0 0 1 8.8 8.8Z" fill="#FCE7A2" opacity="0">
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.3;.42;.58;.7;1" dur="1.4s" repeatCount="indefinite" />
        </path>
      )}
    </svg>
  );
}
