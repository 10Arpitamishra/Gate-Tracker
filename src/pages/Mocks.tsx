import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LineChart, C } from '../components/Charts';
import { Icon } from '../components/icons';
import { TEST_LABEL } from '../components/forms';
import { MathText } from '../components/MathText';
import { TopicPicker, selFrom } from '../components/TopicPicker';
import { Alert, Badge, Card, Check, Empty, Field, Modal, NumInput, PageHead, Seg, Stat, Tabs, pctText, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { mockHistory } from '../lib/analytics';
import { download } from '../lib/csv';
import { fmtDate, fmtMinutes } from '../lib/dates';
import { newId } from '../lib/defaults';
import { pickQuestions } from '../lib/scoring';
import { isSample, sampleQuestions } from '../data/sampleQuestions';
import { nodeName } from '../lib/syllabus';
import type { BankQuestion, MockQType, TestType } from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

type Tab = 'take' | 'bank' | 'history' | 'plan';

export default function Mocks() {
  const v = useCycle();
  const [tab, setTab] = useState<Tab>('take');
  const open = v.attempts.filter((a) => !a.submittedAt);
  return (
    <div className="page">
      <PageHead title="Mock Tests" sub={`GATE-style tests: ${v.cycle.mockPattern.totalQuestions} questions · ${v.cycle.mockPattern.totalMarks} marks · ${v.cycle.mockPattern.durationMin} min for a full paper`} />
      {open.map((a) => (
        <Alert key={a.id} tone="warn"><div className="row wrap between"><span><strong>{a.name}</strong> is still in progress.</span><span className="btn-group"><Link className="btn sm primary" to={`/mocks/attempt/${a.id}`}>Continue</Link></span></div></Alert>
      ))}
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'take', label: 'Take a test' }, { value: 'bank', label: `Question bank (${useData().bank.filter((q) => q.paper === v.cycle.paper).length})` }, { value: 'history', label: 'Results & history' }, { value: 'plan', label: 'Planned tests' }]} />
      {tab === 'take' && <TakeTest goBank={() => setTab('bank')} />}
      {tab === 'bank' && <Bank />}
      {tab === 'history' && <History />}
      {tab === 'plan' && <Planned />}
    </div>
  );
}

function SamplePack() {
  const v = useCycle();
  const d = useData();
  const ui = useUI();
  const have = d.bank.filter((q) => isSample(q) && q.paper === v.cycle.paper);
  const pack = sampleQuestions(v.cycle.paper, (id) => v.idx.byId.has(id));
  if (!pack.length) return null;
  return have.length ? (
    <button className="btn ghost" onClick={async () => { if (await ui.confirm({ title: `Remove the ${have.length} sample questions?`, body: 'Your own questions and past results are not touched.', confirmLabel: 'Remove' })) { have.forEach((q) => A.deleteBankQuestion(q.id)); ui.toast('Sample questions removed'); } }}>Remove sample questions</button>
  ) : (
    <button className="btn violet" data-testid="add-samples" onClick={() => { A.addBankQuestions(pack); ui.toast(`Added ${plural(pack.length, 'sample question')}`); }}>Add {pack.length} sample questions</button>
  );
}

