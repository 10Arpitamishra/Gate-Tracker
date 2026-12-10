import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/icons';
import { Alert, Badge, Bar, Card, Check, Field, Modal, NumInput, PageHead, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { diffDays, fmtDate, isValidISO } from '../lib/dates';
import { PAPERS } from '../lib/defaults';
import { nodeSummary } from '../lib/syllabus';
import { cycleView, examDate } from '../lib/view';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

export default function Cycles() {
  const d = useData();
  const active = useCycle();
  const ui = useUI();
  const [form, setForm] = useState(false);
  return (
    <div className="page">
      <PageHead title="Exam Cycles" sub="Prepare for more than one exam year. Each cycle keeps its own dates, syllabus progress, timetable, targets, mocks, revisions and analytics. Notes, formulas and the question bank are shared."
        actions={<button className="btn primary" onClick={() => setForm(true)}><Icon name="plus" size={16} />New cycle</button>} />
      <div className="grid g2">
        {d.cycles.map((c) => {
          const v = cycleView(d, c.id)!;
          const s = nodeSummary(v.idx, v.prog, null, c.completedFrom);
          const ex = examDate(c);
          const isActive = c.id === active.cycle.id;
          return (
            <Card key={c.id} className={isActive ? 'orange' : ''} testId={`cycle-${c.year}`}
              title={<span className="row wrap" style={{ gap: 8 }}>{c.name}{isActive && <Badge tone="sun">Active</Badge>}{c.archived && <Badge>Archived</Badge>}</span>}
              sub={`${c.paperName} · ${c.hoursPerDay}h a day · ${c.planningMode} planning`}>
              <div className="stack">
                <div className="row between small"><span>{ex ? `${c.officialDate ? 'Exam' : 'Target'}: ${fmtDate(ex)}` : 'No exam date'}</span><span>{ex ? (diffDays(ui.today, ex) >= 0 ? `${diffDays(ui.today, ex)} days to go` : 'Exam date passed') : ''}</span></div>
                <div className="row between small"><span>Syllabus completed</span><strong>{pctText(s.completion)}</strong></div>
                <Bar value={s.completion} label={`${c.name} syllabus`} />
                <div className="small muted">{v.logs.reduce((a, l) => a + l.attempted, 0)} questions · {v.attempts.filter((a) => a.result).length + v.external.length} mocks · {v.revisions.filter((r) => r.status === 'done').length} revisions · {Math.round(v.studyLogs.reduce((a, l) => a + l.minutes, 0) / 60)}h studied</div>
                <div className="row wrap">
                  {!isActive && <button className="btn sm primary" onClick={() => { A.setActiveCycle(c.id); ui.toast(`Switched to ${c.name}`); }}>Switch to this cycle</button>}
                  {isActive && <Link to="/settings" className="btn sm">Edit settings</Link>}
                  <button className="btn sm ghost" disabled={isActive && d.cycles.filter((x) => !x.archived).length < 2 && !c.archived} onClick={async () => {
                    if (!c.archived && !(await ui.confirm({ title: `Archive ${c.name}?`, body: 'It’s kept with all its records. You can switch to it or unarchive it any time.', confirmLabel: 'Archive' }))) return;
                    A.archiveCycle(c.id, !c.archived); ui.toast(c.archived ? 'Unarchived' : 'Archived');
                  }}>{c.archived ? 'Unarchive' : 'Archive'}</button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      {form && <NewCycle onClose={() => setForm(false)} />}
    </div>
  );
}

function NewCycle({ onClose }: { onClose: () => void }) {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const [year, setYear] = useState<number | null>(v.cycle.year + 1);
  const [paper, setPaper] = useState(v.cycle.paper);
  const [date, setDate] = useState('');
  const [hours, setHours] = useState<number | null>(v.cycle.hoursPerDay);
  const [name, setName] = useState('');
  const [copyFrom, setCopyFrom] = useState<string>(v.cycle.id);
  const [carry, setCarry] = useState(true);
  const [keep, setKeep] = useState(true);
  const [tt, setTt] = useState(true);
  const [tg, setTg] = useState(true);
  const [outline, setOutline] = useState('');
  const src = d.cycles.find((c) => c.id === copyFrom);
  const samePaper = src?.paper === paper;
  const ok = !!year && year >= 2000 && year <= 2100 && (!date || isValidISO(date)) && !!hours && hours > 0;
  const create = () => {
    if (!ok) return;
    A.createCycle({ year, paper, targetDate: date || null, hoursPerDay: hours, name, planningPreference: v.cycle.planningPreference }, { copyFrom: copyFrom || null, carryUnfinished: samePaper && carry, keepCompleted: samePaper && keep, copyTimetable: !!copyFrom && tt, copyTargets: !!copyFrom && tg, syllabusText: !samePaper && paper !== 'EC' ? outline : undefined });
    ui.toast(`Created GATE ${year} ${paper}`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="New exam cycle" wide footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok} onClick={create} data-testid="create-cycle">Create and switch</button></>}>
      <div className="form-grid">
        <Field label="Exam year"><NumInput aria-label="Exam year" value={year} min={2000} max={2100} onChange={setYear} /></Field>
        <Field label="Paper"><select className="select" value={paper} onChange={(e) => setPaper(e.target.value)}>{PAPERS.map((p) => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}</select></Field>
        <Field label="Target exam date"><input className="input" type="date" aria-label="New cycle target date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Study hours per day"><NumInput value={hours} step={0.5} max={24} onChange={setHours} /></Field>
        <Field label="Name (optional)" className="wide"><input className="input" value={name} placeholder={`GATE ${year ?? ''} ${paper}`} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Start from" className="wide">
          <select className="select" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
            <option value="">A fresh start</option>
            {d.cycles.map((c) => <option key={c.id} value={c.id}>Continue from {c.name}</option>)}
          </select>
        </Field>
      </div>
      {copyFrom && samePaper && (
        <div className="stack tight">
          <Check checked={carry} onChange={setCarry}>Carry unfinished topics forward (they keep their current stage, never marked complete)</Check>
          <Check checked={keep} onChange={setKeep}>Keep completed topics as completed</Check>
        </div>
      )}
      {copyFrom && <div className="stack tight"><Check checked={tt} onChange={setTt}>Copy my weekly timetable</Check><Check checked={tg} onChange={setTg}>Copy my repeating targets</Check></div>}
      {!samePaper && paper !== 'EC' && (
        <Field label={`Syllabus for ${paper} (optional — you can import it later)`} hint="One per line: S Subject, C Chapter, T Topic, - Subtopic. General Aptitude is added if you leave this empty.">
          <textarea className="textarea" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }} value={outline} onChange={(e) => setOutline(e.target.value)} />
        </Field>
      )}
      <Alert tone="info">The old cycle keeps all its records. Mock results, logs and revisions from it are never moved or erased.</Alert>
    </Modal>
  );
}
