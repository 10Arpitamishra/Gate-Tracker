import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/icons';
import { TopicPicker, selFrom } from '../components/TopicPicker';
import { Alert, Badge, Card, Check, Empty, Field, Modal, NumInput, PageHead, Stars, Stat, Tabs } from '../components/ui';
import { useUI } from '../components/UIContext';
import { addDays, diffDays, fmtDate, fmtDay } from '../lib/dates';
import { chainBase, revBucket, suggestNext, type RevBucket } from '../lib/revision';
import { nodeName } from '../lib/syllabus';
import type { Revision as Rev } from '../lib/types';
import * as A from '../store/actions';
import { useCycle } from '../store/store';

export default function Revision() {
  const v = useCycle();
  const ui = useUI();
  const [tab, setTab] = useState<RevBucket>('today');
  const [done, setDone] = useState<Rev | null>(null);
  const [move, setMove] = useState<Rev | null>(null);
  const [params, setParams] = useSearchParams();
  const [adding, setAddingRaw] = useState(params.get('add') === '1');
  const setAdding = (b: boolean) => { setAddingRaw(b); if (!b && params.get('add')) setParams({}, { replace: true }); };
  const groups: Record<RevBucket, Rev[]> = { today: [], overdue: [], upcoming: [], done: [] };
  for (const r of v.revisions) if (r.status !== 'skipped') groups[revBucket(r, ui.today)].push(r);
  groups.today.sort((a, b) => a.number - b.number);
  groups.overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  groups.upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  groups.done.sort((a, b) => (b.doneDate ?? '').localeCompare(a.doneDate ?? ''));
  const list = groups[tab];
  return (
    <div className="page">
      <PageHead title="Revision" sub={`Topics come back after ${v.cycle.revisionIntervals.join(', ')} days. Change the gaps in Settings.`}
        actions={<button className="btn violet" onClick={() => setAdding(true)}><Icon name="plus" size={16} />Add revision</button>} />
      <div className="grid g-stats">
        <Stat label="Topics to revise today" value={groups.today.length} tone="info" testId="rev-today" />
        <Stat label="Overdue" value={groups.overdue.length} tone={groups.overdue.length ? 'warn' : undefined} testId="rev-overdue" />
        <Stat label="Upcoming" value={groups.upcoming.length} />
        <Stat label="Completed" value={groups.done.length} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'today', label: `Today (${groups.today.length})` }, { value: 'overdue', label: `Overdue (${groups.overdue.length})` },
        { value: 'upcoming', label: `Upcoming (${groups.upcoming.length})` }, { value: 'done', label: `Completed (${groups.done.length})` },
      ]} />
      <Card className="violet">
        {list.length ? (
          <div className="list">
            {list.slice(0, 300).map((r) => (
              <div key={r.id} className="list-item" data-testid="rev-item">
                <Badge tone="violet">R{r.number}</Badge>
                <div className="grow stack tight" style={{ minWidth: 0 }}>
                  <button className="btn ghost sm" style={{ padding: 0, justifyContent: 'flex-start', minHeight: 0 }} onClick={() => ui.open({ kind: 'topic', topicId: r.topicId })}><strong className="truncate">{nodeName(v.idx, r.topicId, 'Removed topic')}</strong></button>
                  <span className="small muted">
                    {nodeName(v.idx, r.subjectId, '')} · {r.status === 'done' ? `Done ${fmtDate(r.doneDate)}${r.confidence ? ` · confidence ${r.confidence}/5` : ''}${r.accuracy !== null ? ` · ${r.accuracy}%` : ''}${r.timeMin ? ` · ${r.timeMin} min` : ''}` : r.dueDate < ui.today ? `Was due ${fmtDay(r.dueDate)} (${diffDays(r.dueDate, ui.today)} days ago)` : `Due ${fmtDay(r.dueDate)}`}
                    {r.rescheduledFrom && r.status !== 'done' ? ' · moved' : ''}
                  </span>
                </div>
                {r.status === 'pending' ? (
                  <div className="btn-group">
                    <button className="btn xs violet" onClick={() => setDone(r)}><Icon name="check" size={14} />Done</button>
                    <button className="btn xs" onClick={() => setMove(r)}>Move</button>
                    <button className="btn xs ghost icon" aria-label="Delete revision" onClick={async () => { if (await ui.confirm({ title: 'Remove this revision?', danger: true, confirmLabel: 'Remove' })) A.deleteRevision(r.id); }}><Icon name="trash" size={14} /></button>
                  </div>
                ) : <button className="btn xs ghost" onClick={() => A.undoRevision(r.id)}>Undo</button>}
              </div>
            ))}
          </div>
        ) : (
          <Empty title={tab === 'today' ? 'Nothing to revise today' : tab === 'overdue' ? 'Nothing overdue' : tab === 'upcoming' ? 'No upcoming revisions' : 'No revisions done yet'}>
            {v.revisions.length === 0 && <>Revisions are planned automatically when you mark a topic as completed in the <Link to="/syllabus">Syllabus</Link>, or add one yourself.</>}
          </Empty>
        )}
      </Card>
      {done && <DoneForm r={done} onClose={() => setDone(null)} />}
      {move && <MoveForm r={move} onClose={() => setMove(null)} />}
      {adding && <AddForm onClose={() => setAdding(false)} />}
    </div>
  );
}

