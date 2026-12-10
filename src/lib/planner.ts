import { blockMinutes, dayOfWeek, toMin } from './dates';
import { newId } from './defaults';
import type { HHMM, ISODate, Session, TemplateBlock } from './types';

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

function busyIntervals(blocks: { start: HHMM; end: HHMM }[]): { a: number; b: number }[] {
  return blocks.map((b) => {
    const a = toMin(b.start);
    let e = toMin(b.end);
    if (e <= a) e += 1440;
    return { a, b: e };
  });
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
