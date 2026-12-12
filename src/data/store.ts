// Phase 1: in-memory sample data. Phase 2 replaces the actions with Supabase calls
// and keeps the same shape, so components don't change.
import { create } from 'zustand';
import { addDays, todaySeoul, ymOf, addMonths, type Ym, type Ymd } from '../lib/date';
import type { CalEvent, Couple, DateRequest, Member, NotifPrefs, Unavailable, Wish } from './types';

const T = todaySeoul();
const uid = () => Math.random().toString(36).slice(2, 10);

const A: Member = { id: 'a', role: 'A', name: '지민', nickname: '민', birthday: '1999-03-21', color: 'pink', avatar: null };
const B: Member = { id: 'b', role: 'B', name: '현우', nickname: '우', birthday: '1998-08-02', color: 'blue', avatar: null };

interface State {
  meId: string;
  members: Member[];
  couple: Couple;
  events: CalEvent[];
  requests: DateRequest[];
  unavailable: Unavailable[];
  wishes: Wish[];
  notif: NotifPrefs;
  // ui
  month: Ym;
  selected: Ymd | null;
  sheet: null | 'day' | 'event' | 'settings';
  editingId: string | null;
  toast: string | null;
}
interface Actions {
  setMonth(m: Ym): void; goToday(): void; openDay(d: Ymd): void; closeSheet(): void;
  openEvent(id: string | null): void; openSettings(): void; showToast(t: string): void; switchMe(): void;
  saveEvent(e: Omit<CalEvent, 'id' | 'authorId'> & { id?: string }): void; deleteEvent(id: string): void;
  requestDate(d: Ymd): string | null; respond(id: string, accept: boolean): void; cancelRequest(id: string): void;
  setUnavailable(d: Ymd, on: boolean): void;
  addWish(text: string): void; toggleWish(id: string): void; editWish(id: string, text: string): void; deleteWish(id: string): void; carryOver(): number;
  updateMember(id: string, p: Partial<Member>): void; updateCouple(p: Partial<Couple>): void; updateNotif(p: Partial<NotifPrefs>): void;
}

export const live = (r: DateRequest) => r.status === 'pending' || r.status === 'confirmed';

