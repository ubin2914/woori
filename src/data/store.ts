// App state. With Supabase keys configured every write goes to the database first and the
// screen only changes after the server confirms it; without keys it runs on sample data.
import { create } from 'zustand';
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { DEMO } from '../config';
import { sb, errText, AUTH_LINK_TYPE } from '../lib/supabase';
import { addMonths, monthGrid, todaySeoul, ymOf, type Ym, type Ymd } from '../lib/date';
import type { CalEvent, Couple, DateRequest, Member, NotifPrefs, Unavailable, Wish, InboxItem, DateWord, DayShot, UserAlbum, AlbumPhoto, AlbumComment } from './types';
import { demoShots, demoAlbums } from './demoShots';
import { demoData, demoId } from './demo';

export type Phase = 'loading' | 'signedOut' | 'setPassword' | 'noCouple' | 'loadError' | 'ready';

interface State {
  phase: Phase;
  meId: string;
  coupleId: string;
  members: Member[];
  couple: Couple;
  events: CalEvent[];
  requests: DateRequest[];
  unavailable: Unavailable[];
  wishes: Wish[];
  notif: NotifPrefs;
  inbox: InboxItem[];
  words: DateWord[];
  shots: DayShot[];
  albums: UserAlbum[]; albumPhotos: AlbumPhoto[]; albumComments: AlbumComment[];
  busy: boolean;
  // ui
  month: Ym;
  selected: Ymd | null; rangeEnd: Ymd | null;
  sheet: null | 'day' | 'event' | 'settings' | 'inbox' | 'shot' | 'album' | 'report' | 'recap';
  shotDate: Ymd | null; shotBack: boolean; reportMonth: Ym | null; recapYear: number | null; recapBack: boolean;
  editingId: string | null;
  toast: string | null;
}
type EventInput = Omit<CalEvent, 'id' | 'authorId' | 'version'> & { id?: string };
interface Actions {
  init(): Promise<void>; retry(): Promise<void>; signIn(email: string, pw: string): Promise<string | null>; signOut(): Promise<void>;
  setPassword(pw: string): Promise<string | null>; sendReset(email: string): Promise<string | null>;
  setMonth(m: Ym): void; goToday(): void; openDay(d: Ymd): void; openRange(a: Ymd, b: Ymd): void; requestDates(ds: Ymd[], message?: string): Promise<number>; setUnavailableMany(ds: Ymd[], on: boolean): Promise<boolean>; closeSheet(): void;
  openEvent(id: string | null): void; openSettings(): void; openInbox(): void; refresh(): Promise<void>; openInboxItem(n: InboxItem): void; openLink(url: string): void; showToast(t: string): void;
  saveEvent(e: EventInput): Promise<boolean>; deleteEvent(id: string): Promise<boolean>;
  requestDate(d: Ymd, message?: string): Promise<boolean>; recordDates(ds: Ymd[], message?: string, title?: string): Promise<number>; updateNote(id: string, title: string, memo: string): Promise<boolean>; readLetter(id: string): Promise<void>; addWord(reqId: string, text: string, kind?: 'date' | 'shot'): Promise<boolean>; deleteWord(id: string): Promise<boolean>; respond(id: string, accept: boolean): Promise<boolean>; cancelRequest(id: string): Promise<boolean>;
  setUnavailable(d: Ymd, on: boolean): Promise<boolean>;
  openShot(d: Ymd, fromAlbum?: boolean): void; openAlbum(): void; openReport(m: Ym): void; openRecap(year: number, fromReport?: boolean): void;
  createAlbum(name: string): Promise<string | null>; renameAlbum(id: string, name: string): Promise<boolean>; deleteAlbum(id: string): Promise<boolean>;
  addAlbumPhotos(albumId: string, files: File[]): Promise<number>; deleteAlbumPhoto(id: string): Promise<boolean>;
  addAlbumComment(photoId: string, text: string): Promise<boolean>; deleteAlbumComment(id: string): Promise<boolean>;
  saveShot(d: Ymd, file: Blob | null, text: string): Promise<boolean>; deleteShot(id: string): Promise<boolean>;
  addWish(text: string): Promise<boolean>; toggleWish(id: string): Promise<boolean>; editWish(id: string, text: string): Promise<boolean>;
  deleteWish(id: string): Promise<boolean>; carryOver(): Promise<number | null>;
  updateMember(p: Partial<Pick<Member, 'name' | 'nickname' | 'birthday'>>): Promise<boolean>; setMyColor(c: Member['color']): Promise<boolean>;
  uploadAvatar(f: File): Promise<boolean>;
  updateCouple(p: Partial<Couple>): Promise<boolean>; updateNotif(p: Partial<NotifPrefs>): Promise<boolean>;
}

export const live = (r: DateRequest) => r.status === 'pending' || r.status === 'confirmed';

