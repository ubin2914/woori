import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../data/store';
import { addMonths, todaySeoul, ymOf } from '../lib/date';
import { GENERAL_DAYS, isShown } from '../lib/anniversaries';
import { annivColor, annivIcon } from '../lib/annivIcons';
import { enablePush, pushState, type PushState } from '../lib/push';
import type { Member } from '../data/types';
import { Sheet } from './Sheet';
import { sb } from '../lib/supabase';
import { DEMO } from '../config';

const Toggle = ({ on, set, label, disabled }: { on: boolean; set(v: boolean): void; label: string; disabled?: boolean }) => (
  <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => set(!on)} />
);

function PersonEdit({ m, close }: { m: Member; close(): void }) {
  const s = useStore();
  const [name, setName] = useState(m.name);
  const [nick, setNick] = useState(m.nickname);
  const [bday, setBday] = useState(m.birthday ?? '');
  return (
    <Sheet title="내 정보" onClose={close} popup>
      <div className="form">
        <label className={`avatar big ${m.color}`} aria-label="프로필 사진 바꾸기">
          {m.avatar ? <img src={m.avatar} alt="" /> : <span>사진</span>}
          <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) s.uploadAvatar(f).then((ok) => ok && s.showToast('사진을 바꿨어요')); }} />
        </label>
        <label className="field"><span>이름</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={12} /></label>
        <label className="field"><span>애칭</span><input className="input" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={12} /></label>
        <label className="field"><span>생일</span><input className="input" type="date" value={bday} onChange={(e) => setBday(e.target.value)} /></label>
        <button className="btn block accent" disabled={s.busy} onClick={async () => { if (await s.updateMember({ name: name.trim(), nickname: nick.trim(), birthday: bday || null })) { s.showToast('저장했어요'); close(); } }}>저장</button>
      </div>
    </Sheet>
  );
}

const Line = () => <div className="ln" aria-hidden="true" />;
const Nav = ({ label, value, onClick, tone }: { label: string; value?: ReactNode; onClick(): void; tone?: string }) => (
  <button type="button" className={`nav-row${tone ? ' ' + tone : ''}`} onClick={onClick}><span>{label}</span>{value !== undefined && <span className="nav-v">{value}<ChevronRight /></span>}</button>
);
const fmtDot = (d: string | null) => (d ? d.split('-').map(Number).join('. ') : '');

type Pop = null | 'me' | 'start' | 'color' | 'anniv' | 'install';

