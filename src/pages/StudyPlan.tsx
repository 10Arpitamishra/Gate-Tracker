import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../components/icons';
import { KIND_LABEL } from '../components/forms';
import { TopicPicker, selFrom } from '../components/TopicPicker';
import { Alert, Badge, Card, Empty, Field, Modal, NumInput, PageHead, Seg, Tabs, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { milestoneList } from '../lib/analytics';
import { DAY_NAMES, DAY_SHORT, addDays, blockMinutes, datesBetween, dayOfWeek, fmtDate, fmtDay, fmtMinutes, fmtTime, isValidISO, isValidTime, weekStart } from '../lib/dates';
import { newId } from '../lib/defaults';
import { effectiveStatus, sessionMinutes } from '../lib/planner';
import { nodeName } from '../lib/syllabus';
import type { BlockKind, Session, TemplateBlock } from '../lib/types';
import * as A from '../store/actions';
import { useCycle } from '../store/store';
import { TargetsPanel } from './Targets';

type Tab = 'day' | 'week' | 'schedule' | 'targets';
const STATUS_LABEL: Record<Session['status'], string> = { planned: 'Planned', done: 'Completed', partial: 'Partly done', missed: 'Not done', moved: 'Moved' };

export default function StudyPlan() {
  const v = useCycle();
  const ui = useUI();
  const [params, setParams] = useSearchParams();
  const tab = (['day', 'week', 'schedule', 'targets'].includes(params.get('tab') ?? '') ? params.get('tab') : 'day') as Tab;
  const setTab = (t: Tab) => setParams(t === 'day' ? {} : { tab: t }, { replace: true });
  const [date, setDate] = useState(ui.today);
  return (
    <div className="page">
      <PageHead title="My Study Plan" sub={`You decide what to study and when. ${v.cycle.hoursPerDay}h a day available.`}
        actions={<button className="btn primary" onClick={() => ui.open({ kind: 'session', date: tab === 'day' ? date : ui.today })}><Icon name="plus" size={16} />Add study session</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'schedule', label: 'Weekly schedule' }, { value: 'targets', label: 'Targets' }]} />
      {tab === 'day' && <DayView date={date} setDate={setDate} />}
      {tab === 'week' && <WeekView />}
      {tab === 'schedule' && <WeeklySchedule />}
      {tab === 'targets' && <TargetsPanel />}
    </div>
  );
}

/** Finish a session: completed or partly, actual time, questions solved, a short note. */
export function CompleteDialog({ session, onClose }: { session: Session; onClose: () => void }) {
  const ui = useUI();
  const v = useCycle();
  const log = v.studyLogs.find((l) => l.sessionId === session.id);
  const [status, setStatus] = useState<'done' | 'partial'>(session.status === 'partial' ? 'partial' : 'done');
  const [minutes, setMinutes] = useState<number | null>(session.actualMin ?? sessionMinutes(session));
  const [questions, setQuestions] = useState<number | null>(log?.questions ?? null);
  const [note, setNote] = useState(log && log.studied !== session.title ? log.studied : '');
  const ok = !!minutes && minutes > 0 && minutes <= 1440;
  return (
    <Modal open onClose={onClose} title="How did this session go?"
      footer={<>
        {(session.status === 'done' || session.status === 'partial') && <button className="btn ghost" onClick={() => { A.completeSession(session.id, 'planned', null); ui.toast('Marked as not done'); onClose(); }}>Mark as not done</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} data-testid="complete-save" onClick={() => { A.completeSession(session.id, status, minutes, { questions: questions ?? 0, note: note.trim() || session.title }); ui.toast(status === 'done' ? 'Session completed' : 'Saved as partly done'); onClose(); }}>Save</button>
      </>}>
      <div className="small muted">{session.title || KIND_LABEL[session.kind]} · {fmtTime(session.start)}–{fmtTime(session.end)} ({fmtMinutes(sessionMinutes(session))} planned)</div>
      <Field group label="Status"><Seg value={status} label="Session status" onChange={setStatus} options={[{ value: 'done', label: 'Completed' }, { value: 'partial', label: 'Partly completed' }]} /></Field>
      <div className="form-grid">
        <Field label="Actual time (minutes)"><NumInput aria-label="Actual time" value={minutes} max={1440} onChange={setMinutes} /></Field>
        <Field label="Questions solved"><NumInput aria-label="Questions solved" value={questions} allowEmpty onChange={setQuestions} placeholder="Optional" /></Field>
        <Field label="Short note (optional)" className="wide"><input className="input" value={note} placeholder="e.g. Finished Bode plots, need more practice on margins" onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      {!!questions && <p className="tiny muted">To track accuracy, also log these questions in Practice &amp; PYQs.</p>}
    </Modal>
  );
}

