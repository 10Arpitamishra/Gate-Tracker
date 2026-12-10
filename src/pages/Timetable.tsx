import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/icons';
import { KIND_LABEL } from '../components/forms';
import { TopicPicker, selFrom } from '../components/TopicPicker';
import { Alert, Badge, Card, Check, Empty, Field, Modal, NumInput, PageHead, Tabs, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import {
  DAY_NAMES, DAY_SHORT, addDays, blockMinutes, datesBetween, dayOfWeek, fmtDate, fmtDay, fmtMinutes, fmtTime, isValidISO, isValidTime, weekStart,
} from '../lib/dates';
import { newId } from '../lib/defaults';
import { effectiveStatus, findFreeSlot, nowRoundedMin, pendingMinutes, planCatchUp, sessionMinutes, suggestSessions, type CatchUpProposal } from '../lib/planner';
import { nodeName } from '../lib/syllabus';
import type { BlockKind, Session, TemplateBlock } from '../lib/types';
import * as A from '../store/actions';
import { useCycle } from '../store/store';

type Tab = 'day' | 'week' | 'weekly' | 'catchup' | 'suggest';
const STATUS_LABEL: Record<Session['status'], string> = { planned: 'Planned', done: 'Completed', partial: 'Partly done', missed: 'Missed', moved: 'Moved' };

export default function Timetable() {
  const v = useCycle();
  const ui = useUI();
  const [tab, setTab] = useState<Tab>('day');
  const pending = v.sessions.filter((s) => pendingMinutes(s, ui.today) > 0);
  return (
    <div className="page">
      <PageHead title="Timetable" sub={`${v.cycle.hoursPerDay}h of study available a day · ${v.cycle.planningMode === 'manual' ? 'Manual planning — you decide every session' : v.cycle.planningMode === 'automatic' ? 'Automatic planning' : 'Hybrid planning — suggestions you edit'}`}
        actions={<button className="btn primary" onClick={() => ui.open({ kind: 'session', date: ui.today })}><Icon name="plus" size={16} />Add session</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'weekly', label: 'My weekly timetable' },
        { value: 'catchup', label: <>Catch up {pending.length > 0 && <Badge tone="orange">{pending.length}</Badge>}</> },
        { value: 'suggest', label: 'Suggest a plan' },
      ]} />
      {tab === 'day' && <DayView />}
      {tab === 'week' && <WeekView />}
      {tab === 'weekly' && <WeeklyTemplate />}
      {tab === 'catchup' && <CatchUp pending={pending} />}
      {tab === 'suggest' && <Suggest />}
    </div>
  );
}

