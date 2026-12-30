// Placeholder photos for the preview build: flat shapes, no real pictures.
import { addDays, todaySeoul } from '../lib/date';
import type { AlbumComment, AlbumPhoto, DayShot, UserAlbum } from './types';

const pic = (sky: string, a: string, b: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${sky}"/><circle cx="215" cy="110" r="40" fill="#F4EBDD"/><path d="M40 400V270a55 55 0 0 1 110 0v130Z" fill="${a}"/><path d="M120 400V240a65 65 0 0 1 130 0v160Z" fill="${b}"/></svg>`);

export function demoShots(): DayShot[] {
  const T = todaySeoul(), at = new Date().toISOString();
  const more: [number, string, string, string, string][] = [[290, '꽃비 맞음', '#F3CFD9', '#B98A98', '#D3A6B2'], [230, '바다다 바다', '#BFDDEB', '#5F8FA6', '#86B3C7'], [120, '또 오자', '#C6E3DF', '#5E938C', '#8AB8B1'], [58, '낙엽 왕창', '#EBCFA8', '#A9793F', '#C99A5E'], [22, '뱅쇼 최고', '#E9C3BC', '#8E4F49', '#B87A72'], [17, '치즈 추가', '#F1D3B5', '#B0713F', '#D09664']];
  return [
    ...more.map(([ago, text, sky, a, b], i): DayShot => ({ id: `m${i}`, date: addDays(T, -ago), authorId: i % 2 ? 'b' : 'a', path: 'demo', text, url: pic(sky, a, b), at })),
    { id: 's1', date: addDays(T, -3), authorId: 'a', path: 'demo', text: '에스코트 고마워', url: pic('#E7C9C4', '#8C7A7A', '#A99A9C'), at },
    { id: 's2', date: addDays(T, -3), authorId: 'b', path: 'demo', text: '너 해방 ㅋ', url: pic('#C9D3D8', '#7C8288', '#98A1A8'), at },
    { id: 's3', date: addDays(T, -10), authorId: 'b', path: 'demo', text: '그림 좋았다', url: pic('#D6D0BF', '#857D70', '#A59D8D'), at },
    { id: 's4', date: addDays(T, -34), authorId: 'a', path: 'demo', text: '팝콘 반반', url: pic('#C7CFBD', '#7D8577', '#9AA194'), at },
    { id: 's5', date: addDays(T, -34), authorId: 'b', path: 'demo', text: '졸았음', url: pic('#CCD5DB', '#7A8087', '#959DA5'), at },
  ];
}

// a 인생네컷-style strip: tall, four frames
const strip = (c: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 600"><rect width="200" height="600" fill="#222"/>${[0, 1, 2, 3].map((i) => `<rect x="12" y="${12 + i * 140}" width="176" height="128" fill="${c}"/>`).join('')}</svg>`);
export function demoAlbums(): { albums: UserAlbum[]; albumPhotos: AlbumPhoto[]; albumComments: AlbumComment[] } {
  const at = new Date().toISOString();
  return {
    albums: [{ id: 'al1', name: '인생네컷', createdBy: 'a', at }],
    albumPhotos: [
      { id: 'ap1', albumId: 'al1', authorId: 'a', path: 'demo', w: 200, h: 600, url: strip('#E7C9C4'), at },
      { id: 'ap2', albumId: 'al1', authorId: 'b', path: 'demo', w: 200, h: 600, url: strip('#C9D3D8'), at },
      { id: 'ap3', albumId: 'al1', authorId: 'a', path: 'demo', w: 600, h: 400, url: strip('#D6D0BF'), at },
    ],
    albumComments: [{ id: 'ac1', photoId: 'ap1', authorId: 'b', text: '이 표정 뭐야 ㅋㅋ', at }],
  };
}