function TakeTest({ goBank }: { goBank: () => void }) {
  const v = useCycle();
  const d = useData();
  const ui = useUI();
  const nav = useNavigate();
  const bank = d.bank.filter((q) => q.paper === v.cycle.paper);
  const [type, setType] = useState<TestType>('full');
  const [sel, setSel] = useState(selFrom(v.idx, null));
  const [count, setCount] = useState<number | null>(20);
  const [custom, setCustom] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const [dur, setDur] = useState<number | null>(null);
  const pattern = v.cycle.mockPattern;
  const nodeIds = type === 'chapter' ? [sel.chapterId].filter(Boolean) as string[] : type === 'topic' ? [sel.topicId].filter(Boolean) as string[] : [];
  const pick = useMemo(() => pickQuestions(bank, { type, pattern, subjectId: sel.subjectId ?? undefined, nodeIds, count: count ?? undefined, ids: [...custom] }, () => 0.5), [bank, type, pattern, sel, count, custom]); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = pick.questions.reduce((a, q) => a + q.marks, 0);
  const defaultDur = type === 'full' ? pattern.durationMin : Math.max(5, Math.round((marks * pattern.durationMin) / Math.max(1, pattern.totalMarks)));
  const duration = dur ?? defaultDur;
  const label = name.trim() || (type === 'full' ? `Full mock ${v.attempts.filter((a) => a.testType === 'full').length + 1}` : `${TEST_LABEL[type]}${sel.subjectId ? ` — ${nodeName(v.idx, sel.topicId ?? sel.chapterId ?? sel.subjectId)}` : ''}`);
  const needsSel = (type === 'subject' && !sel.subjectId) || (type === 'chapter' && !sel.chapterId) || (type === 'topic' && !sel.topicId);
  const start = async () => {
    const real = pickQuestions(bank, { type, pattern, subjectId: sel.subjectId ?? undefined, nodeIds, count: count ?? undefined, ids: [...custom] });
    if (!real.questions.length) return;
    if (type === 'full' && Object.keys(real.shortBy).length && !(await ui.confirm({ title: 'Start a shorter paper?', body: `Your question bank doesn’t have enough questions for a full ${pattern.totalMarks}-mark paper yet. This test will have ${real.questions.length} questions worth ${real.questions.reduce((a, q) => a + q.marks, 0)} marks.`, confirmLabel: 'Start anyway' }))) return;
    const id = A.startAttempt({ name: label, testType: type, questions: real.questions, durationMin: duration });
    nav(`/mocks/attempt/${id}`);
  };
  if (!bank.length) {
    return (
      <div className="stack loose">
        <Card title="Add questions to start testing">
          <p className="muted">The app doesn’t include ready-made questions — it will never invent “official” GATE questions. Add questions you trust (from GATE papers, books or your coaching) to your question bank, then build full mocks, subject, chapter, topic or custom tests from them with GATE marking and a timer.</p>
          <div className="row wrap stack-mobile" style={{ marginTop: 12 }}><button className="btn primary" onClick={goBank}>Open question bank</button><SamplePack /><button className="btn" onClick={() => ui.open({ kind: 'external' })}>Record a mock taken elsewhere</button></div>
          <p className="small muted" style={{ marginTop: 10 }}>Want to try it first? The sample questions were written for this app to show how tests work. They are labelled “Sample”, are not GATE PYQs, and can be removed in one click.</p>
        </Card>
      </div>
    );
  }
  return (
    <div className="grid g2">
      <Card title="Build a test">
        <div className="stack">
          <Field label="Test type">
            <select className="select" aria-label="Test type" value={type} onChange={(e) => { setType(e.target.value as TestType); setDur(null); }}>{Object.entries(TEST_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </Field>
          {(type === 'subject' || type === 'chapter' || type === 'topic') && <div className="form-grid"><TopicPicker idx={v.idx} value={sel} onChange={setSel} allowSubtopic={false} /></div>}
          {type !== 'full' && type !== 'custom' && <Field label="Number of questions"><NumInput value={count} min={1} onChange={setCount} /></Field>}
          {type === 'custom' && (
            <div className="stack tight" style={{ maxHeight: 260, overflowY: 'auto' }}>
              {bank.map((q) => (
                <label key={q.id} className="check small"><input type="checkbox" checked={custom.has(q.id)} onChange={(e) => setCustom((s) => { const n = new Set(s); if (e.target.checked) n.add(q.id); else n.delete(q.id); return n; })} /><span className="truncate">{q.type} · {q.marks}m · {nodeName(v.idx, q.subjectId)} — {q.text.slice(0, 70)}</span></label>
              ))}
            </div>
          )}
          <div className="form-grid">
            <Field label="Name"><input className="input" value={name} placeholder={label} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Duration (minutes)"><NumInput aria-label="Duration" value={duration} min={1} max={600} onChange={setDur} /></Field>
          </div>
          <button className="btn primary" disabled={!pick.questions.length || needsSel} onClick={start} data-testid="start-test"><Icon name="play" size={14} />Start test</button>
        </div>
      </Card>
      <Card title="This test" className="orange">
        <div className="grid g-stats">
          <Stat label="Questions" value={pick.questions.length} />
          <Stat label="Marks" value={marks} />
          <Stat label="Time" value={fmtMinutes(duration)} />
        </div>
        {type === 'full' && (
          <div className="stack tight" style={{ marginTop: 12 }}>
            {pattern.sections.map((s) => <div key={s.id} className="row between small"><span>{s.name}</span><span className="num">{s.marks - (pick.shortBy[s.name] ?? 0)} / {s.marks} marks</span></div>)}
            {Object.keys(pick.shortBy).length > 0 && <Alert tone="warn">Add more questions to the bank for a complete paper.</Alert>}
          </div>
        )}
        {!pick.questions.length && !needsSel && <p className="small muted" style={{ marginTop: 10 }}>No questions in your bank match this choice.</p>}
        <div className="small muted" style={{ marginTop: 12 }}>Marking: wrong 1-mark MCQ −{round(pattern.mcqPenalty1)}, wrong 2-mark MCQ −{round(pattern.mcqPenalty2)}, {pattern.msqPenalty ? `wrong MSQ −${round(pattern.msqPenalty)}` : 'no negative marks for MSQ'}, {pattern.natPenalty ? `wrong NAT −${round(pattern.natPenalty)}` : 'no negative marks for NAT'}. Unanswered: 0. Auto-submits when time runs out.</div>
      </Card>
    </div>
  );
}
const round = (n: number) => (Math.abs(n - 1 / 3) < 1e-6 ? '1/3' : Math.abs(n - 2 / 3) < 1e-6 ? '2/3' : String(Math.round(n * 100) / 100));

function BankForm({ q, onClose }: { q?: BankQuestion; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [x, setX] = useState<BankQuestion>(() => q ?? { id: newId('bq'), paper: v.cycle.paper, subjectId: '', chapterId: null, topicId: null, type: 'MCQ', marks: 1, text: '', options: ['', '', '', ''], correct: [], natMin: null, natMax: null, solution: '', source: '', pyqYear: null, createdAt: new Date().toISOString() });
  const [sel, setSel] = useState(selFrom(v.idx, x.topicId ?? x.chapterId ?? (x.subjectId || null)));
  const errs: string[] = [];
  if (!sel.subjectId) errs.push('Choose a subject.');
  if (!x.text.trim()) errs.push('Write the question.');
  if (x.type !== 'NAT' && x.options.some((o) => !o.trim())) errs.push('Fill all four options.');
  if (x.type === 'MCQ' && x.correct.length !== 1) errs.push('Pick the one correct option.');
  if (x.type === 'MSQ' && x.correct.length < 1) errs.push('Pick at least one correct option.');
  if (x.type === 'NAT' && (x.natMin === null || (x.natMax !== null && x.natMax < x.natMin))) errs.push('Enter the answer (and an upper limit if it’s a range).');
  const toggle = (i: number) => setX({ ...x, correct: x.type === 'MCQ' ? [i] : x.correct.includes(i) ? x.correct.filter((c) => c !== i) : [...x.correct, i].sort() });
  const save = (again: boolean) => {
    if (errs.length) return;
    A.saveBankQuestion({ ...x, subjectId: sel.subjectId!, chapterId: sel.chapterId, topicId: sel.topicId, natMax: x.type === 'NAT' ? x.natMax ?? x.natMin : null, correct: x.type === 'NAT' ? [] : x.correct });
    ui.toast('Question saved');
    if (again) setX({ ...x, id: newId('bq'), text: '', options: ['', '', '', ''], correct: [], natMin: null, natMax: null, solution: '' });
    else onClose();
  };
  return (
    <Modal open onClose={onClose} title={q ? 'Edit question' : 'Add a question'} wide
      footer={<>
        {q && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this question?', body: 'Past test results keep their own copy.', danger: true, confirmLabel: 'Delete' })) { A.deleteBankQuestion(x.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        {!q && <button className="btn" disabled={!!errs.length} onClick={() => save(true)}>Save and add another</button>}
        <button className="btn primary" disabled={!!errs.length} onClick={() => save(false)}>Save question</button>
      </>}>
      <div className="form-grid">
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject />
        <Field group label="Type"><Seg<MockQType> value={x.type} label="Question type" onChange={(t) => setX({ ...x, type: t, correct: t === 'MCQ' ? x.correct.slice(0, 1) : x.correct })} options={[{ value: 'MCQ', label: 'MCQ' }, { value: 'MSQ', label: 'MSQ' }, { value: 'NAT', label: 'NAT' }]} /></Field>
        <Field group label="Marks"><Seg<1 | 2> value={x.marks} label="Marks" onChange={(m) => setX({ ...x, marks: m })} options={[{ value: 1, label: '1 mark' }, { value: 2, label: '2 marks' }]} /></Field>
        <Field label="Question" className="wide" hint="Maths between $...$ is rendered, e.g. $\omega_0 = 1/\sqrt{LC}$"><textarea className="textarea" aria-label="Question text" value={x.text} onChange={(e) => setX({ ...x, text: e.target.value })} /></Field>
      </div>
      {x.text.trim() && <div className="card tint small"><MathText text={x.text} /></div>}
      {x.type !== 'NAT' ? (
        <div className="stack tight">
          <span className="small strong muted">Options — tick the correct {x.type === 'MCQ' ? 'one' : 'ones'}</span>
          {x.options.map((o, i) => (
            <div key={i} className="row">
              <input type={x.type === 'MCQ' ? 'radio' : 'checkbox'} name="correct" aria-label={`Option ${'ABCD'[i]} is correct`} checked={x.correct.includes(i)} onChange={() => toggle(i)} style={{ width: 20, height: 20, accentColor: 'var(--violet)' }} />
              <strong>{'ABCD'[i]}</strong>
              <input className="input" aria-label={`Option ${'ABCD'[i]}`} value={o} onChange={(e) => setX({ ...x, options: x.options.map((y, j) => (j === i ? e.target.value : y)) })} />
            </div>
          ))}
        </div>
      ) : (
        <div className="form-grid">
          <Field label="Answer (or lower limit)"><NumInput aria-label="NAT answer" value={x.natMin} min={-1e9} step={0.0001} allowEmpty onChange={(n) => setX({ ...x, natMin: n })} /></Field>
          <Field label="Upper limit (optional)" hint="For a range like 2.45 to 2.55"><NumInput value={x.natMax} min={-1e9} step={0.0001} allowEmpty onChange={(n) => setX({ ...x, natMax: n })} /></Field>
        </div>
      )}
      <div className="form-grid">
        <Field label="Solution" className="wide"><textarea className="textarea" value={x.solution} onChange={(e) => setX({ ...x, solution: e.target.value })} /></Field>
        <Field label="Source"><input className="input" value={x.source} placeholder="Book, test series, GATE paper…" onChange={(e) => setX({ ...x, source: e.target.value })} /></Field>
        <Field label="PYQ year (if it is one)"><NumInput allowEmpty min={1990} max={2100} value={x.pyqYear} onChange={(n) => setX({ ...x, pyqYear: n })} /></Field>
      </div>
      {errs.length > 0 && (x.text || x.options.some(Boolean)) && <Alert tone="warn">{errs.join(' ')}</Alert>}
    </Modal>
  );
}

function Bank() {
  const v = useCycle();
  const d = useData();
  const ui = useUI();
  const [form, setForm] = useState<{ q?: BankQuestion } | null>(null);
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const all = d.bank.filter((x) => x.paper === v.cycle.paper);
  const list = all.filter((x) => (!subject || x.subjectId === subject) && (!type || x.type === type) && (!q || x.text.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="stack loose">
      <div className="row wrap">
        <button className="btn primary" onClick={() => setForm({})}><Icon name="plus" size={16} />Add question</button>
        <SamplePack />
        <span className="grow" />
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          try {
            const arr = JSON.parse(await f.text());
            const items = (Array.isArray(arr) ? arr : arr.questions) as BankQuestion[];
            const ok = items.filter((x) => x && typeof x.text === 'string' && ['MCQ', 'MSQ', 'NAT'].includes(x.type) && v.idx.byId.has(x.subjectId)).map((x) => ({ ...x, id: newId('bq'), paper: v.cycle.paper, marks: (x.marks === 2 ? 2 : 1) as 1 | 2, options: Array.isArray(x.options) ? x.options : [], correct: Array.isArray(x.correct) ? x.correct : [], createdAt: new Date().toISOString() }));
            A.addBankQuestions(ok);
            ui.toast(`Imported ${plural(ok.length, 'question')}${items.length - ok.length ? `, skipped ${items.length - ok.length}` : ''}`);
          } catch { ui.toast('That file is not a question-bank JSON file', 'bad'); }
        }} />
        <button className="btn sm" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} />Import</button>
        <button className="btn sm" disabled={!all.length} onClick={() => download(`GATE ${v.cycle.paper} question bank.json`, JSON.stringify(all, null, 2), 'application/json')}><Icon name="download" size={15} />Export</button>
      </div>
      <Card>
        <div className="form-grid">
          <Field label="Search"><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Type"><select className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option><option>MCQ</option><option>MSQ</option><option>NAT</option></select></Field>
        </div>
      </Card>
      {list.length ? (
        <div className="stack">
          {list.map((x) => (
            <div key={x.id} className="card" data-testid="bank-item">
              <div className="row wrap between">
                <span className="row wrap" style={{ gap: 6 }}>{isSample(x) && <Badge tone="violet">Sample</Badge>}<Badge tone="dark">{x.type}</Badge><Badge>{x.marks} mark{x.marks > 1 ? 's' : ''}</Badge><span className="small muted">{[nodeName(v.idx, x.subjectId), x.topicId && nodeName(v.idx, x.topicId), x.pyqYear && `PYQ ${x.pyqYear}`, x.source].filter(Boolean).join(' · ')}</span></span>
                <button className="btn xs" onClick={() => setForm({ q: x })}>Edit</button>
              </div>
              <div style={{ marginTop: 8 }}><MathText text={x.text} /></div>
            </div>
          ))}
        </div>
      ) : <Empty title={all.length ? 'No questions match' : 'Your question bank is empty'}>Add questions with their correct answers. Mark PYQs with their year.</Empty>}
      {form && <BankForm q={form.q} onClose={() => setForm(null)} />}
    </div>
  );
}

function History() {
  const v = useCycle();
  const ui = useUI();
  const pts = mockHistory(v);
  const full = pts.filter((p) => p.testType === 'full');
  const series = (full.length ? full : pts);
  const best = pts.length ? Math.max(...pts.map((p) => p.pct)) : null;
  const avg = pts.length ? pts.reduce((a, p) => a + p.pct, 0) / pts.length : null;
  return (
    <div className="stack loose">
      <div className="row end"><button className="btn" onClick={() => ui.open({ kind: 'external' })}><Icon name="plus" size={15} />Record a mock taken elsewhere</button></div>
      <div className="grid g-stats">
        <Stat label="Tests taken" value={pts.length} />
        <Stat label="Best" value={pctText(best)} tone="hi" />
        <Stat label="Average" value={pctText(avg)} />
        <Stat label="Latest" value={pts.length ? `${pts[pts.length - 1].score}/${pts[pts.length - 1].max}` : '—'} />
      </div>
      <Card title={full.length ? 'Full-length mock scores' : 'Test scores'} sub="Score as % of maximum" className="violet">
        <LineChart ariaLabel="Mock score trend" max={1} format={(x) => `${Math.round(x * 100)}%`} series={[{ name: 'Score', color: C.violet, points: series.map((p) => ({ label: fmtDate(p.date, false), value: p.pct })) }, { name: 'Accuracy', color: C.orange, points: series.map((p) => ({ label: fmtDate(p.date, false), value: p.accuracy })) }]} />
      </Card>
      <Card title="All results">
        {pts.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Test</th><th>Type</th><th className="r">Score</th><th className="r">%</th><th className="r">Accuracy</th><th /></tr></thead>
              <tbody>
                {[...pts].reverse().map((p) => (
                  <tr key={p.id}>
                    <td className="nowrap">{fmtDate(p.date, false)}</td>
                    <td><strong>{p.name}</strong>{p.kind === 'external' && <div className="tiny muted">Taken elsewhere</div>}</td>
                    <td className="small">{TEST_LABEL[p.testType as TestType]}</td>
                    <td className="r num strong">{p.score}/{p.max}</td>
                    <td className="r num">{pctText(p.pct)}</td>
                    <td className="r num">{pctText(p.accuracy)}</td>
                    <td className="r">{p.kind === 'app' ? <Link className="btn xs" to={`/mocks/result/${p.id}`}>Analysis</Link> : <button className="btn xs" onClick={() => ui.open({ kind: 'external', mock: v.external.find((e) => e.id === p.id) })}>Edit</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No results yet">Take a test here, or record one you took elsewhere. Scores are never made up.</Empty>}
      </Card>
    </div>
  );
}

function Planned() {
  const v = useCycle();
  const ui = useUI();
  const [name, setName] = useState('');
  const [date, setDate] = useState(ui.today);
  const [type, setType] = useState<TestType>('full');
  const [subjectId, setSubject] = useState('');
  const list = [...v.planned].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="grid g2">
      <Card title="Plan a test" sub="Shows on your dashboard and calendar.">
        <div className="form-grid">
          <Field label="Name" className="wide"><input className="input" value={name} placeholder="e.g. Test series full mock 4" onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Type"><select className="select" value={type} onChange={(e) => setType(e.target.value as TestType)}>{Object.entries(TEST_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Subject (optional)"><select className="select" value={subjectId} onChange={(e) => setSubject(e.target.value)}><option value="">—</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        </div>
        <div className="row end" style={{ marginTop: 12 }}><button className="btn primary" disabled={!name.trim() || !date} onClick={() => { A.savePlannedTest({ id: newId('pt'), cycleId: v.cycle.id, date, name: name.trim(), testType: type, subjectId: subjectId || null, done: false }); setName(''); ui.toast('Test planned'); }}>Add</button></div>
      </Card>
      <Card title="Planned tests">
        {list.length ? (
          <div className="list">
            {list.map((t) => (
              <div key={t.id} className="list-item">
                <Check checked={t.done} onChange={(done) => A.savePlannedTest({ ...t, done })}><span className={t.done ? 'muted' : ''}><strong>{t.name}</strong> <span className="small muted">· {fmtDate(t.date)}{t.date < ui.today && !t.done ? ' · date passed' : ''}</span></span></Check>
                <span className="grow" />
                <button className="btn xs ghost icon" aria-label="Delete" onClick={() => A.deletePlannedTest(t.id)}><Icon name="trash" size={14} /></button>
              </div>
            ))}
          </div>
        ) : <Empty title="Nothing planned" />}
      </Card>
    </div>
  );
}