function SessionRow({ s }: { s: Session }) {
  const v = useCycle();
  const ui = useUI();
  const [finishing, setFinishing] = useState(false);
  const st = effectiveStatus(s, ui.today);
  const label = s.title || (s.topicId ? nodeName(v.idx, s.topicId) : KIND_LABEL[s.kind]);
  const done = st === 'done' || st === 'partial';
  return (
    <div className={`tl-item k-${s.kind} s-${st}`} data-testid="session-row">
      <span className="tl-time">{fmtTime(s.start)} – {fmtTime(s.end)}<span className="tiny">{fmtMinutes(sessionMinutes(s))}</span></span>
      <div className="tl-main">
        <div className="row wrap" style={{ gap: 6 }}>
          <strong className="tl-title">{label}</strong>
          {s.kind !== 'study' && <Badge>{KIND_LABEL[s.kind]}</Badge>}
          {s.kind === 'study' && st !== 'planned' && <Badge tone={st === 'done' ? 'sun' : st === 'missed' ? 'orange' : st === 'moved' ? undefined : 'violet'}>{STATUS_LABEL[st]}{done && s.actualMin ? ` · ${fmtMinutes(s.actualMin)}` : ''}</Badge>}
        </div>
        {(s.subjectId || s.questionTarget || s.notes) && <span className="small muted">{[s.subjectId && s.subjectId !== s.topicId && nodeName(v.idx, s.subjectId), s.topicId && s.title && nodeName(v.idx, s.topicId), s.questionTarget && `${s.questionTarget} questions`, s.notes].filter(Boolean).join(' · ')}</span>}
      </div>
      <div className="tl-actions">
        {s.kind === 'study' && st !== 'moved' && (done
          ? <button className="btn sm" onClick={() => setFinishing(true)}>Update</button>
          : <>
              <button className="btn sm icon" aria-label={`Start timer for ${label}`} title="Start timer" onClick={() => ui.open({ kind: 'timer', subjectId: s.subjectId, topicId: s.topicId ?? s.chapterId, sessionId: s.id })}><Icon name="timer" size={16} /></button>
              <button className="btn sm accent" onClick={() => setFinishing(true)}><Icon name="check" size={15} />Complete</button>
            </>)}
        <button className="btn sm icon ghost" aria-label={`Edit ${label}`} title="Edit" onClick={() => ui.open({ kind: 'session', session: s })}><Icon name="edit" size={16} /></button>
      </div>
      {finishing && <CompleteDialog session={s} onClose={() => setFinishing(false)} />}
    </div>
  );
}

