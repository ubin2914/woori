// 우리 push sender. Called only by the database (row triggers via pg_net, and a daily pg_cron job)
// with the shared x-push-secret header; never by the browser. Private events are never sent.
// Copies of src/lib/{date,anniversaries,josa}.ts live next to this file (imports end in .ts for Deno).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';
import { addDays, parts, todaySeoul, weekday, type Ymd } from './date.ts';
import { anniversariesBetween, type Anniversary } from './anniversaries.ts';
import { josa } from './josa.ts';

const APP = 'https://ubin2914.github.io/woori/';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
// Keys live in Supabase Vault; push_config() is callable by the service role only.
let SECRET = '';
async function config() {
  if (SECRET) return SECRET;
  let r = await db.rpc('push_config');
  if (r.error) throw r.error;
  let c = (r.data ?? {}) as { push_secret?: string; vapid_public?: string; vapid_private?: string };
  if (!c.vapid_private) {
    // first run: make the VAPID pair here so it never leaves Supabase
    const k = webpush.generateVAPIDKeys();
    const w = await db.rpc('push_store_vapid', { p_public: k.publicKey, p_private: k.privateKey });
    if (w.error) throw w.error;
    r = await db.rpc('push_config');
    if (r.error) throw r.error;
    c = r.data;
  }
  webpush.setVapidDetails('mailto:noreply@example.com', c.vapid_public!, c.vapid_private!);
  SECRET = c.push_secret ?? '';
  return SECRET;
}

type Pref = 'date_on' | 'shared_on' | 'wish_on' | 'anniversary_on';
type Msg = { title: string; body: string; url: string; tag: string };
type Member = { user_id: string; couple_id: string; name: string; nickname: string; birthday: string | null };

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const md = (d: Ymd) => { const [, m, day] = parts(d); return `${m}월 ${day}일`; };
const mdw = (d: Ymd) => `${md(d)} (${WD[weekday(d)]})`;
const nameOf = (m?: Member) => (m ? m.name || m.nickname || '상대' : '상대');
const ida = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? `${w}이에요` : `${w}예요`; };

async function membersOf(coupleId: string): Promise<Member[]> {
  const r = await db.from('members').select('user_id, couple_id, name, nickname, birthday').eq('couple_id', coupleId);
  if (r.error) throw r.error;
  return r.data as Member[];
}

const ERRORS: string[] = [];

/** Send to one user if their prefs allow it; drop subscriptions the push service says are gone. */
async function sendTo(userId: string, pref: Pref, msg: Msg, offset?: number) {
  const p = (await db.from('notification_prefs').select('*').eq('user_id', userId).maybeSingle()).data;
  if (offset !== undefined && !(p?.anniversary_offsets ?? [0, 1]).includes(offset)) return 0;
  // in-app list: kept even when the phone push is off
  if (msg.tag !== 'test') {
    const w = await db.from('inbox').insert({ user_id: userId, kind: pref, title: msg.title.slice(0, 200), body: msg.body.slice(0, 300), url: msg.url });
    if (w.error) ERRORS.push(`inbox: ${w.error.message}`);
  }
  if (p && (!p.all_on || p[pref] === false)) return 0;
  const q = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId);
  if (q.error) ERRORS.push(`subs: ${q.error.message}`);
  const subs = q.data ?? [];
  let n = 0;
  for (const s of subs) {
    try {
      // iPhone always adds its own "from 우리" line, which a web app cannot remove. So only the title is sent
      // (no date/detail line): two lines in total. The details are in the app.
      const one = { ...msg, body: '' };
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(one), { TTL: 86400, urgency: 'normal' });
      n++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      const why = `${code ?? ''} ${(e as { body?: string }).body ?? String(e)}`.slice(0, 300);
      console.error('push failed', why);
      ERRORS.push(why);
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
    }
  }
  return n;
}

/** Only once per (user, kind, ref). */
async function once(userId: string, kind: string, ref: string) {
  const r = await db.from('notification_log').insert({ user_id: userId, kind, ref_key: ref });
  return !r.error;
}

