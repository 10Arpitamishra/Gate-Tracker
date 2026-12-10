import { addDays, blockMinutes, dayOfWeek, fromMin, toMin } from './dates';
import { newId } from './defaults';
import { topicCalc, type SylIndex } from './syllabus';
import type { Cycle, HHMM, ISODate, Revision, Session, TemplateBlock, TopicProgress } from './types';

export const STUDY_KINDS = new Set(['study']);

export function sessionMinutes(s: Pick<Session, 'start' | 'end'>): number {
  return blockMinutes(s.start, s.end);
}
export function plannedStudyMin(sessions: Session[], date: ISODate): number {
  return sessions.filter((s) => s.date === date && s.kind === 'study' && s.status !== 'moved').reduce((a, s) => a + sessionMinutes(s), 0);
}

/** A session in the past that was never marked done, partial or moved counts as missed (the record itself is kept). */
export function effectiveStatus(s: Session, today: ISODate): Session['status'] {
  if (s.status === 'planned' && s.date < today && s.kind === 'study') return 'missed';
  return s.status;
}

/** Minutes of a missed/partial session still to be made up. */
export function pendingMinutes(s: Session, today: ISODate): number {
  if (s.dismissed || s.movedTo || s.kind !== 'study') return 0;
  if (s.status === 'partial' && s.date >= today) return 0;
  const st = effectiveStatus(s, today);
  if (st === 'missed') return sessionMinutes(s);
  if (st === 'partial') return Math.max(0, sessionMinutes(s) - (s.actualMin ?? 0));
  return 0;
}

interface Interval { a: number; b: number }
function busyIntervals(blocks: { start: HHMM; end: HHMM }[]): Interval[] {
  return blocks.map((b) => {
    const a = toMin(b.start);
    let e = toMin(b.end);
    if (e <= a) e += 1440;
    return { a, b: e };
  }).sort((x, y) => x.a - y.a);
}

function dayWindow(cycle: Pick<Cycle, 'wakeTime' | 'sleepTime'>): Interval {
  const a = toMin(cycle.wakeTime);
  let b = toMin(cycle.sleepTime);
  if (b <= a) b = 1439; // sleeping after midnight: plan up to the end of the day
  return { a, b };
}

/** First free slot of `minutes` between wake-up and sleep that does not overlap anything already planned. */
export function findFreeSlot(busy: { start: HHMM; end: HHMM }[], cycle: Pick<Cycle, 'wakeTime' | 'sleepTime'>, minutes: number, notBefore = 0): HHMM | null {
  const w = dayWindow(cycle);
  const iv = busyIntervals(busy);
  let t = Math.max(w.a, notBefore);
  for (const b of iv) {
    if (b.a - t >= minutes && t + minutes <= w.b) return fromMin(t);
    if (b.b > t) t = b.b;
  }
  return t + minutes <= w.b ? fromMin(t) : null;
}

export interface CatchUpProposal { sessionId: string; title: string; date: ISODate; start: HHMM; end: HHMM; minutes: number }
export interface CatchUpPlan { proposals: CatchUpProposal[]; unplacedMin: number; daysUsed: number }

/**
 * Spread missed work over the coming study days without overloading any day:
 * each day gets at most `maxCatchUpMinPerDay` extra minutes and never more than the free study capacity
 * (daily study hours minus what is already planned). Long sessions are split.
 */
export function planCatchUp(opts: { pending: { session: Session; minutes: number }[]; cycle: Cycle; sessions: Session[]; from: ISODate; horizonDays?: number; nowMin?: number }): CatchUpPlan {
  const { cycle } = opts;
  const horizon = opts.horizonDays ?? 14;
  const capPerDay = Math.max(15, cycle.maxCatchUpMinPerDay);
  const proposals: CatchUpProposal[] = [];
  const queue = opts.pending.map((p) => ({ ...p })).filter((p) => p.minutes > 0);
  const added: Session[] = [];
  const daysUsed = new Set<string>();
  for (let i = 0; i < horizon && queue.length; i++) {
    const date = addDays(opts.from, i);
    if (!cycle.studyDays.includes(dayOfWeek(date))) continue;
    const dayAll = [...opts.sessions, ...added].filter((s) => s.date === date && s.status !== 'moved');
    const capacity = Math.max(0, cycle.hoursPerDay * 60 - plannedStudyMin([...opts.sessions, ...added], date));
    let room = Math.min(capPerDay, capacity);
    while (room >= 15 && queue.length) {
      const item = queue[0];
      const mins = Math.min(item.minutes, room);
      const start = findFreeSlot(dayAll.concat(added.filter((s) => s.date === date)), cycle, mins, i === 0 ? opts.nowMin ?? 0 : 0);
      if (!start) break;
      const end = fromMin(toMin(start) + mins);
      proposals.push({ sessionId: item.session.id, title: item.session.title || 'Catch-up', date, start, end, minutes: mins });
      added.push({ ...item.session, id: newId('tmp'), date, start, end, status: 'planned' });
      daysUsed.add(date);
      room -= mins;
      item.minutes -= mins;
      if (item.minutes <= 0) queue.shift();
    }
  }
  return { proposals, unplacedMin: queue.reduce((a, q) => a + q.minutes, 0), daysUsed: daysUsed.size };
}

