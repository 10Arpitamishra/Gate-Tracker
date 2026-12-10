import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { setActiveCycle, timerElapsedMs } from '../store/actions';
import { useCycle, useData, useSaveStatus } from '../store/store';
import { ModalHost, TimerDock } from './forms';
import { Icon } from './icons';
import { Badge, Modal } from './ui';
import { useNow, useUI } from './UIContext';

export const NAV: { group: string; items: { to: string; label: string; icon: string }[] }[] = [
  { group: 'Today', items: [
    { to: '/', label: 'Dashboard', icon: 'home' },
    { to: '/timetable', label: 'Timetable', icon: 'planner' },
    { to: '/targets', label: 'Targets', icon: 'target' },
    { to: '/study-log', label: 'Focus & Study Log', icon: 'timer' },
  ] },
  { group: 'Prepare', items: [
    { to: '/syllabus', label: 'Syllabus', icon: 'book' },
    { to: '/practice', label: 'Practice', icon: 'questions' },
    { to: '/pyqs', label: 'PYQs', icon: 'pyq' },
    { to: '/mocks', label: 'Mock Tests', icon: 'mock' },
    { to: '/revision', label: 'Revision', icon: 'revision' },
    { to: '/mistakes', label: 'Mistakes', icon: 'alert' },
    { to: '/formulas', label: 'Formula Book', icon: 'formula' },
    { to: '/notes', label: 'Notes', icon: 'notes' },
  ] },
  { group: 'Plan & review', items: [
    { to: '/calendar', label: 'Calendar', icon: 'calendar' },
    { to: '/progress', label: 'Your Progress', icon: 'chart' },
    { to: '/cycles', label: 'Exam Cycles', icon: 'cycle' },
    { to: '/settings', label: 'Settings', icon: 'settings' },
  ] },
];
export const ALL_NAV = NAV.flatMap((g) => g.items);

function SaveNote() {
  const s = useSaveStatus();
  const where = s.local === 'indexeddb' ? 'on this device' : s.local === 'localstorage' ? 'in browser storage' : 'nowhere (storage unavailable)';
  const cls = s.state === 'error' || s.local === 'memory' ? 'error' : s.state === 'saving' ? 'saving' : '';
  const label = s.state === 'error' ? 'Save failed — export a backup' : s.state === 'saving' ? 'Saving…' : `Saved ${where}`;
  const cloud = s.cloud === 'synced' ? ' · synced' : s.cloud === 'syncing' ? ' · syncing…' : s.cloud === 'error' ? ' · sync problem' : '';
  return <span data-testid="save-status"><span className={`save-dot ${cls}`} />{label}{cloud}</span>;
}

function useTheme() {
  const theme = useData().profile.theme;
  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#201D1E' : '#201D1E');
    };
    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);
}

/** Optional browser notifications: due revisions once a day, and Pomodoro phase changes. */
function useNotifications() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const on = d.profile.notifications && typeof Notification !== 'undefined' && Notification.permission === 'granted';
  useEffect(() => {
    if (!on) return;
    const key = `gate-notified-${ui.today}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
    const due = v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today).length;
    if (due) new Notification('Topics to revise today', { body: `${due} revision${due > 1 ? 's are' : ' is'} due.`, icon: './icon.svg' });
  }, [on, ui.today]); // eslint-disable-line react-hooks/exhaustive-deps
  const tm = d.timer;
  const now = useNow(1000, !!tm?.pomodoro && on);
  const phase = useRef<string | null>(null);
  useEffect(() => {
    if (!tm?.pomodoro || !on) { phase.current = null; return; }
    const c = (tm.pomodoro.work + tm.pomodoro.brk) * 60000;
    const el = timerElapsedMs(tm, now);
    const p = `${Math.floor(el / c)}-${el % c < tm.pomodoro.work * 60000 ? 'w' : 'b'}`;
    if (phase.current && phase.current !== p) new Notification(p.endsWith('b') ? 'Time for a break' : 'Back to focus', { icon: './icon.svg' });
    phase.current = p;
  }, [now, tm, on]);
}

export function Layout({ children }: { children: ReactNode }) {
  const ui = useUI();
  const d = useData();
  const v = useCycle();
  const loc = useLocation();
  const nav = useNavigate();
  const [more, setMore] = useState(false);
  useTheme();
  useNotifications();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const due = v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today).length;
  const open = v.errors.filter((e) => e.status !== 'resolved').length;
  const badge = (to: string) => (to === '/revision' && due ? due : to === '/mistakes' && open ? open : null);
  const current = ALL_NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)));
  const inExam = loc.pathname.startsWith('/mocks/attempt/');
  const cycles = d.cycles.filter((c) => !c.archived || c.id === v.cycle.id);
  const switcher = (
    <select aria-label="Preparation cycle" value={v.cycle.id} onChange={(e) => { setActiveCycle(e.target.value); ui.toast(`Switched to ${d.cycles.find((c) => c.id === e.target.value)?.name}`); }}>
      {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (archived)' : ''}</option>)}
    </select>
  );

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main navigation">
        <NavLink to="/" className="brand"><div className="brand-mark">GATE</div><div><div className="brand-name">GATE Tracker</div><div className="brand-sub">Your preparation, your plan</div></div></NavLink>
        <div className="cycle-switch">{switcher}</div>
        <nav>
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="nav-group">{g.group}</div>
              {g.items.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Icon name={n.icon} />{n.label}
                  {badge(n.to) && <span className="nav-badge"><Badge tone="orange">{badge(n.to)}</Badge></span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot"><SaveNote /></div>
      </aside>

      <header className="topbar">
        <div className="brand-mark">GATE</div>
        <span className="topbar-title truncate">{current?.label ?? 'GATE Tracker'}</span>
        <span className="cycle-switch" style={{ margin: 0, maxWidth: 150 }}>{switcher}</span>
      </header>

      <main className="main">{children}</main>

      {!inExam && (
        <nav className="bottom-nav" aria-label="Quick navigation">
          <NavLink to="/" end className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="home" />Home</NavLink>
          <NavLink to="/timetable" className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="planner" />Timetable</NavLink>
          <button className={`bn-item ${d.timer ? 'running' : ''}`} onClick={() => ui.open({ kind: 'timer' })} aria-label="Focus timer"><span className="bn-fab"><Icon name="timer" /></span></button>
          <NavLink to="/syllabus" className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="book" />Syllabus</NavLink>
          <button className={`bn-item ${more ? 'active' : ''}`} onClick={() => setMore(true)} aria-label="All sections"><Icon name="more" />More</button>
        </nav>
      )}

      <Modal open={more} onClose={() => setMore(false)} title="All sections">
        {NAV.map((g) => (
          <div key={g.group} className="stack tight">
            <div className="eyebrow">{g.group}</div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {g.items.map((n) => (
                <button key={n.to} className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => { setMore(false); nav(n.to); }}>
                  <Icon name={n.icon} /> <span className="truncate">{n.label}</span>
                  {badge(n.to) && <span style={{ marginLeft: 'auto' }}><Badge tone="orange">{badge(n.to)}</Badge></span>}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="small muted"><SaveNote /></div>
      </Modal>

      {!inExam && <TimerDock />}
      <ModalHost />
    </div>
  );
}
