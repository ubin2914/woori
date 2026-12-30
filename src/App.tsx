import { useEffect, useState } from 'react';
import { useStore } from './data/store';
import { Header, Hero, Upcoming } from './components/Top';
import { Calendar } from './components/Calendar';
import { Wishlist } from './components/Wishlist';
import { DaySheet } from './components/DaySheet';
import { EventEditor } from './components/EventEditor';
import { Settings } from './components/Settings';
import { Inbox } from './components/Inbox';
import { ShotSheet } from './components/Shot';
import { Album, AlbumHome } from './components/Album';
import { Report } from './components/Report';
import { Recap } from './components/Recap';
import { PullRefresh } from './components/PullRefresh';
import { WishFab } from './components/WishFab';
import { LogoMotion } from './components/LogoMotion';
import { Tour } from './components/Tour';
import { LoadError, Login, NoCouple } from './components/Login';
import { SetPassword } from './components/SetPassword';

// the loading heart plays one close-and-open (1.4 s) only; home appears after it (or as soon as data is ready after that)
const SPLASH_T0 = Date.now(), CYCLE = 1400;

export default function App() {
  const sheet = useStore((s) => s.sheet);
  const selected = useStore((s) => s.selected);
  const storePhase = useStore((s) => s.phase);
  const [phase, setPhase] = useState(storePhase);
  useEffect(() => {
    if (phase === 'loading' && storePhase !== 'loading') {
      const el = Date.now() - SPLASH_T0;
      const t = setTimeout(() => setPhase(storePhase), Math.max(1, CYCLE - el));
      return () => clearTimeout(t);
    }
    setPhase(storePhase);
  }, [storePhase, phase]);
  useEffect(() => { useStore.getState().init(); }, []);
  const toast = useStore((s) => s.toast);
  const [online, setOnline] = useState(navigator.onLine);
  // Deep links from notifications: ?date=YYYY-MM-DD opens that day, ?month=YYYY-MM&wish=1 scrolls to the wishlist.
  useEffect(() => {
    if (phase !== 'ready') return;
    const q = new URLSearchParams(location.search);
    if (['date', 'month', 'shot', 'report', 'recap'].some((k) => q.has(k))) {
      useStore.getState().openLink(location.search);
      history.replaceState(null, '', location.pathname);
    }
  }, [phase]);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  if (phase === 'loading') return <main className="app login" aria-label="불러오는 중"><div className="login-logo splash"><LogoMotion size={120} once /></div></main>;
  if (phase === 'signedOut') return <Login />;
  if (phase === 'setPassword') return <SetPassword />;
  if (phase === 'noCouple') return <NoCouple />;
  if (phase === 'loadError') return <LoadError />;
  return (
    <>
    {!sheet && <PullRefresh />}
    <main className="app">
      {!online && <div className="offline" role="status">인터넷 연결이 끊겼어요. 연결되면 다시 저장할 수 있어요.</div>}
      <div className="pg pg1">
        <Header />
        <div className="pg1-hero"><Hero /></div>
        <Calendar />
      </div>
      <div className="pg pg2">
        <Wishlist />
        <Upcoming />
        <AlbumHome />
      </div>
      {(sheet === 'day' || (sheet === 'event' && selected)) && <DaySheet />}
      {sheet === 'event' && <EventEditor />}
      {sheet === 'settings' && <Settings />}
      {sheet === 'inbox' && <Inbox />}
      {sheet === 'album' && <Album />}
      {sheet === 'report' && <Report />}
      {sheet === 'recap' && <Recap />}
      {sheet === 'shot' && <ShotSheet key={useStore.getState().shotDate ?? ''} />}
      <WishFab />
      <Tour />
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
    </>
  );
}
