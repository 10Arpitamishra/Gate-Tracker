import { useState } from 'react';
import { descendants, nodeName } from '../lib/syllabus';
import type { Formula, Note } from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';
import { FormulaForm, NoteForm } from './forms';
import { Icon } from './icons';
import { MathBlock, MathText } from './MathText';
import { Badge, Empty, Field } from './ui';


/**
 * Notes and formulas for a subject or one topic. Lives inside the Syllabus (no separate pages).
 * The data is shared by all exam cycles.
 */
export function TopicResources({ subjectId, topicId }: { subjectId: string; topicId?: string | null }) {
  const d = useData();
  const v = useCycle();
  const [q, setQ] = useState('');
  const [noteForm, setNoteForm] = useState<{ note?: Note } | null>(null);
  const [formulaForm, setFormulaForm] = useState<{ formula?: Formula } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const scope = new Set<string>(topicId ? [topicId, ...descendants(v.idx, topicId).map((n) => n.id)] : []);
  const inScope = (sid: string | null, tid: string | null) => (topicId ? !!tid && scope.has(tid) : sid === subjectId);
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const notes = d.notes.filter((n) => inScope(n.subjectId, n.topicId) && match(`${n.title} ${n.body} ${n.points}`)).sort((a, b) => b.date.localeCompare(a.date));
  const formulas = d.formulas.filter((f) => inScope(f.subjectId, f.topicId) && match(`${f.title} ${f.latex} ${f.explanation}`)).sort((a, b) => Number(b.important) - Number(a.important) || a.title.localeCompare(b.title));
  const preset = { subjectId, topicId: topicId ?? null };
  return (
    <div className="stack loose" data-testid="topic-resources">
      <div className="toolbar">
        {(notes.length + formulas.length > 4 || q) && <Field label={<span className="sr-only">Search notes and formulas</span>} className="grow"><input className="input" type="search" placeholder="Search notes and formulas" aria-label="Search notes and formulas" value={q} onChange={(e) => setQ(e.target.value)} /></Field>}
        <span className="grow" />
        <button className="btn sm" onClick={() => setNoteForm({})}><Icon name="plus" size={15} />Add note</button>
        <button className="btn sm" onClick={() => setFormulaForm({})}><Icon name="plus" size={15} />Add formula</button>
      </div>

      <section className="stack">
        <h3>Formulas <span className="muted small">({formulas.length})</span></h3>
        {formulas.length ? formulas.map((f) => (
          <div key={f.id} className="res-item" data-testid="formula-item">
            <div className="row between">
              <span className="row" style={{ gap: 6 }}><strong>{f.title}</strong>{f.important && <Badge tone="orange">Important</Badge>}</span>
              <span className="btn-group">
                <button className="btn xs ghost icon" aria-label={f.important ? 'Unmark important' : 'Mark important'} aria-pressed={f.important} onClick={() => A.saveFormula({ ...f, important: !f.important })}><Icon name="star" size={15} /></button>
                <button className="btn xs" aria-label={`Edit formula ${f.title}`} onClick={() => setFormulaForm({ formula: f })}>Edit</button>
              </span>
            </div>
            {!topicId && f.topicId && <span className="tiny muted">{nodeName(v.idx, f.topicId, '')}</span>}
            <MathBlock tex={f.latex} />
            {(f.explanation || f.derivation || f.example) && (open === f.id ? (
              <div className="stack tight small">
                {f.explanation && <div><div className="eyebrow">Explanation</div><MathText text={f.explanation} /></div>}
                {f.derivation && <div><div className="eyebrow">Derivation</div><MathText text={f.derivation} /></div>}
                {f.example && <div><div className="eyebrow">Example</div><MathText text={f.example} /></div>}
                <button className="btn xs ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(null)}>Hide</button>
              </div>
            ) : <button className="btn xs ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(f.id)}>Show explanation and example</button>)}
          </div>
        )) : <Empty title="No formulas yet">Add the formulas you need to remember. They show as proper equations.</Empty>}
      </section>

      <section className="stack">
        <h3>Notes <span className="muted small">({notes.length})</span></h3>
        {notes.length ? notes.map((n) => (
          <div key={n.id} className="res-item" data-testid="note-item">
            <div className="row between"><strong>{n.title}</strong><button className="btn xs" aria-label={`Edit note ${n.title}`} onClick={() => setNoteForm({ note: n })}>Edit</button></div>
            {!topicId && n.topicId && <span className="tiny muted">{nodeName(v.idx, n.topicId, '')}</span>}
            {n.body && <div className="small"><MathText text={n.body} /></div>}
            {n.points.trim() && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{n.points.split('\n').filter((p) => p.trim()).map((p, i) => <li key={i}><MathText text={p} /></li>)}</ul>}
            {n.tags.length > 0 && <span className="chip-row">{n.tags.map((t) => <span key={t} className="chip">{t}</span>)}</span>}
          </div>
        )) : <Empty title="No notes yet">Write short notes, explanations and examples in your own words.</Empty>}
      </section>

      {noteForm && <NoteForm note={noteForm.note} preset={preset} onClose={() => setNoteForm(null)} />}
      {formulaForm && <FormulaForm formula={formulaForm.formula} preset={preset} onClose={() => setFormulaForm(null)} />}
    </div>
  );
}
