import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { setActiveCycle } from '../store/actions';
import { useCycle, useData, useSaveStatus } from '../store/store';
import { ModalHost, TimerDock } from './forms';
import { Icon } from './icons';
import { Badge, Modal } from './ui';
import { useUI } from './UIContext';

/** The seven main sections. Settings is reached from the gear icon. */
export const NAV: { to: string; label: string; short: string; icon: string }[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: 'home' },
  { to: '/plan', label: 'My Study Plan', short: 'Plan', icon: 'planner' },
  { to: '/syllabus', label: 'Syllabus', short: 'Syllabus', icon: 'book' },
  { to: '/practice', label: 'Practice & PYQs', short: 'Practice', icon: 'questions' },
  { to: '/mocks', label: 'Mock Tests', short: 'Mocks', icon: 'mock' },
  { to: '/revision', label: 'Revision', short: 'Revision', icon: 'revision' },
  { to: '/progress', label: 'My Progress', short: 'Progress', icon: 'chart' },
];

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

/** Optional browser notification: revisions due today, once a day. */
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
}

export function Layout({ children }: { children: ReactNode }) {
  const ui = useUI();
  const d = useData();
  const v = useCycle();
  const loc = useLocation();
  const [more, setMore] = useState(false);
  useTheme();
  useNotifications();
  useEffect(() => { window.scrollTo(0, 0); setMore(false); }, [loc.pathname]);
  const due = v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today).length;
  const badge = (to: string) => (to === '/revision' && due ? due : null);
  const current = loc.pathname.startsWith('/settings') ? { label: 'Settings' } : NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)));
  const inExam = loc.pathname.startsWith('/mocks/attempt/');
  const cycles = d.cycles.filter((c) => !c.archived || c.id === v.cycle.id);
  const switcher = cycles.length > 1 ? (
    <select className="cycle-select" aria-label="Exam cycle" value={v.cycle.id} onChange={(e) => { setActiveCycle(e.target.value); ui.toast(`Switched to ${d.cycles.find((c) => c.id === e.target.value)?.name}`); }}>
      {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (archived)' : ''}</option>)}
    </select>
  ) : <span className="cycle-name">{v.cycle.name}</span>;
  const primary = NAV.slice(0, 4);

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="side-top">
          <NavLink to="/" className="brand"><div className="brand-mark">GATE</div><div className="brand-name">GATE Tracker</div></NavLink>
          <NavLink to="/settings" className={({ isActive }) => `btn icon ghost side-gear ${isActive ? 'on' : ''}`} aria-label="Settings" title="Settings"><Icon name="settings" /></NavLink>
        </div>
        <div className="cycle-switch">{switcher}</div>
        <nav className="side-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon name={n.icon} /><span className="grow">{n.label}</span>
              {badge(n.to) && <Badge tone="orange">{badge(n.to)}</Badge>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon name="settings" /><span className="grow">Settings</span></NavLink>
          <div className="save-line"><SaveNote /></div>
        </div>
      </aside>

      <header className="topbar">
        <NavLink to="/" className="brand-mark" aria-label="Dashboard">GATE</NavLink>
        <span className="topbar-title truncate">{current?.label ?? 'GATE Tracker'}</span>
        <NavLink to="/settings" className="btn icon ghost topbar-gear" aria-label="Settings"><Icon name="settings" /></NavLink>
      </header>

      <main className="main">{children}</main>

      {!inExam && (
        <nav className="bottom-nav" aria-label="Quick navigation">
          {primary.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name={n.icon} />{n.short}</NavLink>
          ))}
          <button className={`bn-item ${more || NAV.slice(4).some((n) => loc.pathname.startsWith(n.to)) ? 'active' : ''}`} onClick={() => setMore(true)} aria-label="More sections"><Icon name="more" />More</button>
        </nav>
      )}

      <Modal open={more} onClose={() => setMore(false)} title="Go to">
        <div className="more-grid">
          {[...NAV, { to: '/settings', label: 'Settings', short: 'Settings', icon: 'settings' }].map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `btn more-item ${isActive ? 'dark' : ''}`} onClick={() => setMore(false)}>
              <Icon name={n.icon} /><span className="truncate">{n.label}</span>
              {badge(n.to) && <Badge tone="orange">{badge(n.to)}</Badge>}
            </NavLink>
          ))}
        </div>
        {cycles.length > 1 && <div className="stack tight"><span className="eyebrow">Exam cycle</span><div className="cycle-switch light">{switcher}</div></div>}
        <div className="small muted"><SaveNote /></div>
      </Modal>

      {!inExam && <TimerDock />}
      <ModalHost />
    </div>
  );
}
