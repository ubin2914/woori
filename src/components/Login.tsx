import { useState } from 'react';
import { useStore } from '../data/store';

export function Login() {
  const signIn = useStore((s) => s.signIn);
  const sendReset = useStore((s) => s.sendReset);
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="app login">
      <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" className="login-logo" />
      <h1>우리</h1>
      <p className="muted">우리가 함께한 날, 함께할 날, 함께하고 싶은 일</p>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr((await signIn(email.trim(), pw)) ?? ''); setBusy(false); }}>
        <label className="field"><span>이메일</span><input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>비밀번호</span><input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn block accent" disabled={busy}>{busy ? '확인 중…' : '들어가기'}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={async () => { if (!email.includes('@')) { setErr('위 칸에 이메일을 먼저 적어 주세요'); return; } setErr(''); setBusy(true); const e = await sendReset(email.trim()); setBusy(false); if (e) setErr(e); else setSent(true); }}>
          비밀번호를 잊었어요
        </button>
        {sent && <p className="muted small" role="status">비밀번호를 다시 만드는 메일을 보냈어요. 메일의 링크를 이 휴대폰에서 열어 주세요.</p>}
      </form>
    </main>
  );
}

export function NoCouple() {
  const signOut = useStore((s) => s.signOut);
  return (
    <main className="app login">
      <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" className="login-logo" />
      <h1>아직 연결되지 않은 계정이에요</h1>
      <p className="muted">이 앱은 연결된 두 사람만 쓸 수 있어요.</p>
      <button className="btn" onClick={signOut}>다른 계정으로 들어가기</button>
    </main>
  );
}

export function LoadError() {
  const retry = useStore((s) => s.retry);
  const signOut = useStore((s) => s.signOut);
  return (
    <main className="app login">
      <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="" className="login-logo" />
      <h1>불러오지 못했어요</h1>
      <p className="muted">잠시 후 다시 시도해 주세요.</p>
      <button className="btn block accent" onClick={retry}>다시 시도</button>
      <button className="btn ghost" onClick={signOut}>로그아웃</button>
    </main>
  );
}
