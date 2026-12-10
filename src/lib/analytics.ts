import { addDays, dateOf, datesBetween, periodStart, weekStart } from './dates';
import { examDate, type CycleView } from './view';
import { subjectOf, topicCalc, topicOf } from './syllabus';
import { PYQ_STATUS, type ISODate, type SyllabusNode } from './types';

export interface TopicStat {
  attempted: number; correct: number; incorrect: number; unattempted: number; timeMin: number; questionTimeMin: number;
  pyqs: number; mockCorrect: number; mockIncorrect: number; errors: number; openErrors: number;
  revisionsDone: number; revisionsOverdue: number; revisionsPending: number;
}
const blank = (): TopicStat => ({
  attempted: 0, correct: 0, incorrect: 0, unattempted: 0, timeMin: 0, questionTimeMin: 0, pyqs: 0, mockCorrect: 0, mockIncorrect: 0,
  errors: 0, openErrors: 0, revisionsDone: 0, revisionsOverdue: 0, revisionsPending: 0,
});

const statCache = new WeakMap<CycleView, Map<string, Map<string, TopicStat>>>();

/** Per-topic totals from question logs, mock answers, study time, mistakes and revisions. Subtopic records roll up to their topic. */
export function topicStats(v: CycleView, today: ISODate): Map<string, TopicStat> {
  let byDay = statCache.get(v);
  if (!byDay) { byDay = new Map(); statCache.set(v, byDay); }
  const hit = byDay.get(today);
  if (hit) return hit;
  const m = new Map<string, TopicStat>();
  const get = (id: string | null | undefined) => {
    const t = topicOf(v.idx, id);
    if (!t) return null;
    let s = m.get(t.id);
    if (!s) { s = blank(); m.set(t.id, s); }
    return s;
  };
  for (const l of v.logs) {
    const s = get(l.topicId);
    if (!s) continue;
    s.attempted += l.attempted; s.correct += l.correct; s.incorrect += l.incorrect; s.unattempted += l.unattempted;
    s.questionTimeMin += l.timeMin;
    if (l.type === 'pyq') s.pyqs += l.attempted;
  }
  for (const a of v.attempts) {
    if (!a.result) continue;
    const res = new Map(a.result.questions.map((q) => [q.qid, q]));
    for (const q of a.snapshot) {
      const s = get(q.topicId);
      const r = res.get(q.id);
      if (!s || !r) continue;
      if (r.status === 'correct') s.mockCorrect++;
      if (r.status === 'incorrect') s.mockIncorrect++;
    }
  }
  for (const l of v.studyLogs) { const s = get(l.topicId); if (s) s.timeMin += l.minutes; }
  for (const [id, p] of Object.entries(v.prog)) { if (p.extraMinutes) { const s = get(id); if (s) s.timeMin += p.extraMinutes; } }
  for (const e of v.errors) { const s = get(e.topicId); if (s) { s.errors++; if (e.status !== 'resolved') s.openErrors++; } }
  for (const r of v.revisions) {
    const s = get(r.topicId);
    if (!s) continue;
    if (r.status === 'done') s.revisionsDone++;
    else if (r.status === 'pending') { s.revisionsPending++; if (r.dueDate < today) s.revisionsOverdue++; }
  }
  byDay.set(today, m);
  return m;
}

export function accuracyOf(s: Pick<TopicStat, 'correct' | 'incorrect' | 'mockCorrect' | 'mockIncorrect'>): number | null {
  const c = s.correct + s.mockCorrect, i = s.incorrect + s.mockIncorrect;
  return c + i ? c / (c + i) : null;
}

export type WeakReason = 'accuracy' | 'mistakes' | 'pyq' | 'revision' | 'recall' | 'confidence';
export interface WeakTopic { topic: SyllabusNode; subject: SyllabusNode | undefined; reasons: { kind: WeakReason; text: string; tip: string }[]; accuracy: number | null }

/**
 * Topics that need attention, with plain-language reasons and a practical next step.
 * Only topics with real evidence appear: enough attempted questions, recorded mistakes, low confidence the
 * student set, overdue revisions, or a concept marked done with PYQs still pending.
 */
