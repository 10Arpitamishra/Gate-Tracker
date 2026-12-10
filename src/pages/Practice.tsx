import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../components/icons';
import { QTYPE_LABEL, blankQLog } from '../components/forms';
import { TopicPicker, type TopicSel } from '../components/TopicPicker';
import { Alert, Badge, Card, Empty, Field, PageHead, Stat, Tabs, pctText, plural } from '../components/ui';
import { weakTopics } from '../lib/analytics';
import { useUI } from '../components/UIContext';
import { csvObjects, download } from '../lib/csv';
import { fmtDate, isValidISO } from '../lib/dates';
import { nodeName, type SylIndex } from '../lib/syllabus';
import { MISTAKE_TYPES, type ErrorEntry, type QType, type QuestionLog } from '../lib/types';
import * as A from '../store/actions';
import { useCycle } from '../store/store';
import { exportsFor } from './exports';

export function totals(list: QuestionLog[]) {
  const t = list.reduce((a, l) => ({ attempted: a.attempted + l.attempted, correct: a.correct + l.correct, incorrect: a.incorrect + l.incorrect, unattempted: a.unattempted + l.unattempted, time: a.time + l.timeMin }), { attempted: 0, correct: 0, incorrect: 0, unattempted: 0, time: 0 });
  return { ...t, accuracy: t.correct + t.incorrect ? t.correct / (t.correct + t.incorrect) : null, avgMin: t.attempted ? t.time / t.attempted : null };
}

/** Match a CSV name to a syllabus node (case-insensitive, within a parent when given). */
function findNode(idx: SylIndex, name: string, parentId: string | null, level?: string) {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  return idx.nodes.find((x) => x.name.toLowerCase() === n && (!level || x.level === level || (level === 'topic' && x.level === 'subtopic')) && (!parentId || x.parentId === parentId || idx.byId.get(x.parentId ?? '')?.parentId === parentId)) ?? null;
}

export function importQuestionsCsv(text: string, v: ReturnType<typeof useCycle>): { added: QuestionLog[]; skipped: string[] } {
  const rows = csvObjects(text);
  const added: QuestionLog[] = [];
  const skipped: string[] = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const subj = findNode(v.idx, r.subject ?? '', null, 'subject');
    if (!subj) { skipped.push(`Row ${line}: subject “${r.subject ?? ''}” not found`); return; }
    const ch = r.chapter ? findNode(v.idx, r.chapter, subj.id, 'chapter') : null;
    const tp = r.topic ? findNode(v.idx, r.topic, ch?.id ?? null, 'topic') : null;
    const num = (k: string) => { const x = Number(r[k] ?? 0); return Number.isFinite(x) && x >= 0 ? x : 0; };
    const attempted = num('attempted'), correct = num('correct'), incorrect = num('incorrect');
    const date = isValidISO(r.date) ? r.date : null;
    if (!date) { skipped.push(`Row ${line}: date must look like 2027-03-15`); return; }
    if (!attempted || correct + incorrect > attempted) { skipped.push(`Row ${line}: check attempted/correct/incorrect`); return; }
    const type = (Object.keys(QTYPE_LABEL) as QType[]).find((t) => t === (r.type ?? '').toLowerCase() || QTYPE_LABEL[t].toLowerCase() === (r.type ?? '').toLowerCase()) ?? 'mixed';
    const diff = (['easy', 'moderate', 'difficult'] as const).find((x) => x === (r.difficulty ?? '').toLowerCase()) ?? 'moderate';
    added.push({ ...blankQLog(v.cycle.id, date), subjectId: subj.id, chapterId: ch?.id ?? null, topicId: tp?.id ?? null, source: r.source ?? '', pyqYear: r.pyq_year ? Number(r.pyq_year) || null : null, type, difficulty: diff, attempted, correct, incorrect, unattempted: num('unattempted'), timeMin: num('time_min'), notes: r.notes ?? '' });
  });
  return { added, skipped };
}