/** Revisions, tests, topic deadlines and milestones on a date — shown beside the day's sessions. */
function ComingUp({ date }: { date: string }) {
  const v = useCycle();
  const ui = useUI();
  const isToday = date === ui.today;
  const revs = v.revisions.filter((r) => r.status === 'pending' && (isToday ? r.dueDate <= date : r.dueDate === date));
  const tests = v.planned.filter((t) => !t.done && t.date === date);
  const deadlines = v.idx.units.filter((n) => v.prog[n.id]?.targetDate === date);
  const ms = milestoneList(v).filter((m) => !m.done && m.when === date);
  const items = revs.length + tests.length + deadlines.length + ms.length;
  return (
    <Card title={isToday ? 'Also today' : 'Also on this day'} className="violet" testId="coming-up">
      {items ? (
        <div className="list">
          {revs.map((r) => <div key={r.id} className="list-item small"><Badge tone="violet">Revise</Badge><span className="grow">{nodeName(v.idx, r.topicId, 'Topic')}</span>{r.dueDate < date && <span className="tiny muted">was due {fmtDate(r.dueDate, false)}</span>}</div>)}
          {tests.map((t) => <div key={t.id} className="list-item small"><Badge tone="orange">Test</Badge><span className="grow">{t.name}</span></div>)}
          {deadlines.map((n) => <div key={n.id} className="list-item small"><Badge>Deadline</Badge><span className="grow">{n.name}</span></div>)}
          {ms.map((m) => <div key={m.id} className="list-item small"><Badge tone="sun">Milestone</Badge><span className="grow">{m.title}</span></div>)}
        </div>
      ) : <p className="small muted">No revisions, tests or deadlines.</p>}
    </Card>
  );
}

function DayView({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const v = useCycle();
  const ui = useUI();
  const list = v.sessions.filter((s) => s.date === date && s.status !== 'moved').sort((a, b) => a.start.localeCompare(b.start));
  const study = list.filter((s) => s.kind === 'study');
  const planned = study.reduce((a, s) => a + sessionMinutes(s), 0);
  const done = study.reduce((a, s) => a + (s.status === 'done' || s.status === 'partial' ? s.actualMin ?? 0 : 0), 0);
  const tmpl = v.template.filter((b) => b.day === dayOfWeek(date));
  const rest = !v.cycle.studyDays.includes(dayOfWeek(date));
  return (
    <div className="stack loose">
      <div className="toolbar">
        <div className="row">
          <button className="btn icon" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><Icon name="left" size={16} /></button>
          <input className="input date-input" type="date" aria-label="Date" value={date} onChange={(e) => isValidISO(e.target.value) && setDate(e.target.value)} />
          <button className="btn icon" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}><Icon name="chevron" size={16} /></button>
          {date !== ui.today && <button className="btn ghost" onClick={() => setDate(ui.today)}>Today</button>}
        </div>
        <span className="grow" />
        {tmpl.length > 0 && <button className="btn" onClick={() => { const n = A.fillFromTemplate([date]); ui.toast(n ? `Added ${plural(n, 'session')} from your weekly schedule` : 'Your weekly schedule is already on this day'); }}>Use my weekly schedule</button>}
      </div>
      <div className="split">
        <Card title={fmtDay(date)} sub={`${fmtMinutes(planned)} planned · ${fmtMinutes(done)} done${rest ? ' · Rest day' : ''}`} testId="day-card">
          {planned > v.cycle.hoursPerDay * 60 && <div style={{ marginBottom: 12 }}><Alert tone="info">That’s more than your {v.cycle.hoursPerDay}h a day. Fine if you meant it.</Alert></div>}
          {list.length ? <div className="timeline">{list.map((s) => <SessionRow key={s.id} s={s} />)}</div> : (
            <Empty title="Nothing planned">{rest ? 'This is a rest day.' : 'Add your own sessions — study, breaks, college, work or anything else.'}</Empty>
          )}
        </Card>
        <ComingUp date={date} />
      </div>
    </div>
  );
}

