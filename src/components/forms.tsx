/** Quick forms used from every page (dashboard quick actions, tables, calendar…). */
import { useEffect, useMemo, useState } from 'react';
import { blockMinutes, fmtClock, fmtMinutes, isValidISO, isValidTime } from '../lib/dates';
import { newId } from '../lib/defaults';
import { overlaps } from '../lib/planner';
import { ancestors, blankProgress, nodeName, topicCalc } from '../lib/syllabus';
import { accuracyOf, topicStats } from '../lib/analytics';
import {
  MISTAKE_TYPES, STATUSES, type BlockKind, type ErrorEntry, type ExternalMock, type Formula, type Note, type QType, type QuestionLog,
  type Session, type StudyLog, type TestType,
} from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';
import { Icon } from './icons';
import { MathBlock, MathText } from './MathText';
import { selFrom, TopicPicker, type TopicSel } from './TopicPicker';
import { Alert, Badge, Check, Field, Modal, NumInput, Seg, Stars, pctText } from './ui';
import { useNow, useUI, type GlobalModal } from './UIContext';

export const KIND_LABEL: Record<BlockKind, string> = { study: 'Study', break: 'Break', work: 'Work', college: 'College', coaching: 'Coaching class', personal: 'Personal' };
export const QTYPE_LABEL: Record<QType, string> = { conceptual: 'Conceptual', numerical: 'Numerical', application: 'Application-based', pyq: 'PYQ', mixed: 'Mixed practice' };
export const TEST_LABEL: Record<TestType, string> = { full: 'Full-length mock', subject: 'Subject-wise test', chapter: 'Chapter-wise test', topic: 'Topic-wise test', custom: 'Custom test' };

function useSel(id?: string | null, subjectId?: string | null): [TopicSel, (s: TopicSel) => void] {
  const v = useCycle();
  const [sel, setSel] = useState<TopicSel>(() => (id ? selFrom(v.idx, id) : { subjectId: subjectId ?? null, chapterId: null, topicId: null }));
  return [sel, setSel];
}
const nodeOf = (s: TopicSel) => s.topicId ?? s.chapterId ?? s.subjectId;

