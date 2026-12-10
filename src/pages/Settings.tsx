import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MilestonesCard } from '../components/Milestones';
import { CyclesPanel } from './Cycles';
import { Icon } from '../components/icons';
import { Alert, Badge, Card, Check, Field, NumInput, PageHead, Seg, Tabs } from '../components/ui';
import { useUI } from '../components/UIContext';
import { EC_SYLLABUS } from '../data/syllabus-ec';
import { download, toCSV } from '../lib/csv';
import { DAY_SHORT, fmtDate, isValidISO } from '../lib/dates';
import { PAPERS, DEFAULT_REVISION_INTERVALS, hasBuiltInSyllabus, paperName } from '../lib/defaults';
import { toOutline } from '../lib/outline';
import { ancestors, topicCalc } from '../lib/syllabus';
import { STATUSES, type AppData, type Cycle, type MockPattern, type Theme } from '../lib/types';
import * as A from '../store/actions';
import { applyBackup, cloudConfigured, eraseAll, exportJson, readBackup, signInWithEmail, signOut, syncNow, useCycle, useData, useSaveStatus } from '../store/store';
import { exportsFor } from './exports';

type Tab = 'exam' | 'cycles' | 'mock' | 'syllabus' | 'look' | 'data';

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (['exam', 'cycles', 'mock', 'syllabus', 'look', 'data'].includes(params.get('tab') ?? '') ? params.get('tab') : 'exam') as Tab;
  const setTab = (t: Tab) => setParams(t === 'exam' ? {} : { tab: t }, { replace: true });
  return (
    <div className="page">
      <PageHead title="Settings" sub="Everything here can be changed at any time. Your records are never rewritten." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'exam', label: 'Exam & routine' }, { value: 'cycles', label: 'Exam cycles' }, { value: 'mock', label: 'Mock tests' },
        { value: 'syllabus', label: 'Syllabus' }, { value: 'look', label: 'Appearance' }, { value: 'data', label: 'Backup & data' },
      ]} />
      {tab === 'exam' && <ExamSettings />}
      {tab === 'cycles' && <CyclesPanel />}
      {tab === 'mock' && <MockSettings />}
      {tab === 'look' && <LookSettings />}
      {tab === 'syllabus' && <SyllabusSettings />}
      {tab === 'data' && <DataSettings />}
    </div>
  );
}