export const useStore = create<State & Actions>((set, get) => ({
  meId: 'a',
  members: [A, B],
  couple: { startedOn: addDays(T, -559), annivPrefs: {} },
  events: [
    { id: uid(), authorId: 'a', title: '필라테스', memo: '', visibility: 'private', allDay: false, startDate: addDays(T, 2), endDate: addDays(T, 2), startTime: '19:00', endTime: '20:00' },
    { id: uid(), authorId: 'b', title: '부산 출장', memo: '', visibility: 'shared', allDay: true, startDate: addDays(T, 4), endDate: addDays(T, 6), startTime: null, endTime: null },
    { id: uid(), authorId: 'a', title: '친구 결혼식', memo: '', visibility: 'shared', allDay: false, startDate: addDays(T, 9), endDate: addDays(T, 9), startTime: '12:30', endTime: null },
    { id: uid(), authorId: 'b', title: '치과', memo: '', visibility: 'private', allDay: false, startDate: addDays(T, 3), endDate: addDays(T, 3), startTime: '10:00', endTime: null },
  ],
  requests: [
    { id: uid(), date: addDays(T, 7), requesterId: 'b', status: 'confirmed', respondedBy: 'a' },
    { id: uid(), date: addDays(T, 11), requesterId: 'a', status: 'pending', respondedBy: null },
    { id: uid(), date: addDays(T, 13), requesterId: 'b', status: 'pending', respondedBy: null },
  ],
  unavailable: [{ userId: 'b', date: addDays(T, 5) }, { userId: 'a', date: addDays(T, 16) }],
  wishes: [
    { id: uid(), month: ymOf(T), authorId: 'a', text: '성수동 새로 생긴 베이글집', done: true },
    { id: uid(), month: ymOf(T), authorId: 'b', text: '크리스마스 마켓 구경', done: false },
    { id: uid(), month: ymOf(T), authorId: 'a', text: '같이 뜨개질 배워보기', done: false },
  ],
  notif: { all: true, date: true, shared: true, wish: true, anniversary: true, offsets: [0, 1] },

  month: ymOf(T), selected: null, sheet: null, editingId: null, toast: null,

  setMonth: (month) => set({ month }),
  goToday: () => set({ month: ymOf(todaySeoul()) }),
  openDay: (d) => set({ selected: d, sheet: 'day', month: ymOf(d) }),
  closeSheet: () => set((s) => ({ sheet: s.sheet === 'event' && s.selected ? 'day' : null, editingId: null })),
  openEvent: (id) => set({ sheet: 'event', editingId: id }),
  openSettings: () => set({ sheet: 'settings' }),
  showToast: (toast) => { set({ toast }); setTimeout(() => get().toast === toast && set({ toast: null }), 2600); },
  switchMe: () => set((s) => ({ meId: s.meId === 'a' ? 'b' : 'a' })),

  saveEvent: (e) => set((s) => {
    if (e.id) return { events: s.events.map((x) => (x.id === e.id ? { ...x, ...e, id: x.id } : x)) };
    return { events: [...s.events, { ...e, id: uid(), authorId: s.meId }] };
  }),
  deleteEvent: (id) => set((s) => ({ events: s.events.filter((x) => x.id !== id) })),

  requestDate: (d) => {
    const s = get();
    if (d < todaySeoul()) return '지난 날짜에는 요청할 수 없어요';
    if (s.unavailable.some((u) => u.date === d)) return '못 만나는 날이에요';
    if (s.requests.some((r) => r.date === d && live(r))) return '이미 요청이 있어요';
    set({ requests: [...s.requests, { id: uid(), date: d, requesterId: s.meId, status: 'pending', respondedBy: null }] });
    return null;
  },
  respond: (id, accept) => set((s) => ({ requests: s.requests.map((r) => (r.id === id && r.status === 'pending' ? { ...r, status: accept ? 'confirmed' : 'declined', respondedBy: s.meId } : r)) })),
  cancelRequest: (id) => set((s) => ({ requests: s.requests.map((r) => (r.id === id && live(r) ? { ...r, status: 'cancelled' } : r)) })),
  setUnavailable: (d, on) => set((s) => ({
    unavailable: on ? [...s.unavailable.filter((u) => !(u.userId === s.meId && u.date === d)), { userId: s.meId, date: d }]
      : s.unavailable.filter((u) => !(u.userId === s.meId && u.date === d)),
  })),

  addWish: (text) => set((s) => ({ wishes: [...s.wishes, { id: uid(), month: s.month, authorId: s.meId, text, done: false }] })),
  toggleWish: (id) => set((s) => ({ wishes: s.wishes.map((w) => (w.id === id ? { ...w, done: !w.done } : w)) })),
  editWish: (id, text) => set((s) => ({ wishes: s.wishes.map((w) => (w.id === id ? { ...w, text } : w)) })),
  deleteWish: (id) => set((s) => ({ wishes: s.wishes.filter((w) => w.id !== id) })),
  carryOver: () => {
    const s = get(); const next = addMonths(s.month, 1);
    const n = s.wishes.filter((w) => w.month === s.month && !w.done).length;
    set({ wishes: s.wishes.map((w) => (w.month === s.month && !w.done ? { ...w, month: next } : w)) });
    return n;
  },

  updateMember: (id, p) => set((s) => {
    let members = s.members.map((m) => (m.id === id ? { ...m, ...p } : m));
    if (p.color) members = members.map((m) => (m.id === id ? m : { ...m, color: p.color === 'pink' ? 'blue' : 'pink' }));
    return { members };
  }),
  updateCouple: (p) => set((s) => ({ couple: { ...s.couple, ...p } })),
  updateNotif: (p) => set((s) => ({ notif: { ...s.notif, ...p } })),
}));

/** Events the current user is allowed to see. Phase 2: enforced by RLS instead. */
export const visibleEvents = (s: State) => s.events.filter((e) => e.visibility === 'shared' || e.authorId === s.meId);
export const memberById = (s: State, id: string) => s.members.find((m) => m.id === id)!;
export type { State };