// ───────── Session ─────────
function SessionForm({ session, date, onClose }: { session?: Session; date?: string; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [s, setS] = useState<Session>(() => session ?? A.blankSession(date ?? ui.today));
  const [sel, setSel] = useSel(s.topicId ?? s.chapterId ?? s.subjectId);
  const [actual, setActual] = useState<number | null>(s.actualMin ?? (session ? blockMinutes(s.start, s.end) : null));
  const valid = isValidISO(s.date) && isValidTime(s.start) && isValidTime(s.end) && s.start !== s.end;
  const clash = v.sessions.filter((x) => x.id !== s.id && x.date === s.date && x.status !== 'moved' && overlaps(x, s));
  const save = (status?: Session['status']) => {
    if (!valid) return;
    const next: Session = { ...s, subjectId: sel.subjectId, chapterId: sel.chapterId, topicId: sel.topicId, title: s.title.trim() || (sel.topicId || sel.chapterId || sel.subjectId ? nodeName(v.idx, nodeOf(sel)) : KIND_LABEL[s.kind]) };
    A.saveSession(next);
    if (status === 'done' || status === 'partial') A.completeSession(next.id, status, actual);
    else if (status === 'planned' && session && session.status !== 'planned') A.completeSession(next.id, 'planned', null);
    ui.toast('Session saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={session ? 'Edit session' : 'Add study session'} wide
      footer={<>
        {session && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this session?', body: s.status === 'done' ? 'It is marked complete. Its study time stays in your study log.' : undefined, danger: true, confirmLabel: 'Delete' })) { A.deleteSession(s.id); ui.toast('Session deleted'); onClose(); } }}>Delete</button>}
        {session && <button className="btn" onClick={() => { A.duplicateSession(s.id); ui.toast('Session duplicated'); onClose(); }}><Icon name="copy" size={16} />Duplicate</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!valid} onClick={() => save(session ? s.status : undefined)}>Save session</button>
      </>}>
      <div className="form-grid">
        <Field label="Type">
          <select className="select" value={s.kind} onChange={(e) => setS({ ...s, kind: e.target.value as BlockKind })}>
            {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Date"><input className="input" type="date" value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} /></Field>
        <Field label="Start"><input className="input" type="time" value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} /></Field>
        <Field label="End" hint={valid ? `Planned: ${fmtMinutes(blockMinutes(s.start, s.end))}` : undefined} error={s.start === s.end ? 'End must differ from start' : undefined}>
          <input className="input" type="time" value={s.end} onChange={(e) => setS({ ...s, end: e.target.value })} />
        </Field>
        <Field label="Title (optional)" className="wide"><input className="input" value={s.title} placeholder={s.kind === 'study' ? 'e.g. Laplace transform — concepts' : 'e.g. College'} onChange={(e) => setS({ ...s, title: e.target.value })} /></Field>
        {s.kind === 'study' && <>
          <TopicPicker idx={v.idx} value={sel} onChange={setSel} />
          <Field label="Question target"><NumInput value={s.questionTarget} allowEmpty onChange={(n) => setS({ ...s, questionTarget: n })} placeholder="Optional" /></Field>
        </>}
        <Field label="Notes" className="wide"><textarea className="textarea" value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></Field>
      </div>
      {clash.length > 0 && <Alert tone="warn">This overlaps with {clash.map((c) => `${c.title || KIND_LABEL[c.kind]} (${c.start}–${c.end})`).join(', ')}. You can still save it.</Alert>}
      {session && s.kind === 'study' && (
        <div className="card tint stack">
          <strong>How did it go?</strong>
          <Seg value={s.status === 'missed' || s.status === 'moved' ? 'planned' : s.status} label="Session status" onChange={(st) => setS({ ...s, status: st })}
            options={[{ value: 'planned', label: 'Not done yet' }, { value: 'partial', label: 'Partly done' }, { value: 'done', label: 'Completed' }]} />
          {(s.status === 'done' || s.status === 'partial') && (
            <Field label="Actual time spent (minutes)" hint="This goes into your study log."><NumInput value={actual} onChange={setActual} max={1440} /></Field>
          )}
        </div>
      )}
    </Modal>
  );
}

// ───────── Question log ─────────
export function blankQLog(cycleId: string, date: string): QuestionLog {
  return { id: newId('ql'), cycleId, date, subjectId: '', chapterId: null, topicId: null, source: '', pyqYear: null, type: 'mixed', difficulty: 'moderate', attempted: 0, correct: 0, incorrect: 0, unattempted: 0, timeMin: 0, notes: '', createdAt: new Date().toISOString() };
}
function QuestionLogForm({ log, preset, onClose }: { log?: QuestionLog; preset?: Partial<QuestionLog>; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [l, setL] = useState<QuestionLog>(() => log ?? { ...blankQLog(v.cycle.id, ui.today), ...preset });
  const [sel, setSel] = useSel(l.topicId ?? l.chapterId ?? (l.subjectId || null), l.subjectId || null);
  const errs: string[] = [];
  if (!sel.subjectId) errs.push('Choose a subject.');
  if (l.correct + l.incorrect > l.attempted) errs.push('Correct + incorrect can’t be more than attempted.');
  if (l.attempted <= 0) errs.push('Enter how many questions you attempted.');
  if (l.type === 'pyq' && !l.pyqYear) errs.push('Enter the PYQ year.');
  if (!isValidISO(l.date)) errs.push('Enter a valid date.');
  const save = (again: boolean) => {
    if (errs.length) return;
    A.saveQuestionLog({ ...l, subjectId: sel.subjectId!, chapterId: sel.chapterId, topicId: sel.topicId });
    ui.toast(log ? 'Practice record updated' : `Saved ${l.attempted} questions`);
    if (again) setL({ ...blankQLog(v.cycle.id, l.date), type: l.type, source: l.source, difficulty: l.difficulty, pyqYear: l.pyqYear });
    else onClose();
  };
  const acc = l.correct + l.incorrect ? l.correct / (l.correct + l.incorrect) : null;
  return (
    <Modal open onClose={onClose} title={log ? 'Edit practice record' : 'Log questions'} wide
      footer={<>
        {log && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this record?', danger: true, confirmLabel: 'Delete' })) { A.deleteQuestionLog(l.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        {!log && <button className="btn" disabled={!!errs.length} onClick={() => save(true)}>Save and add another</button>}
        <button className="btn primary" disabled={!!errs.length} onClick={() => save(false)}>Save</button>
      </>}>
      <div className="form-grid">
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject />
        <Field label="Date"><input className="input" type="date" value={l.date} onChange={(e) => setL({ ...l, date: e.target.value })} /></Field>
        <Field label="Question type">
          <select className="select" value={l.type} onChange={(e) => setL({ ...l, type: e.target.value as QType })}>
            {Object.entries(QTYPE_LABEL).map(([k, lb]) => <option key={k} value={k}>{lb}</option>)}
          </select>
        </Field>
        <Field label={l.type === 'pyq' ? 'PYQ year' : 'PYQ year (if any)'}><NumInput value={l.pyqYear} allowEmpty min={1990} max={2100} onChange={(n) => setL({ ...l, pyqYear: n })} placeholder="e.g. 2024" /></Field>
        <Field label="Difficulty">
          <select className="select" value={l.difficulty} onChange={(e) => setL({ ...l, difficulty: e.target.value as QuestionLog['difficulty'] })}>
            <option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option>
          </select>
        </Field>
        <Field label="Source" hint="Book, coaching sheet, website…"><input className="input" value={l.source} onChange={(e) => setL({ ...l, source: e.target.value })} /></Field>
        <Field label="Attempted"><NumInput aria-label="Attempted" value={l.attempted} onChange={(n) => setL({ ...l, attempted: n ?? 0 })} /></Field>
        <Field label="Correct"><NumInput aria-label="Correct" value={l.correct} onChange={(n) => setL({ ...l, correct: n ?? 0 })} /></Field>
        <Field label="Incorrect"><NumInput aria-label="Incorrect" value={l.incorrect} onChange={(n) => setL({ ...l, incorrect: n ?? 0 })} /></Field>
        <Field label="Unattempted / skipped"><NumInput value={l.unattempted} onChange={(n) => setL({ ...l, unattempted: n ?? 0 })} /></Field>
        <Field label="Time taken (minutes)"><NumInput value={l.timeMin} onChange={(n) => setL({ ...l, timeMin: n ?? 0 })} /></Field>
        <Field label="Accuracy"><div className="input" aria-live="polite">{pctText(acc)}</div></Field>
        <Field label="Notes" className="wide"><input className="input" value={l.notes} onChange={(e) => setL({ ...l, notes: e.target.value })} /></Field>
      </div>
      {errs.length > 0 && l.attempted > 0 && <Alert tone="warn">{errs.join(' ')}</Alert>}
    </Modal>
  );
}

// ───────── Error notebook ─────────
export function blankError(cycleId: string, date: string): ErrorEntry {
  return { id: newId('er'), cycleId, date, subjectId: '', topicId: null, reference: '', mistakeType: 'conceptual', whatWrong: '', explanation: '', solution: '', formula: '', status: 'unresolved', attemptId: null, updatedAt: '' };
}
function ErrorForm({ entry, preset, onClose }: { entry?: ErrorEntry; preset?: Partial<ErrorEntry>; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [e, setE] = useState<ErrorEntry>(() => entry ?? { ...blankError(v.cycle.id, ui.today), ...preset });
  const [sel, setSel] = useSel(e.topicId ?? (e.subjectId || null), e.subjectId || null);
  const ok = !!sel.subjectId && !!e.whatWrong.trim();
  return (
    <Modal open onClose={onClose} title={entry ? 'Edit mistake' : 'Add a mistake'} wide
      footer={<>
        {entry && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this mistake?', danger: true, confirmLabel: 'Delete' })) { A.deleteError(e.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveError({ ...e, subjectId: sel.subjectId!, topicId: sel.topicId ?? sel.chapterId }); ui.toast('Mistake saved'); onClose(); }}>Save mistake</button>
      </>}>
      <div className="form-grid">
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject />
        <Field label="Date"><input className="input" type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
        <Field label="Type of mistake">
          <select className="select" value={e.mistakeType} onChange={(x) => setE({ ...e, mistakeType: x.target.value as ErrorEntry['mistakeType'] })}>
            {MISTAKE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select className="select" value={e.status} onChange={(x) => setE({ ...e, status: x.target.value as ErrorEntry['status'] })}>
            <option value="unresolved">Unresolved</option><option value="revising">Revising</option><option value="resolved">Resolved</option>
          </select>
        </Field>
        <Field label="Question or reference" className="wide" hint="e.g. GATE 2023 Q.34, or the question text"><input className="input" value={e.reference} onChange={(x) => setE({ ...e, reference: x.target.value })} /></Field>
        <Field label="What went wrong?" className="wide"><textarea className="textarea" value={e.whatWrong} onChange={(x) => setE({ ...e, whatWrong: x.target.value })} /></Field>
        <Field label="Correct explanation" className="wide"><textarea className="textarea" value={e.explanation} onChange={(x) => setE({ ...e, explanation: x.target.value })} /></Field>
        <Field label="Correct solution" className="wide" hint="You can write maths as $...$"><textarea className="textarea" value={e.solution} onChange={(x) => setE({ ...e, solution: x.target.value })} /></Field>
        <Field label="Formula (LaTeX, optional)" className="wide"><input className="input" value={e.formula} placeholder="e.g. V_{th} = \frac{kT}{q}" onChange={(x) => setE({ ...e, formula: x.target.value })} /></Field>
      </div>
      {e.formula && <MathBlock tex={e.formula} />}
    </Modal>
  );
}

// ───────── Formula ─────────
export function blankFormula(): Formula {
  return { id: newId('fo'), subjectId: '', topicId: null, title: '', latex: '', derivation: '', explanation: '', example: '', important: false, updatedAt: '' };
}
function FormulaForm({ formula, preset, onClose }: { formula?: Formula; preset?: Partial<Formula>; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [f, setF] = useState<Formula>(() => formula ?? { ...blankFormula(), ...preset });
  const [sel, setSel] = useSel(f.topicId ?? (f.subjectId || null), f.subjectId || null);
  const ok = !!sel.subjectId && !!f.title.trim() && !!f.latex.trim();
  return (
    <Modal open onClose={onClose} title={formula ? 'Edit formula' : 'Add a formula'} wide
      footer={<>
        {formula && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this formula?', danger: true, confirmLabel: 'Delete' })) { A.deleteFormula(f.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveFormula({ ...f, subjectId: sel.subjectId!, topicId: sel.topicId ?? sel.chapterId }); ui.toast('Formula saved'); onClose(); }}>Save formula</button>
      </>}>
      <div className="form-grid">
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject />
        <Field label="Name" className="wide"><input className="input" value={f.title} placeholder="e.g. Thermal voltage" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Formula (LaTeX)" className="wide" hint="Write it like \frac{a}{b}, x^2, \sqrt{x}, \int_0^T, \omega"><textarea className="textarea" style={{ minHeight: 60, fontFamily: 'ui-monospace, Menlo, monospace' }} value={f.latex} onChange={(e) => setF({ ...f, latex: e.target.value })} /></Field>
      </div>
      <div className="card tint" aria-label="Preview">{f.latex.trim() ? <MathBlock tex={f.latex} /> : <span className="muted small">The rendered formula appears here.</span>}</div>
      <div className="form-grid">
        <Field label="Derivation" className="wide"><textarea className="textarea" value={f.derivation} onChange={(e) => setF({ ...f, derivation: e.target.value })} /></Field>
        <Field label="Explanation / when to use" className="wide"><textarea className="textarea" value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} /></Field>
        <Field label="Example" className="wide"><textarea className="textarea" value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} /></Field>
      </div>
      <Check checked={f.important} onChange={(important) => setF({ ...f, important })}>Mark as important</Check>
    </Modal>
  );
}

// ───────── Note ─────────
function NoteForm({ note, preset, onClose }: { note?: Note; preset?: Partial<Note>; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [n, setN] = useState<Note>(() => note ?? { id: newId('no'), title: '', subjectId: null, topicId: null, body: '', points: '', date: ui.today, tags: [], updatedAt: '', ...preset });
  const [sel, setSel] = useSel(n.topicId ?? n.subjectId, n.subjectId);
  const [tags, setTags] = useState(n.tags.join(', '));
  const ok = !!n.title.trim();
  return (
    <Modal open onClose={onClose} title={note ? 'Edit note' : 'New note'} wide
      footer={<>
        {note && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this note?', danger: true, confirmLabel: 'Delete' })) { A.deleteNote(n.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveNote({ ...n, subjectId: sel.subjectId, topicId: sel.topicId ?? sel.chapterId, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) }); ui.toast('Note saved'); onClose(); }}>Save note</button>
      </>}>
      <div className="form-grid">
        <Field label="Title" className="wide"><input className="input" value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} /></Field>
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} />
        <Field label="Date"><input className="input" type="date" value={n.date} onChange={(e) => setN({ ...n, date: e.target.value })} /></Field>
        <Field label="Notes" className="wide" hint="Maths between $...$ is rendered."><textarea className="textarea" style={{ minHeight: 160 }} value={n.body} onChange={(e) => setN({ ...n, body: e.target.value })} /></Field>
        <Field label="Important points" className="wide" hint="One per line"><textarea className="textarea" value={n.points} onChange={(e) => setN({ ...n, points: e.target.value })} /></Field>
        <Field label="Tags" className="wide" hint="Separate with commas"><input className="input" value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

// ───────── Topic update ─────────
export function TopicEditor({ topicId, onDone }: { topicId: string; onDone?: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const node = v.idx.byId.get(topicId);
  const p = v.prog[topicId] ?? blankProgress();
  const [d, setD] = useState(p);
  useEffect(() => setD(v.prog[topicId] ?? blankProgress()), [topicId]); // eslint-disable-line react-hooks/exhaustive-deps
  const stats = topicStats(v, ui.today).get(topicId);
  const revs = v.revisions.filter((r) => r.topicId === topicId).sort((a, b) => a.number - b.number);
  if (!node) return null;
  const calc = node.level === 'topic' ? topicCalc(v.idx, v.prog, topicId, v.cycle.completedFrom) : null;
  const save = () => {
    A.setTopicProgress(topicId, { ...d }, ui.today);
    ui.toast('Topic updated');
    onDone?.();
  };
  return (
    <div className="stack loose">
      <div className="small muted">{ancestors(v.idx, topicId).slice(0, -1).map((n) => n.name).join(' › ')}</div>
      <div className="form-grid">
        <Field label="Status" className="wide">
          <select className="select" aria-label="Status" value={d.status} onChange={(e) => setD({ ...d, status: Number(e.target.value) })}>
            {STATUSES.map((s, i) => <option key={s} value={i}>{i + 1}. {s}</option>)}
          </select>
        </Field>
        <Field group label="Confidence"><Stars value={d.confidence} onChange={(c) => setD({ ...d, confidence: c })} /></Field>
        <Field label="Difficulty">
          <select className="select" value={d.difficulty ?? ''} onChange={(e) => setD({ ...d, difficulty: (e.target.value || null) as typeof d.difficulty })}>
            <option value="">Not set</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option>
          </select>
        </Field>
        <Field label="Start date"><input className="input" type="date" value={d.startDate ?? ''} onChange={(e) => setD({ ...d, startDate: e.target.value || null })} /></Field>
        <Field label="Target date"><input className="input" type="date" value={d.targetDate ?? ''} onChange={(e) => setD({ ...d, targetDate: e.target.value || null })} /></Field>
        <Field label="Completion date" hint="Filled in automatically"><input className="input" type="date" value={d.completionDate ?? ''} onChange={(e) => setD({ ...d, completionDate: e.target.value || null })} /></Field>
        <Field label="PYQs to solve" hint="Your own goal for this topic"><NumInput value={d.pyqTarget} allowEmpty onChange={(n) => setD({ ...d, pyqTarget: n })} /></Field>
        <Field label="Extra time (minutes)" hint="Time not recorded with the timer"><NumInput value={d.extraMinutes} onChange={(n) => setD({ ...d, extraMinutes: n ?? 0 })} /></Field>
        <Field label="Notes" className="wide"><textarea className="textarea" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
      </div>
      <div className="g-stats grid">
        <div className="stat"><div className="stat-label">Time spent</div><div className="stat-value">{fmtMinutes(stats?.timeMin ?? d.extraMinutes)}</div></div>
        <div className="stat"><div className="stat-label">Questions</div><div className="stat-value">{stats?.attempted ?? 0}</div><div className="stat-sub">{stats?.correct ?? 0} right · {stats?.incorrect ?? 0} wrong</div></div>
        <div className="stat"><div className="stat-label">Accuracy</div><div className="stat-value">{pctText(stats ? accuracyOf(stats) : null)}</div></div>
        <div className="stat"><div className="stat-label">PYQs</div><div className="stat-value">{stats?.pyqs ?? 0}{d.pyqTarget ? `/${d.pyqTarget}` : ''}</div></div>
      </div>
      {calc && <div className="small muted">Topic progress (including subtopics): <strong>{Math.round(calc.value * 100)}%</strong> · {calc.state.replace('-', ' ')}</div>}
      {revs.length > 0 && <div className="small"><strong>Revision history:</strong> {revs.map((r) => `R${r.number} ${r.status === 'done' ? `done ${r.doneDate}` : `due ${r.dueDate}`}`).join(' · ')}</div>}
      <div className="row end"><button className="btn primary" onClick={save} data-testid="topic-save">Save topic</button></div>
    </div>
  );
}
function TopicModal({ topicId, onClose }: { topicId?: string; onClose: () => void }) {
  const v = useCycle();
  const [sel, setSel] = useSel(topicId);
  const id = sel.topicId;
  return (
    <Modal open onClose={onClose} title={id ? nodeName(v.idx, id) : 'Update a topic'} wide>
      {!topicId && <div className="form-grid"><TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject /></div>}
      {id ? <TopicEditor key={id} topicId={id} onDone={onClose} /> : <div className="muted small">Pick a subject, chapter and topic.</div>}
    </Modal>
  );
}

// ───────── External mock ─────────
function ExternalForm({ mock, onClose }: { mock?: ExternalMock; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [m, setM] = useState<ExternalMock>(() => mock ?? { id: newId('ex'), cycleId: v.cycle.id, date: ui.today, name: '', provider: '', testType: 'full', score: 0, maxScore: 100, correct: 0, incorrect: 0, unattempted: 0, timeMin: 180, rank: '', sectionScores: { ga: null, em: null, core: null }, notes: '' });
  const ok = !!m.name.trim() && m.maxScore > 0 && m.score <= m.maxScore && isValidISO(m.date);
  return (
    <Modal open onClose={onClose} title={mock ? 'Edit mock result' : 'Record a mock result'} wide
      footer={<>
        {mock && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this result?', danger: true, confirmLabel: 'Delete' })) { A.deleteExternal(m.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveExternal(m); ui.toast('Mock result saved'); onClose(); }}>Save result</button>
      </>}>
      <p className="small muted">For tests you took somewhere else (coaching, test series). Enter your real numbers.</p>
      <div className="form-grid">
        <Field label="Test name" className="wide"><input className="input" value={m.name} placeholder="e.g. Full Mock 3" onChange={(e) => setM({ ...m, name: e.target.value })} /></Field>
        <Field label="Provider"><input className="input" value={m.provider} onChange={(e) => setM({ ...m, provider: e.target.value })} /></Field>
        <Field label="Date"><input className="input" type="date" value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} /></Field>
        <Field label="Test type">
          <select className="select" value={m.testType} onChange={(e) => setM({ ...m, testType: e.target.value as TestType })}>
            {Object.entries(TEST_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Your score"><NumInput aria-label="Your score" value={m.score} min={-100} step={0.01} onChange={(n) => setM({ ...m, score: n ?? 0 })} /></Field>
        <Field label="Out of"><NumInput value={m.maxScore} onChange={(n) => setM({ ...m, maxScore: n ?? 0 })} /></Field>
        <Field label="Correct"><NumInput value={m.correct} onChange={(n) => setM({ ...m, correct: n ?? 0 })} /></Field>
        <Field label="Incorrect"><NumInput value={m.incorrect} onChange={(n) => setM({ ...m, incorrect: n ?? 0 })} /></Field>
        <Field label="Unattempted"><NumInput value={m.unattempted} onChange={(n) => setM({ ...m, unattempted: n ?? 0 })} /></Field>
        <Field label="Time taken (minutes)"><NumInput value={m.timeMin} onChange={(n) => setM({ ...m, timeMin: n ?? 0 })} /></Field>
        <Field label="Rank / percentile"><input className="input" value={m.rank} onChange={(e) => setM({ ...m, rank: e.target.value })} /></Field>
        <Field label="General Aptitude marks"><NumInput allowEmpty step={0.01} min={-50} value={m.sectionScores.ga} onChange={(n) => setM({ ...m, sectionScores: { ...m.sectionScores, ga: n } })} /></Field>
        <Field label="Engineering Maths marks"><NumInput allowEmpty step={0.01} min={-50} value={m.sectionScores.em} onChange={(n) => setM({ ...m, sectionScores: { ...m.sectionScores, em: n } })} /></Field>
        <Field label="Core subject marks"><NumInput allowEmpty step={0.01} min={-50} value={m.sectionScores.core} onChange={(n) => setM({ ...m, sectionScores: { ...m.sectionScores, core: n } })} /></Field>
        <Field label="Notes" className="wide"><textarea className="textarea" value={m.notes} onChange={(e) => setM({ ...m, notes: e.target.value })} /></Field>
      </div>
      {m.score > m.maxScore && <Alert tone="warn">Score can’t be more than the maximum.</Alert>}
    </Modal>
  );
}

// ───────── Focus timer ─────────
function TimerModal({ subjectId, topicId, sessionId, onClose }: { subjectId?: string | null; topicId?: string | null; sessionId?: string | null; onClose: () => void }) {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const tm = d.timer;
  const now = useNow(1000, !!tm);
  const [sel, setSel] = useSel(topicId ?? subjectId ?? null, subjectId ?? null);
  const [pomo, setPomo] = useState(false);
  const [work, setWork] = useState<number | null>(25);
  const [brk, setBrk] = useState<number | null>(5);
  const [saving, setSaving] = useState<StudyLog | null>(null);
  if (saving) return <StudyLogForm log={saving} isNew onClose={onClose} />;
  if (!tm) {
    return (
      <Modal open onClose={onClose} title="Start focus timer"
        footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => { A.startTimer({ subjectId: sel.subjectId, topicId: sel.topicId ?? sel.chapterId, sessionId, pomodoro: pomo ? { work: work || 25, brk: brk || 5 } : null }); ui.toast('Timer started'); }}><Icon name="play" size={14} />Start</button></>}>
        <div className="form-grid"><TopicPicker idx={v.idx} value={sel} onChange={setSel} /></div>
        <Check checked={pomo} onChange={setPomo}>Use Pomodoro rounds (optional)</Check>
        {pomo && <div className="form-grid"><Field label="Focus minutes"><NumInput value={work} onChange={setWork} min={5} max={180} /></Field><Field label="Break minutes"><NumInput value={brk} onChange={setBrk} min={1} max={60} /></Field></div>}
        <p className="small muted">The timer keeps running if you refresh or close the tab. Paused time is not counted.</p>
      </Modal>
    );
  }
  const elapsed = A.timerElapsedMs(tm, now);
  let phase: string | null = null;
  if (tm.pomodoro) {
    const cycleMs = (tm.pomodoro.work + tm.pomodoro.brk) * 60000;
    const pos = elapsed % cycleMs;
    const inWork = pos < tm.pomodoro.work * 60000;
    const left = inWork ? tm.pomodoro.work * 60000 - pos : cycleMs - pos;
    phase = `${inWork ? 'Focus' : 'Break'} · ${fmtClock(left / 1000)} left · round ${Math.floor(elapsed / cycleMs) + 1}`;
  }
  const focusedMs = tm.pomodoro ? pomodoroFocusMs(elapsed, tm.pomodoro.work, tm.pomodoro.brk) : elapsed;
  const stop = () => {
    const minutes = Math.max(1, Math.round(focusedMs / 60000));
    const log: StudyLog = { ...A.blankLog(ui.today), start: new Date(tm.startedAt).toISOString(), minutes, subjectId: tm.subjectId, topicId: tm.topicId, source: 'timer', sessionId: tm.sessionId, studied: tm.topicId ? nodeName(v.idx, tm.topicId) : tm.subjectId ? nodeName(v.idx, tm.subjectId) : '' };
    // save straight away so nothing is lost, then let the student add details
    A.saveStudyLog(log);
    A.discardTimer();
    setSaving(log);
  };
  return (
    <Modal open onClose={onClose} title="Focus timer"
      footer={<>
        <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Discard this timer?', body: 'The time will not be saved.', danger: true, confirmLabel: 'Discard' })) { A.discardTimer(); onClose(); } }}>Discard</button>
        <span className="grow" />
        {tm.pausedAt ? <button className="btn accent" onClick={() => A.resumeTimer()}><Icon name="play" size={14} />Resume</button> : <button className="btn" onClick={() => A.pauseTimer()}><Icon name="pause" size={14} />Pause</button>}
        <button className="btn primary" onClick={stop}><Icon name="stop" size={14} />Stop and save</button>
      </>}>
      <div className="big-clock" aria-live="off" data-testid="timer-clock">{fmtClock(focusedMs / 1000)}</div>
      <div className="row wrap" style={{ justifyContent: 'center' }}>
        {tm.pausedAt && <Badge tone="orange">Paused</Badge>}
        {phase && <Badge tone="violet">{phase}</Badge>}
        <span className="small muted">{tm.topicId ? nodeName(v.idx, tm.topicId) : tm.subjectId ? nodeName(v.idx, tm.subjectId) : 'No subject chosen'}</span>
      </div>
    </Modal>
  );
}
/** Only focus phases count toward study time in Pomodoro mode. */
export function pomodoroFocusMs(elapsed: number, work: number, brk: number): number {
  const c = (work + brk) * 60000;
  const full = Math.floor(elapsed / c);
  return full * work * 60000 + Math.min(elapsed % c, work * 60000);
}

export function TimerDock() {
  const d = useData();
  const ui = useUI();
  const now = useNow(1000, !!d.timer);
  const tm = d.timer;
  if (!tm || ui.modal?.kind === 'timer') return null;
  const ms = tm.pomodoro ? pomodoroFocusMs(A.timerElapsedMs(tm, now), tm.pomodoro.work, tm.pomodoro.brk) : A.timerElapsedMs(tm, now);
  return (
    <button className="dock" onClick={() => ui.open({ kind: 'timer' })} aria-label="Open focus timer">
      <Icon name="timer" /> <span className="clock">{fmtClock(ms / 1000)}</span>
      <span className="small">{tm.pausedAt ? 'Paused' : 'Studying'}</span>
    </button>
  );
}

// ───────── Study log ─────────
function StudyLogForm({ log, preset, isNew, onClose }: { log?: StudyLog; preset?: Partial<StudyLog>; isNew?: boolean; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [l, setL] = useState<StudyLog>(() => log ?? { ...A.blankLog(ui.today), ...preset });
  const [sel, setSel] = useSel(l.topicId ?? l.subjectId, l.subjectId);
  const ok = l.minutes > 0 && isValidISO(l.date);
  return (
    <Modal open onClose={onClose} title={isNew && l.source === 'timer' ? `Saved ${fmtMinutes(l.minutes)} of study` : log ? 'Edit study log' : 'Add study time'} wide
      footer={<>
        {log && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this study log?', danger: true, confirmLabel: 'Delete' })) { A.deleteStudyLog(l.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>{isNew ? 'Done' : 'Cancel'}</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveStudyLog({ ...l, subjectId: sel.subjectId, topicId: sel.topicId ?? sel.chapterId }); ui.toast('Study log saved'); onClose(); }}>{isNew ? 'Save details' : 'Save'}</button>
      </>}>
      {isNew && <Alert tone="good">Your time is saved. Add a quick note about the session if you like.</Alert>}
      <div className="form-grid">
        <Field label="Date"><input className="input" type="date" value={l.date} onChange={(e) => setL({ ...l, date: e.target.value })} /></Field>
        <Field label="Minutes studied"><NumInput aria-label="Minutes studied" value={l.minutes} onChange={(n) => setL({ ...l, minutes: n ?? 0 })} max={1440} /></Field>
        <Field label="Questions solved"><NumInput value={l.questions} onChange={(n) => setL({ ...l, questions: n ?? 0 })} /></Field>
        <TopicPicker idx={v.idx} value={sel} onChange={setSel} />
        <Field label="What I studied" className="wide"><input className="input" value={l.studied} onChange={(e) => setL({ ...l, studied: e.target.value })} /></Field>
        <Field label="What I completed"><textarea className="textarea" value={l.completed} onChange={(e) => setL({ ...l, completed: e.target.value })} /></Field>
        <Field label="What I could not complete"><textarea className="textarea" value={l.notCompleted} onChange={(e) => setL({ ...l, notCompleted: e.target.value })} /></Field>
        <Field label="Problems faced"><textarea className="textarea" value={l.problems} onChange={(e) => setL({ ...l, problems: e.target.value })} /></Field>
        <Field label="What I should study next"><textarea className="textarea" value={l.next} onChange={(e) => setL({ ...l, next: e.target.value })} /></Field>
      </div>
      {l.questions > 0 && <p className="tiny muted">Tip: log the questions in Practice too, so they count toward accuracy and targets.</p>}
    </Modal>
  );
}

export function ModalHost() {
  const ui = useUI();
  const m: GlobalModal | null = ui.modal;
  const close = ui.close;
  const key = useMemo(() => Math.random(), [m]); // fresh form state for each open
  if (!m) return null;
  switch (m.kind) {
    case 'session': return <SessionForm key={key} session={m.session} date={m.date} onClose={close} />;
    case 'log': return <QuestionLogForm key={key} log={m.log} preset={m.preset} onClose={close} />;
    case 'error': return <ErrorForm key={key} entry={m.entry} preset={m.preset} onClose={close} />;
    case 'formula': return <FormulaForm key={key} formula={m.formula} preset={m.preset} onClose={close} />;
    case 'note': return <NoteForm key={key} note={m.note} preset={m.preset} onClose={close} />;
    case 'topic': return <TopicModal key={key} topicId={m.topicId} onClose={close} />;
    case 'external': return <ExternalForm key={key} mock={m.mock} onClose={close} />;
    case 'timer': return <TimerModal key={key} subjectId={m.subjectId} topicId={m.topicId} sessionId={m.sessionId} onClose={close} />;
    case 'studylog': return <StudyLogForm key={key} log={m.log} preset={m.preset} onClose={close} />;
  }
}

export { MathText };