// ── row mapping ──
/* eslint-disable @typescript-eslint/no-explicit-any */
const mEvent = (r: any): CalEvent => ({ id: r.id, authorId: r.author_id, title: r.title, memo: r.memo, visibility: r.visibility, allDay: r.all_day, startDate: r.start_date, endDate: r.end_date, startTime: r.start_time?.slice(0, 5) ?? null, endTime: r.end_time?.slice(0, 5) ?? null, version: r.version });
const mReq = (r: any): DateRequest => ({ id: r.id, date: r.date, requesterId: r.requester_id, status: r.status, respondedBy: r.responded_by, message: r.message ?? '', readAt: r.read_at ?? null, batch: r.batch ?? null, title: r.title ?? '', memo: r.memo ?? '', titleBy: r.title_by ?? null });
const mWish = (r: any): Wish => ({ id: r.id, month: r.month, authorId: r.author_id, text: r.text, done: r.done, version: r.version });
const mInbox = (r: any): InboxItem => ({ id: r.id, kind: r.kind, title: r.title, body: r.body ?? '', url: r.url ?? '', at: r.created_at, readAt: r.read_at ?? null });
const mWord = (r: any): DateWord => ({ id: r.id, ref: r.ref, date: r.date, authorId: r.author_id, text: r.text, at: r.created_at, kind: r.kind ?? 'date' });
const mShot = (r: any): DayShot => ({ id: r.id, date: r.date, authorId: r.author_id, path: r.path, text: r.text ?? '', url: null, at: r.created_at });
const mNotif = (r: any): NotifPrefs => ({ all: r.all_on, date: r.date_on, shared: r.shared_on, wish: r.wish_on, anniversary: r.anniversary_on, offsets: r.anniversary_offsets });

async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await sb.storage.from('avatars').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

let channel: RealtimeChannel | null = null;
function demoInbox(): InboxItem[] {
  const now = Date.now(), h = 36e5, d = todaySeoul();
  return [
    { id: 'n1', kind: 'date_on', title: '파랑에게 데이트 요청이 왔어요!', body: '데이트 요청', url: `?date=${d}`, at: new Date(now - h).toISOString(), readAt: null },
    { id: 'n2', kind: 'date_on', title: '나도 보고 싶어', body: '우리의 데이트 확정', url: `?date=${d}`, at: new Date(now - 3 * h).toISOString(), readAt: null },
    { id: 'n3', kind: 'anniversary_on', title: '내일은 크리스마스 이브!', body: '12월 24일 (목) · 크리스마스 이브', url: '?date=2026-12-24', at: new Date(now - 26 * h).toISOString(), readAt: new Date(now).toISOString() },
    { id: 'n4', kind: 'date_on', title: '다른 날 만날까?🥺', body: '12월 9일 요청', url: '?date=2026-12-09', at: new Date(now - 74 * h).toISOString(), readAt: new Date(now).toISOString() },
  ];
}
let needPassword = AUTH_LINK_TYPE === 'invite' || AUTH_LINK_TYPE === 'recovery';
const demoStore = demoData();