export interface SuggestOptions {
  cycle: Cycle;
  idx: SylIndex;
  progress: Record<string, TopicProgress>;
  template: TemplateBlock[];
  sessions: Session[];
  revisions: Revision[];
  from: ISODate;
  days: number;
  /** Minutes past midnight right now; on the first day nothing is suggested before this. */
  nowMin?: number;
  blockMin?: number;
  breakMin?: number;
}

/**
 * Suggest study sessions for days that have no study sessions yet.
 * Respects wake/sleep time, study days, the weekly timetable's fixed blocks (work, college, coaching,
 * personal) and anything already planned. Topics come from unfinished syllabus topics, high-priority
 * subjects first. It never changes or removes existing sessions.
 */
export function suggestSessions(o: SuggestOptions): Session[] {
  const blockMin = o.blockMin ?? 90;
  const breakMin = o.breakMin ?? 15;
  const pri = (sid: string) => o.cycle.subjectPriority[sid] ?? 2;
  const subjectOfTopic = (tid: string) => {
    let n = o.idx.byId.get(tid);
    while (n?.parentId) n = o.idx.byId.get(n.parentId);
    return n?.id ?? '';
  };
  const queue = o.idx.topics
    .filter((t) => topicCalc(o.idx, o.progress, t.id, o.cycle.completedFrom).state !== 'completed')
    .sort((a, b) => pri(subjectOfTopic(a.id)) - pri(subjectOfTopic(b.id)));
  let qi = 0;
  const out: Session[] = [];
  const now = new Date().toISOString();
  for (let i = 0; i < o.days; i++) {
    const date = addDays(o.from, i);
    const dow = dayOfWeek(date);
    if (!o.cycle.studyDays.includes(dow)) continue;
    const existing = o.sessions.filter((s) => s.date === date && s.status !== 'moved');
    if (existing.some((s) => s.kind === 'study')) continue; // the student already planned this day
    const fixed = o.template.filter((b) => b.day === dow && b.kind !== 'study');
    const busy: { start: HHMM; end: HHMM }[] = [...existing, ...fixed];
    let remaining = Math.round(o.cycle.hoursPerDay * 60);
    const dueRev = o.revisions.filter((r) => r.status === 'pending' && r.dueDate <= date);
    let cursor = i === 0 ? o.nowMin ?? 0 : 0;
    let first = true;
    while (remaining >= 20) {
      let len = Math.min(blockMin, remaining);
      let title = '';
      let topicId: string | null = null;
      let subjectId: string | null = null;
      if (first && dueRev.length) {
        len = Math.min(remaining, Math.max(30, Math.min(60, dueRev.length * 20)));
        title = `Revision (${dueRev.length} topic${dueRev.length > 1 ? 's' : ''} due)`;
        subjectId = dueRev[0].subjectId;
      } else {
        const t = queue[qi % Math.max(1, queue.length)];
        qi++;
        if (t) {
          topicId = t.id;
          subjectId = subjectOfTopic(t.id);
          const mode = o.cycle.strategy === 'concepts-with-practice' ? (qi % 2 ? 'Concept + practice' : 'Practice') : o.cycle.strategy === 'revision-mocks' ? 'Practice' : 'Study';
          title = `${mode}: ${t.name}`;
        } else {
          title = 'Practice and revision';
        }
      }
      first = false;
      const start = findFreeSlot(busy, o.cycle, len, cursor);
      if (!start) break;
      const end = fromMin(toMin(start) + len);
      const chapterId = topicId ? o.idx.byId.get(topicId)?.parentId ?? null : null;
      const s: Session = {
        id: newId('se'), cycleId: o.cycle.id, date, kind: 'study', title, start, end, subjectId, chapterId, topicId,
        questionTarget: null, notes: 'Suggested — edit or delete freely.', status: 'planned', actualMin: null,
        source: 'suggested', movedTo: null, movedFrom: null, createdAt: now,
      };
      out.push(s);
      busy.push(s);
      cursor = toMin(end) + breakMin;
      remaining -= len;
    }
  }
  return out;
}

/** Sessions for one date copied from the student's own weekly timetable. */
export function sessionsFromTemplate(template: TemplateBlock[], cycleId: string, date: ISODate): Session[] {
  const dow = dayOfWeek(date);
  const now = new Date().toISOString();
  return template.filter((b) => b.cycleId === cycleId && b.day === dow).map((b) => ({
    id: newId('se'), cycleId, date, kind: b.kind, title: b.title, start: b.start, end: b.end, subjectId: b.subjectId,
    chapterId: b.chapterId, topicId: b.topicId, questionTarget: b.questionTarget, notes: b.notes, status: 'planned',
    actualMin: null, source: 'weekly', movedTo: null, movedFrom: null, createdAt: now,
  }));
}

/** Overlap check used by the session form. */
export function overlaps(a: { start: HHMM; end: HHMM }, b: { start: HHMM; end: HHMM }): boolean {
  const [x] = busyIntervals([a]);
  const [y] = busyIntervals([b]);
  return x.a < y.b && y.a < x.b;
}

/** The next quarter hour from now, in minutes past midnight (used so nothing is planned in the past today). */
export function nowRoundedMin(d = new Date()): number {
  return Math.ceil((d.getHours() * 60 + d.getMinutes()) / 15) * 15;
}
