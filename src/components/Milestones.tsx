import { useState } from 'react';
import { milestoneList } from '../lib/analytics';
import { addDays, fmtDate } from '../lib/dates';
import { newId } from '../lib/defaults';
import type { Milestone } from '../lib/types';
import { examDate } from '../lib/view';
import * as A from '../store/actions';
import { useCycle } from '../store/store';
import { Icon } from './icons';
import { Badge, Card, Check, Empty, Field, Modal, NumInput, Seg } from './ui';
import { useUI } from './UIContext';

/** Milestones and phases. Those linked to the exam date move with it until they're done. */
export function MilestonesCard() {
  const v = useCycle();
  const ui = useUI();
  const [form, setForm] = useState<Milestone | 'new' | null>(null);
  const ms = milestoneList(v);
  return (
    <Card title="Milestones" sub="Milestones set as “days before my exam” move when the exam date changes. Once done, their date is kept." testId="milestones"
      actions={<button className="btn sm" onClick={() => setForm('new')}><Icon name="plus" size={15} />Add milestone</button>}>
      {ms.length ? (
        <div className="list">
          {ms.map((m) => (
            <div key={m.id} className="list-item wrap-row" data-testid="milestone-row">
              <Check checked={m.done} onChange={() => A.toggleMilestone(m.id, m.when, ui.today)}><span className={m.done ? 'muted' : ''}>{m.title}</span></Check>
              <span className="grow" />
              <span className="small nowrap">{m.when ? fmtDate(m.when) : 'Set exam date'}</span>
              {m.anchor === 'exam' && !m.done && <Badge tone="outline">{m.daysBefore}d before exam</Badge>}
              <button className="btn sm ghost icon" aria-label={`Edit ${m.title}`} onClick={() => setForm(m)}><Icon name="edit" size={15} /></button>
            </div>
          ))}
        </div>
      ) : <Empty title="No milestones" />}
      {form && <MilestoneForm m={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
    </Card>
  );
}

function MilestoneForm({ m, onClose }: { m?: Milestone; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const exam = examDate(v.cycle);
  const [x, setX] = useState<Milestone>(() => m ?? { id: newId('ms'), cycleId: v.cycle.id, title: '', kind: 'custom', anchor: exam ? 'exam' : 'fixed', daysBefore: 60, date: ui.today, done: false, doneDate: null, suggested: false });
  const ok = !!x.title.trim() && (x.anchor === 'fixed' ? !!x.date : x.daysBefore >= 0);
  return (
    <Modal open onClose={onClose} title={m ? 'Edit milestone' : 'Add milestone'}
      footer={<>
        {m && <button className="btn danger" onClick={async () => { if (await ui.confirm({ title: 'Delete this milestone?', danger: true, confirmLabel: 'Delete' })) { A.deleteMilestone(x.id); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => { A.saveMilestone({ ...x, title: x.title.trim(), suggested: false }); ui.toast('Milestone saved'); onClose(); }}>Save</button>
      </>}>
      <Field label="Milestone"><input className="input" value={x.title} placeholder="e.g. Finish Control Systems" onChange={(e) => setX({ ...x, title: e.target.value })} /></Field>
      <Field label="Kind">
        <select className="select" value={x.kind} onChange={(e) => setX({ ...x, kind: e.target.value as Milestone['kind'] })}>
          <option value="syllabus">Syllabus completion</option><option value="subject">Subject completion</option><option value="mock">Mock tests</option><option value="revision">Revision</option><option value="phase">Preparation phase</option><option value="custom">Other</option>
        </select>
      </Field>
      <Field group label="Date">
        <Seg value={x.anchor} label="Date type" onChange={(anchor) => setX({ ...x, anchor })} options={[{ value: 'exam', label: 'Days before my exam' }, { value: 'fixed', label: 'Fixed date' }]} />
      </Field>
      {x.anchor === 'exam' ? (
        <Field label="Days before the exam" hint={exam ? `Falls on ${fmtDate(addDays(exam, -x.daysBefore))}` : 'Set your exam date to see the date'}><NumInput value={x.daysBefore} onChange={(n) => setX({ ...x, daysBefore: n ?? 0 })} /></Field>
      ) : <Field label="Date"><input className="input" type="date" value={x.date ?? ''} onChange={(e) => setX({ ...x, date: e.target.value || null })} /></Field>}
    </Modal>
  );
}