export const useStore = create<State & Actions>((set, get) => {
  const ok = <T,>(r: { error: unknown; data?: T | null }) => { if (r.error) throw r.error; return r.data as T; };

  /** Run a write; on failure show why and reload so the screen matches the server. */
  async function act(fn: () => Promise<void>, reload: () => Promise<void> = async () => {}): Promise<boolean> {
    set({ busy: true });
    try { await fn(); await reload(); return true; }
    catch (e) { get().showToast(errText(e)); await reload().catch(() => {}); return false; }
    finally { set({ busy: false }); }
  }

  // ── loaders (Supabase) ──
  const range = () => { const g = monthGrid(get().month); return [g[0], g[41]] as const; };
  async function loadEvents() {
    const [a, b] = range();
    const rows = ok<any[]>(await sb.from('events').select('*').lte('start_date', b).gte('end_date', a));
    set({ events: rows.map(mEvent) });
  }
  // live requests, plus recent declines so the sender sees the answer
  async function loadRequests() {
    const live = ok<any[]>(await sb.from('date_requests').select('*').in('status', ['pending', 'confirmed']));
    const declined = ok<any[]>(await sb.from('date_requests').select('*').eq('status', 'declined').gte('date', todaySeoul()));
    set({ requests: [...live, ...declined].map(mReq) });
  }
  async function loadUnavailable() { set({ unavailable: ok<any[]>(await sb.from('unavailable_days').select('user_id,date,batch')).map((r) => ({ userId: r.user_id, date: r.date, batch: r.batch ?? null })) }); }
  async function loadWishes() { set({ wishes: ok<any[]>(await sb.from('wishes').select('*').eq('month', get().month).order('created_at')).map(mWish) }); }
  async function loadPeople() {
    const c = ok<any>(await sb.from('couples').select('*').single());
    const ms = ok<any[]>(await sb.from('members').select('*'));
    const members = await Promise.all(ms.map(async (m): Promise<Member> => ({ id: m.user_id, role: m.role, name: m.name, nickname: m.nickname, birthday: m.birthday, color: m.color, avatar: await signedUrl(m.avatar_path) })));
    set({ coupleId: c.id, couple: { startedOn: c.started_on, annivPrefs: c.anniv_prefs ?? {} }, members });
  }
  // notification list; quietly empty until the inbox table exists
  async function loadInbox() {
    const r = await sb.from('inbox').select('*').order('created_at', { ascending: false }).limit(100);
    if (!r.error) set({ inbox: (r.data ?? []).map(mInbox) });
  }
  // 한마디 on confirmed dates; quietly empty until the table exists
  async function loadWords() {
    const r = await sb.from('date_words').select('*').order('created_at');
    if (!r.error) set({ words: (r.data ?? []).map(mWord) });
  }
  // 우리의 한장: rows plus signed links to the private photos (full size + small thumbnail)
  async function loadShots() {
    const r = await sb.from('day_shots').select('*').order('date', { ascending: false });
    if (r.error) return;
    const rows = (r.data ?? []).map(mShot);
    const m = await signAll(rows.flatMap((x) => [x.path, thumbOf(x.path)]));
    set({ shots: rows.map((x) => ({ ...x, url: m.get(x.path) ?? null, thumb: m.get(thumbOf(x.path)) ?? null })) });
    backfillThumbs();
  }
  // albums we make ourselves (인생네컷 etc.): photos keep their own shape, no notifications
  async function loadAlbums() {
    const [a, p, cm] = await Promise.all([
      sb.from('albums').select('*').order('created_at', { ascending: false }),
      sb.from('album_photos').select('*').order('created_at'),
      sb.from('album_comments').select('*').order('created_at'),
    ]);
    if (a.error || p.error) return;
    const paths = (p.data ?? []).map((r: any) => r.path as string);
    const m = await signAll(paths.flatMap((x) => [x, thumbOf(x)]));
    set({
      albums: (a.data ?? []).map((r: any) => ({ id: r.id, name: r.name, createdBy: r.created_by, at: r.created_at })),
      albumComments: (cm.data ?? []).map((r: any) => ({ id: r.id, photoId: r.photo_id, authorId: r.author_id, text: r.text, at: r.created_at })),
      albumPhotos: (p.data ?? []).map((r: any) => ({ id: r.id, albumId: r.album_id, authorId: r.author_id, path: r.path, w: r.w, h: r.h, url: m.get(r.path) ?? null, thumb: m.get(thumbOf(r.path)) ?? null, at: r.created_at })),
    });
    backfillThumbs();
  }
  // photos saved before thumbnails existed: make a small copy of my own ones, one at a time, in the background
  let filling = false;
  async function backfillThumbs() {
    if (filling || DEMO) return; filling = true;
    try {
      await new Promise((r) => setTimeout(r, 1500));
      const me = get().meId;
      const todo = [...get().shots, ...get().albumPhotos].filter((x) => x.authorId === me && x.url && !x.thumb && x.path !== 'demo');
      let made = 0;
      for (const x of todo) {
        try {
          const b = await (await fetch(x.url!)).blob();
          const t = await shrinkTo(b, THUMB, 0.78);
          const up = await sb.storage.from('shots').upload(thumbOf(x.path), t, { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (!up.error || /exist|duplicate/i.test(up.error.message)) { forgetUrl(thumbOf(x.path)); made++; }
        } catch { /* try again next time */ }
      }
      if (made) { filling = false; await Promise.all([loadShots(), loadAlbums()]); }
    } finally { filling = false; }
  }
  async function loadMonth() { await Promise.all([loadEvents(), loadWishes()]); }
  async function loadAll() { await Promise.all([loadInbox(), loadWords(), loadShots(), loadAlbums(), loadPeople(), loadRequests(), loadUnavailable(), loadMonth()]); }

  function subscribe(coupleId: string) {
    channel?.unsubscribe();
    const f = `couple_id=eq.${coupleId}`;
    const on = (table: string, fn: () => Promise<void>) => (ch: RealtimeChannel) => ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: table === 'couples' ? `id=eq.${coupleId}` : f }, () => { fn().catch(() => {}); });
    let ch = sb.channel(`couple:${coupleId}`);
    for (const [t, fn] of [['events', loadEvents], ['date_requests', loadRequests], ['unavailable_days', loadUnavailable], ['wishes', loadWishes], ['date_words', loadWords], ['day_shots', loadShots], ['albums', loadAlbums], ['album_photos', loadAlbums], ['album_comments', loadAlbums], ['members', loadPeople], ['couples', loadPeople]] as const) ch = on(t, fn)(ch);
    ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'inbox', filter: `user_id=eq.${get().meId}` }, () => { loadInbox().catch(() => {}); });
    channel = ch.subscribe((status) => { if (status === 'SUBSCRIBED') loadAll().catch(() => {}); });
  }

  async function afterSession(session: Session | null) {
    if (!session) { channel?.unsubscribe(); set({ phase: 'signedOut' }); return; }
    set({ meId: session.user.id });
    if (needPassword) { set({ phase: 'setPassword' }); return; }
    const me = await sb.from('members').select('couple_id').eq('user_id', session.user.id).maybeSingle();
    if (me.error) { set({ phase: 'loadError' }); return; }
    if (!me.data) { set({ phase: 'noCouple' }); return; }
    try { await loadAll(); } catch { set({ phase: 'loadError' }); return; }
    const p = await sb.from('notification_prefs').select('*').maybeSingle();
    if (p.data) set({ notif: mNotif(p.data) });
    subscribe(me.data.couple_id);
    set({ phase: 'ready' });
  }

  // demo helpers
  const D = (mut: (d: typeof demoStore) => void) => async () => {
    mut(demoStore);
    const d = demoStore;
    set({ members: [...d.members], couple: { ...d.couple }, events: [...d.events], requests: [...d.requests], unavailable: [...d.unavailable], wishes: [...d.wishes], notif: { ...d.notif } });
  };

  return {
    phase: 'loading', meId: '', coupleId: '', members: [], couple: { startedOn: todaySeoul(), annivPrefs: {} },
    events: [], requests: [], unavailable: [], wishes: [], inbox: [], words: [], shots: [], albums: [], albumPhotos: [], albumComments: [], busy: false,
    shotDate: null, shotBack: false, reportMonth: null, recapYear: null, recapBack: false,
    notif: { all: true, date: true, shared: true, wish: true, anniversary: true, offsets: [0, 1] },
    month: ymOf(todaySeoul()), selected: null, rangeEnd: null, sheet: null, editingId: null, toast: null,

    async init() {
      if (DEMO) { set({ ...demoStore, shots: demoShots(), ...demoAlbums(), inbox: demoInbox(), words: [{ id: 'w1', ref: 'rec1', date: demoStore.requests.find((r) => r.id === 'rec1')!.date, authorId: 'b', text: '다음엔 김밥도 싸 가자', at: new Date().toISOString(), kind: 'date' }], phase: 'ready' }); return; }
      const { data } = await sb.auth.getSession();
      await afterSession(data.session);
      sb.auth.onAuthStateChange((ev, s) => {
        if (ev === 'PASSWORD_RECOVERY') needPassword = true;
        if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'PASSWORD_RECOVERY') setTimeout(() => afterSession(s), 0);
      });
      addEventListener('online', () => { if (get().phase === 'ready') loadAll().catch(() => {}); });
    },
    async retry() { set({ phase: 'loading' }); const { data } = await sb.auth.getSession(); await afterSession(data.session); },
    async signIn(email, pw) {
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      return error ? (error.message.includes('Invalid') ? '이메일이나 비밀번호가 맞지 않아요' : errText(error)) : null;
    },
    async setPassword(pw) {
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) return error.message.includes('different') ? '이전과 다른 비밀번호를 써 주세요' : error.message.includes('least') ? '비밀번호는 6자 이상이어야 해요' : errText(error);
      needPassword = false;
      history.replaceState(null, '', location.pathname);
      const { data } = await sb.auth.getSession();
      await afterSession(data.session);
      return null;
    },
    async sendReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      return error ? errText(error) : null;
    },
    async signOut() {
      if (DEMO) return get().showToast('미리보기에서는 로그아웃이 없어요');
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
      } catch { /* push is optional */ }
      await sb.auth.signOut();
      set({ sheet: null, events: [], requests: [], unavailable: [], wishes: [], members: [] });
    },

    setMonth: (month) => { set({ month }); if (!DEMO && get().phase === 'ready') loadMonth().catch((e) => get().showToast(errText(e))); },
    goToday: () => get().setMonth(ymOf(todaySeoul())),
    openDay: (d) => { if (ymOf(d) !== get().month) get().setMonth(ymOf(d)); set({ selected: d, rangeEnd: null, sheet: 'day' }); },
    openRange: (a, b) => { const [x, y] = a <= b ? [a, b] : [b, a]; set(x === y ? { selected: x, rangeEnd: null, sheet: 'day' } : { selected: x, rangeEnd: y, sheet: 'day' }); },
    // several days at once: skip days that can't take a request, report how many were sent
    async requestDates(ds, message = '') {
      // one letter for all of them: the server ties the days together with one batch id
      const st = get();
      const ok_ = ds.filter((d) => !(d < todaySeoul() || st.unavailable.some((u) => u.date === d) || st.requests.some((r) => r.date === d && live(r))));
      if (!ok_.length) return 0;
      if (DEMO) {
        const batch = demoId();
        await D((x) => { for (const d of ok_) x.requests.push({ id: demoId(), date: d, requesterId: x.meId, status: 'pending', respondedBy: null, message: message.trim().slice(0, 500), readAt: null, batch }); })();
        return ok_.length;
      }
      const r = await sb.rpc('request_dates', { p_dates: ok_, p_message: message.trim().slice(0, 500) });
      if (r.error) { get().showToast(errText(r.error)); return 0; }
      await loadRequests().catch(() => {});
      return (r.data as number) ?? 0;
    },
    // days marked together share a batch, so releasing one day releases them all
    setUnavailableMany: (ds, on) => { const batch = crypto.randomUUID(); return DEMO ? act(D((x) => {
      x.unavailable = x.unavailable.filter((u) => !(u.userId === x.meId && ds.includes(u.date)));
      if (on) for (const d of ds) x.unavailable.push({ userId: x.meId, date: d, batch });
    })) : act(async () => {
      if (on) { const r = await sb.from('unavailable_days').upsert(ds.map((date) => ({ user_id: get().meId, couple_id: get().coupleId, date, batch })), { onConflict: 'user_id,date', ignoreDuplicates: true }); if (r.error) throw r.error; }
      else ok(await sb.from('unavailable_days').delete().eq('user_id', get().meId).in('date', ds));
    }, loadUnavailable); },
    closeSheet: () => set((s) => (s.sheet === 'recap' && s.recapBack ? { sheet: 'report', recapBack: false } : s.sheet === 'shot' && s.shotBack ? { sheet: 'album', shotBack: false } : s.sheet === 'event' && s.selected ? { sheet: 'day', editingId: null } : { sheet: null, editingId: null, selected: null, rangeEnd: null })),
    openEvent: (id) => set({ sheet: 'event', editingId: id }),
    openSettings: () => set({ sheet: 'settings' }),
    openInbox: () => set({ sheet: 'inbox' }),
    openShot: (d, fromAlbum = false) => set({ sheet: 'shot', shotDate: d, shotBack: fromAlbum, selected: null, rangeEnd: null }),
    openAlbum: () => set({ sheet: 'album', shotDate: null }),
    openReport: (m) => set({ sheet: 'report', reportMonth: m }),
    openRecap: (recapYear, fromReport = false) => set({ sheet: 'recap', recapYear, recapBack: fromReport }),
    // my photo for a date: replace keeps one row per person per day; the old file is removed after the new one is saved
    saveShot: (d, file, text) => {
      const t = text.trim().slice(0, 20);
      const mine = get().shots.find((x) => x.date === d && x.authorId === get().meId);
      if (DEMO) {
        const url = file ? URL.createObjectURL(file) : mine?.url ?? null;
        if (!url) return Promise.resolve(false);
        const row: DayShot = { id: mine?.id ?? demoId(), date: d, authorId: get().meId, path: 'demo', text: t, url, at: new Date().toISOString() };
        set({ shots: [row, ...get().shots.filter((x) => x.id !== row.id)] });
        return Promise.resolve(true);
      }
      return act(async () => {
        let path = mine?.path;
        if (file) {
          const blob = await shrinkTo(file, 1600, 0.85);
          path = `${get().coupleId}/${d}/${get().meId}-${Date.now()}.jpg`;
          ok(await sb.storage.from('shots').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
          await sb.storage.from('shots').upload(thumbOf(path), await shrinkTo(blob, THUMB, 0.78), { contentType: 'image/jpeg', cacheControl: '31536000' });
        }
        if (!path) throw new Error('no_photo');
        if (mine) ok(await sb.from('day_shots').update({ path, text: t }).eq('id', mine.id));
        else ok(await sb.from('day_shots').insert({ couple_id: get().coupleId, date: d, author_id: get().meId, path, text: t }));
        if (mine && file && mine.path !== path) await sb.storage.from('shots').remove([mine.path, thumbOf(mine.path)]);
      }, loadShots);
    },
    async createAlbum(name) {
      const n = name.trim().slice(0, 20); if (!n) return null;
      if (DEMO) { const id = demoId(); set({ albums: [{ id, name: n, createdBy: get().meId, at: new Date().toISOString() }, ...get().albums] }); return id; }
      const r = await sb.from('albums').insert({ couple_id: get().coupleId, name: n, created_by: get().meId }).select('id').single();
      if (r.error) { get().showToast(errText(r.error)); return null; }
      await loadAlbums().catch(() => {});
      return r.data.id as string;
    },
    renameAlbum: (id, name) => {
      const n = name.trim().slice(0, 20);
      if (DEMO) { set({ albums: get().albums.map((a) => (a.id === id ? { ...a, name: n } : a)) }); return Promise.resolve(true); }
      return act(async () => { ok(await sb.from('albums').update({ name: n }).eq('id', id)); }, loadAlbums);
    },
    deleteAlbum: (id) => {
      if (DEMO) { set({ albums: get().albums.filter((a) => a.id !== id), albumPhotos: get().albumPhotos.filter((p) => p.albumId !== id) }); return Promise.resolve(true); }
      return act(async () => {
        const mine = get().albumPhotos.filter((p) => p.albumId === id && p.authorId === get().meId).flatMap((p) => [p.path, thumbOf(p.path)]);
        ok(await sb.from('albums').delete().eq('id', id));
        if (mine.length) await sb.storage.from('shots').remove(mine);
      }, loadAlbums);
    },
    async addAlbumPhotos(albumId, files) {
      let n = 0;
      set({ busy: true });
      try {
        for (const f of files) {
          const { blob, w, h } = await shrinkKeep(f, 2000);
          if (DEMO) { set({ albumPhotos: [...get().albumPhotos, { id: demoId(), albumId, authorId: get().meId, path: 'demo', w, h, url: URL.createObjectURL(blob), at: new Date().toISOString() }] }); n++; continue; }
          const path = `${get().coupleId}/albums/${albumId}/${get().meId}-${Date.now()}${n}.jpg`;
          const up = await sb.storage.from('shots').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (up.error) { get().showToast(errText(up.error)); continue; }
          await sb.storage.from('shots').upload(thumbOf(path), await shrinkTo(blob, THUMB, 0.78), { contentType: 'image/jpeg', cacheControl: '31536000' });
          const r = await sb.from('album_photos').insert({ album_id: albumId, couple_id: get().coupleId, author_id: get().meId, path, w, h });
          if (r.error) { await sb.storage.from('shots').remove([path, thumbOf(path)]); get().showToast(errText(r.error)); continue; }
          n++;
        }
      } catch (e) { get().showToast(errText(e)); }
      finally { set({ busy: false }); }
      if (!DEMO) await loadAlbums().catch(() => {});
      return n;
    },
    deleteAlbumPhoto: (id) => {
      const x = get().albumPhotos.find((p) => p.id === id);
      if (DEMO || !x) { set({ albumPhotos: get().albumPhotos.filter((p) => p.id !== id) }); return Promise.resolve(true); }
      return act(async () => { ok(await sb.from('album_photos').delete().eq('id', id)); await sb.storage.from('shots').remove([x.path, thumbOf(x.path)]); }, loadAlbums);
    },
    async addAlbumComment(photoId, text) {
      const t = text.trim().slice(0, 200); if (!t) return false;
      if (DEMO) { set({ albumComments: [...get().albumComments, { id: demoId(), photoId, authorId: get().meId, text: t, at: new Date().toISOString() }] }); return true; }
      return act(async () => { ok(await sb.from('album_comments').insert({ photo_id: photoId, couple_id: get().coupleId, author_id: get().meId, text: t })); }, loadAlbums);
    },
    deleteAlbumComment: (id) => DEMO ? (set({ albumComments: get().albumComments.filter((c) => c.id !== id) }), Promise.resolve(true))
      : act(async () => { ok(await sb.from('album_comments').delete().eq('id', id)); }, loadAlbums),
    deleteShot: (id) => {
      const x = get().shots.find((s_) => s_.id === id);
      if (DEMO || !x) { set({ shots: get().shots.filter((s_) => s_.id !== id) }); return Promise.resolve(true); }
      return act(async () => {
        ok(await sb.from('day_shots').delete().eq('id', id));
        await sb.storage.from('shots').remove([x.path]);
      }, loadShots);
    },
    refresh: async () => { if (!DEMO) await loadAll().catch(() => get().showToast('새로 불러오지 못했어요')); },
    // each notification keeps its red dot until it is opened
    openInboxItem: (n) => {
      if (!n.readAt) {
        const at = new Date().toISOString();
        set({ inbox: get().inbox.map((x) => (x.id === n.id ? { ...x, readAt: at } : x)) });
        if (!DEMO) sb.from('inbox').update({ read_at: at }).eq('id', n.id).then(() => {});
      }
      get().openLink(n.url);
    },
    openLink: (url) => {
      const q = new URLSearchParams(url.split('?')[1] ?? '');
      const d = q.get('date'), m = q.get('month'), sh = q.get('shot'), rp = q.get('report'), rc = q.get('recap');
      set({ sheet: null });
      if (sh && /^\d{4}-\d{2}-\d{2}$/.test(sh)) get().openShot(sh);
      else if (rc && /^\d{4}$/.test(rc)) get().openRecap(Number(rc));
      else if (rp && /^\d{4}-\d{2}$/.test(rp)) get().openReport(rp);
      else if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) get().openDay(d);
      else if (m && /^\d{4}-\d{2}$/.test(m)) { get().setMonth(m); if (q.has('wish')) setTimeout(() => document.getElementById('wishlist')?.scrollIntoView({ behavior: 'smooth' }), 50); }
    },
    showToast: (toast) => { set({ toast }); setTimeout(() => get().toast === toast && set({ toast: null }), 2800); },

    saveEvent: (e) => DEMO ? act(D((d) => {
      if (e.id) d.events = d.events.map((x) => (x.id === e.id ? { ...x, ...e, id: x.id, version: x.version + 1 } : x));
      else d.events.push({ ...e, id: demoId(), authorId: d.meId, version: 1 });
    })) : act(async () => {
      const row = { title: e.title, memo: e.memo, visibility: e.visibility, all_day: e.allDay, start_date: e.startDate, end_date: e.endDate, start_time: e.startTime, end_time: e.endTime };
      if (e.id) {
        const v = get().events.find((x) => x.id === e.id)?.version;
        const rows = ok<any[]>(await sb.from('events').update(row).eq('id', e.id).eq('version', v!).select('id'));
        if (!rows.length) throw new Error('stale');
      } else ok(await sb.from('events').insert({ ...row, couple_id: get().coupleId, author_id: get().meId }));
    }, loadEvents),
    deleteEvent: (id) => DEMO ? act(D((d) => { d.events = d.events.filter((x) => x.id !== id); }))
      : act(async () => { const r = ok<any[]>(await sb.from('events').delete().eq('id', id).select('id')); if (!r.length) throw new Error('stale'); }, loadEvents),

    requestDate: (date, message = '') => DEMO ? act(D((d) => {
      if (date < todaySeoul()) throw new Error('past_date');
      if (d.unavailable.some((u) => u.date === date)) throw new Error('unavailable');
      if (d.requests.some((r) => r.date === date && live(r))) throw new Error('already_requested');
      d.requests.push({ id: demoId(), date, requesterId: d.meId, status: 'pending', respondedBy: null, message: message.trim().slice(0, 500), readAt: null });
    })) : act(async () => {
      let r = await sb.rpc('request_date', message.trim() ? { p_date: date, p_message: message.trim().slice(0, 500) } : { p_date: date });
      // until the letters migration is applied the server only knows request_date(p_date)
      if (r.error && message.trim() && /function|schema cache/i.test(r.error.message)) r = await sb.rpc('request_date', { p_date: date });
      ok(r);
    }, loadRequests),
    // past days: a date we already had, saved as confirmed with no request
    async recordDates(ds, message = '', title = '') {
      if (ds.length > 1 && !DEMO) {
        const r = await sb.rpc('record_dates', { p_dates: ds, p_message: message.trim().slice(0, 500), p_title: title.trim().slice(0, 6) });
        if (r.error) { get().showToast(errText(r.error)); return 0; }
        await loadRequests().catch(() => {});
        return (r.data as number) ?? 0;
      }
      const batch = ds.length > 1 ? demoId() : null;
      let n = 0;
      for (const d of ds) {
        const st = get();
        if (d >= todaySeoul() || st.unavailable.some((u) => u.date === d) || st.requests.some((r) => r.date === d && r.status === 'confirmed')) continue;
        if (DEMO) {
          await D((x) => {
            x.requests = x.requests.filter((r) => !(r.date === d && r.status === 'pending'));
            x.requests.push({ id: demoId(), date: d, requesterId: x.meId, status: 'confirmed', respondedBy: x.meId, message: '', memo: message.trim().slice(0, 500), readAt: null, title: title.trim().slice(0, 6), titleBy: x.meId, batch });
          })(); n++; continue;
        }
        const r = await sb.rpc('record_date', { p_date: d, p_message: message.trim().slice(0, 500), p_title: title.trim().slice(0, 6) });
        if (r.error) { if (ds.length === 1) get().showToast(errText(r.error)); } else n++;
      }
      if (!DEMO) await loadRequests().catch(() => {});
      return n;
    },
    // a confirmed date: only the person who recorded it edits it (enforced by update_date_note)
    updateNote: (id, title, memo) => DEMO ? act(D((d) => { const b = d.requests.find((r) => r.id === id)?.batch; d.requests = d.requests.map((r) => {
      if (r.id !== id && !(b && r.batch === b && r.status === 'confirmed')) return r;
      if (r.titleBy && r.titleBy !== d.meId) throw new Error('not_owner');
      return { ...r, memo: memo.trim().slice(0, 500), title: title.trim().slice(0, 6), titleBy: d.meId };
    }); }))
      : act(async () => { ok(await sb.rpc('update_date_note', { p_id: id, p_title: title.trim().slice(0, 6), p_memo: memo.trim().slice(0, 500) })); }, loadRequests),
    async addWord(reqId, text, kind = 'date') {
      const t = text.trim().slice(0, 200); if (!t) return false;
      if (DEMO) {
        const r = get().requests.find((x) => x.id === reqId); if (!r) return false;
        const ds = get().requests.filter((x) => x.status === 'confirmed' && (x.id === reqId || (r.batch && x.batch === r.batch))).map((x) => x.date).sort();
        set({ words: [...get().words, { id: demoId(), ref: kind === 'shot' ? r.id : r.batch ?? r.id, date: kind === 'shot' ? r.date : ds[0], authorId: get().meId, text: t, at: new Date().toISOString(), kind }] });
        return true;
      }
      return act(async () => { ok(await sb.rpc('add_word', kind === 'shot' ? { p_id: reqId, p_text: t, p_kind: 'shot' } : { p_id: reqId, p_text: t })); }, loadWords);
    },
    deleteWord: (id) => DEMO ? (set({ words: get().words.filter((w) => w.id !== id) }), Promise.resolve(true))
      : act(async () => { ok(await sb.from('date_words').delete().eq('id', id)); }, loadWords),
    async readLetter(id) {
      const now = new Date().toISOString();
      const b = get().requests.find((r) => r.id === id)?.batch;
      set((st) => ({ requests: st.requests.map((r) => ((r.id === id || (b && r.batch === b)) && !r.readAt ? { ...r, readAt: now } : r)) }));
      if (!DEMO) await sb.rpc('read_letter', { p_id: id }); // reading never changes the status
    },
    respond: (id, accept) => DEMO ? act(D((d) => { const b = d.requests.find((r) => r.id === id)?.batch; d.requests = d.requests.map((r) => ((r.id === id || (b && r.batch === b)) && r.status === 'pending' ? { ...r, status: accept ? 'confirmed' : 'declined', respondedBy: d.meId } : r)); }))
      : act(async () => { ok(await sb.rpc('respond_date', { p_id: id, p_accept: accept })); }, loadRequests),
    cancelRequest: (id) => DEMO ? act(D((d) => { const t = d.requests.find((r) => r.id === id); d.requests = d.requests.map((r) => ((r.id === id || (t?.batch && r.batch === t.batch && r.status === t.status)) && live(r) ? { ...r, status: 'cancelled' } : r)); }))
      : act(async () => { ok(await sb.rpc('cancel_date', { p_id: id })); }, loadRequests),
    setUnavailable: (date, on) => DEMO ? act(D((d) => {
      const b = d.unavailable.find((u) => u.userId === d.meId && u.date === date)?.batch;
      d.unavailable = d.unavailable.filter((u) => !(u.userId === d.meId && (u.date === date || (!on && b && u.batch === b))));
      if (on) d.unavailable.push({ userId: d.meId, date });
    })) : act(async () => {
      if (on) { const r = await sb.from('unavailable_days').insert({ user_id: get().meId, couple_id: get().coupleId, date }); if (r.error && r.error.code !== '23505') throw r.error; }
      else {
        const b = get().unavailable.find((u) => u.userId === get().meId && u.date === date)?.batch;
        ok(b ? await sb.from('unavailable_days').delete().eq('user_id', get().meId).eq('batch', b)
             : await sb.from('unavailable_days').delete().eq('user_id', get().meId).eq('date', date));
      }
    }, loadUnavailable),

    addWish: (text) => DEMO ? act(D((d) => { d.wishes.push({ id: demoId(), month: get().month, authorId: d.meId, text, done: false, version: 1 }); }))
      : act(async () => { ok(await sb.from('wishes').insert({ couple_id: get().coupleId, author_id: get().meId, month: get().month, text })); }, loadWishes),
    toggleWish: (id) => {
      const w = get().wishes.find((x) => x.id === id)!;
      return DEMO ? act(D((d) => { d.wishes = d.wishes.map((x) => (x.id === id ? { ...x, done: !x.done } : x)); }))
        : act(async () => { const r = ok<any[]>(await sb.from('wishes').update({ done: !w.done, done_at: w.done ? null : new Date().toISOString() }).eq('id', id).eq('version', w.version).select('id')); if (!r.length) throw new Error('stale'); }, loadWishes);
    },
    editWish: (id, text) => {
      const w = get().wishes.find((x) => x.id === id)!;
      return DEMO ? act(D((d) => { d.wishes = d.wishes.map((x) => (x.id === id ? { ...x, text } : x)); }))
        : act(async () => { const r = ok<any[]>(await sb.from('wishes').update({ text }).eq('id', id).eq('version', w.version).select('id')); if (!r.length) throw new Error('stale'); }, loadWishes);
    },
    deleteWish: (id) => DEMO ? act(D((d) => { d.wishes = d.wishes.filter((x) => x.id !== id); }))
      : act(async () => { ok(await sb.from('wishes').delete().eq('id', id)); }, loadWishes),
    async carryOver() {
      const m = get().month; let n = 0;
      const done = DEMO ? await act(D((d) => { const next = addMonths(m, 1); d.wishes = d.wishes.map((w) => (w.month === m && !w.done ? (n++, { ...w, month: next }) : w)); }))
        : await act(async () => { n = ok<number>(await sb.rpc('carry_over_wishes', { p_month: m })); }, loadWishes);
      return done ? n : null;
    },

    updateMember: (p) => DEMO ? act(D((d) => { d.members = d.members.map((m) => (m.id === d.meId ? { ...m, ...p } : m)); }))
      : act(async () => { ok(await sb.from('members').update(p).eq('user_id', get().meId)); }, loadPeople),
    setMyColor: (c) => DEMO ? act(D((d) => { d.members = d.members.map((m) => ({ ...m, color: m.id === d.meId ? c : c === 'pink' ? 'blue' : 'pink' })); }))
      : act(async () => { ok(await sb.rpc('set_my_color', { p_color: c })); }, loadPeople),
    uploadAvatar: (f) => act(async () => {
      const blob = await shrink(f);
      if (DEMO) { const u = URL.createObjectURL(blob); demoStore.members = demoStore.members.map((m) => (m.id === demoStore.meId ? { ...m, avatar: u } : m)); set({ members: demoStore.members }); return; }
      const path = `${get().coupleId}/${get().meId}.jpg`;
      ok(await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }));
      ok(await sb.from('members').update({ avatar_path: path }).eq('user_id', get().meId));
    }, DEMO ? async () => {} : loadPeople),
    updateCouple: (p) => DEMO ? act(D((d) => { d.couple = { ...d.couple, ...p }; }))
      : act(async () => {
        const row: Record<string, unknown> = {};
        if (p.startedOn) row.started_on = p.startedOn;
        if (p.annivPrefs) row.anniv_prefs = p.annivPrefs;
        ok(await sb.from('couples').update(row).eq('id', get().coupleId));
      }, loadPeople),
    updateNotif: (p) => {
      const n = { ...get().notif, ...p };
      return DEMO ? act(D((d) => { d.notif = n; }))
        : act(async () => {
          ok(await sb.from('notification_prefs').upsert({ user_id: get().meId, all_on: n.all, date_on: n.date, shared_on: n.shared, wish_on: n.wish, anniversary_on: n.anniversary, anniversary_offsets: n.offsets }));
          set({ notif: n });
        });
    },
  };
});

