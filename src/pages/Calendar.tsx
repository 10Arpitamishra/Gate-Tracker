import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/icons';
import { KIND_LABEL } from '../components/forms';
import { Badge, Card, Check, Empty, Field, Modal, NumInput, PageHead, Seg } from '../components/ui';
import { useUI } from '../components/UIContext';
import { milestoneList, mockHistory } from '../lib/analytics';
import { DAY_SHORT, addDays, addMonths, diffDays, fmtDate, fmtDay, fmtMinutes, fmtMonth, fmtTime, monthEnd, monthStart, weekStart } from '../lib/dates';
import { newId } from '../lib/defaults';
import { effectiveStatus, sessionMinutes } from '../lib/planner';
import { nodeName } from '../lib/syllabus';
import { fmtAmount, metricLabel, subjectLabel, targetsFor } from '../lib/targets';
import type { Milestone } from '../lib/types';
import { examDate } from '../lib/view';
import * as A from '../store/actions';
import { useCycle } from '../store/store';

export default function CalendarPage() {
  const v = useCycle();
  const ui = useUI();
  const [month, setMonth] = useState(monthStart(ui.today));
  const [day, setDay] = useState<string | null>(null);
  const [msForm, setMsForm] = useState<Milestone | 'new' | null>(null);
  const exam = examDate(v.cycle);
  const start = weekStart(month);
  const weeks = Math.ceil((diffDays(start, monthEnd(month)) + 1) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  const ms = milestoneList(v);
  const mocks = mockHistory(v);
  const deadlines = v.idx.units.filter((n) => v.prog[n.id]?.targetDate);
  return (
    <div className="page">
      <PageHead title="Calendar" sub={exam ? `${v.cycle.officialDate ? 'Official exam date' : 'Your target exam date'}: ${fmtDate(exam)} · ${diffDays(ui.today, exam)} days to go` : 'Set your examination date in Settings'}
        actions={<button className="btn" onClick={() => setMsForm('new')}><Icon name="flag" size={16} />Add milestone</button>} />
      <div className="row wrap">
        <button className="btn sm icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><Icon name="left" size={16} /></button>
        <h2 style={{ minWidth: 160, textAlign: 'center' }}>{fmtMonth(month)}</h2>
        <button className="btn sm icon" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><Icon name="chevron" size={16} /></button>
        {month !== monthStart(ui.today) && <button className="btn sm ghost" onClick={() => setMonth(monthStart(ui.today))}>Today</button>}
        {exam && <button className="btn sm ghost" onClick={() => setMonth(monthStart(exam))}>Exam month</button>}
      </div>
      <div className="cal" role="grid" aria-label={fmtMonth(month)}>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-dow">{DAY_SHORT[d]}</div>)}
        {cells.map((d) => {
          const out = d < month || d > monthEnd(month);
          const sess = v.sessions.filter((s) => s.date === d && s.kind === 'study' && s.status !== 'moved');
          const logged = v.studyLogs.filter((l) => l.date === d).reduce((a, l) => a + l.minutes, 0);
          const revs = v.revisions.filter((r) => (r.status === 'done' ? r.doneDate === d : r.status === 'pending' && r.dueDate === d)).length;
          const tests = v.planned.filter((t) => t.date === d).length + mocks.filter((m) => m.date === d).length;
          const mss = ms.filter((m) => m.when === d);
          const dl = deadlines.filter((n) => v.prog[n.id].targetDate === d).length;
          return (
            <button key={d} className={`cal-cell ${out ? 'out' : ''} ${d === ui.today ? 'today' : ''} ${d === exam ? 'exam' : ''}`} onClick={() => setDay(d)} aria-label={fmtDay(d)}>
              <span className="cal-num">{Number(d.slice(8))}</span>
              {d === exam && <span className="cal-tag ms">Exam</span>}
              {logged > 0 ? <span className="cal-tag">{fmtMinutes(logged)} studied</span> : sess.length > 0 && <span className="cal-tag">{sess.length} planned</span>}
              {revs > 0 && <span className="cal-tag rev">{revs} revision{revs > 1 ? 's' : ''}</span>}
              {tests > 0 && <span className="cal-tag test">{tests} test{tests > 1 ? 's' : ''}</span>}
              {dl > 0 && <span className="cal-tag due">{dl} deadline{dl > 1 ? 's' : ''}</span>}
              {mss.map((m) => <span key={m.id} className="cal-tag ms" title={m.title}>{m.title}</span>)}
            </button>
          );
        })}
      </div>

      <Card title="Milestones and phases" sub="Milestones linked to your exam date move when the date changes. Once done, their date is kept as history.">
        {ms.length ? (
          <div className="list">
            {ms.map((m) => (
              <div key={m.id} className="list-item" style={{ flexWrap: 'wrap' }} data-testid="milestone-row">
                <Check checked={m.done} onChange={() => A.toggleMilestone(m.id, m.when, ui.today)}><span className={m.done ? 'muted' : ''}><strong>{m.title}</strong></span></Check>
                <span className="grow" />
                <span className="small nowrap">{m.when ? fmtDate(m.when) : 'Set exam date'}</span>
                {m.anchor === 'exam' && !m.done && <Badge tone="outline">{m.daysBefore}d before exam</Badge>}
                {m.suggested && <Badge>Suggested</Badge>}
                <button className="btn xs ghost icon" aria-label={`Edit ${m.title}`} onClick={() => setMsForm(m)}><Icon name="edit" size={14} /></button>
              </div>
            ))}
          </div>
        ) : <Empty title="No milestones" />}
      </Card>

      {day && <DayDetail date={day} onClose={() => setDay(null)} />}
      {msForm && <MilestoneForm m={msForm === 'new' ? undefined : msForm} onClose={() => setMsForm(null)} />}
    </div>
  );
}

function DayDetail({ date, onClose }: { date: string; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const sess = v.sessions.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start));
  const logs = v.studyLogs.filter((l) => l.date === date);
  const revs = v.revisions.filter((r) => (r.status === 'done' ? r.doneDate === date : r.dueDate === date && r.status === 'pending'));
  const tests = v.planned.filter((t) => t.date === date);
  const mocks = mockHistory(v).filter((m) => m.date === date);
  const ms = milestoneList(v).filter((m) => m.when === date);
  const deadlines = v.idx.units.filter((n) => v.prog[n.id]?.targetDate === date);
  const goals = [...targetsFor(v, 'day', date, ui.today), ...targetsFor(v, 'week', date, ui.today), ...targetsFor(v, 'month', date, ui.today)];
  const exam = examDate(v.cycle);
  return (
    <Modal open onClose={onClose} title={fmtDay(date)} wide footer={<>
      <button className="btn" onClick={() => ui.open({ kind: 'studylog', preset: { date } })}>Add study time</button>
      <button className="btn primary" onClick={() => ui.open({ kind: 'session', date })}><Icon name="plus" size={15} />Add session</button>
    </>}>
      {date === exam && <div className="hero" style={{ padding: 14, gridTemplateColumns: '1fr' }}><div className="hero-title">{v.cycle.officialDate ? 'Official exam date' : 'Your target exam date'}</div><Link to="/settings" className="small" style={{ color: 'var(--sun)' }}>Change date</Link></div>}
      {ms.map((m) => <div key={m.id} className="row"><Badge tone="sun">Milestone</Badge><strong>{m.title}</strong></div>)}
      <section className="stack tight">
        <div className="eyebrow">Sessions</div>
        {sess.length ? sess.map((s) => (
          <button key={s.id} className={`tl-item k-${s.kind} s-${effectiveStatus(s, ui.today)}`} style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => ui.open({ kind: 'session', session: s })}>
            <span className="tl-time">{fmtTime(s.start)}–{fmtTime(s.end)}</span><span><strong>{s.title || KIND_LABEL[s.kind]}</strong> <span className="small muted">{fmtMinutes(sessionMinutes(s))}</span></span><span className="small">{effectiveStatus(s, ui.today)}</span>
          </button>
        )) : <span className="small muted">None</span>}
      </section>
      {logs.length > 0 && <section className="stack tight"><div className="eyebrow">Study log · {fmtMinutes(logs.reduce((a, l) => a + l.minutes, 0))}</div>{logs.map((l) => <button key={l.id} className="btn sm" style={{ justifyContent: 'flex-start' }} onClick={() => ui.open({ kind: 'studylog', log: l })}>{fmtMinutes(l.minutes)} · {l.studied || 'Study'}</button>)}</section>}
      {revs.length > 0 && <section className="stack tight"><div className="eyebrow">Revisions</div>{revs.map((r) => <div key={r.id} className="small">R{r.number} · {nodeName(v.idx, r.topicId)} {r.status === 'done' ? <Badge tone="sun">Done</Badge> : <Link to="/revision">Open</Link>}</div>)}</section>}
      {deadlines.length > 0 && <section className="stack tight"><div className="eyebrow">Topic deadlines</div>{deadlines.map((n) => <button key={n.id} className="btn sm" style={{ justifyContent: 'flex-start' }} onClick={() => ui.open({ kind: 'topic', topicId: n.id })}>{n.name}</button>)}</section>}
      {(tests.length > 0 || mocks.length > 0) && <section className="stack tight"><div className="eyebrow">Tests</div>{tests.map((t) => <div key={t.id} className="small">{t.name} {t.done ? <Badge tone="sun">Done</Badge> : <Badge tone="orange">Planned</Badge>}</div>)}{mocks.map((m) => <div key={m.id} className="small">{m.name}: <strong>{m.score}/{m.max}</strong></div>)}</section>}
      {goals.length > 0 && <section className="stack tight"><div className="eyebrow">Targets (day, week, month)</div>{goals.map((g) => <div key={g.key} className="small row between"><span>{g.period === 'day' ? 'Today' : g.period === 'week' ? 'This week' : 'This month'}: {metricLabel(g.metric)} · {subjectLabel(v, g.subjectId)}</span><span className="num">{fmtAmount(g.metric, g.actual)} / {fmtAmount(g.metric, g.amount)}</span></div>)}</section>}
    </Modal>
  );
}

