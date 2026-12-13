// Placeholder photos for the preview build: flat shapes, no real pictures.
import { addDays, todaySeoul } from '../lib/date';
import type { DayShot } from './types';

const pic = (sky: string, a: string, b: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${sky}"/><circle cx="215" cy="110" r="40" fill="#F4EBDD"/><path d="M40 400V270a55 55 0 0 1 110 0v130Z" fill="${a}"/><path d="M120 400V240a65 65 0 0 1 130 0v160Z" fill="${b}"/></svg>`);

export function demoShots(): DayShot[] {
  const T = todaySeoul(), at = new Date().toISOString();
  return [
    { id: 's1', date: addDays(T, -3), authorId: 'a', path: 'demo', text: '에스코트 고마워', url: pic('#E7C9C4', '#8C7A7A', '#A99A9C'), at },
    { id: 's2', date: addDays(T, -3), authorId: 'b', path: 'demo', text: '너 해방 ㅋ', url: pic('#C9D3D8', '#7C8288', '#98A1A8'), at },
    { id: 's3', date: addDays(T, -10), authorId: 'b', path: 'demo', text: '그림 좋았다', url: pic('#D6D0BF', '#857D70', '#A59D8D'), at },
    { id: 's4', date: addDays(T, -34), authorId: 'a', path: 'demo', text: '팝콘 반반', url: pic('#C7CFBD', '#7D8577', '#9AA194'), at },
    { id: 's5', date: addDays(T, -34), authorId: 'b', path: 'demo', text: '졸았음', url: pic('#CCD5DB', '#7A8087', '#959DA5'), at },
  ];
}
