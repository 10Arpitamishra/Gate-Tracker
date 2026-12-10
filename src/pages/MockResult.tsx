import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HBars } from '../components/Charts';
import { Icon } from '../components/icons';
import { MathText } from '../components/MathText';
import { Alert, Badge, Card, Empty, PageHead, Seg, Stat, pctText, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { fmtClock, fmtDate, dateOf } from '../lib/dates';
import { sectionHas, slowQuestions } from '../lib/scoring';
import { nodeName, topicOf } from '../lib/syllabus';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

export default function MockResult() {
  const { id } = useParams();
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const [filter, setFilter] = useState<'all' | 'incorrect' | 'unattempted' | 'slow'>('all');
  const att = d.attempts.find((a) => a.id === id);
  if (!att?.result) return <div className="page"><Empty title="Result not found"><Link to="/mocks" className="btn sm">Back to Mock Tests</Link></Empty></div>;
  const r = att.result;
  const byQ = new Map(r.questions.map((x) => [x.qid, x]));
  const slow = new Set(slowQuestions(att).map((x) => x.qid));
  // topic-level performance
  const topicMap = new Map<string, { name: string; correct: number; incorrect: number; total: number }>();
  for (const q of att.snapshot) {
    const t = topicOf(v.idx, q.topicId);
    const key = t?.id ?? q.chapterId ?? q.subjectId;
    const name = t?.name ?? nodeName(v.idx, key);
    const e = topicMap.get(key) ?? { name, correct: 0, incorrect: 0, total: 0 };
    const st = byQ.get(q.id)!.status;
    e.total++;
    if (st === 'correct') e.correct++;
    if (st === 'incorrect') e.incorrect++;
    topicMap.set(key, e);
  }
  const topics = [...topicMap.values()];
  const weak = topics.filter((t) => t.total >= 1 && t.correct / t.total < 0.5).sort((a, b) => a.correct / a.total - b.correct / b.total);
  const strong = topics.filter((t) => t.total >= 1 && t.correct / t.total >= 0.8).sort((a, b) => b.total - a.total);
  const sections = v.cycle.mockPattern.sections.map((s) => {
    const subs = Object.entries(r.bySubject).filter(([sid]) => sectionHas(s, sid, v.cycle.mockPattern.sections));
    return { name: s.name, score: subs.reduce((a, [, x]) => a + x.score, 0), max: subs.reduce((a, [, x]) => a + x.max, 0) };
  }).filter((s) => s.max > 0);
  const shown = att.snapshot.filter((q) => filter === 'all' || (filter === 'slow' ? slow.has(q.id) : byQ.get(q.id)!.status === filter));
  return (
    <div className="page">
      <PageHead title={att.name} sub={`Submitted ${fmtDate(dateOf(att.submittedAt!))}${att.autoSubmitted ? ' automatically when time ran out' : ''}`} actions={<Link to="/mocks" className="btn sm">All tests</Link>} />
      <div className="grid g-stats">
        <Stat label="Score" value={`${r.score} / ${r.maxScore}`} sub={pctText(r.maxScore ? r.score / r.maxScore : 0)} tone="hi" testId="result-score" />
        <Stat label="Correct" value={r.correct} testId="result-correct" />
        <Stat label="Incorrect" value={r.incorrect} tone={r.incorrect ? 'warn' : undefined} testId="result-incorrect" />
        <Stat label="Unattempted" value={r.unattempted} testId="result-unattempted" />
        <Stat label="Accuracy" value={pctText(r.accuracy)} tone="info" />
        <Stat label="Time spent" value={fmtClock(r.timeSec)} sub={`of ${att.durationMin} min`} />
      </div>
      <div className="grid g2">
        <Card title="Marks by section" className="violet">
          {sections.length ? <HBars tone="violet" rows={sections.map((s) => ({ label: `${s.name} (of ${s.max})`, value: Math.max(0, s.score) }))} max={Math.max(...sections.map((s) => s.max))} format={(x) => String(Math.round(x * 100) / 100)} /> : <Empty title="No section data" />}
          <div className="stack tight small" style={{ marginTop: 12 }}>
            {Object.entries(r.bySubject).map(([sid, x]) => <div key={sid} className="row between"><span>{nodeName(v.idx, sid)}</span><span className="num">{x.score}/{x.max} · {x.correct}✓ {x.incorrect}✗ {x.unattempted}–</span></div>)}
          </div>
        </Card>
        <Card title="What this test tells you">
          <div className="stack">
            {weak.length > 0 && <div><strong className="small">Topics to work on</strong><div className="chip-row" style={{ marginTop: 6 }}>{weak.map((t) => <span key={t.name} className="badge orange">{t.name} · {t.correct}/{t.total}</span>)}</div></div>}
            {strong.length > 0 && <div><strong className="small">Strong topics</strong><div className="chip-row" style={{ marginTop: 6 }}>{strong.map((t) => <span key={t.name} className="badge sun">{t.name} · {t.correct}/{t.total}</span>)}</div></div>}
            {slow.size > 0 && <Alert tone="info">{plural(slow.size, 'question')} took much longer than the paper’s average pace. Practise similar ones against the clock.</Alert>}
            {!weak.length && !strong.length && <span className="small muted">Tag bank questions with topics to see topic-level feedback.</span>}
            {r.incorrect > 0 && <span className="small muted">Add your wrong answers to the error notebook so you can review them before the next test.</span>}
          </div>
        </Card>
      </div>
      <Card title="Review answers" actions={<Seg value={filter} label="Show" onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'incorrect', label: `Wrong (${r.incorrect})` }, { value: 'unattempted', label: `Skipped (${r.unattempted})` }, { value: 'slow', label: `Slow (${slow.size})` }]} />}>
        <div className="stack loose">
          {shown.map((q) => {
            const i = att.snapshot.indexOf(q);
            const res = byQ.get(q.id)!;
            const a = att.answers[q.id];
            const yours = q.type === 'NAT' ? (a?.value as string) || '—' : Array.isArray(a?.value) && a.value.length ? a.value.map((x) => 'ABCD'[x]).join(', ') : '—';
            const right = q.type === 'NAT' ? (q.natMax !== null && q.natMax !== q.natMin ? `${q.natMin} to ${q.natMax}` : String(q.natMin)) : q.correct.map((x) => 'ABCD'[x]).join(', ');
            return (
              <div key={q.id} className="card tint stack" data-testid="review-item">
                <div className="row wrap between">
                  <strong>Q{i + 1} · {q.type} · {q.marks}m</strong>
                  <span className="row" style={{ gap: 6 }}>
                    <Badge tone={res.status === 'correct' ? 'sun' : res.status === 'incorrect' ? 'orange' : undefined}>{res.status === 'correct' ? 'Correct' : res.status === 'incorrect' ? 'Wrong' : 'Not answered'} · {res.marks > 0 ? '+' : ''}{res.marks}</Badge>
                    <span className="tiny muted">{fmtClock(res.timeSec)}{slow.has(q.id) ? ' · slow' : ''}</span>
                  </span>
                </div>
                <MathText text={q.text} />
                {q.type !== 'NAT' && <div className="stack tight">{q.options.map((o, k) => <div key={k} className={`opt ${q.correct.includes(k) ? 'right' : Array.isArray(a?.value) && a.value.includes(k) ? 'wrong' : ''}`} style={{ cursor: 'default' }}><span className="opt-key">{'ABCD'[k]}</span><MathText text={o} /></div>)}</div>}
                <div className="small">Your answer: <strong>{yours}</strong> · Correct: <strong>{right}</strong></div>
                {q.solution && <div className="small"><strong>Solution:</strong> <MathText text={q.solution} /></div>}
                {res.status !== 'correct' && (
                  <button className="btn xs" style={{ alignSelf: 'flex-start' }} onClick={() => ui.open({ kind: 'error', preset: { subjectId: q.subjectId, topicId: q.topicId ?? q.chapterId, reference: `${att.name} — Q${i + 1}: ${q.text.slice(0, 80)}`, solution: q.solution, attemptId: att.id, mistakeType: res.status === 'unattempted' ? 'time' : 'conceptual' } })}>
                    <Icon name="plus" size={14} />Add to mistakes
                  </button>
                )}
              </div>
            );
          })}
          {!shown.length && <Empty title="Nothing in this view" />}
        </div>
      </Card>
      <div className="row end"><button className="btn danger sm" onClick={async () => { if (await ui.confirm({ title: 'Delete this result?', body: 'It will be removed from your mock history and analytics.', danger: true, confirmLabel: 'Delete' })) { A.deleteAttempt(att.id); history.back(); } }}>Delete this result</button></div>
    </div>
  );
}
