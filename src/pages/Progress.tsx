import { useMemo, useState } from 'react';
import { BarChart, C, HBars, LineChart } from '../components/Charts';
import { Icon } from '../components/icons';
import { QTYPE_LABEL } from '../components/forms';
import { Badge, Card, Empty, Field, PageHead, Stat, Tabs, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { accuracyOf, bucketSeries, consistency, dailySeries, mockHistory, topicStats, weakTopics } from '../lib/analytics';
import { download } from '../lib/csv';
import { sectionHas } from '../lib/scoring';
import { addDays, fmtDate, fmtHours, fmtMinutes, weekStart } from '../lib/dates';
import { nodeSummary, subjectOf, topicCalc } from '../lib/syllabus';
import { STATUSES, type QType } from '../lib/types';
import { useCycle } from '../store/store';
import { exportsFor } from './exports';
import { totals } from './Practice';

type Tab = 'overview' | 'subjects' | 'topics' | 'study' | 'mocks' | 'revision';

export default function Progress() {
  const v = useCycle();
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <div className="page">
      <PageHead title="Your Progress" sub={`${v.cycle.name} · every number comes from what you have recorded`}
        actions={<>{exportsFor(v).slice(0, 2).map((x) => <button key={x.label} className="btn sm" onClick={() => download(x.file, x.csv())}><Icon name="download" size={15} />{x.label}</button>)}</>} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'overview', label: 'Overview' }, { value: 'subjects', label: 'Subjects' }, { value: 'topics', label: 'Topics' },
        { value: 'study', label: 'Study hours' }, { value: 'mocks', label: 'Mock tests' }, { value: 'revision', label: 'Revision & accuracy' },
      ]} />
      {tab === 'overview' && <Overview />}
      {tab === 'subjects' && <Subjects />}
      {tab === 'topics' && <Topics />}
      {tab === 'study' && <Study />}
      {tab === 'mocks' && <MocksTab />}
      {tab === 'revision' && <RevisionTab />}
    </div>
  );
}

function Overview() {
  const v = useCycle();
  const ui = useUI();
  const s = nodeSummary(v.idx, v.prog, null, v.cycle.completedFrom);
  const q = totals(v.logs);
  const mocks = mockHistory(v);
  const cons = consistency(v, ui.today);
  const weak = weakTopics(v, ui.today);
  const pendingRev = v.revisions.filter((r) => r.status === 'pending');
  return (
    <div className="stack loose">
      <div className="grid g-stats">
        <Stat label="Syllabus completed" value={pctText(s.completion)} sub={`${s.completed} of ${s.total} topics`} tone="hi" testId="an-syllabus" />
        <Stat label="In progress" value={s.inProgress} />
        <Stat label="Not started" value={s.notStarted} />
        <Stat label="Questions solved" value={q.attempted} sub={`${pctText(q.accuracy)} accuracy`} testId="an-questions" />
        <Stat label="Mock tests" value={mocks.length} sub={mocks.length ? `latest ${mocks[mocks.length - 1].score}/${mocks[mocks.length - 1].max}` : undefined} />
        <Stat label="Study consistency (30 days)" value={pctText(cons.ratio)} sub={`${cons.activeDays}/${cons.studyDays} study days · streak ${cons.streak}`} tone="info" />
        <Stat label="Revisions" value={v.revisions.filter((r) => r.status === 'done').length} sub={`${pendingRev.filter((r) => r.dueDate < ui.today).length} overdue · ${pendingRev.length} pending`} />
        <Stat label="Hours studied" value={fmtHours(v.studyLogs.reduce((a, l) => a + l.minutes, 0))} />
      </div>
      <Card title="Topics that need attention" sub="Simple reasons and a next step for each — based only on your records." className="orange">
        {weak.length ? (
          <div className="stack">
            {weak.slice(0, 12).map((w) => (
              <div key={w.topic.id} className="card tint stack tight">
                <div className="row wrap between"><strong>{w.topic.name}</strong><span className="small muted">{w.subject?.name}</span></div>
                {w.reasons.map((r) => <div key={r.kind} className="small"><span className="strong">{r.text}.</span> <span className="muted">{r.tip}</span></div>)}
                <button className="btn xs" style={{ alignSelf: 'flex-start' }} onClick={() => ui.open({ kind: 'topic', topicId: w.topic.id })}>Open topic</button>
              </div>
            ))}
          </div>
        ) : <Empty title="Nothing flagged">Topics appear here when your accuracy is low, mistakes repeat, PYQs are pending, a revision is overdue or you rate your confidence low.</Empty>}
      </Card>
    </div>
  );
}