function DoneForm({ r, onClose }: { r: Rev; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [date, setDate] = useState(ui.today);
  const [time, setTime] = useState<number | null>(null);
  const [conf, setConf] = useState<number | null>(null);
  const [acc, setAcc] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState(true);
  const intervals = v.cycle.revisionIntervals;
  const base = chainBase(v.revisions.filter((x) => x.topicId === r.topicId), intervals) ?? v.prog[r.topicId]?.completionDate ?? addDays(r.dueDate, -(intervals[r.number - 1] ?? 0));
  const sug = suggestNext({ base, intervals, doneNumber: r.number, doneDate: date, confidence: conf, accuracy: acc });
  const [next, setNext] = useState<string | null | undefined>(undefined);
  const nextDate = next === undefined ? sug.suggested : next;
  const [more, setMore] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Revision ${r.number}: ${nodeName(v.idx, r.topicId)}`}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn violet" onClick={() => { A.completeRevision(r.id, { doneDate: date, timeMin: time, confidence: conf, accuracy: acc, mistakes, notes, nextDate: nextDate ?? null, updateStatus: status }); ui.toast(nextDate ? `Done. Next revision ${fmtDate(nextDate)}` : 'Revision done'); onClose(); }} data-testid="rev-save">Save revision</button></>}>
      <div className="form-grid">
        <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Time spent (min)"><NumInput allowEmpty value={time} onChange={setTime} /></Field>
        <Field label="Accuracy (%)" hint="If you solved questions"><NumInput aria-label="Accuracy" allowEmpty max={100} value={acc} onChange={setAcc} /></Field>
        <Field label="Mistakes"><NumInput allowEmpty value={mistakes} onChange={setMistakes} /></Field>
        <Field group label="Confidence now" className="wide"><Stars value={conf} onChange={setConf} /></Field>
        <Field label="Notes" className="wide"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      {sug.earlier && <Alert tone="info">{sug.reason} Suggested: {fmtDate(sug.suggested)} instead of {fmtDate(sug.normal)}.</Alert>}
      {sug.normal || more ? (
        <Field label="Next revision" hint={sug.normal ? `Planned interval: ${fmtDate(sug.normal)}` : 'Past your last interval — add one more if you like'}>
          <input className="input" type="date" aria-label="Next revision date" value={nextDate ?? ''} onChange={(e) => setNext(e.target.value || null)} />
        </Field>
      ) : <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setMore(true); setNext(addDays(date, 30)); }}>This was the last planned revision — add another</button>}
      <Check checked={status} onChange={setStatus}>Also update the topic status to “Revision {Math.min(2, r.number)} completed” (never lowers it)</Check>
    </Modal>
  );
}

function MoveForm({ r, onClose }: { r: Rev; onClose: () => void }) {
  const ui = useUI();
  const [date, setDate] = useState(r.dueDate < ui.today ? ui.today : addDays(r.dueDate, 1));
  return (
    <Modal open onClose={onClose} title="Move revision" footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn violet" onClick={() => { A.rescheduleRevision(r.id, date); ui.toast(`Moved to ${fmtDate(date)}`); onClose(); }}>Move</button></>}>
      <Field label="New date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <div className="chip-row">{[0, 1, 2, 3, 7].map((n) => <button key={n} type="button" className="chip-btn" onClick={() => setDate(addDays(ui.today, n))}>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`}</button>)}</div>
    </Modal>
  );
}

function AddForm({ onClose }: { onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const [sel, setSel] = useState(selFrom(v.idx, null));
  const [date, setDate] = useState(ui.today);
  return (
    <Modal open onClose={onClose} title="Add a revision" footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn violet" disabled={!sel.topicId || !date} onClick={() => { A.addRevision(sel.topicId!, date); ui.toast('Revision added'); onClose(); }}>Add</button></>}>
      <div className="form-grid"><TopicPicker idx={v.idx} value={sel} onChange={setSel} requireSubject allowSubtopic={false} /><Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
    </Modal>
  );
}