export function LogTable({ logs, limit = 200 }: { logs: QuestionLog[]; limit?: number }) {
  const v = useCycle();
  const ui = useUI();
  if (!logs.length) return <Empty title="No questions logged yet">Use “Log questions” after a practice session — it takes a few seconds.</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Date</th><th>Subject / topic</th><th>Type</th><th className="r">Attempted</th><th className="r">Right</th><th className="r">Wrong</th><th className="r">Accuracy</th><th className="r">Time</th><th /></tr></thead>
        <tbody>
          {logs.slice(0, limit).map((l) => {
            const acc = l.correct + l.incorrect ? l.correct / (l.correct + l.incorrect) : null;
            return (
              <tr key={l.id}>
                <td className="nowrap">{fmtDate(l.date, false)}</td>
                <td><div className="strong">{nodeName(v.idx, l.subjectId, 'Removed subject')}</div><div className="tiny muted">{[l.topicId && nodeName(v.idx, l.topicId), l.source].filter(Boolean).join(' · ')}</div></td>
                <td>{QTYPE_LABEL[l.type]}{l.pyqYear ? ` ${l.pyqYear}` : ''}<div className="tiny muted">{l.difficulty}</div></td>
                <td className="r num">{l.attempted}</td><td className="r num">{l.correct}</td><td className="r num">{l.incorrect}</td>
                <td className="r num">{pctText(acc)}</td><td className="r num nowrap">{l.timeMin}m</td>
                <td><button className="btn xs ghost icon" aria-label="Edit record" onClick={() => ui.open({ kind: 'log', log: l })}><Icon name="edit" size={14} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {logs.length > limit && <p className="small muted">Showing the latest {limit} of {logs.length}. Export to CSV for the full list.</p>}
    </div>
  );
}

type Tab = 'records' | 'pyq' | 'mistakes';

export default function Practice() {
  const v = useCycle();
  const ui = useUI();
  const [params, setParams] = useSearchParams();
  const tab = (['records', 'pyq', 'mistakes'].includes(params.get('tab') ?? '') ? params.get('tab') : 'records') as Tab;
  const open = v.errors.filter((e) => e.status !== 'resolved').length;
  return (
    <div className="page">
      <PageHead title="Practice & PYQs" sub="Every question you solve, previous-year questions by year, and the mistakes you want to remember."
        actions={<>
          <button className="btn" onClick={() => ui.open({ kind: 'error' })}>Add a mistake</button>
          <button className="btn primary" onClick={() => ui.open({ kind: 'log' })}><Icon name="plus" size={16} />Log questions</button>
        </>} />
      <Tabs value={tab} onChange={(t) => setParams(t === 'records' ? {} : { tab: t }, { replace: true })} tabs={[
        { value: 'records', label: 'Practice records' }, { value: 'pyq', label: 'PYQs by year' },
        { value: 'mistakes', label: <>Mistakes {open > 0 && <Badge tone="orange">{open}</Badge>}</> },
      ]} />
      {tab === 'records' && <Records />}
      {tab === 'pyq' && <PyqYears />}
      {tab === 'mistakes' && <MistakeHistory />}
    </div>
  );
}

function Records() {
  const v = useCycle();
  const [sel, setSel] = useState<TopicSel>({ subjectId: null, chapterId: null, topicId: null });
  const [year, setYear] = useState('');
  const [diff, setDiff] = useState('');
  const [report, setReport] = useState<string[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const years = [...new Set(v.logs.map((l) => l.pyqYear).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const inTopic = (l: QuestionLog) => {
    if (sel.topicId) return l.topicId === sel.topicId || v.idx.byId.get(l.topicId ?? '')?.parentId === sel.topicId;
    if (sel.chapterId) return l.chapterId === sel.chapterId;
    return !sel.subjectId || l.subjectId === sel.subjectId;
  };
  const logs = useMemo(() => v.logs.filter((l) => inTopic(l) && (!year || (year === 'pyq' ? l.type === 'pyq' || !!l.pyqYear : year === 'non' ? !l.pyqYear && l.type !== 'pyq' : l.pyqYear === Number(year))) && (!diff || l.difficulty === diff))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [v.logs, sel, year, diff]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = totals(logs);
  const pyq = totals(logs.filter((l) => l.type === 'pyq' || l.pyqYear));
  const filtered = logs.length !== v.logs.length;
  const exp = exportsFor(v)[0];
  return (
    <div className="stack loose">
      <div className="grid g-stats">
        <Stat label="Questions" value={t.attempted} sub={`${t.correct} right · ${t.incorrect} wrong`} tone="hi" testId="q-total" />
        <Stat label="Accuracy" value={pctText(t.accuracy)} tone="info" testId="q-accuracy" />
        <Stat label="PYQs" value={pyq.attempted} sub={pyq.attempted ? `${pctText(pyq.accuracy)} accuracy` : undefined} testId="pyq-total" />
        <Stat label="Time per question" value={t.avgMin === null ? '—' : `${t.avgMin.toFixed(1)} min`} />
      </div>
      <Card>
        <div className="form-grid">
          <TopicPicker idx={v.idx} value={sel} onChange={setSel} />
          <Field label="PYQ year"><select className="select" value={year} onChange={(e) => setYear(e.target.value)}><option value="">All questions</option><option value="pyq">PYQs only</option><option value="non">Not PYQs</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></Field>
          <Field label="Difficulty"><select className="select" value={diff} onChange={(e) => setDiff(e.target.value)}><option value="">All</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option></select></Field>
        </div>
        {filtered && <div className="row between" style={{ marginTop: 12 }}><span className="small muted">{logs.length} of {v.logs.length} records</span><button className="btn xs ghost" onClick={() => { setSel({ subjectId: null, chapterId: null, topicId: null }); setYear(''); setDiff(''); }}>Clear filters</button></div>}
      </Card>
      {report && <Alert tone={report.length > 1 ? 'warn' : 'good'}><div className="stack tight">{report.slice(0, 8).map((r) => <span key={r}>{r}</span>)}{report.length > 8 && <span>…and {report.length - 8} more</span>}<span className="tiny">CSV columns: date, subject, chapter, topic, source, pyq_year, type, difficulty, attempted, correct, incorrect, unattempted, time_min, notes</span><button className="btn xs" style={{ alignSelf: 'flex-start' }} onClick={() => setReport(null)}>OK</button></div></Alert>}
      <Card title="Records" actions={<>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          const r = importQuestionsCsv(await f.text(), v);
          if (r.added.length) A.addQuestionLogs(r.added);
          setReport([`Imported ${plural(r.added.length, 'record')}.`, ...r.skipped]);
        }} />
        <button className="btn sm ghost" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} />Import CSV</button>
        <button className="btn sm ghost" onClick={() => download(exp.file, exp.csv())}><Icon name="download" size={15} />Export CSV</button>
      </>}>
        <LogTable logs={logs} />
      </Card>
    </div>
  );
}

function PyqYears() {
  const v = useCycle();
  const ui = useUI();
  const logs = v.logs.filter((l) => l.type === 'pyq' || l.pyqYear);
  const years = [...new Set(logs.map((l) => l.pyqYear).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const subjects = v.idx.subjects.filter((s) => logs.some((l) => l.subjectId === s.id));
  const pending = weakTopics(v, ui.today).filter((w) => w.reasons.some((r) => r.kind === 'pyq'));
  return (
    <div className="stack loose">
      <p className="muted">No question papers are bundled. Solve PYQs from official GATE papers or your books, then log them with their year (choose type “PYQ”).</p>
      <Card title="PYQs solved by year">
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
        ) : <Empty title="No PYQs logged yet">Log PYQs with their year to see your coverage here.</Empty>}
      </Card>
      <Card title="Topics with PYQs still to do" sub="The concept is done but no PYQs are logged yet.">
        {pending.length ? (
          <div className="list">
            {pending.slice(0, 15).map((w) => (
              <div key={w.topic.id} className="list-item small">
                <span className="grow"><strong>{w.topic.name}</strong> <span className="muted">· {w.subject?.name}</span></span>
                <button className="btn xs" onClick={() => ui.open({ kind: 'log', preset: { type: 'pyq', subjectId: w.subject?.id ?? '', topicId: w.topic.id, chapterId: w.topic.parentId } })}>Log PYQs</button>
              </div>
            ))}
          </div>
        ) : <p className="small muted">Nothing pending.</p>}
      </Card>
    </div>
  );
}

const typeLabel = (t: string) => MISTAKE_TYPES.find((m) => m[0] === t)?.[1] ?? t;

function MistakeHistory() {
  const v = useCycle();
  const ui = useUI();
  const [sel, setSel] = useState<TopicSel>({ subjectId: null, chapterId: null, topicId: null });
  const [status, setStatus] = useState('');
  const list = v.errors.filter((e) => {
    if (sel.topicId) { if (e.topicId !== sel.topicId && v.idx.byId.get(e.topicId ?? '')?.parentId !== sel.topicId) return false; }
    else if (sel.chapterId) { if (e.topicId !== sel.chapterId && v.idx.byId.get(e.topicId ?? '')?.parentId !== sel.chapterId) return false; }
    else if (sel.subjectId && e.subjectId !== sel.subjectId) return false;
    return !status || e.status === status;
  }).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="stack loose">
      <p className="muted">Note a mistake while logging practice or reviewing a mock test, or add one here.</p>
      <Card>
        <div className="form-grid">
          <TopicPicker idx={v.idx} value={sel} onChange={setSel} />
          <Field label="Status"><select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="unresolved">Unresolved</option><option value="revising">Revising</option><option value="resolved">Resolved</option></select></Field>
        </div>
      </Card>
      {list.length ? (
        <div className="list card">
          {list.map((e) => (
            <div key={e.id} className="list-item mistake-row" data-testid="mistake-item">
              <div className="grow stack tight" style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 6 }}><strong>{nodeName(v.idx, e.topicId ?? e.subjectId)}</strong><Badge>{typeLabel(e.mistakeType)}</Badge><span className="tiny muted">{fmtDate(e.date)}</span></div>
                <span className="small">{e.whatWrong}</span>
                {e.reference && <span className="tiny muted">{e.reference}</span>}
              </div>
              <select className="select status-select" aria-label="Mistake status" value={e.status} onChange={(x) => { A.saveError({ ...e, status: x.target.value as ErrorEntry['status'] }); ui.toast('Status updated'); }}><option value="unresolved">Unresolved</option><option value="revising">Revising</option><option value="resolved">Resolved</option></select>
              <button className="btn sm" onClick={() => ui.open({ kind: 'error', entry: e })}>Open</button>
            </div>
          ))}
        </div>
      ) : <Empty title={v.errors.length ? 'No mistakes match' : 'No mistakes recorded yet'} />}
    </div>
  );
}
