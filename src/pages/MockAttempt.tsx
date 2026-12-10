import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MathText } from '../components/MathText';
import { Badge, Card, Empty, Modal } from '../components/ui';
import { useNow, useUI } from '../components/UIContext';
import { fmtClock } from '../lib/dates';
import { isAnswered } from '../lib/scoring';
import { nodeName } from '../lib/syllabus';
import type { AnswerState, MockAttempt as Att } from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

type PalState = 'notvisited' | 'notans' | 'ans' | 'marked' | 'ansmarked';
function palState(a: AnswerState | undefined): PalState {
  if (!a?.visited) return 'notvisited';
  const ans = isAnswered(a);
  if (a.marked) return ans ? 'ansmarked' : 'marked';
  return ans ? 'ans' : 'notans';
}

export default function MockAttempt() {
  const { id } = useParams();
  const d = useData();
  const att = d.attempts.find((a) => a.id === id);
  if (!att) return <div className="page"><Empty title="Test not found"><Link to="/mocks" className="btn sm">Back to Mock Tests</Link></Empty></div>;
  if (att.submittedAt) return <div className="page"><Empty title="This test is already submitted"><Link to={`/mocks/result/${att.id}`} className="btn sm primary">See the analysis</Link></Empty></div>;
  return <Exam att={att} />;
}

