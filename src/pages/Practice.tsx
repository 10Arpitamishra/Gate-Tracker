import { useMemo, useRef, useState } from 'react';
import { HBars } from '../components/Charts';
import { Icon } from '../components/icons';
import { QTYPE_LABEL, blankQLog } from '../components/forms';
import { Alert, Badge, Card, Empty, Field, PageHead, Stat, pctText, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { csvObjects, download } from '../lib/csv';
import { fmtDate, isValidISO } from '../lib/dates';
import { nodeName, type SylIndex } from '../lib/syllabus';
import type { QType, QuestionLog } from '../lib/types';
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

export default function Practice() {
  const v = useCycle();
  const ui = useUI();
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [diff, setDiff] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState<string[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logs = useMemo(() => v.logs.filter((l) => (!subject || l.subjectId === subject) && (!type || l.type === type) && (!diff || l.difficulty === diff) && (!from || l.date >= from) && (!to || l.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [v.logs, subject, type, diff, from, to]);
  const t = totals(logs);
  const today = totals(v.logs.filter((l) => l.date === ui.today));
  const bySubject = v.idx.subjects.map((s) => ({ s, t: totals(logs.filter((l) => l.subjectId === s.id)) })).filter((x) => x.t.attempted);
  const exp = exportsFor(v)[0];
  return (
    <div className="page">
      <PageHead title="Practice" sub="Every question you solve, with accuracy and time."
        actions={<>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            if (!f) return;
            const r = importQuestionsCsv(await f.text(), v);
            if (r.added.length) A.addQuestionLogs(r.added);
            setReport([`Imported ${plural(r.added.length, 'record')}.`, ...r.skipped]);
          }} />
          <button className="btn sm" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} />Import CSV</button>
          <button className="btn sm" onClick={() => download(exp.file, exp.csv())}><Icon name="download" size={15} />Export CSV</button>
          <button className="btn primary" onClick={() => ui.open({ kind: 'log' })}><Icon name="plus" size={16} />Log questions</button>
        </>} />
      {report && <Alert tone={report.length > 1 ? 'warn' : 'good'}><div className="stack tight">{report.slice(0, 8).map((r) => <span key={r}>{r}</span>)}{report.length > 8 && <span>…and {report.length - 8} more</span>}<span className="tiny">CSV columns: date, subject, chapter, topic, source, pyq_year, type, difficulty, attempted, correct, incorrect, unattempted, time_min, notes</span><button className="btn xs" style={{ alignSelf: 'flex-start' }} onClick={() => setReport(null)}>OK</button></div></Alert>}
      <div className="grid g-stats">
        <Stat label="Today" value={today.attempted} sub={today.attempted ? `${pctText(today.accuracy)} accuracy` : 'questions'} tone="hi" testId="q-today" />
        <Stat label="Questions" value={t.attempted} sub={`${t.correct} right · ${t.incorrect} wrong`} testId="q-total" />
        <Stat label="Accuracy" value={pctText(t.accuracy)} tone="info" testId="q-accuracy" />
        <Stat label="Avg. time per question" value={t.avgMin === null ? '—' : `${t.avgMin.toFixed(1)}m`} />
        <Stat label="Skipped" value={t.unattempted} />
      </div>
      <Card>
        <div className="form-grid">
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Type"><select className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{Object.entries(QTYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Difficulty"><select className="select" value={diff} onChange={(e) => setDiff(e.target.value)}><option value="">All</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option></select></Field>
          <Field label="From"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      </Card>
      {bySubject.length > 0 && (
        <Card title="Accuracy by subject" className="violet">
          <HBars tone="violet" max={1} format={(x) => pctText(x)} rows={bySubject.map((x) => ({ label: `${x.s.name} (${x.t.attempted})`, value: x.t.accuracy ?? 0 }))} />
        </Card>
      )}
      <Card title="Your practice records" sub={logs.length !== v.logs.length ? `${logs.length} of ${v.logs.length} records match` : undefined}>
        <LogTable logs={logs} />
      </Card>
      <p className="tiny muted">Logged questions count toward targets, topic accuracy and weak-topic suggestions. <Badge tone="outline">PYQ</Badge> records also appear on the PYQs page.</p>
    </div>
  );
}
