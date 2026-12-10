import { useMemo, useState } from 'react';
import { Icon } from '../components/icons';
import { pomodoroFocusMs } from '../components/forms';
import { Badge, Card, Empty, Field, PageHead, Stat } from '../components/ui';
import { useNow, useUI } from '../components/UIContext';
import { addDays, fmtClock, fmtDay, fmtHours, fmtMinutes, weekStart } from '../lib/dates';
import { nodeName } from '../lib/syllabus';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

export default function StudyLog() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const tm = d.timer;
  const now = useNow(1000, !!tm);
  const [from, setFrom] = useState(addDays(ui.today, -13));
  const logs = useMemo(() => v.studyLogs.filter((l) => l.date >= from).sort((a, b) => b.date.localeCompare(a.date) || (b.start ?? '').localeCompare(a.start ?? '')), [v.studyLogs, from]);
  const byDay = useMemo(() => { const m = new Map<string, typeof logs>(); for (const l of logs) m.set(l.date, [...(m.get(l.date) ?? []), l]); return [...m.entries()]; }, [logs]);
  const sum = (a: string, b: string) => v.studyLogs.filter((l) => l.date >= a && l.date <= b).reduce((x, l) => x + l.minutes, 0);
  const ws = weekStart(ui.today);
  const elapsed = tm ? (tm.pomodoro ? pomodoroFocusMs(A.timerElapsedMs(tm, now), tm.pomodoro.work, tm.pomodoro.brk) : A.timerElapsedMs(tm, now)) : 0;
  return (
    <div className="page">
      <PageHead title="Focus & Study Log" sub="Time from the focus timer, completed sessions and anything you add by hand."
        actions={<button className="btn" onClick={() => ui.open({ kind: 'studylog' })}><Icon name="plus" size={16} />Add time by hand</button>} />
      <div className="grid g2">
        <section className="hero" style={{ gridTemplateColumns: '1fr' }}>
          <div className="hero-label">Focus timer</div>
          {tm ? (
            <>
              <div className="hero-days" style={{ fontSize: '3.2rem' }} data-testid="page-timer">{fmtClock(elapsed / 1000)}</div>
              <div className="row wrap">
                {tm.pausedAt ? <button className="btn accent" onClick={() => A.resumeTimer()}><Icon name="play" size={14} />Resume</button> : <button className="btn" onClick={() => A.pauseTimer()}><Icon name="pause" size={14} />Pause</button>}
                <button className="btn primary" onClick={() => ui.open({ kind: 'timer' })}><Icon name="stop" size={14} />Stop…</button>
                <span className="small" style={{ color: '#c2b9b5' }}>{tm.topicId ? nodeName(v.idx, tm.topicId) : tm.subjectId ? nodeName(v.idx, tm.subjectId) : 'No subject'}{tm.pomodoro ? ' · Pomodoro' : ''}{tm.pausedAt ? ' · paused' : ''}</span>
              </div>
            </>
          ) : (
            <>
              <div className="hero-title">Ready when you are.</div>
              <div className="row"><button className="btn accent" onClick={() => ui.open({ kind: 'timer' })} data-testid="open-timer"><Icon name="play" size={14} />Start a focus session</button><span className="small" style={{ color: '#c2b9b5' }}>Free timer or optional Pomodoro.</span></div>
            </>
          )}
        </section>
        <div className="grid g-stats" style={{ alignContent: 'start' }}>
          <Stat label="Today" value={fmtHours(sum(ui.today, ui.today))} tone="hi" testId="log-today" />
          <Stat label="This week" value={fmtHours(sum(ws, addDays(ws, 6)))} />
          <Stat label="Last 30 days" value={fmtHours(sum(addDays(ui.today, -29), ui.today))} />
          <Stat label="Sessions logged" value={v.studyLogs.length} />
        </div>
      </div>
      <Card title="Daily study log" actions={<Field label={<span className="sr-only">From</span>}><select className="select" aria-label="Show from" value={from} onChange={(e) => setFrom(e.target.value)}><option value={addDays(ui.today, -6)}>Last 7 days</option><option value={addDays(ui.today, -13)}>Last 14 days</option><option value={addDays(ui.today, -29)}>Last 30 days</option><option value="0000-01-01">Everything</option></select></Field>}>
        {byDay.length ? (
          <div className="stack loose">
            {byDay.map(([day, list]) => (
              <div key={day} className="stack tight">
                <div className="row between"><strong>{fmtDay(day)}</strong><span className="small strong">{fmtMinutes(list.reduce((a, l) => a + l.minutes, 0))}</span></div>
                {list.map((l) => (
                  <button key={l.id} className="card tint" style={{ textAlign: 'left', cursor: 'pointer', padding: 12 }} onClick={() => ui.open({ kind: 'studylog', log: l })}>
                    <div className="row wrap between"><span className="row wrap" style={{ gap: 6 }}><strong>{fmtMinutes(l.minutes)}</strong><span className="small">{l.studied || (l.topicId ? nodeName(v.idx, l.topicId) : l.subjectId ? nodeName(v.idx, l.subjectId) : 'Study')}</span></span><Badge tone={l.source === 'timer' ? 'sun' : l.source === 'session' ? 'violet' : undefined}>{l.source === 'timer' ? 'Timer' : l.source === 'session' ? 'Timetable' : 'By hand'}</Badge></div>
                    {(l.completed || l.notCompleted || l.problems || l.next) && (
                      <div className="small muted" style={{ marginTop: 6 }}>
                        {l.completed && <div>Done: {l.completed}</div>}{l.notCompleted && <div>Not done: {l.notCompleted}</div>}{l.problems && <div>Problems: {l.problems}</div>}{l.next && <div>Next: {l.next}</div>}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : <Empty title="No study time logged in this period">Start the focus timer, mark timetable sessions done, or add time by hand.</Empty>}
      </Card>
    </div>
  );
}