function ExamSettings() {
  const v = useCycle();
  const ui = useUI();
  const [c, setC] = useState<Cycle>(v.cycle);
  const dirty = JSON.stringify(c) !== JSON.stringify(v.cycle);
  const errs: string[] = [];
  if (!c.year || c.year < 2000 || c.year > 2100) errs.push('Enter a valid year.');
  if (c.targetDate && !isValidISO(c.targetDate)) errs.push('Target date is not valid.');
  if (c.officialDate && !isValidISO(c.officialDate)) errs.push('Official date is not valid.');
  if (!isValidISO(c.startDate)) errs.push('Start date is not valid.');
  if (!(c.hoursPerDay > 0 && c.hoursPerDay <= 24)) errs.push('Study hours must be between 0 and 24.');
  if (!c.studyDays.length) errs.push('Choose at least one study day.');
  const save = () => {
    if (errs.length) return;
    const dateChanged = c.targetDate !== v.cycle.targetDate || c.officialDate !== v.cycle.officialDate;
    A.updateCycle(c.id, { ...c, name: c.name.trim() || `GATE ${c.year} ${c.paper}`, paperName: paperName(c.paper) });
    ui.toast(dateChanged ? 'Saved. Countdown and future milestones updated.' : 'Settings saved');
  };
  const toggleDay = (d: number) => setC({ ...c, studyDays: c.studyDays.includes(d) ? c.studyDays.filter((x) => x !== d) : [...c.studyDays, d].sort() });
  return (
    <div className="stack loose">
      <Card title="Examination" sub={`These settings belong to ${v.cycle.name}. Other cycles keep their own.`}>
        <div className="form-grid">
          <Field label="Cycle name"><input className="input" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
          <Field label="Examination year"><NumInput aria-label="Examination year" value={c.year} min={2000} max={2100} onChange={(n) => setC({ ...c, year: n ?? 0 })} /></Field>
          <Field label="Engineering paper">
            <select className="select" value={c.paper} onChange={(e) => setC({ ...c, paper: e.target.value })}>{PAPERS.map((p) => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}</select>
          </Field>
          <Field label="Your target exam date" hint="Your own goal date"><input className="input" type="date" aria-label="Target exam date" value={c.targetDate ?? ''} onChange={(e) => setC({ ...c, targetDate: e.target.value || null })} /></Field>
          <Field label="Official exam date" hint="Add it when it’s announced. Used for the countdown."><input className="input" type="date" aria-label="Official exam date" value={c.officialDate ?? ''} onChange={(e) => setC({ ...c, officialDate: e.target.value || null })} /></Field>
          <Field label="Preparation start date"><input className="input" type="date" value={c.startDate} onChange={(e) => setC({ ...c, startDate: e.target.value })} /></Field>
          <Field label="Study hours per day"><NumInput aria-label="Study hours per day" value={c.hoursPerDay} step={0.5} max={24} onChange={(n) => setC({ ...c, hoursPerDay: n ?? 0 })} /></Field>
          <Field label="Preparation level">
            <select className="select" value={c.level} onChange={(e) => setC({ ...c, level: e.target.value as Cycle['level'] })}>
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="repeater">Repeater</option>
            </select>
          </Field>
        </div>
        {c.paper !== v.cycle.paper && <Alert tone="info">Changing the paper doesn’t replace your syllabus. {hasBuiltInSyllabus(c.paper) ? `Load the built-in ${c.paper} syllabus in Settings → Syllabus,` : `Import the ${c.paper} syllabus in Settings → Syllabus,`} or create a new exam cycle for it.</Alert>}
      </Card>

      <Card title="Routine">
        <div className="stack">
          <Field group label="Study days (the rest are rest days)">
            <div className="chip-row">{DAY_SHORT.map((d, i) => <button type="button" key={d} className={`chip-btn ${c.studyDays.includes(i) ? 'on' : ''}`} aria-pressed={c.studyDays.includes(i)} onClick={() => toggleDay(i)}>{d}</button>)}</div>
          </Field>
          <Check checked={c.copyWeeklyTimetable} onChange={(copyWeeklyTimetable) => setC({ ...c, copyWeeklyTimetable })}>Copy my weekly schedule into each new day</Check>
          <Field label="A topic counts as completed from">
            <select className="select" value={c.completedFrom} onChange={(e) => setC({ ...c, completedFrom: Number(e.target.value) })}>{STATUSES.slice(1).map((s, i) => <option key={s} value={i + 1}>{s}</option>)}</select>
          </Field>
        </div>
      </Card>

      {errs.length > 0 && <Alert tone="warn">{errs.join(' ')}</Alert>}
      <div className="row end" style={{ position: 'sticky', bottom: 80, zIndex: 5 }}>
        {dirty && <button className="btn" onClick={() => setC(v.cycle)}>Undo changes</button>}
        <button className="btn primary" disabled={!dirty || !!errs.length} onClick={save} data-testid="save-exam">Save changes</button>
      </div>
      <RevisionIntervals />
      <MilestonesCard />
    </div>
  );
}

function RevisionIntervals() {
  const v = useCycle();
  const ui = useUI();
  const [iv, setIv] = useState(v.cycle.revisionIntervals.join(', '));
  const parsed = iv.split(/[,\s]+/).filter(Boolean).map(Number);
  const ivOk = parsed.length > 0 && parsed.every((n) => Number.isInteger(n) && n > 0) && parsed.every((n, i) => i === 0 || n > parsed[i - 1]);
  return (
    <Card title="Revision intervals" sub="Days after a topic is completed. Revision 1 is due after the first number, and so on.">
      <div className="toolbar" style={{ alignItems: 'flex-start' }}>
        <Field label="Intervals (days)" error={ivOk ? undefined : 'Use whole numbers in increasing order, e.g. 1, 3, 7, 15, 30'} className="grow">
          <input className="input" aria-label="Revision intervals" value={iv} onChange={(e) => setIv(e.target.value)} />
        </Field>
        <div className="btn-group field-btns">
          <button className="btn ghost" onClick={() => setIv(DEFAULT_REVISION_INTERVALS.join(', '))}>Use default</button>
          <button className="btn violet" disabled={!ivOk} onClick={() => { A.updateCycle(v.cycle.id, { revisionIntervals: parsed }); ui.toast('Revision intervals saved'); }}>Save intervals</button>
        </div>
      </div>
    </Card>
  );
}

function MockSettings() {
  const v = useCycle();
  const ui = useUI();
  const [p, setP] = useState<MockPattern>(v.cycle.mockPattern);
  const sum = p.sections.reduce((a, s) => a + s.marks, 0);
  const ok = p.durationMin > 0 && p.totalMarks > 0 && p.totalQuestions > 0;
  return (
    <div className="stack loose">
      <Alert tone="info">{p.verifiedNote}</Alert>
      <Card title="Paper pattern">
        <div className="form-grid">
          <Field label="Total questions"><NumInput value={p.totalQuestions} onChange={(n) => setP({ ...p, totalQuestions: n ?? 0 })} /></Field>
          <Field label="Total marks"><NumInput value={p.totalMarks} onChange={(n) => setP({ ...p, totalMarks: n ?? 0 })} /></Field>
          <Field label="Duration (minutes)"><NumInput aria-label="Duration (minutes)" value={p.durationMin} onChange={(n) => setP({ ...p, durationMin: n ?? 0 })} /></Field>
        </div>
      </Card>
      <Card title="Sections" sub={`Marks add up to ${sum}${sum !== p.totalMarks ? ` (total is ${p.totalMarks})` : ''}`}>
        <div className="stack">
          {p.sections.map((s, i) => (
            <div key={s.id} className="card tint stack tight">
              <div className="row wrap">
                <Field label="Section" className="grow"><input className="input" value={s.name} onChange={(e) => setP({ ...p, sections: p.sections.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></Field>
                <Field label="Marks"><NumInput value={s.marks} onChange={(n) => setP({ ...p, sections: p.sections.map((x, j) => (j === i ? { ...x, marks: n ?? 0 } : x)) })} /></Field>
              </div>
              <div className="chip-row">
                {v.idx.subjects.map((sub) => {
                  const on = s.subjectIds.includes(sub.id);
                  return <button key={sub.id} type="button" className={`chip-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setP({ ...p, sections: p.sections.map((x, j) => (j === i ? { ...x, subjectIds: on ? x.subjectIds.filter((y) => y !== sub.id) : [...x.subjectIds, sub.id] } : { ...x, subjectIds: x.subjectIds.filter((y) => y !== sub.id || on) })) })}>{sub.name}</button>;
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Marking rules">
        <div className="form-grid">
          <Field label="Wrong 1-mark MCQ: marks deducted"><NumInput value={round3(p.mcqPenalty1)} step={0.01} onChange={(n) => setP({ ...p, mcqPenalty1: n ?? 0 })} /></Field>
          <Field label="Wrong 2-mark MCQ: marks deducted"><NumInput value={round3(p.mcqPenalty2)} step={0.01} onChange={(n) => setP({ ...p, mcqPenalty2: n ?? 0 })} /></Field>
          <Field label="Wrong MSQ: marks deducted"><NumInput value={p.msqPenalty} step={0.01} onChange={(n) => setP({ ...p, msqPenalty: n ?? 0 })} /></Field>
          <Field label="Wrong NAT: marks deducted"><NumInput value={p.natPenalty} step={0.01} onChange={(n) => setP({ ...p, natPenalty: n ?? 0 })} /></Field>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>Default: 1/3 for a wrong 1-mark MCQ, 2/3 for a wrong 2-mark MCQ, no negative marks for MSQ and NAT. MSQ gets full marks only when exactly the right options are chosen.</p>
        <div className="row end" style={{ marginTop: 10 }}>
          <button className="btn ghost" onClick={() => setP({ ...p, mcqPenalty1: 1 / 3, mcqPenalty2: 2 / 3, msqPenalty: 0, natPenalty: 0 })}>Use GATE defaults</button>
          <button className="btn primary" disabled={!ok} onClick={() => { A.updateCycle(v.cycle.id, { mockPattern: p }); ui.toast('Mock settings saved. They apply to tests you start from now.'); }}>Save mock settings</button>
        </div>
      </Card>
    </div>
  );
}
const round3 = (n: number) => Math.round(n * 1000) / 1000;

function LookSettings() {
  const d = useData();
  const ui = useUI();
  const [name, setName] = useState(d.profile.name);
  const notifSupported = typeof Notification !== 'undefined';
  return (
    <div className="stack loose">
      <Card title="You">
        <div className="toolbar" style={{ alignItems: 'flex-end' }}>
          <Field label="Your name (shown on the dashboard)" className="grow"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button className="btn" onClick={() => { A.updateProfile({ name: name.trim() }); ui.toast('Name saved'); }}>Save name</button>
        </div>
        <div className="toolbar" style={{ marginTop: 14 }}><Link to="/welcome" className="btn sm">Run the setup questions again</Link><span className="small muted">Creates a new exam cycle if you already have records.</span></div>
      </Card>
      <Card title="Theme">
        <Seg<Theme> value={d.profile.theme} label="Theme" onChange={(theme) => A.updateProfile({ theme })} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Same as device' }]} />
      </Card>
      <Card title="Notifications" sub="A reminder about revisions due today when you open the app.">
        {notifSupported ? (
          <Check checked={d.profile.notifications} onChange={async (on) => {
            if (on && Notification.permission !== 'granted') {
              const p = await Notification.requestPermission();
              if (p !== 'granted') { ui.toast('Notifications are blocked in your browser settings', 'bad'); return; }
            }
            A.updateProfile({ notifications: on });
          }}>Allow notifications</Check>
        ) : <p className="small muted">This browser doesn’t support notifications.</p>}
      </Card>
    </div>
  );
}

const BUILT_IN = PAPERS.map((p) => p.code).filter(hasBuiltInSyllabus);
function SyllabusSettings() {
  const v = useCycle();
  const ui = useUI();
  const [paper, setPaper] = useState(hasBuiltInSyllabus(v.cycle.paper) ? v.cycle.paper : 'EC');
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const run = async (mode: 'append' | 'replace') => {
    if (mode === 'replace' && !(await ui.confirm({ title: 'Replace the whole syllabus?', body: 'Topics not in the new outline lose their progress records in this cycle. Practice logs, mocks and notes are kept. Consider downloading a backup first.', danger: true, confirmLabel: 'Replace' }))) return;
    try { const n = A.importSyllabus(text, mode); ui.toast(`Imported ${n} items`); setText(''); } catch (e) { ui.toast(e instanceof Error ? e.message : String(e), 'bad'); }
  };
  const progressCsv = () => {
    const rows = v.idx.units.map((n) => {
      const p = v.prog[n.id];
      const a = ancestors(v.idx, n.id);
      return { subject: a[0]?.name, chapter: a[1]?.name, topic: a[2]?.name, subtopic: n.level === 'subtopic' ? n.name : '', status: STATUSES[p?.status ?? 0], completed: n.level === 'topic' ? topicCalc(v.idx, v.prog, n.id, v.cycle.completedFrom).state : '', start: p?.startDate ?? '', target: p?.targetDate ?? '', done: p?.completionDate ?? '', confidence: p?.confidence ?? '', difficulty: p?.difficulty ?? '', notes: p?.notes ?? '', official: n.official ? 'yes' : 'no' };
    });
    download(`${v.cycle.name} topic progress.csv`, toCSV(rows, ['subject', 'chapter', 'topic', 'subtopic', 'status', 'completed', 'start', 'target', 'done', 'confidence', 'difficulty', 'notes', 'official'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1) }))));
  };
  return (
    <div className="stack loose">
      <Card title="Built-in syllabus" sub={`Built in: EC (detailed, with subtopics), ${BUILT_IN.filter((p) => p !== 'EC').join(', ')} (condensed from the official GATE 2026 syllabus).`}>
        <div className="row wrap">
          <select className="select" style={{ maxWidth: 360 }} aria-label="Built-in syllabus" value={paper} onChange={(e) => setPaper(e.target.value)}>
            {PAPERS.filter((p) => hasBuiltInSyllabus(p.code)).map((p) => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}
          </select>
          <button className="btn sm" onClick={async () => {
            if (!(await ui.confirm({ title: `Use the built-in ${paper} syllabus for ${v.cycle.name}?`, body: 'The syllabus is replaced. Topics that exist in both keep their progress, and topics you added yourself are kept. Practice logs, mocks and notes are not touched.', confirmLabel: 'Use it' }))) return;
            const n = A.loadBuiltInSyllabus(paper);
            if (paper !== v.cycle.paper) A.updateCycle(v.cycle.id, { paper, paperName: paperName(paper) });
            ui.toast(`Loaded ${n} items`);
          }}>Use this syllabus</button>
        </div>
      </Card>
      <Card title="Import a syllabus" sub="For another paper, or to add a batch of your own topics.">
        <p className="small muted">One item per line: <span className="kbd">S Subject</span>, <span className="kbd">C Chapter</span>, <span className="kbd">T Topic</span>, <span className="kbd">- Subtopic</span>. Or use indentation (2 spaces per level). Imported items are marked “Yours”.</p>
        <textarea className="textarea" style={{ minHeight: 180, fontFamily: 'ui-monospace, Menlo, monospace', marginTop: 8 }} aria-label="Syllabus outline" placeholder={'S Power Systems\nC Load Flow\nT Gauss-Seidel method\n- Convergence'} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row wrap" style={{ marginTop: 10 }}>
          <input ref={fileRef} type="file" accept=".txt,.md" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = ''; }} />
          <button className="btn sm" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} />Load a text file</button>
          <span className="grow" />
          <button className="btn sm" disabled={!text.trim()} onClick={() => run('append')}>Add to current syllabus</button>
          <button className="btn sm danger" disabled={!text.trim()} onClick={() => run('replace')}>Replace current syllabus</button>
        </div>
      </Card>
      <Card title="Export">
        <div className="row wrap">
          <button className="btn sm" onClick={() => download(`${v.cycle.name} syllabus.txt`, toOutline(v.idx.nodes), 'text/plain;charset=utf-8')}><Icon name="download" size={15} />Syllabus outline (.txt)</button>
          <button className="btn sm" onClick={progressCsv}><Icon name="download" size={15} />Topic progress (CSV)</button>
          {v.cycle.paper === 'EC' && <button className="btn sm ghost" onClick={() => download('GATE EC default syllabus.txt', EC_SYLLABUS.trim() + '\n', 'text/plain;charset=utf-8')}>Default EC outline</button>}
        </div>
      </Card>
    </div>
  );
}

function DataSettings() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const st = useSaveStatus();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const [email, setEmail] = useState('');
  const backup = () => {
    const json = exportJson();
    download(`GATE tracker backup ${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
    ui.toast('Backup downloaded');
  };
  const counts = (x: AppData) => `${x.cycles.length} cycle(s), ${Object.values(x.progress).reduce((a, p) => a + Object.keys(p).length, 0)} topic records, ${x.sessions.length} sessions, ${x.questionLogs.length} practice logs, ${x.attempts.length + x.externalMocks.length} mocks, ${x.revisions.length} revisions, ${x.errors.length} mistakes, ${x.formulas.length} formulas, ${x.notes.length} notes, ${x.studyLogs.length} study logs`;
  return (
    <div className="stack loose">
      <Card title="Where your data is" sub="Saved automatically on this device (in this browser). It is not sent anywhere.">
        <div className="stack tight small">
          <div>Storage: <strong>{st.local === 'indexeddb' ? 'IndexedDB (this browser)' : st.local === 'localstorage' ? 'Browser local storage' : 'Not saved — storage unavailable'}</strong>{st.persisted ? <> · <Badge tone="sun">Protected from automatic clean-up</Badge></> : null}</div>
          <div>Last saved: <strong>{st.lastSaved ? new Date(st.lastSaved).toLocaleTimeString() : 'just now'}</strong></div>
          <div>Last backup: <strong>{d.meta.lastBackupAt ? fmtDate(d.meta.lastBackupAt.slice(0, 10)) : 'never'}</strong></div>
          <div className="muted">Your data stays in this browser on this device. To use it on another device, download a backup here and restore it there.</div>
        </div>
      </Card>
      {cloudConfigured && <Card title="Sync across devices" testId="cloud-card" actions={<Badge tone={st.cloud === 'synced' ? 'sun' : st.cloud === 'error' ? 'orange' : undefined}>{st.cloud === 'off' ? 'Not set up' : st.cloud === 'signed-out' ? 'Signed out' : st.cloud === 'syncing' ? 'Syncing…' : st.cloud === 'synced' ? 'Synced' : 'Sync problem'}</Badge>}>
        {st.email ? (
          <div className="stack">
            <p className="small">Signed in as <strong>{st.email}</strong>.{st.lastSync ? ` Last synced at ${new Date(st.lastSync).toLocaleTimeString()}.` : ''} Changes sync a moment after you make them; for each section the newer copy wins.</p>
            {st.cloudError && <Alert tone="warn">{st.cloudError} — your data is still saved on this device.</Alert>}
            <div className="row wrap"><button className="btn" onClick={() => syncNow()}>Sync now</button><button className="btn ghost" onClick={() => signOut()}>Sign out</button></div>
          </div>
        ) : (
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); try { await signInWithEmail(email); ui.toast('Check your email for the sign-in link'); } catch (err) { ui.toast(err instanceof Error ? err.message : 'Sign-in failed', 'bad'); } }}>
            <p className="small muted">Sign in with a one-time email link (open it in this same browser) to keep your phone and computer in sync. No password needed.</p>
            {st.cloudError && <Alert tone="warn">{st.cloudError}</Alert>}
            <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <div className="row end"><button className="btn primary" type="submit">Send sign-in link</button></div>
          </form>
        )}
      </Card>}
      <Card title="Backup and restore">
        <div className="row wrap">
          <button className="btn primary" onClick={backup} data-testid="backup"><Icon name="download" size={16} />Download full backup (JSON)</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden data-testid="restore-input" onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            if (!f) return;
            try { setPending(readBackup(await f.text())); } catch (err) { ui.toast(err instanceof Error ? err.message : String(err), 'bad'); }
          }} />
          <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />Restore from backup</button>
        </div>
        {pending && (
          <div className="card tint stack" style={{ marginTop: 12 }}>
            <strong>Restore this backup?</strong>
            <span className="small">It contains {counts(pending)}.</span>
            <span className="small muted">Restoring replaces everything currently on this device ({counts(d)}). Download a backup of the current data first if you might need it.</span>
            <div className="row end">
              <button className="btn" onClick={() => setPending(null)}>Cancel</button>
              <button className="btn primary" data-testid="restore-confirm" onClick={() => { applyBackup(pending); setPending(null); ui.toast('Backup restored'); }}>Replace and restore</button>
            </div>
          </div>
        )}
      </Card>
      <Card title="Export to spreadsheet (CSV)" sub={`Records for ${v.cycle.name}`}>
        <div className="row wrap">
          {exportsFor(v).map((x) => <button key={x.label} className="btn sm" onClick={() => download(x.file, x.csv())}><Icon name="download" size={15} />{x.label}</button>)}
        </div>
      </Card>
      <Card title="Reset" className="orange">
        <div className="stack">
          <div className="row wrap between">
            <span className="small">Restore default settings for {v.cycle.name} (intervals, mock pattern, routine, priorities, dashboard). Your records stay.</span>
            <button className="btn sm" onClick={async () => { if (await ui.confirm({ title: 'Restore default settings?', body: 'Your exam date, syllabus progress, logs, mocks and notes are not touched.', confirmLabel: 'Restore defaults' })) { A.restoreCycleDefaults(v.cycle.id); ui.toast('Default settings restored'); } }}>Restore defaults</button>
          </div>
          <div className="row wrap between">
            <span className="small">Erase all data on this device and start again with the starter profile.{st.email ? ' Your synced cloud copy will be replaced too.' : ''}</span>
            <button className="btn sm danger" onClick={async () => {
              if (!(await ui.confirm({ title: 'Erase all data?', body: 'Every cycle, log, mock, note and setting on this device will be deleted. This cannot be undone unless you have a backup.', danger: true, confirmLabel: 'Continue' }))) return;
              if (!(await ui.confirm({ title: 'Are you sure?', body: 'Last check: erase everything?', danger: true, confirmLabel: 'Erase everything' }))) return;
              await eraseAll();
              ui.toast('All data erased');
            }}>Erase all data</button>
          </div>
        </div>
      </Card>
    </div>
  );
}
