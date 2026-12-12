import { useState } from 'react';
import { useStore } from '../data/store';

export function SetPassword() {
  const setPassword = useStore((s) => s.setPassword);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="app login">
      <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" className="login-logo" />
      <h1>비밀번호 만들기</h1>
      <p className="muted">앞으로 이 비밀번호로 들어와요.</p>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 6) return setErr('비밀번호는 6자 이상이어야 해요');
        if (pw !== pw2) return setErr('두 비밀번호가 달라요');
        setBusy(true); setErr((await setPassword(pw)) ?? ''); setBusy(false);
      }}>
        <label className="field"><span>새 비밀번호</span><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        <label className="field"><span>한 번 더</span><input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn block accent" disabled={busy}>{busy ? '저장 중…' : '저장하고 들어가기'}</button>
      </form>
    </main>
  );
}
