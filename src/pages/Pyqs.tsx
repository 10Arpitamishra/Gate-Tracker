import { useMemo } from 'react';
import { Icon } from '../components/icons';
import { Alert, Bar, Card, Empty, PageHead, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { topicStats, weakTopics } from '../lib/analytics';
import { subjectOf } from '../lib/syllabus';
import { useCycle } from '../store/store';
import { LogTable, totals } from './Practice';

export default function Pyqs() {
  const v = useCycle();
  const ui = useUI();
  const logs = useMemo(() => v.logs.filter((l) => l.type === 'pyq' || l.pyqYear).sort((a, b) => b.date.localeCompare(a.date)), [v.logs]);
  const t = totals(logs);
  const years = [...new Set(logs.map((l) => l.pyqYear).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const subjects = v.idx.subjects.filter((s) => logs.some((l) => l.subjectId === s.id));
  const stats = topicStats(v, ui.today);
  const goals = v.idx.topics.filter((tp) => (v.prog[tp.id]?.pyqTarget ?? 0) > 0 || (stats.get(tp.id)?.pyqs ?? 0) > 0);
  const pending = weakTopics(v, ui.today).filter((w) => w.reasons.some((r) => r.kind === 'pyq'));
  return (
    <div className="page">
      <PageHead title="PYQs" sub="Previous-year questions you have solved, by year, subject and topic."
        actions={<button className="btn primary" onClick={() => ui.open({ kind: 'log', preset: { type: 'pyq' } })}><Icon name="plus" size={16} />Log PYQs</button>} />
      <Alert tone="info">No question papers are bundled with the app. Solve PYQs from the official GATE papers or your books, then log how many you attempted and got right. You can also add PYQs to the mock question bank to build PYQ tests.</Alert>
      <div className="grid g-stats">
        <Stat label="PYQs solved" value={t.attempted} tone="hi" testId="pyq-total" />
        <Stat label="Accuracy" value={pctText(t.accuracy)} tone="info" />
        <Stat label="Years covered" value={years.length} />
        <Stat label="Topics with PYQs pending" value={pending.length} tone={pending.length ? 'warn' : undefined} />
      </div>
      <Card title="By year and subject">
        {years.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Year</th>{subjects.map((s) => <th key={s.id} className="r">{s.name}</th>)}<th className="r">Total</th></tr></thead>
              <tbody>
                {years.map((y) => {
                  const ly = logs.filter((l) => l.pyqYear === y);
                  const ty = totals(ly);
                  return (
                    <tr key={y}>
                      <td className="strong">{y}</td>
                      {subjects.map((s) => { const x = totals(ly.filter((l) => l.subjectId === s.id)); return <td key={s.id} className="r num">{x.attempted ? <>{x.attempted}<div className="tiny muted">{pctText(x.accuracy)}</div></> : '—'}</td>; })}
                      <td className="r num strong">{ty.attempted}<div className="tiny muted">{pctText(ty.accuracy)}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No PYQs logged yet">Log PYQs with their year to see coverage here.</Empty>}
      </Card>
      <div className="grid g2">
        <Card title="Topic PYQ progress" sub="Set a PYQ goal for a topic in its Details.">
          {goals.length ? (
            <div className="stack">
              {goals.map((tp) => {
                const done = stats.get(tp.id)?.pyqs ?? 0;
                const goal = v.prog[tp.id]?.pyqTarget ?? 0;
                return (
                  <button key={tp.id} className="stack tight" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => ui.open({ kind: 'topic', topicId: tp.id })}>
                    <div className="row between small"><span className="truncate"><strong>{tp.name}</strong> <span className="muted">· {subjectOf(v.idx, tp.id)?.name}</span></span><span className="num">{done}{goal ? ` / ${goal}` : ''}</span></div>
                    {goal > 0 && <Bar value={done / goal} thin label={`${tp.name} PYQs`} />}
                  </button>
                );
              })}
            </div>
          ) : <Empty title="No topic PYQs yet" />}
        </Card>
        <Card title="PYQs pending" sub="Concept done, PYQs not done yet" className="orange">
          {pending.length ? (
            <div className="list">
              {pending.slice(0, 12).map((w) => (
                <div key={w.topic.id} className="list-item small">
                  <span className="grow truncate"><strong>{w.topic.name}</strong> <span className="muted">· {w.subject?.name}</span></span>
                  <button className="btn xs" onClick={() => ui.open({ kind: 'log', preset: { type: 'pyq', subjectId: w.subject?.id ?? '', topicId: w.topic.id, chapterId: w.topic.parentId } })}>Log</button>
                </div>
              ))}
            </div>
          ) : <Empty title="Nothing pending">Topics show up here once their concept is done.</Empty>}
        </Card>
      </div>
      <Card title="PYQ records"><LogTable logs={logs} /></Card>
    </div>
  );
}
