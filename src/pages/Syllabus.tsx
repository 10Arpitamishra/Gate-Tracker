import { useMemo, useState } from 'react';
import { Icon } from '../components/icons';
import { TopicResources } from '../components/TopicResources';
import { Badge, Bar, Card, Empty, Field, Modal, PageHead, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { weakTopics } from '../lib/analytics';
import { EC_SYLLABUS_SOURCE } from '../data/syllabus-ec';
import { OTHER_SYLLABUS_SOURCE } from '../data/syllabus-other';
import { hasBuiltInSyllabus } from '../lib/defaults';
import { nodeSummary, topicCalc, type SylIndex } from '../lib/syllabus';
import { STATUSES, type SyllabusNode } from '../lib/types';
import * as A from '../store/actions';
import { useCycle, useData } from '../store/store';

type Special = '' | 'weak' | 'pyq' | 'revision';

function StatusSelect({ id, value, label }: { id: string; value: number; label: string }) {
  const ui = useUI();
  return (
    <select className={`select status-select st-${value}`} aria-label={`Status of ${label}`} value={value}
      onChange={(e) => { A.setTopicProgress(id, { status: Number(e.target.value) }, ui.today); ui.toast(`${label}: ${STATUSES[Number(e.target.value)]}`); }}>
      {STATUSES.map((s, i) => <option key={s} value={i}>{s}</option>)}
    </select>
  );
}

function NodeTools({ node }: { node: SyllabusNode }) {
  const ui = useUI();
  const child = node.level === 'subject' ? 'chapter' : node.level === 'chapter' ? 'topic' : node.level === 'topic' ? 'subtopic' : null;
  return (
    <span className="btn-group">
      {child && <button className="btn xs ghost" onClick={async () => { const n = await ui.ask({ title: `Add a ${child} to ${node.name}`, label: `Name of the new ${child}`, confirmLabel: 'Add' }); if (n) { A.addNode(node.id, n); ui.toast(`Added ${child}: ${n}`); } }} aria-label={`Add ${child} to ${node.name}`}><Icon name="plus" size={14} />{child}</button>}
      {node.custom && <>
        <button className="btn xs ghost icon" aria-label={`Rename ${node.name}`} onClick={async () => { const n = await ui.ask({ title: 'Rename', label: 'New name', initial: node.name }); if (n) A.renameNode(node.id, n); }}><Icon name="edit" size={14} /></button>
        <button className="btn xs ghost icon" aria-label={`Delete ${node.name}`} onClick={async () => { if (await ui.confirm({ title: `Delete “${node.name}”?`, body: 'Its progress records are removed too. Practice logs stay in your history.', danger: true, confirmLabel: 'Delete' })) { A.deleteNode(node.id); ui.toast('Deleted'); } }}><Icon name="trash" size={14} /></button>
      </>}
    </span>
  );
}

export default function Syllabus() {
  const v = useCycle();
  const ui = useUI();
  const { idx, prog, cycle } = v;
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [status, setStatus] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [special, setSpecial] = useState<Special>('');
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState(false);
  const [resources, setResources] = useState<string | null>(null);
  const d = useData();
  const resCount = (sid: string) => d.notes.filter((n) => n.subjectId === sid).length + d.formulas.filter((f) => f.subjectId === sid).length;
  const overall = nodeSummary(idx, prog, null, cycle.completedFrom);
  const weak = useMemo(() => weakTopics(v, ui.today), [v, ui.today]);

  const filtering = !!(q.trim() || subject || chapter || status || difficulty || special);
  const match = useMemo(() => {
    if (!filtering) return null;
    const weakIds = new Set(weak.map((w) => w.topic.id));
    const pyqIds = new Set(weak.filter((w) => w.reasons.some((r) => r.kind === 'pyq')).map((w) => w.topic.id));
    const revIds = new Set(v.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today).map((r) => r.topicId));
    const s = q.trim().toLowerCase();
    const ok = new Set<string>();
    for (const n of idx.units) {
      const p = prog[n.id];
      const topicId = n.level === 'topic' ? n.id : n.parentId!;
      const path: SyllabusNode[] = [];
      let x: SyllabusNode | undefined = n;
      while (x) { path.unshift(x); x = x.parentId ? idx.byId.get(x.parentId) : undefined; }
      if (subject && path[0].id !== subject) continue;
      if (chapter && path[1]?.id !== chapter) continue;
      if (s && !path.some((pn) => pn.name.toLowerCase().includes(s))) continue;
      if (status) {
        if (status.startsWith('g:')) {
          const st = n.level === 'topic' ? topicCalc(idx, prog, n.id, cycle.completedFrom).state : (p?.status ?? 0) >= cycle.completedFrom ? 'completed' : (p?.status ?? 0) > 0 ? 'in-progress' : 'not-started';
          if (st !== status.slice(2)) continue;
        } else if ((p?.status ?? 0) !== Number(status)) continue;
      }
      if (difficulty && p?.difficulty !== difficulty) continue;
      if (special === 'weak' && !weakIds.has(topicId)) continue;
      if (special === 'pyq' && !pyqIds.has(topicId)) continue;
      if (special === 'revision' && !revIds.has(topicId)) continue;
      ok.add(n.id);
      for (const pn of path) ok.add(pn.id);
    }
    return ok;
  }, [filtering, q, subject, chapter, status, difficulty, special, idx, prog, weak, v.revisions, ui.today, cycle.completedFrom]);

  const isOpen = (id: string) => (match ? match.has(id) : open.has(id));
  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const visible = (n: SyllabusNode) => !match || match.has(n.id);
  const kids = (id: string) => (idx.children.get(id) ?? []).filter(visible);

  return (
    <div className="page">
      <PageHead title="Syllabus" sub={`${cycle.paperName} (${cycle.paper})${idx.subjects.some((s) => s.id === 'ga') ? ' + General Aptitude' : ''}`}
        actions={<>
          <button className={`btn sm ${editing ? 'dark' : ''}`} onClick={() => setEditing(!editing)}><Icon name="edit" size={15} />{editing ? 'Done editing' : 'Add or edit topics'}</button>
          <button className="btn sm" onClick={() => setOpen(new Set(idx.nodes.filter((n) => n.level !== 'subtopic').map((n) => n.id)))}>Expand all</button>
          <button className="btn sm" onClick={() => setOpen(new Set())}>Collapse all</button>
        </>} />

      <div className="grid g-stats">
        <Stat label="Overall completion" value={pctText(overall.completion)} sub={`${overall.completed} of ${overall.total} topics`} tone="hi" testId="syl-completion" />
        <Stat label="Weighted progress" value={pctText(overall.value)} sub="Counts every stage" />
        <Stat label="In progress" value={overall.inProgress} />
        <Stat label="Not started" value={overall.notStarted} />
      </div>

      <Card>
        <div className="form-grid">
          <Field label="Search"><input className="input" type="search" value={q} placeholder="Chapter or topic" onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Subject"><select className="select" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(''); }}><option value="">All subjects</option>{idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Chapter"><select className="select" value={chapter} disabled={!subject} onChange={(e) => setChapter(e.target.value)}><option value="">All chapters</option>{(subject ? idx.children.get(subject) ?? [] : []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Status">
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="g:not-started">Not started</option><option value="g:in-progress">In progress</option><option value="g:completed">Completed</option>
              <optgroup label="Exact stage">{STATUSES.map((s, i) => <option key={s} value={i}>{s}</option>)}</optgroup>
            </select>
          </Field>
          <Field label="Difficulty"><select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">Any</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option></select></Field>
          <Field label="Show only">
            <select className="select" value={special} onChange={(e) => setSpecial(e.target.value as Special)}>
              <option value="">Everything</option><option value="weak">Weak topics</option><option value="pyq">Pending PYQs</option><option value="revision">Revision due</option>
            </select>
          </Field>
        </div>
        {filtering && <div className="row between" style={{ marginTop: 10 }}><span className="small muted">{match ? [...match].filter((id) => { const n = idx.byId.get(id); return n?.level === 'topic' || n?.level === 'subtopic'; }).length : 0} matching items</span><button className="btn xs ghost" onClick={() => { setQ(''); setSubject(''); setChapter(''); setStatus(''); setDifficulty(''); setSpecial(''); }}>Clear filters</button></div>}
      </Card>

      {editing && (
        <div className="row wrap">
          <button className="btn sm" onClick={async () => { const n = await ui.ask({ title: 'Add a subject', label: 'Subject name', confirmLabel: 'Add' }); if (n) { A.addNode(null, n); ui.toast('Subject added'); } }}><Icon name="plus" size={15} />Add subject</button>
          <span className="small muted">Topics you add are marked “Yours”. Built-in topics can’t be deleted, so progress isn’t lost by accident. To import a whole syllabus for another paper, use Settings → Syllabus.</span>
        </div>
      )}

      {match && match.size === 0 && <Empty title="No topics match these filters" />}
      <div className="stack">
        {idx.subjects.filter(visible).map((s) => {
          const sm = nodeSummary(idx, prog, s.id, cycle.completedFrom);
          return (
            <div key={s.id} className="tree-subject" data-testid={`subject-${s.id}`}>
              <div className="tree-head-row">
                <button className="tree-head" onClick={() => toggle(s.id)} aria-expanded={isOpen(s.id)}>
                  <Icon name="chevron" className={`caret ${isOpen(s.id) ? 'open' : ''}`} />
                  <span className="grow"><strong>{s.name}</strong><span className="small muted subj-count"> · {sm.completed}/{sm.total} topics</span></span>
                  <span className="mini-bar wide-bar"><Bar value={sm.completion} label={`${s.name} completion`} /></span>
                  <span className="pct-pill" data-testid={`subject-pct-${s.id}`}>{pctText(sm.completion)}</span>
                </button>
                <button className="btn sm ghost notes-btn" onClick={() => setResources(s.id)} aria-label={`Notes and formulas for ${s.name}`}>
                  <Icon name="notes" size={16} /><span className="notes-label">Notes & formulas</span>{resCount(s.id) > 0 && <Badge>{resCount(s.id)}</Badge>}
                </button>
              </div>
              {editing && <div style={{ padding: '0 16px 10px 46px' }}><NodeTools node={s} /></div>}
              {isOpen(s.id) && kids(s.id).map((c) => <Chapter key={c.id} c={c} idx={idx} isOpen={isOpen} toggle={toggle} kids={kids} editing={editing} />)}
            </div>
          );
        })}
      </div>
      {resources && (
        <Modal open wide onClose={() => setResources(null)} title={`${idx.byId.get(resources)?.name ?? ''} — notes & formulas`}>
          <TopicResources subjectId={resources} />
        </Modal>
      )}
      <p className="tiny muted">“Official” marks items found in the official GATE syllabus document. “Extra” items are study subdivisions, not official headings. {cycle.paper === 'EC' ? EC_SYLLABUS_SOURCE : hasBuiltInSyllabus(cycle.paper) ? OTHER_SYLLABUS_SOURCE : 'No built-in syllabus for this paper — add or import yours.'}</p>
    </div>
  );
}

function Chapter({ c, idx, isOpen, toggle, kids, editing }: { c: SyllabusNode; idx: SylIndex; isOpen: (id: string) => boolean; toggle: (id: string) => void; kids: (id: string) => SyllabusNode[]; editing: boolean }) {
  const v = useCycle();
  const cm = nodeSummary(idx, v.prog, c.id, v.cycle.completedFrom);
  return (
    <div className="tree-chapter">
      <button className="tree-head" onClick={() => toggle(c.id)} aria-expanded={isOpen(c.id)}>
        <Icon name="chevron" className={`caret ${isOpen(c.id) ? 'open' : ''}`} />
        <span className="grow">{c.name} <span className="small muted">· {cm.completed}/{cm.total}</span></span>
        <span className="mini-bar"><Bar value={cm.completion} thin label={`${c.name} completion`} /></span>
        <span className="pct-pill">{pctText(cm.completion)}</span>
      </button>
      {editing && <div style={{ padding: '0 16px 8px 54px' }}><NodeTools node={c} /></div>}
      {isOpen(c.id) && kids(c.id).map((t) => <Topic key={t.id} t={t} kids={kids} editing={editing} />)}
    </div>
  );
}

function OfficialBadge({ n }: { n: SyllabusNode }) {
  if (n.custom) return <Badge tone="violet">Yours</Badge>;
  return n.official ? <Badge tone="outline" title="Appears in the official GATE syllabus">Official</Badge> : <Badge title="Extra study subdivision — not an official syllabus heading">Extra</Badge>;
}

function Topic({ t, kids, editing }: { t: SyllabusNode; kids: (id: string) => SyllabusNode[]; editing: boolean }) {
  const v = useCycle();
  const ui = useUI();
  const [showSubs, setShowSubs] = useState(false);
  const subs = kids(t.id);
  const all = v.idx.children.get(t.id) ?? [];
  const calc = topicCalc(v.idx, v.prog, t.id, v.cycle.completedFrom);
  const p = v.prog[t.id];
  return (
    <div className="tree-topic" data-testid={`topic-${t.id}`}>
      <div className="row wrap">
        <span className="grow" style={{ minWidth: 180 }}>
          <span className="strong">{t.name}</span> <OfficialBadge n={t} />
          {calc.state === 'completed' && <> <Badge tone="sun">Completed</Badge></>}
          {p?.difficulty && <> <Badge>{p.difficulty}</Badge></>}
          {all.length > 0 && <button className="btn xs ghost" onClick={() => setShowSubs(!showSubs)} aria-expanded={showSubs || subs.length !== all.length}>{all.length} subtopic{all.length > 1 ? 's' : ''} · {Math.round(calc.value * 100)}%</button>}
        </span>
        <StatusSelect id={t.id} value={p?.status ?? 0} label={t.name} />
        <button className="btn sm" aria-label={`Open ${t.name}`} onClick={() => ui.open({ kind: 'topic', topicId: t.id })}>Open</button>
        {editing && <NodeTools node={t} />}
      </div>
      {all.length > 0 && <div style={{ marginTop: 6 }}><Bar value={calc.value} thin label={`${t.name} progress`} /></div>}
      {(showSubs || subs.length !== all.length) && subs.map((s) => (
        <div key={s.id} className="tree-sub row wrap" data-testid={`sub-${s.id}`}>
          <span className="grow small" style={{ minWidth: 160 }}>{s.name} <OfficialBadge n={s} /></span>
          <StatusSelect id={s.id} value={v.prog[s.id]?.status ?? 0} label={s.name} />
          <button className="btn sm ghost" aria-label={`Open ${s.name}`} onClick={() => ui.open({ kind: 'topic', topicId: s.id })}>Open</button>
          {editing && <NodeTools node={s} />}
        </div>
      ))}
    </div>
  );
}
