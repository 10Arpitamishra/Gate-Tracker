import { addDays, diffDays } from './dates';
import type { ISODate, Revision } from './types';

/**
 * Revision dates are counted from the day a topic was completed: with intervals [1,3,7,15,30]
 * revision 1 is due on day +1, revision 2 on day +3 … revision 5 on day +30.
 */
export function dueDateFor(baseDate: ISODate, intervals: number[], number: number): ISODate | null {
  const gap = intervals[number - 1];
  return gap === undefined ? null : addDays(baseDate, gap);
}

/** The base date of a topic's revision chain (completion date the first revision was counted from). */
export function chainBase(revs: Revision[], intervals: number[]): ISODate | null {
  const first = revs.filter((r) => r.number === 1).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  if (!first) return null;
  return addDays(first.rescheduledFrom ?? first.dueDate, -(intervals[0] ?? 0));
}

export interface NextSuggestion { normal: ISODate | null; suggested: ISODate | null; earlier: boolean; reason: string }

/**
 * After a revision is done, work out when the next one should be.
 * Normal: on the planned interval from the completion date (never earlier than tomorrow).
 * When it went poorly (confidence ≤ 2 or accuracy < 60%) we suggest revising sooner: half the gap.
 */
export function suggestNext(opts: { base: ISODate; intervals: number[]; doneNumber: number; doneDate: ISODate; confidence: number | null; accuracy: number | null }): NextSuggestion {
  const nextNo = opts.doneNumber + 1;
  let normal = dueDateFor(opts.base, opts.intervals, nextNo);
  if (normal && normal <= opts.doneDate) normal = addDays(opts.doneDate, 1);
  const poor = (opts.confidence !== null && opts.confidence <= 2) || (opts.accuracy !== null && opts.accuracy < 60);
  if (!poor) return { normal, suggested: normal, earlier: false, reason: '' };
  const gap = normal ? Math.max(2, diffDays(opts.doneDate, normal)) : Math.max(2, opts.intervals[opts.intervals.length - 1] ?? 7);
  const sooner = addDays(opts.doneDate, Math.max(1, Math.floor(gap / 2)));
  const why = opts.accuracy !== null && opts.accuracy < 60 ? `accuracy was ${Math.round(opts.accuracy)}%` : 'confidence was low';
  return { normal, suggested: sooner, earlier: true, reason: `This revision felt hard (${why}), so revising a little sooner usually helps.` };
}

export type RevBucket = 'today' | 'overdue' | 'upcoming' | 'done';
export function revBucket(r: Revision, today: ISODate): RevBucket {
  if (r.status !== 'pending') return 'done';
  if (r.dueDate < today) return 'overdue';
  if (r.dueDate === today) return 'today';
  return 'upcoming';
}
