import { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Heart, Mail } from 'lucide-react';
import { memberById, useStore } from '../data/store';
import type { DayShot } from '../data/types';
import { addMonths, parts, todaySeoul, ymOf } from '../lib/date';
import { useToday } from './hooks';

/** Past (and today's) confirmed dates, newest first, each with my and the partner's photo. */
export function useShotDays() {
  const today = useToday();
  const s = useStore();
  const partner = s.members.find((m) => m.id !== s.meId);
  const dates = [...new Set(s.requests.filter((r) => r.status === 'confirmed' && r.date <= today).map((r) => r.date))].sort().reverse();
  return dates.map((d) => ({
    date: d,
    title: s.requests.find((r) => r.date === d && r.status === 'confirmed')?.title ?? '',
    mine: s.shots.find((x) => x.date === d && x.authorId === s.meId),
    theirs: partner ? s.shots.find((x) => x.date === d && x.authorId === partner.id) : undefined,
  }));
}
export type ShotDay = ReturnType<typeof useShotDays>[number];

const Half = ({ x }: { x?: DayShot }) => (x?.url ? <div><img src={x.url} alt="" loading="lazy" /></div> : <div className="none">＋</div>);
export const Tile = ({ day }: { day: ShotDay }) => <div className="tile"><Half x={day.mine} /><Half x={day.theirs} /></div>;
const md = (d: string) => { const [, m, x] = parts(d); return `${m}월 ${x}일`; };

/** Apple-Photos-like album: large title, 전체 / 채울 날, months, two-column tiles. A tile opens that day. */
export function Album() {
  const s = useStore();
  const days = useShotDays();
  const [tab, setTab] = useState<'all' | 'fill'>(() => (days.some((x) => x.mine || x.theirs) ? 'all' : 'fill'));
  const [open, setOpen] = useState<string | null>(s.shotDate); // back from changing a photo: same day again
  const list = days.filter((x) => (tab === 'all' ? x.mine || x.theirs : !x.mine || !x.theirs));
  const year = todaySeoul().slice(0, 4);
  const groups: { label: string; list: ShotDay[] }[] = [];
  for (const x of list) {
    const [y, m] = parts(x.date);
    const label = String(y) === year ? `${m}월` : `${y}년 ${m}월`;
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.list.push(x); else groups.push({ label, list: [x] });
  }
  const one = open ? days.find((x) => x.date === open) : null;
  if (one) return <AlbumDay day={one} back={() => setOpen(null)} />;
  return (
    <div className="page album-page" role="dialog" aria-modal="true" aria-label="앨범">
      <header className="page-h">
        <button className="icon-btn sq" onClick={s.closeSheet} aria-label="뒤로"><ChevronLeft /></button>
      </header>
      <div className="page-b">
        <h1 className="large">앨범</h1>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>전체</button>
          <button role="tab" aria-selected={tab === 'fill'} className={tab === 'fill' ? 'on' : ''} onClick={() => setTab('fill')}>채울 날</button>
        </div>
        {!groups.length && <p className="muted small inbox-empty">{tab === 'all' ? '아직 올린 사진이 없어요' : '채울 날이 없어요'}</p>}
        {groups.map((g) => (
          <section key={g.label} className="al-g">
            <h4 className="al-m">{g.label}</h4>
            <div className="al-grid">
              {g.list.map((x) => (
                <button key={x.date} type="button" className="tl" onClick={() => setOpen(x.date)}>
                  <Tile day={x} />
                  <b>{md(x.date)}</b>
                  <span>{x.title || ' '}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** One day: the two photos stacked full width, each with its 한마디 and the writer's colour dot. */
function AlbumDay({ day, back }: { day: ShotDay; back(): void }) {
  const s = useStore();
  const me = memberById(s, s.meId);
  const partner = s.members.find((m) => m.id !== s.meId)!;
  const one = (x: DayShot | undefined, color: string, mine: boolean) => (
    <figure className="ald-f">
      {x?.url ? <img src={x.url} alt="" /> : <div className="ald-none">{mine ? '내 사진을 올려 주세요' : '아직 안 올렸어요'}</div>}
      {x?.text && <figcaption className="cap4"><i className={`bg-${color}`} />{x.text}</figcaption>}
    </figure>
  );
  return (
    <div className="page album-page" role="dialog" aria-modal="true" aria-label={md(day.date)}>
      <header className="page-h inbox-h">
        <button className="icon-btn sq" onClick={back} aria-label="앨범으로"><ChevronLeft /></button>
        <h1>{md(day.date)}</h1>
        <span className="inbox-h-sp" />
      </header>
      <div className="page-b">
        {day.title && <p className="muted small ald-t">{day.title}</p>}
        {one(day.mine, me.color, true)}
        {one(day.theirs, partner.color, false)}
        <button className="btn yel block ald-btn" onClick={() => s.openShot(day.date, true)}>{day.mine ? '내 사진 바꾸기' : '내 사진 올리기'}</button>
      </div>
    </div>
  );
}

/** Home page 2: the month report for the first week of a month, then the newest three album tiles. */
export function AlbumHome() {
  const s = useStore();
  const today = useToday();
  const days = useShotDays();
  const prev = addMonths(ymOf(today), -1);
  const showReport = parts(today)[2] <= 7 && prev >= ymOf(s.couple.startedOn);
  if (!days.length && !showReport) return null;
  return (
    <>
      {showReport && (
        <button type="button" className="next raised rp-in" onClick={() => s.openReport(prev)}>
          <span className="next-t"><b>{parts(`${prev}-01`)[1]}월 리포트 도착 <Mail className="rp-mail" /></b><span className="muted small">{parts(`${prev}-01`)[1] % 12 + 1}월 첫 주에만 보여요</span></span>
          <ChevronRight className="chev" />
        </button>
      )}
      {days.length > 0 && (() => {
        const ym = ymOf(today), [y, mo] = parts(today);
        const pics = s.shots.filter((x) => x.url).slice(0, 3);
        const nPhotos = s.shots.filter((x) => ymOf(x.date) === ym).length;
        const nDates = days.filter((x) => ymOf(x.date) === ym).length;
        return (
          <section className="sec">
            <div className="sec-h"><h2>우리 앨범</h2></div>
            <button type="button" className="folder" onClick={s.openAlbum} aria-label="앨범 열기">
              <span className="folder-back" aria-hidden="true">
                {[0, 1, 2].map((k) => pics[k]
                  ? <img key={k} className={`fp fp${k}`} src={pics[k].url!} alt="" />
                  : <span key={k} className={`fp fp${k} fp-note`}>{k === 0 ? <><small>NOTE</small>첫 한장을<br />남겨 보세요</> : ''}</span>)}
              </span>
              <span className="folder-front">
                <b>{mo}월의 우리</b>
                <span className="folder-y">{y}</span>
                <span className="folder-chips"><span><Camera />사진 {nPhotos}장</span><span><Heart />데이트 {nDates}번</span></span>
                <ChevronRight className="folder-chev" />
              </span>
            </button>
          </section>
        );
      })()}
    </>
  );
}