function MilestoneForm({ m, onClose }: { m?: Milestone; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const exam = examDate(v.cycle);
  const [x, setX] = useState<Milestone>(() => m ?? { id: newId('ms'), cycleId: v.cycle.id, title: '', kind: 'custom', anchor: exam ? 'exam' : 'fixed', daysBefore: 60, date: ui.today, done: false, doneDate: null, suggested: false });
  const ok = !!x.title.trim() && (x.anchor === 'fixed' ? !!x.date : x.daysBefore >= 0);
  return (
    <Modal open onClose={onClose} title={m ? 'Edit milestone' : 'Add milestone'}
      footer={<>
        {m && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this milestone?', danger: true, confirmLabel: 'Delete' })) { A.deleteMilestone(x.id); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveMilestone({ ...x, title: x.title.trim(), suggested: false }); ui.toast('Milestone saved'); onClose(); }}>Save</button>
      </>}>
      <Field label="Milestone"><input className="input" value={x.title} placeholder="e.g. Finish Control Systems" onChange={(e) => setX({ ...x, title: e.target.value })} /></Field>
      <Field label="Kind">
        <select className="select" value={x.kind} onChange={(e) => setX({ ...x, kind: e.target.value as Milestone['kind'] })}>
          <option value="syllabus">Syllabus completion</option><option value="subject">Subject completion</option><option value="mock">Mock tests</option><option value="revision">Revision</option><option value="phase">Preparation phase</option><option value="custom">Other</option>
        </select>
      </Field>
      <Field group label="Date">
        <Seg value={x.anchor} label="Date type" onChange={(anchor) => setX({ ...x, anchor })} options={[{ value: 'exam', label: 'Days before my exam' }, { value: 'fixed', label: 'Fixed date' }]} />
      </Field>
      {x.anchor === 'exam' ? (
        <Field label="Days before the exam" hint={exam ? `Falls on ${fmtDate(addDays(exam, -x.daysBefore))}` : 'Set your exam date to see the date'}><NumInput value={x.daysBefore} onChange={(n) => setX({ ...x, daysBefore: n ?? 0 })} /></Field>
      ) : <Field label="Date"><input className="input" type="date" value={x.date ?? ''} onChange={(e) => setX({ ...x, date: e.target.value || null })} /></Field>}
    </Modal>
  );
}
