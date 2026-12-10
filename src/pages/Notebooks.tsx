import { useMemo, useState } from 'react';
import { HBars } from '../components/Charts';
import { Icon } from '../components/icons';
import { MathBlock, MathText } from '../components/MathText';
import { Alert, Badge, Card, Check, Empty, Field, Modal, PageHead, Stat, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { fmtDate } from '../lib/dates';
import { nodeName, subjectOf, topicOf } from '../lib/syllabus';
import { MISTAKE_TYPES, type ErrorEntry, type Note } from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

const typeLabel = (t: string) => MISTAKE_TYPES.find((m) => m[0] === t)?.[1] ?? t;

// ───────── Mistakes ─────────
export function Mistakes() {
  const v = useCycle();
  const ui = useUI();
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [review, setReview] = useState(false);
  const list = v.errors.filter((e) => (!subject || e.subjectId === subject) && (!type || e.mistakeType === type) && (!status || e.status === status) && (!q || `${e.reference} ${e.whatWrong} ${e.explanation}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date));
  const open = v.errors.filter((e) => e.status !== 'resolved');
  const repeated = useMemo(() => {
    const m = new Map<string, ErrorEntry[]>();
    for (const e of v.errors) {
      const key = topicOf(v.idx, e.topicId)?.id ?? e.topicId ?? e.subjectId;
      m.set(key, [...(m.get(key) ?? []), e]);
    }
    return [...m.entries()].filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length);
  }, [v.errors, v.idx]);
  const byType = MISTAKE_TYPES.map(([k, l]) => ({ label: l, value: v.errors.filter((e) => e.mistakeType === k).length })).filter((x) => x.value);
  return (
    <div className="page">
      <PageHead title="Mistakes" sub="Your error notebook. Write down what went wrong so it doesn’t happen twice."
        actions={<>
          <button className="btn violet" disabled={!open.length} onClick={() => setReview(true)} data-testid="review-mistakes"><Icon name="eye" size={16} />Review before a mock ({open.length})</button>
          <button className="btn primary" onClick={() => ui.open({ kind: 'error' })}><Icon name="plus" size={16} />Add a mistake</button>
        </>} />
      <div className="grid g-stats">
        <Stat label="Unresolved" value={v.errors.filter((e) => e.status === 'unresolved').length} tone="warn" />
        <Stat label="Revising" value={v.errors.filter((e) => e.status === 'revising').length} tone="info" />
        <Stat label="Resolved" value={v.errors.filter((e) => e.status === 'resolved').length} tone="hi" />
        <Stat label="Repeated topics" value={repeated.length} />
      </div>
      {(repeated.length > 0 || byType.length > 0) && (
        <div className="grid g2">
          <Card title="Repeated mistakes" sub="Topics where you went wrong more than once" className="orange">
            {repeated.length ? (
              <div className="list">
                {repeated.slice(0, 8).map(([key, l]) => (
                  <div key={key} className="list-item small">
                    <span className="grow truncate"><strong>{nodeName(v.idx, key)}</strong> <span className="muted">· {subjectOf(v.idx, key)?.name}</span></span>
                    <Badge tone="orange">{l.length}×</Badge>
                    <span className="tiny muted nowrap">{[...new Set(l.map((e) => typeLabel(e.mistakeType)))].slice(0, 2).join(', ')}</span>
                  </div>
                ))}
              </div>
            ) : <Empty title="No repeats yet" />}
          </Card>
          <Card title="Kinds of mistakes"><HBars tone="orange" rows={byType} /></Card>
        </div>
      )}
      <Card>
        <div className="form-grid">
          <Field label="Search"><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Type"><select className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{MISTAKE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Status"><select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="unresolved">Unresolved</option><option value="revising">Revising</option><option value="resolved">Resolved</option></select></Field>
        </div>
      </Card>
      {list.length ? (
        <div className="grid g2">
          {list.map((e) => (
            <div key={e.id} className="card stack tight" data-testid="mistake-item">
              <div className="row wrap between">
                <span className="row wrap" style={{ gap: 6 }}><Badge tone={e.status === 'resolved' ? 'sun' : e.status === 'revising' ? 'violet' : 'orange'}>{e.status[0].toUpperCase() + e.status.slice(1)}</Badge><Badge>{typeLabel(e.mistakeType)}</Badge></span>
                <span className="tiny muted">{fmtDate(e.date)}</span>
              </div>
              <strong className="small">{nodeName(v.idx, e.topicId ?? e.subjectId)} <span className="muted">· {nodeName(v.idx, e.subjectId)}</span></strong>
              {e.reference && <span className="small muted truncate">{e.reference}</span>}
              <span className="small"><MathText text={e.whatWrong} /></span>
              <div className="row" style={{ marginTop: 4 }}>
                <select className="select status-select" aria-label="Mistake status" value={e.status} onChange={(x) => A.saveError({ ...e, status: x.target.value as ErrorEntry['status'] })}><option value="unresolved">Unresolved</option><option value="revising">Revising</option><option value="resolved">Resolved</option></select>
                <button className="btn xs" onClick={() => ui.open({ kind: 'error', entry: e })}>Open</button>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty title={v.errors.length ? 'No mistakes match' : 'No mistakes recorded yet'}>Add them from practice, or straight from a mock test’s review.</Empty>}
      {review && <ReviewMode list={open} onClose={() => setReview(false)} />}
    </div>
  );
}

function ReviewMode({ list, onClose }: { list: ErrorEntry[]; onClose: () => void }) {
  const v = useCycle();
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [items] = useState(list);
  const e = items[i];
  if (!e) return (
    <Modal open onClose={onClose} title="Review complete" footer={<button className="btn primary" onClick={onClose}>Close</button>}>
      <Alert tone="good">You went through {plural(items.length, 'mistake')}. Good luck in your mock!</Alert>
    </Modal>
  );
  const next = (status?: ErrorEntry['status']) => { if (status) A.saveError({ ...e, status }); setShow(false); setI(i + 1); };
  return (
    <Modal open onClose={onClose} title={`Mistake ${i + 1} of ${items.length}`} wide
      footer={<>
        <button className="btn" onClick={() => next()}>Skip</button>
        <span className="grow" />
        <button className="btn violet" onClick={() => next('revising')}>Still shaky</button>
        <button className="btn accent" onClick={() => next('resolved')}>Got it — resolved</button>
      </>}>
      <div className="small muted">{nodeName(v.idx, e.subjectId)} · {nodeName(v.idx, e.topicId ?? e.subjectId)} · {typeLabel(e.mistakeType)}</div>
      {e.reference && <strong>{e.reference}</strong>}
      <div><div className="eyebrow">What went wrong</div><MathText text={e.whatWrong} /></div>
      {show ? (
        <div className="card tint stack">
          {e.explanation && <div><div className="eyebrow">Correct explanation</div><MathText text={e.explanation} /></div>}
          {e.solution && <div><div className="eyebrow">Solution</div><MathText text={e.solution} /></div>}
          {e.formula && <MathBlock tex={e.formula} />}
          {!e.explanation && !e.solution && !e.formula && <span className="small muted">No explanation written yet.</span>}
        </div>
      ) : <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setShow(true)}>Try it in your head, then show the answer</button>}
    </Modal>
  );
}

// ───────── Formula book ─────────
export function Formulas() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [imp, setImp] = useState(false);
  const [openId, setOpen] = useState<string | null>(null);
  const list = d.formulas.filter((f) => (!subject || f.subjectId === subject) && (!imp || f.important) && (!q || `${f.title} ${f.latex} ${f.explanation}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(b.important) - Number(a.important) || a.title.localeCompare(b.title));
  const groups = v.idx.subjects.map((s) => ({ s, items: list.filter((f) => f.subjectId === s.id) })).filter((g) => g.items.length);
  const orphan = list.filter((f) => !v.idx.byId.has(f.subjectId));
  return (
    <div className="page">
      <PageHead title="Formula Book" sub="Shared by all your exam cycles. Formulas are written in LaTeX and shown as equations."
        actions={<button className="btn primary" onClick={() => ui.open({ kind: 'formula' })}><Icon name="plus" size={16} />Add a formula</button>} />
      <Card>
        <div className="form-grid">
          <Field label="Search"><input className="input" type="search" aria-label="Search formulas" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field group label="Show"><Check checked={imp} onChange={setImp}>Important only</Check></Field>
        </div>
      </Card>
      {!list.length && <Empty title={d.formulas.length ? 'No formulas match' : 'Your formula book is empty'}>Add formulas as you study — with a derivation, an explanation and an example if you like.</Empty>}
      {[...groups, ...(orphan.length ? [{ s: { id: '_', name: 'Other' }, items: orphan }] : [])].map((g) => (
        <div key={g.s.id} className="stack">
          <div className="eyebrow">{g.s.name} · {g.items.length}</div>
          <div className="grid g2">
            {g.items.map((f) => (
              <div key={f.id} className="card stack tight" data-testid="formula-item">
                <div className="row between">
                  <strong>{f.title}</strong>
                  <span className="btn-group">
                    <button className="btn xs ghost icon" aria-label={f.important ? 'Unmark important' : 'Mark important'} aria-pressed={f.important} onClick={() => A.saveFormula({ ...f, important: !f.important })} style={f.important ? { color: 'var(--orange-ink)' } : undefined}><Icon name="star" size={16} /></button>
                    <button className="btn xs" onClick={() => ui.open({ kind: 'formula', formula: f })}>Edit</button>
                  </span>
                </div>
                <span className="tiny muted">{f.topicId ? nodeName(v.idx, f.topicId) : ''}{f.important ? ' · Important' : ''}</span>
                <MathBlock tex={f.latex} />
                {(f.derivation || f.explanation || f.example) && (openId === f.id ? (
                  <div className="stack tight small">
                    {f.explanation && <div><div className="eyebrow">When to use</div><MathText text={f.explanation} /></div>}
                    {f.derivation && <div><div className="eyebrow">Derivation</div><MathText text={f.derivation} /></div>}
                    {f.example && <div><div className="eyebrow">Example</div><MathText text={f.example} /></div>}
                    <button className="btn xs ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(null)}>Hide</button>
                  </div>
                ) : <button className="btn xs ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(f.id)}>Show explanation, derivation and example</button>)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ───────── Personal notes ─────────
export function Notes() {
  const d = useData();
  const v = useCycle();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [tag, setTag] = useState('');
  const [view, setView] = useState<Note | null>(null);
  const tags = [...new Set(d.notes.flatMap((n) => n.tags))].sort();
  const list = d.notes.filter((n) => (!subject || n.subjectId === subject) && (!tag || n.tags.includes(tag)) && (!q || `${n.title} ${n.body} ${n.points}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className="page">
      <PageHead title="Notes" sub="Your own notes for each subject and topic. Shared by all exam cycles."
        actions={<button className="btn primary" onClick={() => ui.open({ kind: 'note' })}><Icon name="plus" size={16} />New note</button>} />
      <Card>
        <div className="form-grid">
          <Field label="Search"><input className="input" type="search" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Tag"><select className="select" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">All</option>{tags.map((t) => <option key={t}>{t}</option>)}</select></Field>
        </div>
      </Card>
      {list.length ? (
        <div className="grid g-auto">
          {list.map((n) => (
            <button key={n.id} className="card stack tight" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setView(n)} data-testid="note-item">
              <strong>{n.title}</strong>
              <span className="tiny muted">{fmtDate(n.date)}{n.subjectId ? ` · ${nodeName(v.idx, n.topicId ?? n.subjectId)}` : ''}</span>
              <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</span>
              {n.tags.length > 0 && <span className="chip-row">{n.tags.map((t) => <span key={t} className="chip">{t}</span>)}</span>}
            </button>
          ))}
        </div>
      ) : <Empty title={d.notes.length ? 'No notes match' : 'No notes yet'}>Write short notes as you study — key ideas, tricks, things to remember.</Empty>}
      {view && (
        <Modal open onClose={() => setView(null)} title={view.title} wide footer={<button className="btn primary" onClick={() => { ui.open({ kind: 'note', note: view }); setView(null); }}>Edit</button>}>
          <div className="small muted">{fmtDate(view.date)}{view.subjectId ? ` · ${nodeName(v.idx, view.subjectId)}` : ''}{view.topicId ? ` › ${nodeName(v.idx, view.topicId)}` : ''}</div>
          <MathText text={view.body} />
          {view.points.trim() && <div className="card tint"><div className="eyebrow">Important points</div><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{view.points.split('\n').filter((p) => p.trim()).map((p, i) => <li key={i}><MathText text={p} /></li>)}</ul></div>}
          {view.tags.length > 0 && <div className="chip-row">{view.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
        </Modal>
      )}
    </div>
  );
}
