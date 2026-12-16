import type { Ym, Ymd } from '../lib/date';
import type { AnnivPrefs } from '../lib/anniversaries';

export type Role = 'A' | 'B';
export type PersonColor = 'pink' | 'blue';
export interface Member { id: string; role: Role; name: string; nickname: string; birthday: Ymd | null; color: PersonColor; avatar: string | null }
export interface Couple { startedOn: Ymd; annivPrefs: AnnivPrefs }
export type Visibility = 'private' | 'shared';
export interface CalEvent {
  id: string; authorId: string; title: string; memo: string; visibility: Visibility;
  allDay: boolean; startDate: Ymd; endDate: Ymd; startTime: string | null; endTime: string | null; version: number;
}
export type RequestStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';
export interface DateRequest { id: string; date: Ymd; requesterId: string; status: RequestStatus; respondedBy: string | null; message: string; readAt: string | null; batch?: string | null; title?: string; memo?: string; titleBy?: string | null }
export interface Unavailable { userId: string; date: Ymd; batch?: string | null }
export interface Wish { id: string; month: Ym; authorId: string; text: string; done: boolean; version: number }
export interface NotifPrefs { all: boolean; date: boolean; shared: boolean; wish: boolean; anniversary: boolean; offsets: number[] }

export interface DateWord { id: string; ref: string; date: string; authorId: string; text: string; at: string; kind: 'date' | 'shot' }
export interface InboxItem { id: string; kind: string; title: string; body: string; url: string; at: string; readAt: string | null }
export interface DayShot { id: string; date: string; authorId: string; path: string; text: string; url: string | null; thumb?: string | null; at: string }
export interface UserAlbum { id: string; name: string; createdBy: string; at: string }
export interface AlbumPhoto { id: string; albumId: string; authorId: string; path: string; w: number; h: number; url: string | null; thumb?: string | null; at: string }
export interface AlbumComment { id: string; photoId: string; authorId: string; text: string; at: string }
