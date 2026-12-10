import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Field, NumInput } from '../components/ui';
import { useUI } from '../components/UIContext';
import { isValidISO } from '../lib/dates';
import { PAPERS, hasBuiltInSyllabus } from '../lib/defaults';
import type { DailyTargetDefaults, Level, PlanningPreference, Strategy } from '../lib/types';
import { applyOnboarding, updateProfile } from '../store/actions';

const LEVELS: { value: Level; label: string; sub: string }[] = [
  { value: 'beginner', label: 'Beginner', sub: 'Starting most subjects from the basics' },
  { value: 'intermediate', label: 'Intermediate', sub: 'Know the basics, need practice' },
  { value: 'advanced', label: 'Advanced', sub: 'Mostly revising and taking tests' },
  { value: 'repeater', label: 'Repeater', sub: 'Taken GATE before' },
];
const PREFS: { value: PlanningPreference; label: string; sub: string }[] = [
  { value: 'custom', label: 'I want to create my own timetable', sub: 'Nothing is planned for you' },
  { value: 'suggest', label: 'Suggest a timetable for me', sub: 'Empty days get a suggested plan' },
  { value: 'suggest-edit', label: 'Suggest a timetable that I can edit', sub: 'Get a suggestion, change it before using it' },
];
const STRATEGIES: { value: Strategy; label: string }[] = [
  { value: 'subject', label: 'Subject-wise preparation' },
  { value: 'topic', label: 'Topic-wise preparation' },
  { value: 'concepts-then-practice', label: 'Concepts followed by practice' },
  { value: 'concepts-with-practice', label: 'Concepts and practice together' },
  { value: 'revision-mocks', label: 'Revision and mock-focused preparation' },
  { value: 'own', label: 'My own strategy' },
];

function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; sub?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="stack" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`choice ${value === o.value ? 'on' : ''}`} onClick={() => onChange(o.value)}>
          <span className="stack tight"><strong>{o.label}</strong>{o.sub && <span className="small muted">{o.sub}</span>}</span>
        </button>
      ))}
    </div>
  );
}

export default function Onboarding() {
  const ui = useUI();
  const nav = useNavigate();
  const thisYear = new Date().getFullYear();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [year, setYear] = useState<number | null>(thisYear + 1);
  const [paper, setPaper] = useState('EC');
  const [date, setDate] = useState('');
  const [level, setLevel] = useState<Level>('beginner');
  const [hours, setHours] = useState<number | null>(4);
  const [pref, setPref] = useState<PlanningPreference>('custom');
  const [strategy, setStrategy] = useState<Strategy>('topic');
  const [note, setNote] = useState('');
  const [t, setT] = useState<DailyTargetDefaults>({ hours: 0, topics: 0, questions: 0, pyqs: 0, revisions: 0, tests: 0 });
  const steps = ['Examination', 'Preparation level', 'Available time', 'Planning', 'Strategy', 'Daily targets'];
  const yearOk = !!year && year >= 2000 && year <= 2100;
  const dateOk = !date || isValidISO(date);
  const canNext = step === 0 ? yearOk && dateOk : step === 2 ? !!hours && hours > 0 && hours <= 24 : true;

  const finish = () => {
    if (!yearOk || !hours) return;
    applyOnboarding({ year, paper, targetDate: date || null, hoursPerDay: hours, level, planningPreference: pref, strategy, strategyNote: note, dailyTargets: { ...t, hours: t.hours || 0 }, name: name.trim() });
    ui.toast('All set. Everything can be changed in Settings.');
    nav('/');
  };
  const skip = () => { updateProfile({ onboardingSeen: true }); nav('/'); };

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <div className="page-head">
        <div><div className="eyebrow">Step {step + 1} of {steps.length} · {steps[step]}</div><h1>Set up your GATE preparation</h1></div>
        <button className="btn ghost sm" onClick={skip}>Skip for now</button>
      </div>
      <div className="steps" aria-hidden="true">{steps.map((s, i) => <span key={s} className={i < step ? 'on' : i === step ? 'cur' : ''} />)}</div>

      <div className="card stack loose">
        {step === 0 && <>
          <Field label="Your name (optional)"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="form-grid">
            <Field label="Examination year"><NumInput aria-label="Examination year" value={year} min={2000} max={2100} onChange={setYear} /></Field>
            <Field label="Engineering paper">
              <select className="select" value={paper} onChange={(e) => setPaper(e.target.value)}>{PAPERS.map((p) => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}</select>
            </Field>
            <Field label="Examination date" hint="Your target date. You can add the official date later." className="wide"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          {paper !== 'EC' && (hasBuiltInSyllabus(paper)
            ? <Alert tone="info">The {paper} syllabus is built in, condensed from the official GATE 2026 syllabus. EC has the most detailed breakdown (with subtopics). You can add your own topics any time.</Alert>
            : <Alert tone="info">There’s no built-in syllabus for this paper. You start with General Aptitude, then add or import your paper’s syllabus in Syllabus or Settings.</Alert>)}
        </>}
        {step === 1 && <Choice value={level} options={LEVELS} onChange={setLevel} />}
        {step === 2 && <>
          <Field label="How many hours can you study each day?" hint="Any number, e.g. 2, 4.5 or 10"><NumInput aria-label="Hours per day" value={hours} step={0.5} min={0.5} max={24} onChange={setHours} /></Field>
          <div className="chip-row">{[2, 3, 4, 6, 8, 10].map((h) => <button key={h} type="button" className={`chip-btn ${hours === h ? 'on' : ''}`} onClick={() => setHours(h)}>{h}h</button>)}</div>
        </>}
        {step === 3 && <Choice value={pref} options={PREFS} onChange={setPref} />}
        {step === 4 && <>
          <Choice value={strategy} options={STRATEGIES} onChange={setStrategy} />
          {strategy === 'own' && <Field label="Describe your strategy (optional)"><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
        </>}
        {step === 5 && <>
          <p className="small muted">Set only what you want. Leave a box at 0 to skip it. You can add weekly and monthly targets later.</p>
          <div className="form-grid">
            <Field label="Study hours"><NumInput value={t.hours} step={0.5} onChange={(n) => setT({ ...t, hours: n ?? 0 })} /></Field>
            <Field label="Topics"><NumInput value={t.topics} onChange={(n) => setT({ ...t, topics: n ?? 0 })} /></Field>
            <Field label="Questions"><NumInput value={t.questions} onChange={(n) => setT({ ...t, questions: n ?? 0 })} /></Field>
            <Field label="PYQs"><NumInput value={t.pyqs} onChange={(n) => setT({ ...t, pyqs: n ?? 0 })} /></Field>
            <Field label="Revisions"><NumInput value={t.revisions} onChange={(n) => setT({ ...t, revisions: n ?? 0 })} /></Field>
            <Field label="Tests"><NumInput value={t.tests} onChange={(n) => setT({ ...t, tests: n ?? 0 })} /></Field>
          </div>
        </>}
        <div className="row between">
          <button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          {step < steps.length - 1
            ? <button className="btn primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
            : <button className="btn primary" onClick={finish}>Finish and go to dashboard</button>}
        </div>
      </div>
      <p className="small muted">If this device already has preparation records, your answers create a new exam cycle and nothing existing is changed.</p>
    </div>
  );
}
