import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/icons';
import { KIND_LABEL } from '../components/forms';
import { Alert, Badge, Bar, Card, Empty, Stat, pctText, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { milestoneList, mockHistory } from '../lib/analytics';
import { dayOfWeek, diffDays, fmtDate, fmtDay, fmtHours, fmtTime } from '../lib/dates';
import { effectiveStatus, sessionMinutes } from '../lib/planner';
import { nodeName, nodeSummary } from '../lib/syllabus';
import { fmtAmount, metricLabel, subjectLabel, targetsFor } from '../lib/targets';
import type { Session } from '../lib/types';
import { examDate } from '../lib/view';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';
import { CompleteDialog } from './StudyPlan';

/**
 * Answers, at a glance: how many days are left, how much of the syllabus is done, what to study today
 * (from the student's own plan), what to revise, and how they're doing.
 */
export default function Dashboard() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const nav = useNavigate();
  const [finishing, setFinishing] = useState<Session | null>(null);
  const { cycle, idx, prog } = v;
  const today = ui.today;
  const exam = examDate(cycle);
  const daysLeft = exam ? diffDays(today, exam) : null;
  const overall = nodeSummary(idx, prog, null, cycle.completedFrom);
  const sylMs = milestoneList(v).find((m) => m.kind === 'syllabus' && !m.done);
  const sessions = v.sessions.filter((s) => s.date === today && s.status !== 'moved').sort((a, b) => a.start.localeCompare(b.start));
  const targets = targetsFor(v, 'day', today, today);
  const minutesToday = v.studyLogs.filter((l) => l.date === today).reduce((a, l) => a + l.minutes, 0);
  const plannedToday = sessions.filter((s) => s.kind === 'study').reduce((a, s) => a + sessionMinutes(s), 0);
  const dueRevs = v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const mocks = mockHistory(v);
  const lastMock = mocks[mocks.length - 1];
  const prevMock = mocks[mocks.length - 2];
  const restDay = !cycle.studyDays.includes(dayOfWeek(today));
  const hasTemplate = v.template.some((b) => b.day === dayOfWeek(today));

  return (
    <div className="page">
      {!d.profile.onboardingSeen && (
        <Alert tone="info">
          <div className="toolbar">
            <span className="grow">Set up for <strong>{cycle.name}</strong>{cycle.targetDate ? <>, target date <strong>{fmtDate(cycle.targetDate)}</strong></> : null}, <strong>{cycle.hoursPerDay}h a day</strong>. Setting it up for someone else?</span>
            <button className="btn sm" onClick={() => A.updateProfile({ onboardingSeen: true })}>Looks right</button>
            <button className="btn sm violet" onClick={() => nav('/welcome')}>Set up my own exam</button>
          </div>
        </Alert>
      )}

      <div className="page-head">
        <div><div className="eyebrow">{fmtDay(today)}</div><h1>{d.profile.name ? `Hi, ${d.profile.name}` : 'Dashboard'}</h1></div>
      </div>

      <section className="hero" data-testid="countdown">
        {daysLeft !== null ? (
          <div className="hero-count">
            <div className="hero-days" data-testid="days-left">{Math.max(0, daysLeft)}</div>
            <div className="hero-label">{daysLeft === 1 ? 'day' : 'days'} to go</div>
          </div>
        ) : (
          <div className="hero-count"><div className="hero-title">Set your examination date</div><Link to="/settings" className="btn accent sm" style={{ marginTop: 10 }}>Set date</Link></div>
        )}
        <div className="stack">
          <div className="hero-title">{cycle.name}</div>
          <div className="chip-row">
            {exam && <span className="chip">{cycle.officialDate ? 'Official exam date' : 'Your target date'}: {fmtDate(exam)}</span>}
            {!cycle.officialDate && cycle.targetDate && <span className="chip">Official date not added yet</span>}
            <span className="chip">{cycle.hoursPerDay}h a day</span>
          </div>
          <div className="stack tight">
            <div className="row between small"><span>Syllabus completed</span><strong className="num" data-testid="hero-completion">{pctText(overall.completion)}</strong></div>
            <Bar value={overall.completion} label="Syllabus completed" />
            <div className="small hero-sub">{overall.completed} of {overall.total} topics{sylMs?.when ? ` · aiming to finish the first pass by ${fmtDate(sylMs.when)}` : ''}</div>
          </div>
        </div>
      </section>

      <div className="grid g2 equal">
        <Card title="Today’s study plan" sub={sessions.length ? `${fmtHours(plannedToday)} of study planned` : undefined} testId="today-schedule"
          actions={<Link className="btn sm ghost" to="/plan">Open plan</Link>}>
          {sessions.length ? (
            <div className="timeline">
              {sessions.map((s) => {
                const st = effectiveStatus(s, today);
                const done = st === 'done' || st === 'partial';
                return (
                  <div key={s.id} className={`tl-item compact k-${s.kind} s-${st}`}>
                    <span className="tl-time">{fmtTime(s.start)}–{fmtTime(s.end)}</span>
                    <div className="tl-main"><strong className="tl-title">{s.title || KIND_LABEL[s.kind]}</strong>{s.questionTarget ? <span className="tiny muted">{s.questionTarget} questions</span> : null}</div>
                    <div className="tl-actions">
                      {s.kind === 'study' && (done
                        ? <Badge tone="sun">{st === 'done' ? 'Done' : 'Partly done'}</Badge>
                        : <button className="btn sm" onClick={() => setFinishing(s)}><Icon name="check" size={14} />Complete</button>)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty title={restDay ? 'Rest day' : 'Nothing planned for today'}>
              <span>{restDay ? 'Enjoy the break — or add a session if you want to study.' : 'Add a session, or set up your weekly schedule once and reuse it.'}</span>
              <div className="btn-group" style={{ marginTop: 8 }}>
                <button className="btn sm primary" onClick={() => ui.open({ kind: 'session', date: today })}>Add study session</button>
                {hasTemplate && <button className="btn sm" onClick={() => { const n = A.fillFromTemplate([today]); ui.toast(n ? `Added ${plural(n, 'session')} from your weekly schedule` : 'Already added'); }}>Use my weekly schedule</button>}
              </div>
            </Empty>
          )}
        </Card>

        <Card title="Today’s targets" testId="today-targets" actions={<Link className="btn sm ghost" to="/plan?tab=targets">Edit</Link>}>
          <Stat label="Studied today" value={fmtHours(minutesToday)} sub={`of ${cycle.hoursPerDay}h available`} tone={minutesToday >= cycle.hoursPerDay * 60 ? 'hi' : undefined} testId="stat-today" />
          {targets.length ? (
            <div className="stack" style={{ marginTop: 14 }}>
              {targets.map((t) => (
                <div key={t.key} className="stack tight">
                  <div className="row between small">
                    <span>{metricLabel(t.metric)}{t.subjectId ? ` · ${subjectLabel(v, t.subjectId)}` : ''}</span>
                    <span className="num"><strong>{fmtAmount(t.metric, t.actual)}</strong> / {fmtAmount(t.metric, t.amount)}</span>
                  </div>
                  <Bar value={t.pct} thin label={metricLabel(t.metric)} />
                </div>
              ))}
            </div>
          ) : <p className="small muted" style={{ marginTop: 14 }}>{restDay ? 'No targets on rest days.' : 'No targets set. Set your own in My Study Plan → Targets.'}</p>}
        </Card>
      </div>

      <div className="grid g2 equal">
        <Card title="Topics to revise" testId="dash-revisions" actions={<Link className="btn sm ghost" to="/revision">Open</Link>}>
          {dueRevs.length ? (
            <div className="list">
              {dueRevs.slice(0, 5).map((r) => (
                <div key={r.id} className="list-item small">
                  <span className="grow truncate">{nodeName(idx, r.topicId, 'Topic')}</span>
                  <Badge tone={r.dueDate < today ? 'orange' : 'violet'}>{r.dueDate < today ? `${diffDays(r.dueDate, today)}d late` : 'Today'}</Badge>
                </div>
              ))}
              {dueRevs.length > 5 && <Link to="/revision" className="small" style={{ paddingTop: 8 }}>+{dueRevs.length - 5} more</Link>}
            </div>
          ) : <p className="small muted">Nothing due. Topics come back here for revision once you complete them.</p>}
        </Card>

        <Card title="How you’re doing" testId="dash-performance" actions={<Link className="btn sm ghost" to="/progress">My Progress</Link>}>
          {lastMock ? (
            <div className="stack tight">
              <span className="small muted">Latest mock · {lastMock.name} · {fmtDate(lastMock.date, false)}</span>
              <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
                <span className="big-num">{lastMock.score}</span><span className="muted">/ {lastMock.max}</span>
                {prevMock && <Badge tone={lastMock.pct >= prevMock.pct ? 'sun' : 'orange'}>{lastMock.pct >= prevMock.pct ? '+' : ''}{Math.round((lastMock.pct - prevMock.pct) * 100)} pts vs last</Badge>}
              </div>
              {lastMock.accuracy !== null && <span className="small">Accuracy {pctText(lastMock.accuracy)}</span>}
            </div>
          ) : <p className="small muted">No mock tests yet. Take one in Mock Tests, or record one you took elsewhere.</p>}
          <div className="divider" style={{ margin: '14px 0 10px' }} />
          <div className="eyebrow" style={{ marginBottom: 8 }}>Subject-wise progress</div>
          <div className="stack tight">
            {idx.subjects.map((s) => {
              const sm = nodeSummary(idx, prog, s.id, cycle.completedFrom);
              return (
                <div key={s.id} className="subj-row small">
                  <span className="truncate">{s.name}</span>
                  <Bar value={sm.completion} thin label={s.name} />
                  <span className="num r">{pctText(sm.completion)}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card title="Quick actions" testId="quick-actions">
        <div className="quick">
          <button className="btn" onClick={() => ui.open({ kind: 'session', date: today })}><Icon name="planner" />Add study session</button>
          <button className="btn" onClick={() => ui.open({ kind: 'topic' })}><Icon name="book" />Update topic</button>
          <button className="btn" onClick={() => ui.open({ kind: 'log' })}><Icon name="questions" />Log questions</button>
          <button className="btn" onClick={() => nav('/revision?add=1')}><Icon name="revision" />Add revision</button>
          <button className="btn" onClick={() => ui.open({ kind: 'external' })}><Icon name="mock" />Record mock result</button>
        </div>
      </Card>
      {finishing && <CompleteDialog session={finishing} onClose={() => setFinishing(null)} />}
    </div>
  );
}