/** Small copy for grids and folders, saved next to the photo as name.t.jpg */
const THUMB = 480;
const thumbOf = (p: string) => p.replace(/\.jpg$/, '.t.jpg');

/**
 * Signed links are kept on the phone for days and reused, so the same link (and the browser's copy of the photo)
 * is used again on the next launch instead of downloading every photo afresh.
 */
const URLS = 'woori-urls', TTL = 60 * 60 * 24 * 7;
type UrlCache = Record<string, { u: string; e: number }>;
const readUrls = (): UrlCache => { try { return JSON.parse(localStorage.getItem(URLS) || '{}'); } catch { return {}; } };
const writeUrls = (c: UrlCache) => { try { localStorage.setItem(URLS, JSON.stringify(c)); } catch { /* full */ } };
function forgetUrl(p: string) { const c = readUrls(); delete c[p]; writeUrls(c); }
async function signAll(paths: string[]): Promise<Map<string, string | null>> {
  const c = readUrls(), now = Date.now(), out = new Map<string, string | null>(), need: string[] = [];
  for (const k of Object.keys(c)) if (c[k].e < now) delete c[k];
  for (const p of new Set(paths)) { const x = c[p]; if (x && x.e - now > 864e5) out.set(p, x.u || null); else need.push(p); }
  for (let i = 0; i < need.length; i += 100) {
    const part = need.slice(i, i + 100);
    const r = await sb.storage.from('shots').createSignedUrls(part, TTL);
    (r.data ?? []).forEach((x, j) => {
      const p = part[j];
      if (x.signedUrl && !x.error) { out.set(p, x.signedUrl); c[p] = { u: x.signedUrl, e: now + TTL * 1000 - 60e3 }; }
      else { out.set(p, null); c[p] = { u: '', e: now + 864e5 + 10 * 60e3 }; } // missing (e.g. no thumbnail yet): ask again in 10 min
    });
  }
  writeUrls(c);
  return out;
}

/** Keep the photo's own shape; only shrink so the long side is at most `max` px. */
async function shrinkKeep(f: Blob, max: number): Promise<{ blob: Blob; w: number; h: number }> {
  const img = await createImageBitmap(f, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.88));
  return { blob, w: c.width, h: c.height };
}

/** Resize so the long side is at most `max` px and re-encode as JPEG. */
async function shrinkTo(f: Blob, max: number, q: number): Promise<Blob> {
  const img = await createImageBitmap(f, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', q));
}

/** Resize to at most 512px and re-encode as JPEG before upload. */
async function shrink(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const s = Math.min(1, 512 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.85));
}

/** Events the current user may see. With Supabase the database already filters private events. */
export const visibleEvents = (s: State) => s.events.filter((e) => e.visibility === 'shared' || e.authorId === s.meId);
export const memberById = (s: State, id: string) => s.members.find((m) => m.id === id) ?? s.members[0];
export type { State };