async function onRow(table: string, op: string, row: any, old: any) {
  if (table === 'date_requests') {
    const ms = await membersOf(row.couple_id);
    const by = (id: string) => ms.find((m) => m.user_id === id);
    const url = `${APP}?date=${row.date}`;
    // several days sent at once arrive as one letter: "12월 22일 (화) 외 2일"
    let more = 0;
    if (row.batch) { const r = await db.from('date_requests').select('id').eq('batch', row.batch).eq('status', row.status); more = Math.max(0, (r.data?.length ?? 1) - 1); }
    const plus = more ? ` 외 ${more}일` : '';
    if (op === 'INSERT' && row.status === 'pending') {
      const to = ms.find((m) => m.user_id !== row.requester_id); if (!to) return 0;
      return sendTo(to.user_id, 'date_on', { title: `${nameOf(by(row.requester_id))}에게 데이트 요청이 왔어요!`, body: `${mdw(row.date)}${plus}`, url, tag: `req-${row.id}` });
    }
    if (op === 'UPDATE' && old?.status === 'pending' && (row.status === 'confirmed' || row.status === 'declined')) {
      return row.status === 'confirmed'
        ? sendTo(row.requester_id, 'date_on', { title: '나도 보고 싶어', body: `${md(row.date)}${plus} 데이트 확정`, url, tag: `req-${row.id}` })
        : sendTo(row.requester_id, 'date_on', { title: '다른 날 만날까?🥺', body: `${md(row.date)}${plus} 요청`, url, tag: `req-${row.id}` });
    }
    return 0;
  }
  if (table === 'date_words' && op === 'INSERT') {
    const ms = await membersOf(row.couple_id);
    const to = ms.find((m) => m.user_id !== row.author_id); if (!to) return 0;
    const who = josa(nameOf(ms.find((m) => m.user_id === row.author_id)), '이', '가');
    return row.kind === 'shot'
      ? sendTo(to.user_id, 'date_on', { title: `${who} 우리의 한장에 댓글을 남겼어요`, body: row.text, url: `${APP}?shot=${row.date}`, tag: `word-${row.id}` })
      : sendTo(to.user_id, 'date_on', { title: `${who} 한마디 남겼어요`, body: row.text, url: `${APP}?date=${row.date}`, tag: `word-${row.id}` });
  }
  if (table === 'day_shots' && op === 'INSERT') {
    const ms = await membersOf(row.couple_id);
    const to = ms.find((m) => m.user_id !== row.author_id); if (!to) return 0;
    return sendTo(to.user_id, 'date_on', { title: `${josa(nameOf(ms.find((m) => m.user_id === row.author_id)), '이', '가')} 우리의 한장을 보냈어요`, body: row.text ?? '', url: `${APP}?shot=${row.date}`, tag: `shot-${row.id}` });
  }
  if (table === 'events' && op === 'INSERT') {
    if (row.visibility !== 'shared') return 0; // private events never notify anyone
    const ms = await membersOf(row.couple_id);
    const to = ms.find((m) => m.user_id !== row.author_id); if (!to) return 0;
    return sendTo(to.user_id, 'shared_on', { title: `${josa(nameOf(ms.find((m) => m.user_id === row.author_id)), '이', '가')} 일정을 추가했어요`, body: `${mdw(row.start_date)} · ${row.title}`, url: `${APP}?date=${row.start_date}`, tag: `ev-${row.id}` });
  }
  if (table === 'wishes' && op === 'INSERT') {
    const ms = await membersOf(row.couple_id);
    const to = ms.find((m) => m.user_id !== row.author_id); if (!to) return 0;
    return sendTo(to.user_id, 'wish_on', { title: `${josa(nameOf(ms.find((m) => m.user_id === row.author_id)), '이', '가')} 위시리스트에 추가했어요`, body: row.text, url: `${APP}?month=${row.month}&wish=1`, tag: `wish-${row.id}` });
  }
  return 0;
}