function WeekView() {
  const v = useCycle();
  const ui = useUI();
  const [start, setStart] = useState(weekStart(ui.today));
  const days = datesBetween(start, addDays(start, 6));
  return (
    <div className="stack loose">
      <div className="toolbar">
        <div className="row">
          <button className="btn icon" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><Icon name="left" size={16} /></button>
          <strong className="nowrap">{fmtDate(start, false)} – {fmtDate(addDays(start, 6))}</strong>
          <button className="btn icon" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><Icon name="chevron" size={16} /></button>
          {start !== weekStart(ui.today) && <button className="btn ghost" onClick={() => setStart(weekStart(ui.today))}>This week</button>}
        </div>
        <span className="grow" />
        {v.template.length > 0 && <button className="btn" onClick={() => { const n = A.fillFromTemplate(days.filter((d) => d >= ui.today)); ui.toast(n ? `Added ${plural(n, 'session')}` : 'Nothing new to add'); }}>Use my weekly schedule for this week</button>}
      </div>
      <div className="week-scroll">
        <div className="week">
          {days.map((d) => {
            const list = v.sessions.filter((s) => s.date === d && s.status !== 'moved').sort((a, b) => a.start.localeCompare(b.start));
            const mins = list.filter((s) => s.kind === 'study').reduce((a, s) => a + sessionMinutes(s), 0);
            const rest = !v.cycle.studyDays.includes(dayOfWeek(d));
            return (
              <div key={d} className={`week-col ${d === ui.today ? 'today' : ''} ${rest ? 'rest' : ''}`}>
                <div className="week-col-head"><strong>{DAY_SHORT[dayOfWeek(d)]} {Number(d.slice(8))}</strong><button className="btn xs ghost icon" aria-label={`Add session on ${fmtDay(d)}`} onClick={() => ui.open({ kind: 'session', date: d })}><Icon name="plus" size={14} /></button></div>
                <span className="tiny muted">{mins ? `${fmtMinutes(mins)} study` : rest ? 'Rest day' : 'Nothing yet'}</span>
                {list.map((s) => {
                  const st = effectiveStatus(s, ui.today);
                  return (
                    <button key={s.id} className={`wk-block k-${s.kind} s-${st}`} onClick={() => ui.open({ kind: 'session', session: s })}>
                      <span className="wk-title">{s.title || KIND_LABEL[s.kind]}</span>
                      <span className="muted">{fmtTime(s.start)}–{fmtTime(s.end)}{st === 'done' ? ' · ✓' : ''}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BlockForm({ block, day, onClose }: { block?: TemplateBlock; day: number; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [b, setB] = useState<TemplateBlock>(() => block ?? { id: newId('tb'), cycleId: v.cycle.id, day, kind: 'study', title: '', start: '09:00', end: '10:30', subjectId: null, chapterId: null, topicId: null, questionTarget: null, notes: '' });
  const [days, setDays] = useState<number[]>([b.day]);
  const [sel, setSel] = useState(() => selFrom(v.idx, b.topicId ?? b.chapterId ?? b.subjectId));
  const ok = isValidTime(b.start) && isValidTime(b.end) && b.start !== b.end && days.length > 0;
  const save = () => {
    const base = { ...b, subjectId: sel.subjectId, chapterId: sel.chapterId, topicId: sel.topicId, title: b.title.trim() || (sel.subjectId ? nodeName(v.idx, sel.topicId ?? sel.chapterId ?? sel.subjectId) : KIND_LABEL[b.kind]) };
    if (block) A.saveTemplateBlock({ ...base, day: days[0] });
    else days.forEach((d, i) => A.saveTemplateBlock({ ...base, id: i ? newId('tb') : base.id, day: d }));
    ui.toast('Weekly schedule saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={block ? 'Edit block' : 'Add to weekly schedule'} wide
      footer={<>
        {block && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this block?', body: 'Days already in your plan are not changed.', danger: true, confirmLabel: 'Delete' })) { A.deleteTemplateBlock(b.id); ui.toast('Block deleted'); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok} onClick={save}>Save</button>
      </>}>
      <Field group label={block ? 'Day' : 'Days (pick one or more)'}>
        <div className="chip-row">
          {DAY_SHORT.map((d, i) => <button key={d} type="button" className={`chip-btn ${days.includes(i) ? 'on' : ''}`} aria-pressed={days.includes(i)} onClick={() => setDays(block ? [i] : days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{d}</button>)}
          {!block && <><button type="button" className="chip-btn" onClick={() => setDays([1, 2, 3, 4, 5])}>Weekdays</button><button type="button" className="chip-btn" onClick={() => setDays([0, 6])}>Weekend</button></>}
        </div>
      </Field>
      <div className="form-grid">
        <Field label="Type"><select className="select" value={b.kind} onChange={(e) => setB({ ...b, kind: e.target.value as BlockKind })}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Start"><input className="input" type="time" value={b.start} onChange={(e) => setB({ ...b, start: e.target.value })} /></Field>
        <Field label="End" hint={ok ? fmtMinutes(blockMinutes(b.start, b.end)) : undefined} error={b.start === b.end ? 'End must differ from start' : undefined}><input className="input" type="time" value={b.end} onChange={(e) => setB({ ...b, end: e.target.value })} /></Field>
        <Field label="Title (optional)" className="wide"><input className="input" value={b.title} onChange={(e) => setB({ ...b, title: e.target.value })} /></Field>
        {b.kind === 'study' && <><TopicPicker idx={v.idx} value={sel} onChange={setSel} /><Field label="Question target"><NumInput allowEmpty value={b.questionTarget} onChange={(n) => setB({ ...b, questionTarget: n })} placeholder="Optional" /></Field></>}
      </div>
    </Modal>
  );
}

function WeeklySchedule() {
  const v = useCycle();
  const ui = useUI();
  const [form, setForm] = useState<{ block?: TemplateBlock; day: number } | null>(null);
  const [copyFrom, setCopyFrom] = useState(1);
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="stack loose">
      <p className="muted">Your repeating week. Weekdays and weekends can be different. {v.cycle.copyWeeklyTimetable ? 'Each new day gets a copy of its schedule (you can turn this off in Settings).' : 'Use “Use my weekly schedule” on a day to copy it in.'} Changes here never alter days already planned.</p>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setForm({ day: dayOfWeek(ui.today) })}><Icon name="plus" size={15} />Add block</button>
        <span className="grow" />
        <div className="copy-group" role="group" aria-label="Copy a day">
        <span className="small muted">Copy</span>
          <select className="select" aria-label="Copy from day" value={copyFrom} onChange={(e) => setCopyFrom(Number(e.target.value))}>{order.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}</select>
        <button className="btn" onClick={async () => { if (await ui.confirm({ title: `Copy ${DAY_NAMES[copyFrom]} to all weekdays?`, body: 'Blocks on the other weekdays are replaced.', confirmLabel: 'Copy' })) { A.copyTemplateDay(copyFrom, [1, 2, 3, 4, 5].filter((d) => d !== copyFrom)); ui.toast('Copied'); } }}>To weekdays</button>
        <button className="btn" onClick={async () => { if (await ui.confirm({ title: `Copy ${DAY_NAMES[copyFrom]} to the weekend?`, body: 'Saturday and Sunday blocks are replaced.', confirmLabel: 'Copy' })) { A.copyTemplateDay(copyFrom, [0, 6].filter((d) => d !== copyFrom)); ui.toast('Copied'); } }}>To weekend</button>
        </div>
      </div>
      <div className="week-scroll">
        <div className="week">
          {order.map((d) => {
            const list = v.template.filter((b) => b.day === d).sort((a, b) => a.start.localeCompare(b.start));
            const mins = list.filter((b) => b.kind === 'study').reduce((a, b) => a + blockMinutes(b.start, b.end), 0);
            const rest = !v.cycle.studyDays.includes(d);
            return (
              <div key={d} className={`week-col ${rest ? 'rest' : ''}`} data-testid={`template-${d}`}>
                <div className="week-col-head"><strong>{DAY_NAMES[d]}</strong><button className="btn xs ghost icon" aria-label={`Add block on ${DAY_NAMES[d]}`} onClick={() => setForm({ day: d })}><Icon name="plus" size={14} /></button></div>
                <span className="tiny muted">{mins ? `${fmtMinutes(mins)} study` : rest ? 'Rest day' : 'Empty'}</span>
                {list.map((b) => (
                  <button key={b.id} className={`wk-block k-${b.kind}`} onClick={() => setForm({ block: b, day: d })}>
                    <span className="wk-title">{b.title || KIND_LABEL[b.kind]}</span>
                    <span className="muted">{fmtTime(b.start)}–{fmtTime(b.end)}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      {form && <BlockForm block={form.block} day={form.day} onClose={() => setForm(null)} />}
    </div>
  );
}
