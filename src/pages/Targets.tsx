import { useState } from 'react';
import { Icon } from '../components/icons';
import { Alert, Badge, Bar, Card, Empty, Field, Modal, NumInput, PageHead, Tabs, plural } from '../components/ui';
import { useUI } from '../components/UIContext';
import { addDays, fmtDate, fmtDay, fmtMonth, nextPeriod, periodEnd, periodStart } from '../lib/dates';
import { newId } from '../lib/defaults';
import { METRICS, fmtAmount, metricLabel, subjectLabel, targetsFor, type TargetRow } from '../lib/targets';
import type { Period, TargetMetric } from '../lib/types';
import * as A from '../store/actions';
import { useCycle } from '../store/store';

const PERIOD_LABEL: Record<Period, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly' };
const periodTitle = (p: Period, d: string) => (p === 'day' ? fmtDay(d) : p === 'week' ? `Week of ${fmtDate(d)}` : fmtMonth(d));
const prevPeriod = (p: Period, d: string) => periodStart(p, addDays(periodStart(p, d), -1));

export default function Targets() {
  const v = useCycle();
  const ui = useUI();
  const [period, setPeriod] = useState<Period>('day');
  const [at, setAt] = useState(ui.today);
  const [form, setForm] = useState<{ kind: 'recurring' | 'one-off'; id?: string } | null>(null);
  const [moving, setMoving] = useState<TargetRow | null>(null);
  const ps = periodStart(period, at);
  const rows = targetsFor(v, period, ps, ui.today);
  const recurring = v.recurring.filter((r) => r.period === period && !r.to);
  const history = Array.from({ length: period === 'day' ? 7 : period === 'week' ? 4 : 3 }, (_, i) => {
    let d = periodStart(period, ui.today);
    for (let k = 0; k <= i; k++) d = prevPeriod(period, d);
    return d;
  }).filter((d) => d >= periodStart(period, v.cycle.startDate));

  return (
    <div className="page">
      <PageHead title="Targets" sub="Set your own targets. Progress comes from what you log — nothing is ever marked complete for you."
        actions={<>
          <button className="btn sm" onClick={() => setForm({ kind: 'one-off' })}>One-time target</button>
          <button className="btn primary" onClick={() => setForm({ kind: 'recurring' })}><Icon name="plus" size={16} />Repeating target</button>
        </>} />
      <Tabs value={period} onChange={(p) => { setPeriod(p); setAt(ui.today); }} tabs={[{ value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }]} />
      <div className="row">
        <button className="btn sm icon" aria-label="Previous" onClick={() => setAt(prevPeriod(period, ps))}><Icon name="left" size={16} /></button>
        <strong>{periodTitle(period, ps)}</strong>
        <button className="btn sm icon" aria-label="Next" onClick={() => setAt(nextPeriod(period, ps))}><Icon name="chevron" size={16} /></button>
        {ps !== periodStart(period, ui.today) && <button className="btn sm ghost" onClick={() => setAt(ui.today)}>Current</button>}
      </div>

      <Card title={`${PERIOD_LABEL[period]} targets`} testId="target-list">
        {rows.length ? (
          <div className="stack loose">
            {rows.map((t) => (
              <div key={t.key} className="stack tight" data-testid={`target-${t.metric}`}>
                <div className="row wrap between">
                  <span className="row wrap" style={{ gap: 6 }}>
                    <strong>{metricLabel(t.metric)}</strong>
                    <span className="small muted">{subjectLabel(v, t.subjectId)}</span>
                    {t.kind === 'one-off' && <Badge tone="outline">One-time</Badge>}
                    {t.state === 'done' && <Badge tone="sun">Done</Badge>}
                    {t.state === 'missed' && <Badge tone="orange">Missed</Badge>}
                    {t.state === 'moved' && <Badge>Moved</Badge>}
                    {t.note && <span className="tiny muted">{t.note}</span>}
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    {t.state === 'missed' && <button className="btn xs primary" onClick={() => setMoving(t)}><Icon name="move" size={14} />Move to another day</button>}
                    {t.kind === 'one-off' && <button className="btn xs ghost icon" aria-label="Delete target" onClick={async () => { if (await ui.confirm({ title: 'Delete this target?', danger: true, confirmLabel: 'Delete' })) A.deleteOneOff(t.id); }}><Icon name="trash" size={14} /></button>}
                  </span>
                </div>
                <Bar value={t.pct} label={metricLabel(t.metric)} tone={t.state === 'missed' ? 'orange' : undefined} />
                <div className="row wrap small" style={{ gap: 16 }}>
                  <span>Planned <strong className="num">{fmtAmount(t.metric, t.amount)}</strong></span>
                  <span>Done <strong className="num" data-testid={`actual-${t.metric}`}>{fmtAmount(t.metric, t.actual)}</strong></span>
                  <span>Left <strong className="num">{fmtAmount(t.metric, t.remaining)}</strong></span>
                  <span>{Math.round(t.pct * 100)}%</span>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty title={period === 'day' && !v.cycle.studyDays.includes(new Date(ps + 'T00:00').getDay()) ? 'Rest day — no daily targets' : `No ${PERIOD_LABEL[period].toLowerCase()} targets here`}>Targets are yours to set — for example 2 topics, 50 questions or 20 PYQs. They can be different for each subject.</Empty>}
      </Card>

      <div className="grid g2">
        <Card title={`Repeating ${PERIOD_LABEL[period].toLowerCase()} targets`} sub="Apply to every period from when you set them. Editing keeps past periods as they were.">
          {recurring.length ? (
            <div className="list">
              {recurring.map((r) => (
                <div key={r.id} className="list-item">
                  <span className="grow"><strong>{fmtAmount(r.metric, r.amount)}</strong> {metricLabel(r.metric).toLowerCase()} <span className="small muted">· {subjectLabel(v, r.subjectId)}</span></span>
                  <button className="btn xs" onClick={() => setForm({ kind: 'recurring', id: r.id })}>Edit</button>
                  <button className="btn xs ghost icon" aria-label="Stop this target" onClick={async () => { if (await ui.confirm({ title: 'Stop this repeating target?', body: 'Past periods keep it in their history.', confirmLabel: 'Stop' })) { A.deleteRecurring(r.id, ui.today); ui.toast('Target stopped'); } }}><Icon name="trash" size={14} /></button>
                </div>
              ))}
            </div>
          ) : <Empty title="None yet" />}
        </Card>
        <Card title="Recent history">
          {history.length ? (
            <div className="list">
              {history.map((d) => {
                const r = targetsFor(v, period, d, ui.today);
                const done = r.filter((x) => x.state === 'done').length;
                const missed = r.filter((x) => x.state === 'missed').length;
                return (
                  <button key={d} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--border)', textAlign: 'left', cursor: 'pointer', width: '100%' }} onClick={() => setAt(d)}>
                    <span className="grow">{periodTitle(period, d)}</span>
                    {r.length ? <span className="small">{done}/{r.length} met{missed ? <> · <span style={{ color: 'var(--orange-ink)' }}>{missed} missed</span></> : null}</span> : <span className="small muted">No targets</span>}
                  </button>
                );
              })}
            </div>
          ) : <Empty title="History appears after your first full period" />}
        </Card>
      </div>

      {form && <TargetForm kind={form.kind} id={form.id} period={period} periodStart={ps} onClose={() => setForm(null)} />}
      {moving && <MoveTarget row={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}

function TargetForm({ kind, id, period: p0, periodStart: ps, onClose }: { kind: 'recurring' | 'one-off'; id?: string; period: Period; periodStart: string; onClose: () => void }) {
  const v = useCycle();
  const ui = useUI();
  const existing = id ? v.recurring.find((r) => r.id === id) : undefined;
  const [period, setPeriod] = useState<Period>(existing?.period ?? p0);
  const [metric, setMetric] = useState<TargetMetric>(existing?.metric ?? 'questions');
  const [subjectId, setSubject] = useState<string | null>(existing?.subjectId ?? null);
  const [amount, setAmount] = useState<number | null>(existing?.amount ?? null);
  const [note, setNote] = useState('');
  const [start, setStart] = useState(ps);
  const ok = !!amount && amount > 0;
  const save = () => {
    if (!ok) return;
    if (kind === 'recurring') {
      A.saveRecurring({ id: existing?.id ?? newId('rt'), cycleId: v.cycle.id, period, metric, subjectId, amount: amount!, from: existing?.from ?? periodStart(period, ui.today), to: null }, ui.today);
    } else {
      A.saveOneOff({ id: newId('ot'), cycleId: v.cycle.id, period, periodStart: periodStart(period, start), metric, subjectId, amount: amount!, note, movedFrom: null });
    }
    ui.toast('Target saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={existing ? 'Edit repeating target' : kind === 'recurring' ? 'New repeating target' : 'New one-time target'}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok} onClick={save}>Save target</button></>}>
      <div className="form-grid">
        <Field label="How often"><select className="select" value={period} onChange={(e) => setPeriod(e.target.value as Period)}><option value="day">Every day</option><option value="week">Every week</option><option value="month">Every month</option></select></Field>
        <Field label="What"><select className="select" aria-label="Target type" value={metric} onChange={(e) => setMetric(e.target.value as TargetMetric)}>{METRICS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
        <Field label={metric === 'hours' ? 'Hours' : 'How many'}><NumInput aria-label="Amount" value={amount} step={metric === 'hours' ? 0.5 : 1} allowEmpty onChange={setAmount} /></Field>
        <Field label="Subject"><select className="select" value={subjectId ?? ''} onChange={(e) => setSubject(e.target.value || null)}><option value="">All subjects</option>{v.idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        {kind === 'one-off' && <>
          <Field label={period === 'day' ? 'Day' : period === 'week' ? 'Any day in the week' : 'Any day in the month'}><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Note" className="wide"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </>}
      </div>
      {existing && <p className="small muted">The new amount applies from this {period}. Earlier {period}s keep {fmtAmount(existing.metric, existing.amount)}.</p>}
    </Modal>
  );
}

function MoveTarget({ row, onClose }: { row: TargetRow; onClose: () => void }) {
  const ui = useUI();
  const [date, setDate] = useState(A.defaultMoveDate(row.period, row.periodStart, ui.today));
  return (
    <Modal open onClose={onClose} title="Move to another day"
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => { A.moveTarget(row, date, ui.today); ui.toast('Moved — the missed target stays in your history'); onClose(); }}>Move {fmtAmount(row.metric, row.remaining)}</button></>}>
      <Alert tone="info">{fmtAmount(row.metric, row.remaining)} {metricLabel(row.metric).toLowerCase()} left from {periodTitle(row.period, row.periodStart)}. It stays recorded as missed; a one-time target is added to the {row.period} you choose.</Alert>
      <Field label={row.period === 'day' ? 'New day' : `Any day in the new ${row.period}`}><input className="input" type="date" value={date} min={ui.today} onChange={(e) => setDate(e.target.value)} /></Field>
      <p className="small muted">Lands in: {periodTitle(row.period, periodStart(row.period, date))} (ends {fmtDate(periodEnd(row.period, date))}). {plural(1, 'target')} will be added.</p>
    </Modal>
  );
}
