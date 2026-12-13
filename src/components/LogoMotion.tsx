import { useId } from 'react';

/**
 * The heart logo drawn as two pills (blue left, pink right) whose overlap is the white drop.
 * While `play` is on, the pills slide into each other and back into the heart, over and over.
 * SMIL animation is used so the clip (the white overlap) moves together with the pills on iPhone too.
 */
export function LogoMotion({ size = 64, play = true }: { size?: number; play?: boolean }) {
  const id = useId().replace(/:/g, '');
  const anim = (dx: number) => play ? (
    <animateTransform attributeName="transform" type="translate" values={`0 0;${dx} 0;0 0`} keyTimes="0;.5;1" dur="1.2s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" />
  ) : null;
  return (
    <svg className="logo-motion" viewBox="2 31 156 120" width={size} height={size * 120 / 156} aria-hidden="true">
      <defs>
        <rect id={`b${id}`} x="-36" y="-64" width="72" height="128" rx="36" transform="translate(60.2 90.2) rotate(-45)" />
        <rect id={`p${id}`} x="-36" y="-64" width="72" height="128" rx="36" transform="translate(99.8 90.2) rotate(45)" />
        <clipPath id={`c${id}`}><use href={`#b${id}`}>{anim(14)}</use></clipPath>
      </defs>
      <use href={`#b${id}`} fill="#BEE1FC">{anim(14)}</use>
      <use href={`#p${id}`} fill="#FDD5E8">{anim(-14)}</use>
      <g clipPath={`url(#c${id})`}><use href={`#p${id}`} fill="#F7F8FA">{anim(-14)}</use></g>
    </svg>
  );
}