export function MoveDialog({ session, onClose }: { session: Session; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [date, setDate] = useState(session.date < ui.today ? ui.today : addDays(session.date, 1));
  const len = session.status === 'partial' ? Math.max(15, sessionMinutes(session) - (session.actualMin ?? 0)) : sessionMinutes(session);
  const free = findFreeSlot(v.sessions.filter((s) => s.date === date && s.status !== 'moved' && s.id !== session.id), v.cycle, len, date === ui.today ? nowRoundedMin() : 0);
  const [start, setStart] = useState<string>('');
  const st = start || free || session.start;
  const ok = isValidISO(date) && isValidTime(st);
  return (
    <Modal open onClose={onClose} title="Move to another day"
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok} onClick={() => { A.moveSession(session.id, date, st, undefined, ui.today); ui.toast(`Moved to ${fmtDay(date)}`); onClose(); }}>Move</button></>}>
      <p className="small muted">{session.date < ui.today || session.status === 'partial' ? 'The original stays in your history as moved; a new session is created for what’s left.' : 'The session just changes date.'} ({fmtMinutes(len)})</p>
      <div className="form-grid">
        <Field label="New date"><input className="input" type="date" value={date} onChange={(e) => { setDate(e.target.value); setStart(''); }} /></Field>
        <Field label="Start time" hint={free ? `First free slot: ${fmtTime(free)}` : 'No free slot found between wake-up and sleep'}><input className="input" type="time" value={st} onChange={(e) => setStart(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function SessionRow({ s }: { s: Session }) {
  const v = useCycle();
  const ui = useUI();
  const [moving, setMoving] = useState(false);
  const st = effectiveStatus(s, ui.today);
  const label = s.title || (s.topicId ? nodeName(v.idx, s.topicId) : KIND_LABEL[s.kind]);
  return (
    <div className={`tl-item k-${s.kind} s-${st}`} data-testid="session-row">
      <span className="tl-time">{fmtTime(s.start)} – {fmtTime(s.end)}<br /><span className="tiny">{fmtMinutes(sessionMinutes(s))}</span></span>
      <div className="stack tight" style={{ minWidth: 0 }}>
        <span className="row wrap" style={{ gap: 6 }}>
          <strong className="truncate">{label}</strong>
          {s.kind !== 'study' && <Badge>{KIND_LABEL[s.kind]}</Badge>}
          {s.kind === 'study' && st !== 'planned' && <Badge tone={st === 'done' ? 'sun' : st === 'missed' ? 'orange' : st === 'moved' ? undefined : 'violet'}>{STATUS_LABEL[st]}{st === 'partial' && s.actualMin ? ` · ${fmtMinutes(s.actualMin)}` : st === 'done' && s.actualMin ? ` · ${fmtMinutes(s.actualMin)}` : ''}</Badge>}
          {s.source === 'suggested' && <Badge tone="outline">Suggested</Badge>}
          {s.movedFrom && <Badge tone="outline">Rescheduled</Badge>}
        </span>
        {(s.subjectId || s.questionTarget || s.notes) && <span className="small muted truncate">{[s.subjectId && nodeName(v.idx, s.subjectId), s.questionTarget && `${s.questionTarget} questions`, s.notes].filter(Boolean).join(' · ')}</span>}
      </div>
      <div className="btn-group">
        {s.kind === 'study' && st !== 'done' && st !== 'moved' && <>
          <button className="btn xs accent" onClick={() => { A.completeSession(s.id, 'done', sessionMinutes(s)); ui.toast('Marked complete'); }}><Icon name="check" size={14} />Done</button>
          <button className="btn xs" onClick={() => ui.open({ kind: 'session', session: s })}>Partly</button>
          {s.date >= ui.today && <button className="btn xs icon" aria-label="Start timer for this session" onClick={() => ui.open({ kind: 'timer', subjectId: s.subjectId, topicId: s.topicId ?? s.chapterId, sessionId: s.id })}><Icon name="play" size={12} /></button>}
          <button className="btn xs" onClick={() => setMoving(true)}><Icon name="move" size={14} />Move</button>
        </>}
        {st === 'done' && <button className="btn xs ghost" onClick={() => A.completeSession(s.id, 'planned', null)}>Undo</button>}
        <button className="btn xs ghost icon" aria-label={`Edit ${label}`} onClick={() => ui.open({ kind: 'session', session: s })}><Icon name="edit" size={14} /></button>
      </div>
      {moving && <MoveDialog session={s} onClose={() => setMoving(false)} />}
    </div>
  );
}

function DayView() {
  const v = useCycle();
  const ui = useUI();
  const [date, setDate] = useState(ui.today);
  const list = v.sessions.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start) || (a.status === 'moved' ? 1 : -1));
  const active = list.filter((s) => s.status !== 'moved');
  const planned = active.filter((s) => s.kind === 'study').reduce((a, s) => a + sessionMinutes(s), 0);
  const done = active.filter((s) => s.kind === 'study').reduce((a, s) => a + (s.status === 'done' || s.status === 'partial' ? s.actualMin ?? 0 : 0), 0);
  const tmpl = v.template.filter((b) => b.day === dayOfWeek(date));
  const rest = !v.cycle.studyDays.includes(dayOfWeek(date));
  return (
    <div className="stack loose">
      <div className="row wrap between">
        <div className="row">
          <button className="btn sm icon" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><Icon name="left" size={16} /></button>
          <input className="input" type="date" aria-label="Date" value={date} style={{ width: 170 }} onChange={(e) => isValidISO(e.target.value) && setDate(e.target.value)} />
          <button className="btn sm icon" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}><Icon name="chevron" size={16} /></button>
          {date !== ui.today && <button className="btn sm ghost" onClick={() => setDate(ui.today)}>Today</button>}
        </div>
        <div className="btn-group">
          {tmpl.length > 0 && <button className="btn sm" onClick={() => { const n = A.fillFromTemplate([date]); ui.toast(n ? `Added ${plural(n, 'session')} from your weekly timetable` : 'Your weekly timetable is already on this day'); }}>Use my weekly timetable</button>}
          <button className="btn sm" onClick={() => ui.open({ kind: 'session', date })}><Icon name="plus" size={15} />Add</button>
        </div>
      </div>
      <Card title={fmtDay(date)} sub={`${fmtMinutes(planned)} of study planned · ${fmtMinutes(done)} done${rest ? ' · Rest day' : ''}`}>
        {planned > v.cycle.hoursPerDay * 60 && <div style={{ marginBottom: 10 }}><Alert tone="warn">That’s {fmtMinutes(planned - v.cycle.hoursPerDay * 60)} more than your {v.cycle.hoursPerDay}h a day. That’s fine if you meant it — just make sure there’s time to rest.</Alert></div>}
        {list.length ? <div className="timeline">{list.map((s) => <SessionRow key={s.id} s={s} />)}</div> : (
          <Empty title="Nothing planned">
            {rest ? 'This is a rest day.' : 'Add your own sessions — study, breaks, work, college, coaching or personal time.'}
          </Empty>
        )}
      </Card>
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
      <div className="row wrap between">
        <div className="row">
          <button className="btn sm icon" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><Icon name="left" size={16} /></button>
          <strong>{fmtDate(start, false)} – {fmtDate(addDays(start, 6))}</strong>
          <button className="btn sm icon" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><Icon name="chevron" size={16} /></button>
          {start !== weekStart(ui.today) && <button className="btn sm ghost" onClick={() => setStart(weekStart(ui.today))}>This week</button>}
        </div>
        {v.template.length > 0 && <button className="btn sm" onClick={() => { const n = A.fillFromTemplate(days.filter((d) => d >= ui.today)); ui.toast(n ? `Added ${plural(n, 'session')}` : 'Nothing new to add'); }}>Fill the rest of this week from my weekly timetable</button>}
      </div>
      <div className="week">
        {days.map((d) => {
          const list = v.sessions.filter((s) => s.date === d && s.status !== 'moved').sort((a, b) => a.start.localeCompare(b.start));
          const mins = list.filter((s) => s.kind === 'study').reduce((a, s) => a + sessionMinutes(s), 0);
          const rest = !v.cycle.studyDays.includes(dayOfWeek(d));
          return (
            <div key={d} className={`week-col ${d === ui.today ? 'today' : ''} ${rest ? 'rest' : ''}`}>
              <div className="row between"><strong className="small">{DAY_SHORT[dayOfWeek(d)]} {fmtDate(d, false)}</strong><button className="btn xs ghost icon" aria-label={`Add session on ${fmtDay(d)}`} onClick={() => ui.open({ kind: 'session', date: d })}><Icon name="plus" size={14} /></button></div>
              <span className="tiny muted">{mins ? `${fmtMinutes(mins)} study` : rest ? 'Rest day' : 'Nothing yet'}</span>
              {list.map((s) => {
                const st = effectiveStatus(s, ui.today);
                return (
                  <button key={s.id} className={`wk-block k-${s.kind} s-${st}`} onClick={() => ui.open({ kind: 'session', session: s })}>
                    <div className="strong truncate">{s.title || KIND_LABEL[s.kind]}</div>
                    <div className="muted">{fmtTime(s.start)}–{fmtTime(s.end)}{st !== 'planned' ? ` · ${STATUS_LABEL[st]}` : ''}</div>
                  </button>
                );
              })}
            </div>
          );
        })}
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
    ui.toast('Weekly timetable saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={block ? 'Edit block' : 'Add to weekly timetable'} wide
      footer={<>
        {block && <button className="btn danger" onClick={() => { A.deleteTemplateBlock(b.id); onClose(); }}>Delete</button>}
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
        <Field label="End" hint={ok ? fmtMinutes(blockMinutes(b.start, b.end)) : undefined}><input className="input" type="time" value={b.end} onChange={(e) => setB({ ...b, end: e.target.value })} /></Field>
        <Field label="Title (optional)" className="wide"><input className="input" value={b.title} onChange={(e) => setB({ ...b, title: e.target.value })} /></Field>
        {b.kind === 'study' && <><TopicPicker idx={v.idx} value={sel} onChange={setSel} /><Field label="Question target"><NumInput allowEmpty value={b.questionTarget} onChange={(n) => setB({ ...b, questionTarget: n })} /></Field></>}
        <Field label="Notes" className="wide"><input className="input" value={b.notes} onChange={(e) => setB({ ...b, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function WeeklyTemplate() {
  const v = useCycle();
  const ui = useUI();
  const [form, setForm] = useState<{ block?: TemplateBlock; day: number } | null>(null);
  const [copyFrom, setCopyFrom] = useState(1);
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="stack loose">
      <Alert tone="info">This is your own repeating week — weekdays and weekends can be different. Add study sessions, breaks, work, college, coaching and personal time. {v.cycle.copyWeeklyTimetable ? 'Each new day gets a copy automatically (you can turn this off in Settings).' : 'Use “Use my weekly timetable” on a day to copy it in.'} Changing it never alters past days.</Alert>
      <div className="row wrap">
        <button className="btn sm primary" onClick={() => setForm({ day: dayOfWeek(ui.today) })}><Icon name="plus" size={15} />Add block</button>
        <span className="grow" />
        <span className="small muted">Copy</span>
        <select className="select" style={{ width: 140 }} aria-label="Copy from day" value={copyFrom} onChange={(e) => setCopyFrom(Number(e.target.value))}>{order.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}</select>
        <button className="btn sm" onClick={async () => { if (await ui.confirm({ title: `Copy ${DAY_NAMES[copyFrom]} to all weekdays?`, body: 'Blocks on the other weekdays are replaced.', confirmLabel: 'Copy' })) { A.copyTemplateDay(copyFrom, [1, 2, 3, 4, 5].filter((d) => d !== copyFrom)); ui.toast('Copied'); } }}>to weekdays</button>
        <button className="btn sm" onClick={async () => { if (await ui.confirm({ title: `Copy ${DAY_NAMES[copyFrom]} to the weekend?`, body: 'Saturday and Sunday blocks are replaced.', confirmLabel: 'Copy' })) { A.copyTemplateDay(copyFrom, [0, 6].filter((d) => d !== copyFrom)); ui.toast('Copied'); } }}>to weekend</button>
      </div>
      <div className="week">
        {order.map((d) => {
          const list = v.template.filter((b) => b.day === d).sort((a, b) => a.start.localeCompare(b.start));
          const mins = list.filter((b) => b.kind === 'study').reduce((a, b) => a + blockMinutes(b.start, b.end), 0);
          const rest = !v.cycle.studyDays.includes(d);
          return (
            <div key={d} className={`week-col ${rest ? 'rest' : ''}`} data-testid={`template-${d}`}>
              <div className="row between"><strong className="small">{DAY_NAMES[d]}</strong><button className="btn xs ghost icon" aria-label={`Add block on ${DAY_NAMES[d]}`} onClick={() => setForm({ day: d })}><Icon name="plus" size={14} /></button></div>
              <span className={`tiny ${mins > v.cycle.hoursPerDay * 60 ? 'strong' : 'muted'}`}>{mins ? `${fmtMinutes(mins)} study` : rest ? 'Rest day' : 'Empty'}</span>
              {list.map((b) => (
                <button key={b.id} className={`wk-block k-${b.kind}`} onClick={() => setForm({ block: b, day: d })}>
                  <div className="strong truncate">{b.title || KIND_LABEL[b.kind]}</div>
                  <div className="muted">{fmtTime(b.start)}–{fmtTime(b.end)}</div>
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {form && <BlockForm block={form.block} day={form.day} onClose={() => setForm(null)} />}
    </div>
  );
}

function CatchUp({ pending }: { pending: Session[] }) {
  const v = useCycle();
  const ui = useUI();
  const [plan, setPlan] = useState<CatchUpProposal[] | null>(null);
  const [unplaced, setUnplaced] = useState(0);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [moving, setMoving] = useState<Session | null>(null);
  const total = pending.reduce((a, s) => a + pendingMinutes(s, ui.today), 0);
  const make = () => {
    const p = planCatchUp({ pending: pending.map((s) => ({ session: s, minutes: pendingMinutes(s, ui.today) })), cycle: v.cycle, sessions: v.sessions, from: ui.today, horizonDays: 14, nowMin: nowRoundedMin() });
    setPlan(p.proposals);
    setUnplaced(p.unplacedMin);
    setPicked(new Set(p.proposals.map((_, i) => i)));
  };
  const apply = async () => {
    const chosen = plan!.filter((_, i) => picked.has(i));
    if (!(await ui.confirm({ title: `Add ${plural(chosen.length, 'catch-up session')} to your timetable?`, body: 'Your missed sessions stay in your history as “moved”. Nothing you completed is changed.', confirmLabel: 'Add to timetable' }))) return;
    A.applyCatchUp(chosen);
    ui.toast('Catch-up plan added');
    setPlan(null);
  };
  return (
    <div className="stack loose">
      <Card title="Missed and unfinished work" sub={pending.length ? `${plural(pending.length, 'session')} · ${fmtMinutes(total)} to make up` : undefined} className="orange">
        {pending.length ? (
          <div className="list">
            {pending.sort((a, b) => a.date.localeCompare(b.date)).map((s) => (
              <div key={s.id} className="list-item" data-testid="pending-row">
                <div className="grow stack tight">
                  <strong className="truncate">{s.title || 'Study session'}</strong>
                  <span className="small muted">{fmtDay(s.date)} · {fmtTime(s.start)} · {effectiveStatus(s, ui.today) === 'partial' ? `Partly done, ${fmtMinutes(pendingMinutes(s, ui.today))} left` : `Missed, ${fmtMinutes(pendingMinutes(s, ui.today))}`}</span>
                </div>
                <div className="btn-group">
                  <button className="btn xs" onClick={() => setMoving(s)}><Icon name="move" size={14} />Move to another day</button>
                  <button className="btn xs ghost" onClick={() => ui.open({ kind: 'session', session: s })}>I did it</button>
                  <button className="btn xs ghost" onClick={() => { A.saveSession({ ...s, dismissed: true }); ui.toast('Kept in history, not rescheduled'); }}>Don’t reschedule</button>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty title="You’re all caught up">Missed sessions show up here so you can move them — nothing is ever deleted.</Empty>}
        {pending.length > 0 && (
          <div className="row wrap" style={{ marginTop: 12 }}>
            <button className="btn primary" onClick={make}>Suggest a realistic catch-up plan</button>
            <span className="small muted">At most {fmtMinutes(v.cycle.maxCatchUpMinPerDay)} extra a day, only on study days, only in free time. Change the limit in Settings.</span>
          </div>
        )}
      </Card>
      {plan && (
        <Card title="Suggested catch-up plan" sub="Untick anything you don’t want. Nothing is added until you confirm.">
          {plan.length ? (
            <div className="list">
              {plan.map((p, i) => (
                <label key={i} className="list-item" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={picked.has(i)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(i); else n.delete(i); return n; })} />
                  <span className="grow"><strong>{p.title}</strong><span className="small muted"> · {fmtDay(p.date)} · {fmtTime(p.start)}–{fmtTime(p.end)} ({fmtMinutes(p.minutes)})</span></span>
                </label>
              ))}
            </div>
          ) : <Empty title="No free time found in the next two weeks">Free up some time in your timetable, raise the daily catch-up limit, or move sessions by hand.</Empty>}
          {unplaced > 0 && <div style={{ marginTop: 10 }}><Alert tone="warn">{fmtMinutes(unplaced)} didn’t fit in the next two weeks without overloading your days. You can move the rest by hand later.</Alert></div>}
          <div className="row end" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => setPlan(null)}>Cancel</button>
            <button className="btn primary" disabled={!picked.size} onClick={apply}>Add to timetable</button>
          </div>
        </Card>
      )}
      {moving && <MoveDialog session={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}

function Suggest() {
  const v = useCycle();
  const ui = useUI();
  const [days, setDays] = useState(7);
  const [blockMin, setBlockMin] = useState<number | null>(90);
  const [breakMin, setBreakMin] = useState<number | null>(15);
  const [draft, setDraft] = useState<Session[] | null>(null);
  const mode = v.cycle.planningMode;
  const byDay = useMemo(() => {
    const m = new Map<string, Session[]>();
    for (const s of draft ?? []) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return [...m.entries()];
  }, [draft]);
  if (mode === 'manual') {
    return (
      <Card title="You plan your own timetable">
        <p className="muted">Your planning mode is <strong>Manual</strong>, so the app never creates sessions for you. If you’d like suggestions, switch to Automatic or Hybrid in <Link to="/settings">Settings</Link>. Your own sessions are never replaced either way.</p>
      </Card>
    );
  }
  const make = () => setDraft(suggestSessions({ cycle: v.cycle, idx: v.idx, progress: v.prog, template: v.template, sessions: v.sessions, revisions: v.revisions, from: ui.today, days, nowMin: nowRoundedMin(), blockMin: blockMin || 90, breakMin: breakMin ?? 15 }));
  return (
    <div className="stack loose">
      <Card title="Suggest a plan" sub="Fills only days that have no study sessions yet, in your free time between wake-up and sleep, around work/college/coaching blocks.">
        <div className="form-grid">
          <Field label="For the next"><select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={1}>1 day</option><option value={3}>3 days</option><option value={7}>7 days</option><option value={14}>14 days</option></select></Field>
          <Field label="Session length (min)"><NumInput value={blockMin} min={20} max={240} onChange={setBlockMin} /></Field>
          <Field label="Break between (min)"><NumInput value={breakMin} max={120} onChange={setBreakMin} /></Field>
        </div>
        <div className="row" style={{ marginTop: 12 }}><button className="btn violet" onClick={make}>Make a suggestion</button><span className="small muted">Unfinished topics, high-priority subjects first; due revisions go first each day.</span></div>
      </Card>
      {draft && (
        <Card title={draft.length ? `${plural(draft.length, 'suggested session')}` : 'Nothing to suggest'} sub={mode === 'hybrid' ? 'Edit titles or remove sessions, then add the ones you want.' : undefined}>
          {draft.length ? (
            <div className="stack">
              {byDay.map(([d, list]) => (
                <div key={d} className="stack tight">
                  <strong className="small">{fmtDay(d)}</strong>
                  {list.map((s) => (
                    <div key={s.id} className="row wrap">
                      <span className="tl-time" style={{ width: 120 }}>{fmtTime(s.start)}–{fmtTime(s.end)}</span>
                      <input className="input grow" aria-label="Session title" value={s.title} onChange={(e) => setDraft(draft.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} />
                      <button className="btn xs ghost icon" aria-label="Remove" onClick={() => setDraft(draft.filter((x) => x.id !== s.id))}><Icon name="x" size={14} /></button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : <Empty title="Every day in this range already has study sessions">Suggestions never replace what you planned.</Empty>}
          {draft.length > 0 && <div className="row end" style={{ marginTop: 12 }}><button className="btn" onClick={() => setDraft(null)}>Discard</button><button className="btn primary" onClick={() => { A.addSessions(draft); ui.toast(`Added ${plural(draft.length, 'session')}`); setDraft(null); }}>Add to timetable</button></div>}
        </Card>
      )}
      {mode === 'automatic' && <Check checked={v.cycle.autoTimetable} onChange={(on) => A.updateCycle(v.cycle.id, { autoTimetable: on })}>Also fill empty days automatically each morning</Check>}
    </div>
  );
}
