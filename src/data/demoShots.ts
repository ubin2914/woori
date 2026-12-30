// Sample photos for the preview build: generated scenery (public/demo), nobody's real pictures.
import { addDays, todaySeoul } from '../lib/date';
import type { AlbumComment, AlbumPhoto, DayShot, UserAlbum } from './types';

const pic = (name: string) => `${import.meta.env.BASE_URL}demo/${name}.jpg`;

export function demoShots(): DayShot[] {
  const T = todaySeoul(), at = new Date().toISOString();
  const rows: [number, 'a' | 'b', string, string][] = [
    [3, 'a', '에스코트 고마워', 'river'], [3, 'b', '너 해방 ㅋ', 'night-city'], [10, 'b', '그림 좋았다', 'night-city'],
    [17, 'a', '치즈 추가', 'snow'], [22, 'b', '뱅쇼 최고', 'snow'], [22, 'a', '트리 앞에서 30분', 'night-city'], [34, 'a', '팝콘 반반', 'night-city'], [34, 'b', '졸았음', 'river'],
    [58, 'a', '낙엽 왕창', 'autumn'], [120, 'b', '또 오자', 'sea-sunset'], [120, 'a', '해 지는 거 봤다', 'sea-day'], [230, 'b', '바다다 바다', 'sea-day'], [290, 'a', '꽃비 맞음', 'blossom'],
  ];
  return rows.map(([ago, authorId, text, f], i) => ({ id: `s${i}`, date: addDays(T, -ago), authorId, path: 'demo', text, url: pic(f), at }));
}

// a 인생네컷-style strip: tall, four frames
const strip = pic('strip');
export function demoAlbums(): { albums: UserAlbum[]; albumPhotos: AlbumPhoto[]; albumComments: AlbumComment[] } {
  const at = new Date().toISOString();
  return {
    albums: [{ id: 'al1', name: '인생네컷', createdBy: 'a', at }],
    albumPhotos: [
      { id: 'ap1', albumId: 'al1', authorId: 'a', path: 'demo', w: 200, h: 600, url: strip, at },
      { id: 'ap2', albumId: 'al1', authorId: 'b', path: 'demo', w: 200, h: 600, url: strip, at },
      { id: 'ap3', albumId: 'al1', authorId: 'a', path: 'demo', w: 720, h: 960, url: pic('sea-day'), at },
    ],
    albumComments: [{ id: 'ac1', photoId: 'ap1', authorId: 'b', text: '이 표정 뭐야 ㅋㅋ', at }],
  };
}
