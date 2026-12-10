import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/icons';
import { KIND_LABEL } from '../components/forms';
import { Alert, Badge, Bar, Card, Check, Empty, Modal, Ring, Stat, pctText, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { milestoneList, nextMilestone, weakTopics, consistency } from '../lib/analytics';
import { diffDays, fmtDate, fmtDay, fmtHours, fmtMinutes, fmtTime, weekStart, addDays } from '../lib/dates';
import { effectiveStatus, sessionMinutes } from '../lib/planner';
import { nodeSummary } from '../lib/syllabus';
import { fmtAmount, metricLabel, subjectLabel, targetsFor } from '../lib/targets';
import { DASH_SECTIONS, type DashSection } from '../lib/types';
import { examDate } from '../lib/view';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

const SECTION_LABEL: Record<DashSection, string> = {
  countdown: 'Exam countdown', progress: 'Syllabus progress', schedule: "Today's schedule", targets: "Today's targets", hours: 'Study hours',
  revisions: 'Topics to revise', tests: 'Upcoming tests', weak: 'Topics that need attention', milestone: 'Next milestone', quick: 'Quick actions',
};

export default function Dashboard() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const nav = useNavigate();
  const [customise, setCustomise] = useState(false);
  const show = d.profile.dashboard;
  const { cycle, idx, prog } = v;
  const today = ui.today;
  const exam = examDate(cycle);
  const daysLeft = exam ? diffDays(today, exam) : null;
  const overall = nodeSummary(idx, prog, null, cycle.completedFrom);
  const sylMs = milestoneList(v).find((m) => m.kind === 'syllabus' && !m.done);
  const remainingTopics = overall.total - overall.completed;
  const weeksToSyl = sylMs?.when ? Math.max(1 / 7, diffDays(today, sylMs.when) / 7) : null;
  const sessions = v.sessions.filter((s) => s.date === today && s.status !== 'moved').sort((a, b) => a.start.localeCompare(b.start));
  const targets = targetsFor(v, 'day', today, today);
  const minutesToday = v.studyLogs.filter((l) => l.date === today).reduce((a, l) => a + l.minutes, 0);
  const ws = weekStart(today);
  const minutesWeek = v.studyLogs.filter((l) => l.date >= ws && l.date <= addDays(ws, 6)).reduce((a, l) => a + l.minutes, 0);
  const plannedToday = sessions.filter((s) => s.kind === 'study').reduce((a, s) => a + sessionMinutes(s), 0);
  const dueRevs = v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcomingTests = v.planned.filter((t) => !t.done && t.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const openAttempts = v.attempts.filter((a) => !a.submittedAt);
  const weak = weakTopics(v, today).slice(0, 4);
  const ms = nextMilestone(v, today);
  const streak = consistency(v, today).streak;
  const hasTemplate = v.template.some((b) => b.day === new Date(today + 'T00:00').getDay());

  return (
    <div className="page">
      {!d.profile.onboardingSeen && (
        <Alert tone="info">
          <div className="row wrap between">
            <span>This tracker is set up for <strong>{cycle.name}</strong>{cycle.targetDate ? <> with a target date of <strong>{fmtDate(cycle.targetDate)}</strong></> : null} and <strong>{cycle.hoursPerDay} study hours a day</strong>. Setting it up for someone else?</span>
            <span className="btn-group">
              <button className="btn sm" onClick={() => A.updateProfile({ onboardingSeen: true })}>Looks right</button>
              <button className="btn sm violet" onClick={() => nav('/welcome')}>Set up my own exam</button>
            </span>
          </div>
        </Alert>
      )}

      <div className="page-head">
        <div>
          <div className="eyebrow">{fmtDay(today)}</div>
          <h1>{d.profile.name ? `Hi ${d.profile.name}` : 'Today'}</h1>
        </div>
        <div className="btn-group">
          <button className="btn sm ghost" onClick={() => setCustomise(true)}><Icon name="grid" size={16} />Customise</button>
          <button className="btn primary" onClick={() => ui.open({ kind: 'timer' })}><Icon name="timer" size={16} />Start focus timer</button>
        </div>
      </div>

      {show.countdown && (
        <section className="hero" data-testid="countdown">
          {daysLeft !== null ? (
            <div>
              <div className="hero-days" data-testid="days-left">{Math.max(0, daysLeft)}</div>
              <div className="hero-label">{daysLeft === 1 ? 'day' : 'days'} to go</div>
            </div>
          ) : (
            <div><div className="hero-title">Set your examination date</div><Link to="/settings" className="btn accent sm" style={{ marginTop: 10 }}>Set date</Link></div>
          )}
          <div className="stack">
            <div className="hero-title">{cycle.name}</div>
            <div className="chip-row">
              {exam && <span className="chip">{cycle.officialDate ? 'Official exam date' : 'Your target date'}: {fmtDate(exam)}</span>}
              {!cycle.officialDate && cycle.targetDate && <span className="chip">Official date not added yet</span>}
              <span className="chip">{cycle.hoursPerDay}h a day</span>
              {streak > 0 && <span className="chip" style={{ background: 'var(--orange)', color: 'var(--night)' }}>{plural(streak, 'day')} streak</span>}
            </div>
            <div className="stack tight">
              <div className="row between small"><span>Syllabus completed</span><strong className="num">{pctText(overall.completion)}</strong></div>
              <Bar value={overall.completion} label="Syllabus completed" />
              {sylMs?.when && remainingTopics > 0 && weeksToSyl && (
                <div className="small" style={{ color: '#c2b9b5' }}>
                  Syllabus target: {fmtDate(sylMs.when)} · about {plural(Math.ceil(remainingTopics / weeksToSyl), 'topic')} a week to get there
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <div className="grid g2">
        {show.schedule && (
          <Card title="Today's schedule" sub={plannedToday ? `${fmtMinutes(plannedToday)} of study planned` : undefined} testId="today-schedule"
            actions={<><button className="btn sm" onClick={() => ui.open({ kind: 'session', date: today })}><Icon name="plus" size={15} />Add</button><Link className="btn sm ghost" to="/timetable">Open</Link></>}>
            {sessions.length ? (
              <div className="timeline">
                {sessions.map((s) => {
                  const st = effectiveStatus(s, today);
                  return (
                    <div key={s.id} className={`tl-item k-${s.kind} s-${st}`}>
                      <span className="tl-time">{fmtTime(s.start)} – {fmtTime(s.end)}</span>
                      <button className="btn ghost sm" style={{ justifyContent: 'flex-start', padding: 0, whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ui.open({ kind: 'session', session: s })}>
                        <span><strong>{s.title || KIND_LABEL[s.kind]}</strong>{s.questionTarget ? <span className="small muted"> · {s.questionTarget} Qs</span> : null}</span>
                      </button>
                      {s.kind === 'study' && (st === 'done'
                        ? <Badge tone="sun">Done</Badge>
                        : <button className="btn xs" onClick={() => { A.completeSession(s.id, 'done', sessionMinutes(s)); ui.toast('Marked complete'); }}><Icon name="check" size={14} />Done</button>)}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty title="Nothing planned for today">
                {cycle.planningMode === 'manual' ? 'You plan your own day. Add a session, or set up your weekly timetable once and reuse it.' : 'Add a session or open the timetable to get a suggested plan.'}
                <div className="btn-group" style={{ marginTop: 6 }}>
                  <button className="btn sm primary" onClick={() => ui.open({ kind: 'session', date: today })}>Add study session</button>
                  {hasTemplate && <button className="btn sm" onClick={() => { const n = A.fillFromTemplate([today]); ui.toast(n ? `Added ${n} sessions from your weekly timetable` : 'Already added'); }}>Use my weekly timetable</button>}
                </div>
              </Empty>
            )}
          </Card>
        )}

        {show.targets && (
          <Card title="Today's targets" testId="today-targets" actions={<Link className="btn sm ghost" to="/targets">Edit</Link>}>
            {targets.length ? (
              <div className="stack">
                {targets.map((t) => (
                  <div key={t.key} className="stack tight">
                    <div className="row between small">
                      <span><strong>{metricLabel(t.metric)}</strong>{t.subjectId ? ` · ${subjectLabel(v, t.subjectId)}` : ''}</span>
                      <span className="num"><strong>{fmtAmount(t.metric, t.actual)}</strong> / {fmtAmount(t.metric, t.amount)}{t.state === 'done' && ' ✓'}</span>
                    </div>
                    <Bar value={t.pct} thin label={metricLabel(t.metric)} />
                  </div>
                ))}
              </div>
            ) : <Empty title="No targets for today">{cycle.studyDays.includes(new Date(today + 'T00:00').getDay()) ? 'Set your own daily, weekly or monthly targets.' : 'Today is a rest day.'}<Link to="/targets" className="btn sm" style={{ marginTop: 6 }}>Set targets</Link></Empty>}
          </Card>
        )}
      </div>

      {(show.hours || show.progress) && (
        <div className="grid g2">
          {show.hours && (
            <Card title="Study hours" testId="hours">
              <div className="grid g-stats">
                <Stat label="Today" value={fmtHours(minutesToday)} sub={`of ${cycle.hoursPerDay}h available`} tone={minutesToday >= cycle.hoursPerDay * 60 ? 'hi' : undefined} testId="stat-today" />
                <Stat label="This week" value={fmtHours(minutesWeek)} />
                <Stat label="Planned today" value={fmtHours(plannedToday)} />
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn sm" onClick={() => ui.open({ kind: 'studylog' })}><Icon name="plus" size={15} />Add time by hand</button>
                <Link to="/study-log" className="btn sm ghost">Study log</Link>
              </div>
            </Card>
          )}
          {show.progress && (
            <Card title="Syllabus progress" sub={`${overall.completed} of ${overall.total} topics completed · ${overall.inProgress} in progress`} testId="progress" actions={<Link className="btn sm ghost" to="/syllabus">Syllabus</Link>}>
              <div className="row top" style={{ gap: 18 }}>
                <Ring value={overall.completion} label="Syllabus completed" />
                <div className="stack tight grow">
                  {idx.subjects.map((s) => {
                    const sm = nodeSummary(idx, prog, s.id, cycle.completedFrom);
                    return (
                      <div key={s.id} className="row small">
                        <span className="truncate grow">{s.name}</span>
                        <span className="mini-bar"><Bar value={sm.completion} thin label={s.name} /></span>
                        <span className="pct-pill">{pctText(sm.completion)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      <div className="grid g3">
        {show.revisions && (
          <Card title="Topics to revise" className="violet" testId="dash-revisions" actions={<Link className="btn sm ghost" to="/revision">Open</Link>}>
            {dueRevs.length ? (
              <div className="list">
                {dueRevs.slice(0, 5).map((r) => (
                  <div key={r.id} className="list-item small">
                    <span className="grow truncate">{idx.byId.get(r.topicId)?.name ?? 'Topic'}</span>
                    <Badge tone={r.dueDate < today ? 'orange' : 'violet'}>{r.dueDate < today ? `Overdue ${diffDays(r.dueDate, today)}d` : 'Today'}</Badge>
                  </div>
                ))}
                {dueRevs.length > 5 && <div className="small muted" style={{ paddingTop: 8 }}>+{dueRevs.length - 5} more</div>}
              </div>
            ) : <Empty title="Nothing due">Topics appear here once you complete them.</Empty>}
          </Card>
        )}
        {show.tests && (
          <Card title="Upcoming tests" className="orange" testId="dash-tests" actions={<Link className="btn sm ghost" to="/mocks">Open</Link>}>
            {openAttempts.map((a) => <div key={a.id} className="list-item small"><span className="grow">{a.name}</span><Link className="btn xs primary" to={`/mocks/attempt/${a.id}`}>Continue</Link></div>)}
            {upcomingTests.length ? (
              <div className="list">
                {upcomingTests.map((t) => <div key={t.id} className="list-item small"><span className="grow truncate">{t.name}</span><span className="muted nowrap">{fmtDate(t.date, false)}</span></div>)}
              </div>
            ) : !openAttempts.length && <Empty title="No tests planned">Plan one in Mock Tests or on the calendar.</Empty>}
          </Card>
        )}
        {show.milestone && (
          <Card title="Next milestone" testId="dash-milestone" actions={<Link className="btn sm ghost" to="/calendar">Calendar</Link>}>
            {ms ? (
              <div className="stack">
                <strong>{ms.title}</strong>
                <div className="row"><Badge tone="dark">{fmtDate(ms.when)}</Badge><span className="small muted">in {plural(diffDays(today, ms.when!), 'day')}</span></div>
                {ms.anchor === 'exam' && <span className="tiny muted">Moves with your exam date ({ms.daysBefore} days before)</span>}
              </div>
            ) : <Empty title={exam ? 'No upcoming milestones' : 'Set your examination date'}>{exam ? 'Add one on the calendar.' : 'Milestones are planned back from your exam date.'}</Empty>}
          </Card>
        )}
      </div>

      {show.weak && (
        <Card title="Topics that need attention" sub="Based on your own practice, mistakes, confidence and revisions" testId="dash-weak" actions={<Link className="btn sm ghost" to="/progress">Details</Link>}>
          {weak.length ? (
            <div className="grid g2">
              {weak.map((w) => (
                <div key={w.topic.id} className="card tint stack tight">
                  <div className="row between"><strong className="truncate">{w.topic.name}</strong><span className="tiny muted nowrap">{w.subject?.name}</span></div>
                  <span className="small">{w.reasons[0].text}</span>
                  <span className="small muted">{w.reasons[0].tip}</span>
                </div>
              ))}
            </div>
          ) : <Empty title="Nothing flagged yet">As you log questions, mistakes and revisions, topics that need more work show up here.</Empty>}
        </Card>
      )}

      {show.quick && (
        <Card title="Quick actions" testId="quick-actions">
          <div className="quick">
            <button className="btn" onClick={() => ui.open({ kind: 'session', date: today })}><Icon name="planner" />Add study session</button>
            <button className="btn" onClick={() => ui.open({ kind: 'topic' })}><Icon name="book" />Update topic</button>
            <button className="btn" onClick={() => ui.open({ kind: 'log' })}><Icon name="questions" />Log questions</button>
            <button className="btn" onClick={() => ui.open({ kind: 'error' })}><Icon name="alert" />Add a mistake</button>
            <button className="btn" onClick={() => ui.open({ kind: 'formula' })}><Icon name="formula" />Add a formula</button>
            <button className="btn" onClick={() => ui.open({ kind: 'timer' })}><Icon name="timer" />Start focus timer</button>
            <button className="btn" onClick={() => ui.open({ kind: 'external' })}><Icon name="mock" />Record mock result</button>
          </div>
        </Card>
      )}

      <Modal open={customise} onClose={() => setCustomise(false)} title="Show on dashboard" footer={<button className="btn primary" onClick={() => setCustomise(false)}>Done</button>}>
        <div className="stack tight">
          {DASH_SECTIONS.map((k) => (
            <Check key={k} checked={show[k]} onChange={(on) => A.updateProfile({ dashboard: { ...show, [k]: on } })}>{SECTION_LABEL[k]}</Check>
          ))}
        </div>
      </Modal>
    </div>
  );
}