function Subjects() {
  const v = useCycle();
  const ui = useUI();
  const stats = topicStats(v, ui.today);
  const rows = v.idx.subjects.map((s) => {
    const sm = nodeSummary(v.idx, v.prog, s.id, v.cycle.completedFrom);
    const q = totals(v.logs.filter((l) => l.subjectId === s.id));
    const minutes = v.studyLogs.filter((l) => l.subjectId === s.id).reduce((a, l) => a + l.minutes, 0);
    let mc = 0, mi = 0;
    for (const t of v.idx.topics) if (subjectOf(v.idx, t.id)?.id === s.id) { const x = stats.get(t.id); if (x) { mc += x.mockCorrect; mi += x.mockIncorrect; } }
    const mockMarks = v.attempts.filter((a) => a.result?.bySubject[s.id]).reduce((acc, a) => ({ score: acc.score + a.result!.bySubject[s.id].score, max: acc.max + a.result!.bySubject[s.id].max }), { score: 0, max: 0 });
    return { s, sm, q, minutes, mockAcc: mc + mi ? mc / (mc + mi) : null, mockMarks };
  });
  return (
    <div className="stack loose">
      <Card title="Syllabus completion by subject"><HBars max={1} format={(x) => pctText(x)} rows={rows.map((r) => ({ label: r.s.name, value: r.sm.completion }))} /></Card>
      <Card title="Subject report">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Subject</th><th className="r">Topics done</th><th className="r">Questions</th><th className="r">Practice accuracy</th><th className="r">Mock accuracy</th><th className="r">Mock marks</th><th className="r">Time</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.s.id}>
                  <td className="strong">{r.s.name}</td>
                  <td className="r num">{r.sm.completed}/{r.sm.total}</td>
                  <td className="r num">{r.q.attempted}</td>
                  <td className="r num">{pctText(r.q.accuracy)}</td>
                  <td className="r num">{pctText(r.mockAcc)}</td>
                  <td className="r num">{r.mockMarks.max ? `${Math.round(r.mockMarks.score * 100) / 100}/${r.mockMarks.max}` : '—'}</td>
                  <td className="r num">{fmtMinutes(r.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Practice accuracy by subject" className="violet">
        <HBars tone="violet" max={1} format={(x) => pctText(x)} rows={rows.filter((r) => r.q.accuracy !== null).map((r) => ({ label: r.s.name, value: r.q.accuracy! }))} />
      </Card>
    </div>
  );
}

function Topics() {
  const v = useCycle();
  const ui = useUI();
  const [subject, setSubject] = useState('');
  const [all, setAll] = useState(false);
  const [sort, setSort] = useState<'name' | 'accuracy' | 'questions' | 'time'>('accuracy');
  const stats = topicStats(v, ui.today);
  const rows = useMemo(() => v.idx.topics
    .filter((t) => !subject || subjectOf(v.idx, t.id)?.id === subject)
    .map((t) => ({ t, s: stats.get(t.id), c: topicCalc(v.idx, v.prog, t.id, v.cycle.completedFrom), p: v.prog[t.id] }))
    .filter((r) => all || r.s || (r.p?.status ?? 0) > 0)
    .sort((a, b) => {
      if (sort === 'name') return a.t.name.localeCompare(b.t.name);
      if (sort === 'questions') return (b.s?.attempted ?? 0) - (a.s?.attempted ?? 0);
      if (sort === 'time') return (b.s?.timeMin ?? 0) - (a.s?.timeMin ?? 0);
      return (a.s ? accuracyOf(a.s) ?? 2 : 2) - (b.s ? accuracyOf(b.s) ?? 2 : 2);
    }), [v, stats, subject, all, sort]);
  return (
    <Card title="Topic report">
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Sort by"><select className="select" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="accuracy">Lowest accuracy first</option><option value="questions">Most questions</option><option value="time">Most time</option><option value="name">Name</option></select></Field>
        <Field label="Show"><select className="select" value={all ? 'all' : 'active'} onChange={(e) => setAll(e.target.value === 'all')}><option value="active">Topics with activity</option><option value="all">All topics</option></select></Field>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Topic</th><th>Status</th><th className="r">Questions</th><th className="r">Accuracy</th><th className="r">PYQs</th><th className="r">Time</th><th className="r">Revisions</th><th className="r">Open mistakes</th><th className="r">Confidence</th></tr></thead>
            <tbody>
              {rows.slice(0, 300).map(({ t, s, c, p }) => (
                <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => ui.open({ kind: 'topic', topicId: t.id })}>
                  <td><strong>{t.name}</strong><div className="tiny muted">{subjectOf(v.idx, t.id)?.name}</div></td>
                  <td className="small">{STATUSES[p?.status ?? 0]}{c.state === 'completed' && <> <Badge tone="sun">Done</Badge></>}</td>
                  <td className="r num">{(s?.attempted ?? 0) + (s ? s.mockCorrect + s.mockIncorrect : 0)}</td>
                  <td className="r num">{pctText(s ? accuracyOf(s) : null)}</td>
                  <td className="r num">{s?.pyqs ?? 0}</td>
                  <td className="r num">{fmtMinutes(s?.timeMin ?? 0)}</td>
                  <td className="r num">{s?.revisionsDone ?? 0}{s?.revisionsOverdue ? <span style={{ color: 'var(--orange-ink)' }}> ({s.revisionsOverdue} late)</span> : ''}</td>
                  <td className="r num">{s?.openErrors ?? 0}</td>
                  <td className="r num">{p?.confidence ? `${p.confidence}/5` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title="No topic activity yet">Update topics, log questions or take tests to fill this report.</Empty>}
    </Card>
  );
}

function Study() {
  const v = useCycle();
  const ui = useUI();
  const daily = dailySeries(v, 30, ui.today);
  const weekly = bucketSeries(v, 'week', 12, ui.today);
  const monthly = bucketSeries(v, 'month', 6, ui.today);
  const cons = consistency(v, ui.today);
  const bySubject = v.idx.subjects.map((s) => ({ label: s.name, value: v.studyLogs.filter((l) => l.subjectId === s.id).reduce((a, l) => a + l.minutes, 0) / 60 })).filter((r) => r.value > 0);
  const ws = weekStart(ui.today);
  const thisWeek = weekly[weekly.length - 1];
  return (
    <div className="stack loose">
      <div className="grid g-stats">
        <Stat label="Today" value={fmtHours(daily[daily.length - 1].minutes)} tone="hi" />
        <Stat label="This week" value={fmtHours(thisWeek.minutes)} sub={thisWeek.planned ? `${fmtHours(thisWeek.planned)} planned` : `since ${fmtDate(ws, false)}`} />
        <Stat label="This month" value={fmtHours(monthly[monthly.length - 1].minutes)} />
        <Stat label="Consistency (30 days)" value={pctText(cons.ratio)} sub={`${cons.activeDays} of ${cons.studyDays} study days with 30+ min`} tone="info" />
        <Stat label="Current streak" value={`${cons.streak} days`} />
      </div>
      <Card title="Daily study hours — last 30 days" sub={`Orange line: your ${v.cycle.hoursPerDay}h a day`}>
        <BarChart ariaLabel="Daily study hours" color={C.violet} target={v.cycle.hoursPerDay} format={(x) => `${Math.round(x * 10) / 10}h`} bars={daily.map((d) => ({ label: fmtDate(d.date, false), value: d.minutes / 60 }))} />
      </Card>
      <div className="grid g2">
        <Card title="Planned vs actual — weekly"><BarChart ariaLabel="Weekly planned versus actual" color={C.violet} ghost={{ name: 'Planned', valueName: 'Actual' }} format={(x) => `${Math.round(x)}h`} bars={weekly.map((w) => ({ label: fmtDate(w.start, false), value: w.minutes / 60, ghost: w.planned / 60 }))} /></Card>
        <Card title="Monthly study hours"><BarChart ariaLabel="Monthly study hours" color={C.violet} ghost={{ name: 'Planned', valueName: 'Actual' }} format={(x) => `${Math.round(x)}h`} bars={monthly.map((m) => ({ label: fmtDate(m.start, false).split(' ')[1], value: m.minutes / 60, ghost: m.planned / 60 }))} /></Card>
      </div>
      <Card title="Time by subject"><HBars tone="violet" format={(x) => `${Math.round(x * 10) / 10}h`} rows={bySubject} /></Card>
    </div>
  );
}

function MocksTab() {
  const v = useCycle();
  const pts = mockHistory(v);
  const pct = pts.map((p) => p.pct);
  return (
    <div className="stack loose">
      <div className="grid g-stats">
        <Stat label="Total mocks" value={pts.length} />
        <Stat label="Best score" value={pts.length ? `${Math.max(...pts.map((p) => p.score))}` : '—'} sub={pts.length ? pctText(Math.max(...pct)) : undefined} tone="hi" />
        <Stat label="Average" value={pts.length ? pctText(pct.reduce((a, b) => a + b, 0) / pct.length) : '—'} />
        <Stat label="Latest" value={pts.length ? `${pts[pts.length - 1].score}/${pts[pts.length - 1].max}` : '—'} />
        <Stat label="Change from previous" value={pts.length > 1 ? `${pts[pts.length - 1].pct >= pts[pts.length - 2].pct ? '+' : ''}${Math.round((pts[pts.length - 1].pct - pts[pts.length - 2].pct) * 100)} pts` : '—'} tone="info" />
      </div>
      <Card title="Score trend" sub="As a percentage of each test’s maximum" className="violet">
        <LineChart ariaLabel="Mock score trend" max={1} format={(x) => `${Math.round(x * 100)}%`} series={[{ name: 'Score %', color: C.violet, points: pts.map((p) => ({ label: fmtDate(p.date, false), value: p.pct })) }, { name: 'Accuracy', color: C.orange, points: pts.map((p) => ({ label: fmtDate(p.date, false), value: p.accuracy })) }]} />
      </Card>
      <Card title="Section marks in app tests">
        {v.attempts.some((a) => a.result) ? (
          <div className="table-wrap"><table className="table"><thead><tr><th>Test</th>{v.cycle.mockPattern.sections.map((s) => <th key={s.id} className="r">{s.name}</th>)}<th className="r">Total</th></tr></thead>
            <tbody>{v.attempts.filter((a) => a.result).map((a) => (
              <tr key={a.id}><td>{a.name}</td>{v.cycle.mockPattern.sections.map((s) => { const e = Object.entries(a.result!.bySubject).filter(([k]) => sectionHas(s, k, v.cycle.mockPattern.sections)); const sc = e.reduce((x, [, y]) => x + y.score, 0), mx = e.reduce((x, [, y]) => x + y.max, 0); return <td key={s.id} className="r num">{mx ? `${Math.round(sc * 100) / 100}/${mx}` : '—'}</td>; })}<td className="r num strong">{a.result!.score}/{a.result!.maxScore}</td></tr>
            ))}</tbody></table></div>
        ) : <Empty title="No app tests yet" />}
      </Card>
    </div>
  );
}

function RevisionTab() {
  const v = useCycle();
  const ui = useUI();
  const done = v.revisions.filter((r) => r.status === 'done');
  const pending = v.revisions.filter((r) => r.status === 'pending');
  const overdue = pending.filter((r) => r.dueDate < ui.today);
  const onTime = done.filter((r) => r.doneDate && r.doneDate <= r.dueDate).length;
  const withAcc = done.filter((r) => r.accuracy !== null);
  const types = (Object.keys(QTYPE_LABEL) as QType[]).map((t) => ({ t, x: totals(v.logs.filter((l) => l.type === t)) })).filter((r) => r.x.attempted);
  // weekly accuracy trend over 12 weeks
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(weekStart(ui.today), -7 * (11 - i)));
  const accTrend = weeks.map((w) => { const x = totals(v.logs.filter((l) => l.date >= w && l.date <= addDays(w, 6))); return { label: fmtDate(w, false), value: x.accuracy }; });
  return (
    <div className="stack loose">
      <div className="grid g-stats">
        <Stat label="Completed revisions" value={done.length} tone="hi" />
        <Stat label="Pending" value={pending.length} />
        <Stat label="Overdue" value={overdue.length} tone={overdue.length ? 'warn' : undefined} />
        <Stat label="Done on time" value={pctText(done.length ? onTime / done.length : null)} />
        <Stat label="Avg. revision accuracy" value={withAcc.length ? `${Math.round(withAcc.reduce((a, r) => a + r.accuracy!, 0) / withAcc.length)}%` : '—'} tone="info" />
      </div>
      <Card title="Practice accuracy by week" className="violet">
        <LineChart ariaLabel="Weekly practice accuracy" max={1} format={(x) => `${Math.round(x * 100)}%`} series={[{ name: 'Accuracy', color: C.violet, points: accTrend }]} />
      </Card>
      <div className="grid g2">
        <Card title="Accuracy by question type"><HBars tone="violet" max={1} format={(x) => pctText(x)} rows={types.map((r) => ({ label: `${QTYPE_LABEL[r.t]} (${r.x.attempted})`, value: r.x.accuracy ?? 0 }))} /></Card>
        <Card title="Accuracy by difficulty"><HBars tone="violet" max={1} format={(x) => pctText(x)} rows={(['easy', 'moderate', 'difficult'] as const).map((d) => ({ d, x: totals(v.logs.filter((l) => l.difficulty === d)) })).filter((r) => r.x.attempted).map((r) => ({ label: `${r.d[0].toUpperCase() + r.d.slice(1)} (${r.x.attempted})`, value: r.x.accuracy ?? 0 }))} /></Card>
      </div>
    </div>
  );
}