export function weakTopics(v: CycleView, today: ISODate, minQuestions = 5): WeakTopic[] {
  const stats = topicStats(v, today);
  const out: WeakTopic[] = [];
  for (const t of v.idx.topics) {
    const s = stats.get(t.id) ?? blank();
    const p = v.prog[t.id];
    const reasons: WeakTopic['reasons'] = [];
    const acc = accuracyOf(s);
    const tried = s.correct + s.incorrect + s.mockCorrect + s.mockIncorrect;
    if (acc !== null && tried >= minQuestions && acc < 0.6) {
      reasons.push({ kind: 'accuracy', text: `Accuracy is ${Math.round(acc * 100)}% over ${tried} questions`, tip: 'Re-read the concept, then try 10–15 easier questions before harder ones.' });
    }
    if (s.openErrors >= 2) {
      reasons.push({ kind: 'mistakes', text: `${s.openErrors} mistakes still open in your error notebook`, tip: 'Go through these mistakes and redo each question without looking at the solution.' });
    }
    const status = p?.status ?? 0;
    const calc = topicCalc(v.idx, v.prog, t.id, v.cycle.completedFrom);
    const pyqGoal = p?.pyqTarget ?? 0;
    if ((calc.state === 'completed' || status >= 2) && status < PYQ_STATUS && (pyqGoal ? s.pyqs < pyqGoal : s.pyqs === 0)) {
      reasons.push({ kind: 'pyq', text: pyqGoal ? `PYQs: ${s.pyqs} of ${pyqGoal} done` : 'Concept done but no PYQs logged yet', tip: 'Solve the previous-year questions for this topic while the concept is fresh.' });
    }
    if (s.revisionsOverdue > 0) {
      reasons.push({ kind: 'revision', text: `${s.revisionsOverdue} revision${s.revisionsOverdue > 1 ? 's' : ''} overdue`, tip: 'A short 20-minute revision today keeps it from slipping.' });
    }
    const lastRev = v.revisions.filter((r) => r.topicId === t.id && r.status === 'done').sort((a, b) => (b.doneDate ?? '').localeCompare(a.doneDate ?? ''))[0];
    if (lastRev && ((lastRev.accuracy !== null && lastRev.accuracy < 60) || (lastRev.confidence !== null && lastRev.confidence <= 2))) {
      reasons.push({ kind: 'recall', text: `Your last revision went poorly${lastRev.accuracy !== null ? ` (${Math.round(lastRev.accuracy)}% accuracy)` : ''}`, tip: 'Go back to your notes and formulas for this topic before the next revision.' });
    }
    if (p?.confidence !== null && p?.confidence !== undefined && p.confidence <= 2) {
      reasons.push({ kind: 'confidence', text: `You rated your confidence ${p.confidence}/5`, tip: 'Pick one sub-part you find hardest and spend one focused session on it.' });
    }
    if (reasons.length) out.push({ topic: t, subject: subjectOf(v.idx, t.id), reasons, accuracy: acc });
  }
  return out.sort((a, b) => b.reasons.length - a.reasons.length || (a.accuracy ?? 1) - (b.accuracy ?? 1));
}