function Exam({ att }: { att: Att }) {
  const v = useCycle();
  const ui = useUI();
  const nav = useNavigate();
  const now = useNow(500);
  const left = Math.max(0, att.endsAt - now);
  const q = att.snapshot[att.current];
  const saved = att.answers[q.id];
  const [draft, setDraft] = useState<AnswerState['value']>(saved?.value ?? null);
  const [confirm, setConfirm] = useState(false);
  const shownAt = useRef(Date.now());
  const submitted = useRef(false);

  // per-question time: flush the time spent on the current question
  const flushTime = useCallback(() => {
    const secs = Math.round((Date.now() - shownAt.current) / 1000);
    shownAt.current = Date.now();
    if (secs <= 0) return;
    const qid = att.snapshot[att.current].id;
    A.updateAttempt(att.id, (a) => ({ ...a, answers: { ...a.answers, [qid]: { ...a.answers[qid], timeSec: (a.answers[qid]?.timeSec ?? 0) + secs } } }));
  }, [att.id, att.current, att.snapshot]);

  useEffect(() => { setDraft(att.answers[q.id]?.value ?? null); shownAt.current = Date.now(); }, [q.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(flushTime, 15000); return () => clearInterval(t); }, [flushTime]);
  useEffect(() => {
    const h = () => flushTime();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [flushTime]);

  const submit = useCallback((auto: boolean) => {
    if (submitted.current) return;
    submitted.current = true;
    flushTime();
    A.submitAttempt(att.id, auto);
    ui.toast(auto ? 'Time is up — your test was submitted' : 'Test submitted');
    nav(`/mocks/result/${att.id}`, { replace: true });
  }, [att.id, flushTime, nav, ui]);

  useEffect(() => { if (left <= 0) submit(true); }, [left, submit]);

  const go = (i: number, save: 'save' | 'mark' | 'none') => {
    flushTime();
    const qid = q.id;
    A.updateAttempt(att.id, (a) => {
      const cur = a.answers[qid];
      const answers = { ...a.answers };
      if (save !== 'none') answers[qid] = { ...cur, value: draft, marked: save === 'mark' };
      const target = Math.max(0, Math.min(a.snapshot.length - 1, i));
      const tq = a.snapshot[target].id;
      answers[tq] = { ...answers[tq], visited: true };
      return { ...a, answers, current: target };
    });
  };
  const clear = () => { setDraft(null); A.updateAttempt(att.id, (a) => ({ ...a, answers: { ...a.answers, [q.id]: { ...a.answers[q.id], value: null } } })); };
  const pick = (i: number) => {
    if (q.type === 'MCQ') setDraft([i]);
    else setDraft((prev) => { const cur = Array.isArray(prev) ? prev : []; return cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort(); });
  };
  const states = att.snapshot.map((x) => palState(att.answers[x.id]));
  const count = (s: PalState) => states.filter((x) => x === s).length;
  const unsavedChange = JSON.stringify(draft ?? null) !== JSON.stringify(saved?.value ?? null);
  const neg = q.type === 'MCQ' ? (q.marks === 1 ? att.pattern.mcqPenalty1 : att.pattern.mcqPenalty2) : q.type === 'MSQ' ? att.pattern.msqPenalty : att.pattern.natPenalty;

  return (
    <div className="page" style={{ maxWidth: 1260 }}>
      <div className="row wrap between">
        <div><div className="eyebrow">{att.snapshot.length} questions · {att.snapshot.reduce((a, x) => a + x.marks, 0)} marks</div><h1 style={{ fontSize: '1.4rem' }}>{att.name}</h1></div>
        <div className="row">
          <span className={`exam-timer ${left < 5 * 60000 ? 'low' : ''}`} role="timer" aria-label="Time left" data-testid="exam-timer">{fmtClock(left / 1000)}</span>
          <button className="btn primary" onClick={() => { flushTime(); setConfirm(true); }} data-testid="submit-test">Submit test</button>
        </div>
      </div>
      <div className="exam-shell">
        <Card className="exam-q">
          <div className="row wrap between" style={{ marginBottom: 12 }}>
            <strong>Question {att.current + 1}</strong>
            <span className="row wrap" style={{ gap: 6 }}>
              <Badge tone="dark">{q.type}</Badge>
              <Badge tone="sun">+{q.marks}</Badge>
              <Badge tone={neg ? 'orange' : undefined}>{neg ? `−${Math.round(neg * 100) / 100} if wrong` : 'No negative marks'}</Badge>
              <span className="tiny muted">{nodeName(v.idx, q.subjectId, '')}</span>
            </span>
          </div>
          <div style={{ fontSize: '1.02rem', lineHeight: 1.6 }} data-testid="question-text"><MathText text={q.text} /></div>
          <div className="stack" style={{ marginTop: 16 }}>
            {q.type === 'NAT' ? (
              <label className="field" style={{ maxWidth: 280 }}><span>Your answer (number)</span>
                <input className="input" inputMode="decimal" aria-label="Numerical answer" value={typeof draft === 'string' ? draft : ''} onChange={(e) => /^-?\d*\.?\d*$/.test(e.target.value) && setDraft(e.target.value)} />
              </label>
            ) : (
              <>
                {q.type === 'MSQ' && <span className="small muted">One or more options are correct. Full marks only for exactly the right set.</span>}
                {q.options.map((o, i) => {
                  const on = Array.isArray(draft) && draft.includes(i);
                  return (
                    <button key={i} type="button" role={q.type === 'MCQ' ? 'radio' : 'checkbox'} aria-checked={on} className={`opt ${on ? 'on' : ''}`} onClick={() => pick(i)} data-testid={`option-${i}`}>
                      <span className="opt-key">{'ABCD'[i]}</span><span className="grow"><MathText text={o} /></span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
          {unsavedChange && <p className="small" style={{ color: 'var(--orange-ink)', marginTop: 10 }}>Not saved yet — use “Save & Next”.</p>}
          <div className="row wrap" style={{ marginTop: 18 }}>
            <button className="btn accent" onClick={() => go(att.current + 1, 'save')} data-testid="save-next">Save &amp; Next</button>
            <button className="btn violet" onClick={() => go(att.current + 1, 'mark')}>Mark for review &amp; Next</button>
            <button className="btn" onClick={clear}>Clear response</button>
            <span className="grow" />
            <button className="btn" disabled={att.current === 0} onClick={() => go(att.current - 1, 'none')}>Previous</button>
            <button className="btn" disabled={att.current === att.snapshot.length - 1} onClick={() => go(att.current + 1, 'none')}>Next</button>
          </div>
        </Card>
        <Card title="Questions">
          <div className="palette" role="list">
            {att.snapshot.map((x, i) => (
              <button key={x.id} role="listitem" className={`pal ${states[i]} ${i === att.current ? 'cur' : ''}`} aria-label={`Question ${i + 1}: ${states[i]}`} aria-current={i === att.current} onClick={() => go(i, 'none')}>{i + 1}</button>
            ))}
          </div>
          <div className="stack tight small" style={{ marginTop: 14 }}>
            <span className="row"><span className="pal ans" style={{ width: 22, height: 22 }} /> Answered ({count('ans')})</span>
            <span className="row"><span className="pal notans" style={{ width: 22, height: 22 }} /> Not answered ({count('notans')})</span>
            <span className="row"><span className="pal marked" style={{ width: 22, height: 22 }} /> Marked for review ({count('marked')})</span>
            <span className="row"><span className="pal ansmarked" style={{ width: 22, height: 22 }} /> Answered &amp; marked ({count('ansmarked')}) — counted</span>
            <span className="row"><span className="pal" style={{ width: 22, height: 22 }} /> Not visited ({count('notvisited')})</span>
          </div>
        </Card>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Submit the test?"
        footer={<><button className="btn" onClick={() => setConfirm(false)}>Keep working</button><button className="btn primary" onClick={() => submit(false)} data-testid="confirm-submit">Submit</button></>}>
        <div className="grid g-stats">
          <div className="stat"><div className="stat-label">Answered</div><div className="stat-value">{count('ans') + count('ansmarked')}</div></div>
          <div className="stat"><div className="stat-label">Not answered</div><div className="stat-value">{count('notans') + count('marked')}</div></div>
          <div className="stat"><div className="stat-label">Not visited</div><div className="stat-value">{count('notvisited')}</div></div>
          <div className="stat"><div className="stat-label">Time left</div><div className="stat-value">{fmtClock(left / 1000)}</div></div>
        </div>
        {unsavedChange && <p className="small" style={{ color: 'var(--orange-ink)' }}>Your change to question {att.current + 1} isn’t saved and won’t count.</p>}
        <p className="small muted">You can’t change answers after submitting.</p>
      </Modal>
    </div>
  );
}
