import { dateOf, dayOfWeek, periodEnd, periodStart } from './dates';
import { subjectOf, topicsUnder } from './syllabus';
import type { ISODate, Period, TargetMetric } from './types';
import type { CycleView } from './view';

export const METRICS: { value: TargetMetric; label: string; unit: string }[] = [
  { value: 'hours', label: 'Study hours', unit: 'h' },
  { value: 'topics', label: 'Topics completed', unit: 'topics' },
  { value: 'questions', label: 'Questions solved', unit: 'questions' },
  { value: 'pyqs', label: 'PYQs solved', unit: 'PYQs' },
  { value: 'revisions', label: 'Revisions done', unit: 'revisions' },
  { value: 'tests', label: 'Tests attempted', unit: 'tests' },
];
export const metricLabel = (m: TargetMetric) => METRICS.find((x) => x.value === m)?.label ?? m;

/** Actual progress for a metric between two dates (inclusive), from saved records only. */
export function actualFor(v: CycleView, metric: TargetMetric, subjectId: string | null, from: ISODate, to: ISODate): number {
  const inR = (d: string | null | undefined) => !!d && d >= from && d <= to;
  const subj = (id: string | null | undefined) => !subjectId || id === subjectId;
  switch (metric) {
    case 'hours':
      return v.studyLogs.filter((l) => inR(l.date) && subj(l.subjectId)).reduce((a, l) => a + l.minutes, 0) / 60;
    case 'topics': {
      const topics = subjectId ? topicsUnder(v.idx, subjectId) : v.idx.topics;
      return topics.filter((t) => inR(v.prog[t.id]?.completionDate)).length;
    }
    case 'questions':
      return v.logs.filter((l) => inR(l.date) && subj(l.subjectId)).reduce((a, l) => a + l.attempted, 0);
    case 'pyqs':
      return v.logs.filter((l) => inR(l.date) && subj(l.subjectId) && l.type === 'pyq').reduce((a, l) => a + l.attempted, 0);
    case 'revisions':
      return v.revisions.filter((r) => r.status === 'done' && inR(r.doneDate) && subj(r.subjectId)).length;
    case 'tests': {
      const internal = v.attempts.filter((a) => a.submittedAt && inR(dateOf(a.submittedAt)) && (!subjectId || a.snapshot.some((q) => q.subjectId === subjectId))).length;
      const ext = subjectId ? 0 : v.external.filter((e) => inR(e.date)).length;
      return internal + ext;
    }
  }
}

export interface TargetRow {
  key: string;
  kind: 'recurring' | 'one-off';
  id: string;
  period: Period;
  periodStart: ISODate;
  periodEnd: ISODate;
  metric: TargetMetric;
  subjectId: string | null;
  amount: number;
  actual: number;
  remaining: number;
  pct: number;
  state: 'done' | 'open' | 'missed' | 'moved';
  note: string;
}

/** Targets that apply to the period containing `date`. Daily recurring targets skip rest days. */
export function targetsFor(v: CycleView, period: Period, date: ISODate, today: ISODate): TargetRow[] {
  const ps = periodStart(period, date);
  const pe = periodEnd(period, date);
  const rows: TargetRow[] = [];
  const restDay = period === 'day' && !v.cycle.studyDays.includes(dayOfWeek(ps));
  const mk = (kind: TargetRow['kind'], id: string, metric: TargetMetric, subjectId: string | null, amount: number, note: string): TargetRow => {
    const key = kind === 'recurring' ? `r:${id}:${ps}` : `o:${id}`;
    const actual = round1(actualFor(v, metric, subjectId, ps, pe));
    const moved = v.moves.some((m) => m.key === key);
    const done = actual >= amount;
    const state: TargetRow['state'] = done ? 'done' : moved ? 'moved' : pe < today ? 'missed' : 'open';
    return {
      key, kind, id, period, periodStart: ps, periodEnd: pe, metric, subjectId, amount, actual,
      remaining: round1(Math.max(0, amount - actual)), pct: amount > 0 ? Math.min(1, actual / amount) : 0, state, note,
    };
  };
  if (!restDay) {
    for (const r of v.recurring) {
      if (r.period !== period) continue;
      if (r.from > ps || (r.to && r.to < ps)) continue;
      if (ps < periodStart(period, v.cycle.startDate)) continue;
      rows.push(mk('recurring', r.id, r.metric, r.subjectId, r.amount, ''));
    }
  }
  for (const t of v.targets) {
    if (t.period !== period || t.periodStart !== ps) continue;
    rows.push(mk('one-off', t.id, t.metric, t.subjectId, t.amount, t.note || (t.movedFrom ? `Moved from ${t.movedFrom}` : '')));
  }
  return rows;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function fmtAmount(metric: TargetMetric, n: number): string {
  if (metric === 'hours') return `${round1(n)}h`;
  return String(round1(n));
}

/** For subject-level labels. */
export function subjectLabel(v: CycleView, id: string | null): string {
  if (!id) return 'All subjects';
  return subjectOf(v.idx, id)?.name ?? 'Removed subject';
}
