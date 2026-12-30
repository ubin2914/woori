// Sample data for the preview build (no Supabase keys configured).
import { addDays, todaySeoul, ymOf } from '../lib/date';
import type { CalEvent, Couple, DateRequest, Member, NotifPrefs, Unavailable, Wish } from './types';

const T = todaySeoul();
let n = 0; export const demoId = () => `d${++n}`;
/** older sample dates: days ago, title, who wrote it */
export const DEMO_DATES: [number, string, 'a' | 'b'][] = [[290, '진해 여행', 'a'], [231, '통영 여행', 'b'], [230, '통영 여행', 'b'], [166, '빙수', 'a'], [120, '남해 여행', 'a'], [119, '남해 여행', 'a'], [58, '춘천 여행', 'b'], [17, '떡볶이', 'a'], [22, '크리스마켓', 'b']];
export const demoData = (): { meId: string; members: Member[]; couple: Couple; events: CalEvent[]; requests: DateRequest[]; unavailable: Unavailable[]; wishes: Wish[]; notif: NotifPrefs } => ({
  meId: 'a',
  members: [
    { id: 'a', role: 'A', name: '지민', nickname: '민', birthday: '1999-03-21', color: 'pink', avatar: null },
    { id: 'b', role: 'B', name: '현우', nickname: '우', birthday: '1998-08-02', color: 'blue', avatar: null },
  ],
  couple: { startedOn: addDays(T, -559), annivPrefs: {} },
  events: [
    { id: demoId(), authorId: 'a', title: '필라테스', memo: '', visibility: 'private', allDay: false, startDate: addDays(T, 2), endDate: addDays(T, 2), startTime: '19:00', endTime: '20:00', version: 1 },
    { id: demoId(), authorId: 'b', title: '부산 출장', memo: '', visibility: 'shared', allDay: true, startDate: addDays(T, 4), endDate: addDays(T, 6), startTime: null, endTime: null, version: 1 },
    { id: demoId(), authorId: 'a', title: '친구 결혼식', memo: '', visibility: 'shared', allDay: false, startDate: addDays(T, 9), endDate: addDays(T, 9), startTime: '12:30', endTime: null, version: 1 },
    { id: demoId(), authorId: 'b', title: '치과', memo: '', visibility: 'private', allDay: false, startDate: addDays(T, 3), endDate: addDays(T, 3), startTime: '10:00', endTime: null, version: 1 },
  ],
  requests: [
    ...DEMO_DATES.map(([ago, title, by], i): DateRequest => ({ id: `dd${i}`, date: addDays(T, -ago), requesterId: by, status: 'confirmed', respondedBy: by, message: '', readAt: null, title, memo: '', titleBy: by })),
    { id: 'rec2', date: addDays(T, -10), requesterId: 'a', status: 'confirmed', respondedBy: 'a', message: '', readAt: null, title: '전시', memo: '', titleBy: 'a' },
    { id: 'rec3', date: addDays(T, -34), requesterId: 'a', status: 'confirmed', respondedBy: 'b', message: '', readAt: null, title: '무비데이', memo: '', titleBy: 'a' },
    { id: 'rec1', date: addDays(T, -3), requesterId: 'b', status: 'confirmed', respondedBy: 'b', message: '', readAt: null, title: '한강피크닉', memo: '돗자리 펴고 치킨 먹음. 노을 예뻤다', titleBy: 'b' },
    { id: demoId(), date: addDays(T, 7), requesterId: 'b', status: 'confirmed', respondedBy: 'a', message: '이번 주말에 바다 보러 가자!', readAt: T },
    { id: demoId(), date: addDays(T, 11), requesterId: 'a', status: 'pending', respondedBy: null, message: '', readAt: null },
    { id: demoId(), date: addDays(T, 13), requesterId: 'b', status: 'pending', respondedBy: null, message: '그날 시간 괜찮으면\n전에 말했던 전시 보러 가자.\n끝나고 저녁도 같이 먹고!', readAt: null },
  ],
  unavailable: [{ userId: 'b', date: addDays(T, 5) }, { userId: 'a', date: addDays(T, 16) }],
  wishes: [
    { id: demoId(), month: ymOf(T), authorId: 'a', text: '성수동 새로 생긴 베이글집', done: true, version: 1 },
    { id: demoId(), month: ymOf(T), authorId: 'b', text: '크리스마스 마켓 구경', done: false, version: 1 },
    { id: demoId(), month: ymOf(T), authorId: 'a', text: '같이 뜨개질 배워보기', done: false, version: 1 },
  ],
  notif: { all: true, date: true, shared: true, wish: true, anniversary: true, offsets: [0, 1] },
});