// ───────── Time series ─────────
export function minutesByDate(v: CycleView): Map<ISODate, number> {
  const m = new Map<ISODate, number>();
  for (const l of v.studyLogs) m.set(l.date, (m.get(l.date) ?? 0) + l.minutes);
  return m;
}
export function dailySeries(v: CycleView, days: number, today: ISODate): { date: ISODate; minutes: number }[] {
  const m = minutesByDate(v);
  return datesBetween(addDays(today, -(days - 1)), today).map((d) => ({ date: d, minutes: m.get(d) ?? 0 }));
}
export function bucketSeries(v: CycleView, period: 'week' | 'month', count: number, today: ISODate): { start: ISODate; minutes: number; planned: number }[] {
  const m = minutesByDate(v);
  const starts: ISODate[] = [];
  let s = periodStart(period, today);
  for (let i = 0; i < count; i++) {
    starts.unshift(s);
    s = period === 'week' ? addDays(s, -7) : periodStart('month', addDays(s, -1));
  }
  const keyOf = (d: ISODate) => (period === 'week' ? weekStart(d) : periodStart('month', d));
  const out = starts.map((st) => ({ start: st, minutes: 0, planned: 0 }));
  const map = new Map(out.map((o) => [o.start, o]));
  for (const [d, min] of m) { const o = map.get(keyOf(d)); if (o) o.minutes += min; }
  for (const se of v.sessions) {
    if (se.kind !== 'study' || se.status === 'moved') continue;
    const o = map.get(keyOf(se.date));
    if (o) o.planned += blockLen(se.start, se.end);
  }
  return out;
}
const blockLen = (a: string, b: string) => { const x = +a.slice(0, 2) * 60 + +a.slice(3); let y = +b.slice(0, 2) * 60 + +b.slice(3); if (y <= x) y += 1440; return y - x; };

/** Consistency over the last N days: share of study days with at least `minMinutes` logged, plus current streak. */
export function consistency(v: CycleView, today: ISODate, days = 30, minMinutes = 30): { studyDays: number; activeDays: number; ratio: number | null; streak: number } {
  const m = minutesByDate(v);
  let studyDays = 0, activeDays = 0;
  const start = v.cycle.startDate > addDays(today, -(days - 1)) ? v.cycle.startDate : addDays(today, -(days - 1));
  for (const d of datesBetween(start, today)) {
    const isStudy = v.cycle.studyDays.includes(new Date(d + 'T00:00').getDay());
    if (!isStudy) continue;
    studyDays++;
    if ((m.get(d) ?? 0) >= minMinutes) activeDays++;
  }
  // streak: consecutive study days up to today (today counts only if already logged)
  let streak = 0;
  for (let d = today, i = 0; i < 400; i++, d = addDays(d, -1)) {
    const isStudy = v.cycle.studyDays.includes(new Date(d + 'T00:00').getDay());
    const ok = (m.get(d) ?? 0) >= minMinutes;
    if (!isStudy) continue;
    if (ok) streak++;
    else if (d !== today) break;
  }
  return { studyDays, activeDays, ratio: studyDays ? activeDays / studyDays : null, streak };
}

export interface MockPoint { date: ISODate; name: string; score: number; max: number; pct: number; accuracy: number | null; kind: 'app' | 'external'; id: string; testType: string }
export function mockHistory(v: CycleView): MockPoint[] {
  const pts: MockPoint[] = [];
  for (const a of v.attempts) {
    if (!a.result || !a.submittedAt) continue;
    pts.push({ date: dateOf(a.submittedAt), name: a.name, score: a.result.score, max: a.result.maxScore, pct: a.result.maxScore ? a.result.score / a.result.maxScore : 0, accuracy: a.result.accuracy, kind: 'app', id: a.id, testType: a.testType });
  }
  for (const e of v.external) {
    const tried = e.correct + e.incorrect;
    pts.push({ date: e.date, name: e.name, score: e.score, max: e.maxScore, pct: e.maxScore ? e.score / e.maxScore : 0, accuracy: tried ? e.correct / tried : null, kind: 'external', id: e.id, testType: e.testType });
  }
  return pts.sort((a, b) => a.date.localeCompare(b.date));
}

export function nextMilestone(v: CycleView, today: ISODate) {
  return milestoneList(v).filter((m) => !m.done && m.when && m.when >= today)[0] ?? null;
}
export function milestoneDate(v: CycleView, m: CycleView['milestones'][number]): ISODate | null {
  if (m.done && m.doneDate) return m.date ?? m.doneDate;
  if (m.anchor === 'fixed') return m.date;
  const ex = examDate(v.cycle);
  return ex ? addDays(ex, -m.daysBefore) : null;
}
export function milestoneList(v: CycleView) {
  return v.milestones.map((m) => ({ ...m, when: milestoneDate(v, m) })).sort((a, b) => (a.when ?? '9999').localeCompare(b.when ?? '9999'));
}
