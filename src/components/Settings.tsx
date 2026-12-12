import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useStore } from '../data/store';
import { GENERAL_DAYS, isShown } from '../lib/anniversaries';
import type { Member } from '../data/types';
import { Sheet } from './Sheet';

const Row = ({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) => (
  <div className="set-row"><div><div>{label}</div>{sub && <div className="muted small">{sub}</div>}</div>{children}</div>
);
const Toggle = ({ on, set, label, disabled }: { on: boolean; set(v: boolean): void; label: string; disabled?: boolean }) => (
  <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => set(!on)} />
);

function Person({ m, editable }: { m: Member; editable: boolean }) {
  const s = useStore();
  const [name, setName] = useState(m.name);
  const [nick, setNick] = useState(m.nickname);
  const [bday, setBday] = useState(m.birthday ?? '');
  const dirty = name !== m.name || nick !== m.nickname || (bday || null) !== m.birthday;
  return (
    <div className="person">
      <span className="person-h">{editable ? '나' : (m.name || m.nickname || '상대')}</span>
      <label className={`avatar ${m.color}`} aria-label={editable ? '프로필 사진 바꾸기' : undefined}>
        {m.avatar ? <img src={m.avatar} alt="" /> : <span>{(m.nickname || m.name || '?').slice(0, 1)}</span>}
        {editable && <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) s.uploadAvatar(f).then((ok) => ok && s.showToast('사진을 바꿨어요')); }} />}
      </label>
      <div className="person-f">
        <label className="field"><span>이름</span><input className="input" value={name} disabled={!editable} onChange={(e) => setName(e.target.value)} maxLength={12} /></label>
        <label className="field"><span>애칭</span><input className="input" value={nick} disabled={!editable} onChange={(e) => setNick(e.target.value)} maxLength={12} /></label>
        <label className="field"><span>생일</span><input className="input" type="date" value={bday} disabled={!editable} onChange={(e) => setBday(e.target.value)} /></label>
        {editable && dirty && <button className="btn accent" disabled={s.busy} onClick={async () => { if (await s.updateMember({ name: name.trim(), nickname: nick.trim(), birthday: bday || null })) s.showToast('저장했어요'); }}>저장</button>}
      </div>
    </div>
  );
}

export function Settings() {
  const s = useStore();
  const me = s.members.find((m) => m.id === s.meId)!;
  const other = s.members.find((m) => m.id !== s.meId)!;
  const prefs = s.couple.annivPrefs;
  const setPref = (k: string, v: boolean) => s.updateCouple({ annivPrefs: { ...prefs, [k]: v } });
  const [gen, setGen] = useState(false);
  const n = s.notif;
  const offs = [{ v: 0, l: '당일' }, { v: 1, l: '1일 전' }, { v: 7, l: '7일 전' }];

  return (
    <Sheet title="설정" onClose={s.closeSheet} full>
      <div className="set">
        <h4>우리 두 사람</h4>
        <div className="people">
          {[me, other].sort((a) => (a.color === 'blue' ? -1 : 1)).map((m) => (
            <Person key={m.id + m.name + m.nickname + m.birthday} m={m} editable={m.id === me.id} />
          ))}
        </div>
        <p className="muted small">상대 정보는 상대가 직접 바꿀 수 있어요.</p>

        <h4>우리</h4>
        <label className="field"><span>사귀기 시작한 날</span><input className="input" type="date" defaultValue={s.couple.startedOn} key={s.couple.startedOn} onBlur={(e) => e.target.value && e.target.value !== s.couple.startedOn && s.updateCouple({ startedOn: e.target.value })} /></label>
        <div className="field"><span>내 색</span>
          <div className="seg" role="group">
            <button aria-pressed={me.color === 'pink'} disabled={s.busy} onClick={() => me.color !== 'pink' && s.setMyColor('pink')}><i className="dot pink" /> 핑크</button>
            <button aria-pressed={me.color === 'blue'} disabled={s.busy} onClick={() => me.color !== 'blue' && s.setMyColor('blue')}><i className="dot blue" /> 블루</button>
          </div>
          <span className="muted small">상대는 다른 색으로 자동으로 바뀌어요</span>
        </div>

        <h4>기념일 표시</h4>
        <ul className="rows">
          {[['start', '처음 사귄 날'], ['hundred', '100일 단위'], ['year', '주년'], ['birthday', '생일']].map(([k, l]) => <li key={k}><Row label={l}><Toggle on={isShown(prefs, k)} set={(v) => setPref(k, v)} label={l} /></Row></li>)}
          <li><button className="set-row as-btn" onClick={() => setGen(!gen)} aria-expanded={gen}><span>일반 기념일 {GENERAL_DAYS.filter((g) => isShown(prefs, g.key)).length}/{GENERAL_DAYS.length}</span><ChevronDown style={{ transform: gen ? 'rotate(180deg)' : '' }} /></button></li>
          {gen && GENERAL_DAYS.map((g) => <li key={g.key}><Row label={g.name} sub={g.md.replace('-', '월 ').replace(/^0/, '').replace(/ 0/, ' ') + '일'}><Toggle on={isShown(prefs, g.key)} set={(v) => setPref(g.key, v)} label={g.name} /></Row></li>)}
        </ul>

        <h4>알림</h4>
        <ul className="rows">
          <li><Row label="전체 알림"><Toggle on={n.all} set={(v) => s.updateNotif({ all: v })} label="전체 알림" /></Row></li>
          {([['date', '데이트'], ['shared', '공유 일정'], ['wish', '위시리스트'], ['anniversary', '기념일']] as const).map(([k, l]) => <li key={k}><Row label={l}><Toggle on={n[k]} disabled={!n.all} set={(v) => s.updateNotif({ [k]: v })} label={l} /></Row></li>)}
          <li><Row label="기념일 알림 시점"><div className="chips">{offs.map((o) => <button key={o.v} className="chip" aria-pressed={n.offsets.includes(o.v)} disabled={!n.all || !n.anniversary} onClick={() => s.updateNotif({ offsets: n.offsets.includes(o.v) ? n.offsets.filter((x) => x !== o.v) : [...n.offsets, o.v] })}>{o.l}</button>)}</div></Row></li>
        </ul>
        <p className="muted small">알림은 앱을 홈 화면에 설치한 뒤 켤 수 있어요. (Phase 4)</p>

        <h4>홈 화면에 설치</h4>
        <ol className="guide small">
          <li>아이폰: Safari에서 열고 아래 공유 버튼 → <b>홈 화면에 추가</b>. iOS 16.4 이상에서 알림을 받을 수 있어요.</li>
          <li>안드로이드: Chrome 메뉴(⋮) → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>.</li>
        </ol>

        <button className="btn block" onClick={() => s.signOut()}>로그아웃</button>

      </div>
    </Sheet>
  );
}