/** Daily 09:00 Seoul: anniversaries today, tomorrow and in 7 days, per each member's chosen offsets. */
async function daily() {
  const today = todaySeoul();
  const couples = (await db.from('couples').select('id, started_on, anniv_prefs')).data ?? [];
  let n = 0;
  for (const c of couples) {
    const ms = await membersOf(c.id);
    const inp = { startedOn: c.started_on, prefs: c.anniv_prefs ?? {}, birthdays: ms.map((m) => ({ name: m.nickname || m.name, date: m.birthday })) };
    for (const off of [0, 1, 7]) {
      const day = addDays(today, off);
      for (const a of anniversariesBetween(inp, day, day) as Anniversary[]) {
        if (a.kind === 'start' && a.date === c.started_on) continue; // the day they started is not a reminder
        const ours = a.kind === 'hundred' || a.kind === 'year';
        const title = off === 0 ? (ours ? `우리 오늘 ${ida(a.name)}!` : `오늘은 ${a.name}!`) : off === 1 ? `내일은 ${a.name}!` : `일주일 뒤 ${a.name}!`;
        for (const m of ms) {
          if (!(await once(m.user_id, 'anniv', `${a.date}:${a.key}:${a.name}:${off}`))) continue;
          n += await sendTo(m.user_id, 'anniversary_on', { title, body: `${mdw(a.date)} · ${a.name}`, url: `${APP}?date=${a.date}`, tag: `an-${a.date}-${a.key}` }, off);
        }
      }
    }
  }
  n += await recap();
  // 매월 1일: 지난달 리포트
  if (parts(today)[2] === 1) {
    const prev = addDays(today, -1);
    const [py, pm] = parts(prev);
    const ym = `${py}-${String(pm).padStart(2, '0')}`;
    for (const c of couples) for (const m of await membersOf(c.id)) {
      if (!(await once(m.user_id, 'report', ym))) continue;
      n += await sendTo(m.user_id, 'date_on', { title: `지난 ${pm}월의 우리 리포트가 완성되었어요!`, body: '', url: `${APP}?report=${ym}`, tag: `report-${ym}` });
    }
  }
  return n;
}

/** December 31: 우리의 연말결산 is ready. Runs from the 09:00 job, and again at 21:00 only for anyone it missed (once per year each). */
async function recap() {
  const today = todaySeoul();
  if (today.slice(5) !== '12-31') return 0;
  const year = today.slice(0, 4);
  const couples = (await db.from('couples').select('id, started_on').lte('started_on', today)).data ?? [];
  let n = 0;
  for (const c of couples) for (const m of await membersOf(c.id)) {
    if (!(await once(m.user_id, 'recap', year))) continue;
    n += await sendTo(m.user_id, 'date_on', { title: `${year} 우리의 연말결산이 도착했어요!`, body: '', url: `${APP}?recap=${year}`, tag: `recap-${year}` });
  }
  return n;
}

/** Daily 21:00 Seoul: today's date → ask for 우리의 한장; yesterday's date still missing a photo → one more nudge. */
async function evening() {
  const today = todaySeoul(), yday = addDays(today, -1);
  const reqs = (await db.from('date_requests').select('couple_id, date').eq('status', 'confirmed').in('date', [today, yday])).data ?? [];
  let n = await recap();
  const seen = new Set<string>();
  for (const r of reqs) {
    const k = `${r.couple_id}:${r.date}`; if (seen.has(k)) continue; seen.add(k);
    const shots = (await db.from('day_shots').select('author_id').eq('couple_id', r.couple_id).eq('date', r.date)).data ?? [];
    for (const m of await membersOf(r.couple_id)) {
      if (shots.some((s) => s.author_id === m.user_id)) continue;
      const first = r.date === today;
      if (!(await once(m.user_id, first ? 'shot' : 'shot2', r.date))) continue;
      n += await sendTo(m.user_id, 'date_on', { title: first ? '우리의 한장을 남겨 주세요 📷' : '지난 우리 데이트 앨범을 채워 주세요!', body: '', url: `${APP}?shot=${r.date}`, tag: `shotask-${r.date}` });
    }
  }
  return n;
}

/** Manual check: send a test push to one user id. */
function test(userId: string) {
  return sendTo(userId, 'date_on', { title: '알림이 잘 와요 💌', body: '', url: APP, tag: 'test' });
}

Deno.serve(async (req) => {
  try {
    const secret = await config();
    if (req.method === 'GET') return Response.json({ ready: true }); // warm-up: makes sure keys exist, reveals nothing
    if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });
    const b = await req.json();
    ERRORS.length = 0;
    const sent = b.type === 'daily' ? await daily() : b.type === 'evening' ? await evening() : b.type === 'test' ? await test(String(b.user_id ?? '')) : b.type === 'sample' ? await sendTo(String(b.user_id ?? ''), 'date_on', { title: String(b.title ?? ''), body: String(b.body ?? ''), url: APP, tag: `sample-${Date.now()}` }) : await onRow(b.table, b.op, b.record, b.old_record);
    return Response.json(ERRORS.length ? { sent, errors: ERRORS } : { sent });
  } catch (e) {
    console.error(e);
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