export function Settings() {
  const s = useStore();
  const me = s.members.find((m) => m.id === s.meId)!;
  const other = s.members.find((m) => m.id !== s.meId)!;
  const prefs = s.couple.annivPrefs;
  const setPref = (k: string, v: boolean) => s.updateCouple({ annivPrefs: { ...prefs, [k]: v } });
  const [pop, setPop] = useState<Pop>(null);
  const [openDays, setOpenDays] = useState(false);
  const [start, setStart] = useState(s.couple.startedOn);
  const n = s.notif;
  const offs = [{ v: 0, l: '당일' }, { v: 1, l: '1일 전' }, { v: 7, l: '7일 전' }];
  const close = () => setPop(null);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.modal') && s.closeSheet();
    addEventListener('keydown', k);
    return () => { document.body.style.overflow = ''; removeEventListener('keydown', k); };
  }, [s.closeSheet]);

  return (
    <div className="page" role="dialog" aria-modal="true" aria-label="설정">
      <header className="page-h">
        <button className="icon-btn sq" onClick={s.closeSheet} aria-label="뒤로"><ChevronLeft /></button>
        <h1>설정</h1>
      </header>
      <div className="page-b">
        <h2 className="grp">우리</h2>
        <div className="people">
          {[me, other].map((m) => (
            <button key={m.id} className="pcard" onClick={() => (m.id === me.id ? setPop('me') : s.showToast('상대 정보는 상대가 직접 바꿀 수 있어요'))}>
              <span className={`avatar ${m.color}`}>{m.avatar ? <img src={m.avatar} alt="" /> : <span>사진</span>}</span>
              <b>{m.name || '이름'}</b>
              <span className="pc-nick">{m.nickname || '애칭'}</span>
              <span className="pc-b">{m.birthday ? `생일 ${fmtDot(m.birthday)}` : '생일 없음'}</span>
            </button>
          ))}
        </div>
        <Line />
        <Nav label="사귀기 시작한 날" value={fmtDot(s.couple.startedOn)} onClick={() => { setStart(s.couple.startedOn); setPop('start'); }} />
        <Line />
        <Nav label="고유 컬러" value={<><i className="sw2 pink" /><i className="sw2 blue" /></>} onClick={() => setPop('color')} />

        <h2 className="grp">기념일</h2>
        <Nav label="자동 기념일 표시" value="선택하기" onClick={() => setPop('anniv')} />

        <h2 className="grp">우리 기록</h2>
        <Nav label="우리의 앨범" value="" onClick={s.openAlbum} />
        <Line />
        <Nav label="우리 리포트" value="" onClick={() => { const t = todaySeoul(); const p = addMonths(ymOf(t), -1); s.openReport(p < ymOf(s.couple.startedOn) ? ymOf(t) : p); }} />

        <h2 className="grp">알림</h2>
        <PushRow meId={me.id} />
        <Line />
        <label className="tg-row"><span>전체 알림</span><Toggle on={n.all} set={(v) => s.updateNotif({ all: v })} label="전체 알림" /></label>
        <Line />
        {([['date', '데이트 요청'], ['anniversary', '기념일']] as const).map(([k, l]) => (
          <label key={k} className="tg-row sub"><span>{l}</span><Toggle on={n[k]} disabled={!n.all} set={(v) => s.updateNotif({ [k]: v })} label={l} /></label>
        ))}
        <div className="offs">
          <span>기념일 알림 시점</span>
          <div className="offs-b">{offs.map((o) => <button key={o.v} className="off-b" aria-pressed={n.offsets.includes(o.v)} disabled={!n.all || !n.anniversary} onClick={() => s.updateNotif({ offsets: n.offsets.includes(o.v) ? n.offsets.filter((x) => x !== o.v) : [...n.offsets, o.v] })}>{o.l}</button>)}</div>
        </div>

        <h2 className="grp">계정</h2>
        <PwRow />
        <h2 className="grp">앱</h2>
        <Nav label="홈 화면에 설치하기" value="안내 보기" onClick={() => setPop('install')} />
        <Line />
        <button className="nav-row logout" onClick={() => s.signOut()}>로그아웃</button>
      </div>

      {pop === 'me' && <PersonEdit m={me} close={close} />}
      {pop === 'start' && (
        <Sheet title="사귀기 시작한 날" onClose={close} popup>
          <div className="form">
            <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            <button className="btn block accent" disabled={s.busy || !start} onClick={async () => { if (start === s.couple.startedOn || (await s.updateCouple({ startedOn: start }))) close(); }}>저장</button>
          </div>
        </Sheet>
      )}
      {pop === 'color' && (
        <Sheet title="고유 컬러" onClose={close} popup>
          <div className="form">
            <div className="seg" role="group">
              <button aria-pressed={me.color === 'pink'} disabled={s.busy} onClick={() => me.color !== 'pink' && s.setMyColor('pink')}><i className="dot pink" /> 핑크</button>
              <button aria-pressed={me.color === 'blue'} disabled={s.busy} onClick={() => me.color !== 'blue' && s.setMyColor('blue')}><i className="dot blue" /> 블루</button>
            </div>
            <span className="muted small">내 색을 고르면 상대는 다른 색으로 바뀌어요.</span>
          </div>
        </Sheet>
      )}
      {pop === 'anniv' && (
        <Sheet title="자동 기념일 표시" onClose={close} popup>
          {[['start', '처음 사귄 날'], ['hundred', '100일 단위'], ['year', '주년'], ['birthday', '생일']].map(([k, l]) => <label key={k} className="tg-row"><span>{l}</span><Toggle on={isShown(prefs, k)} set={(v) => setPref(k, v)} label={l} /></label>)}
          <Line />
          <div className="tg-row">
            <button type="button" className="fold" onClick={() => setOpenDays(!openDays)} aria-expanded={openDays}><span>특별한 날 <small className="muted">· {GENERAL_DAYS.filter((g) => isShown(prefs, g.key)).length}개 켜짐</small></span><ChevronDown style={{ transform: openDays ? 'rotate(180deg)' : undefined }} /></button>
            <Toggle on={GENERAL_DAYS.some((g) => isShown(prefs, g.key))} set={(v) => s.updateCouple({ annivPrefs: { ...prefs, ...Object.fromEntries(GENERAL_DAYS.map((g) => [g.key, v])) } })} label="특별한 날 모두" />
          </div>
          {openDays && <div className="days-scroll day-grid">
            {GENERAL_DAYS.map((g) => { const on = isShown(prefs, g.key); return (
              <button key={g.key} type="button" className={`day-card${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setPref(g.key, !on)} aria-label={`${g.name} ${Number(g.md.slice(0, 2))}월 ${Number(g.md.slice(3))}일`}>
                <span style={on ? { color: annivColor({ key: g.key, kind: 'general' }) } : undefined}>{g.name}</span><img src={annivIcon({ key: g.key, kind: 'general' })} alt="" aria-hidden="true" width={16} height={16} />
              </button>
            ); })}
          </div>}
        </Sheet>
      )}
      {pop === 'install' && (
        <Sheet title="홈 화면에 설치하기" onClose={close} popup>
          <ol className="guide small">
            <li>아이폰: Safari에서 열고 아래 공유 버튼 → <b>홈 화면에 추가</b>. iOS 16.4 이상에서 알림을 받을 수 있어요.</li>
            <li>안드로이드: Chrome 메뉴(⋮) → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>.</li>
          </ol>
        </Sheet>
      )}
    </div>
  );
}

// This device's push permission. iPhone needs the app on the home screen first.
function PushRow({ meId }: { meId: string }) {
  const showToast = useStore((st) => st.showToast);
  const [st, setSt] = useState<PushState | null>(null);
  useEffect(() => { pushState().then(setSt).catch(() => setSt('unsupported')); }, []);
  const label = st === 'on' ? '허용됨' : st === 'blocked' ? '차단됨' : st === 'install' ? '홈 화면 설치 후' : st === 'unsupported' ? '지원 안 함' : '허용하기';
  const tap = async () => {
    if (st === 'on') return showToast('이 기기에서 알림을 받고 있어요');
    if (st === 'blocked') return showToast('기기 설정에서 우리 알림을 허용해 주세요');
    if (st === 'install') return showToast('먼저 홈 화면에 설치하고 그 앱에서 허용해 주세요');
    if (st === 'unsupported') return showToast('이 브라우저는 알림을 지원하지 않아요');
    try { const r = await enablePush(meId); setSt(r); if (r === 'on') showToast('알림을 켰어요'); } catch { showToast('알림을 켜지 못했어요'); }
  };
  return <Nav label="이 기기에서 알림 받기" value={st ? label : ''} onClick={tap} />;
}

// change the password right here (signed in already, so no email is needed)
function PwRow() {
  const showToast = useStore((st) => st.showToast);
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw.length < 6) return showToast('비밀번호는 6자 이상이어야 해요');
    if (pw !== pw2) return showToast('두 비밀번호가 달라요');
    if (DEMO) { showToast('미리보기에서는 바꿀 수 없어요'); return setOpen(false); }
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return showToast(error.message.includes('different') ? '이전과 다른 비밀번호를 써 주세요' : '비밀번호를 바꾸지 못했어요');
    showToast('비밀번호를 바꿨어요'); setPw(''); setPw2(''); setOpen(false);
  };
  return (
    <>
      <Nav label="비밀번호 바꾸기" value="" onClick={() => setOpen(!open)} />
      {open && (
        <div className="pw-box">
          <input className="input" type="password" autoComplete="new-password" placeholder="새 비밀번호 (6자 이상)" value={pw} onChange={(e) => setPw(e.target.value)} />
          <input className="input" type="password" autoComplete="new-password" placeholder="한 번 더" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <button className="btn block" disabled={busy} onClick={save}>{busy ? '바꾸는 중…' : '바꾸기'}</button>
        </div>
      )}
    </>
  );
}
