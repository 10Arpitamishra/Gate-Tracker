import { toCSV } from '../lib/csv';
import { blockMinutes, dateOf } from '../lib/dates';
import { nodeName } from '../lib/syllabus';
import { MISTAKE_TYPES } from '../lib/types';
import type { CycleView } from '../lib/view';

const cols = (keys: string[]) => keys.map((k) => ({ key: k, label: k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }));

/** CSV exports for the records of one cycle. */
export function exportsFor(v: CycleView) {
  const n = (id: string | null | undefined) => (id ? nodeName(v.idx, id, '') : '');
  const base = v.cycle.name;
  return [
    {
      label: 'Questions practised', file: `${base} questions.csv`,
      csv: () => toCSV(v.logs.map((l) => ({ date: l.date, subject: n(l.subjectId), chapter: n(l.chapterId), topic: n(l.topicId), source: l.source, pyq_year: l.pyqYear ?? '', type: l.type, difficulty: l.difficulty, attempted: l.attempted, correct: l.correct, incorrect: l.incorrect, unattempted: l.unattempted, time_min: l.timeMin, notes: l.notes })),
        cols(['date', 'subject', 'chapter', 'topic', 'source', 'pyq_year', 'type', 'difficulty', 'attempted', 'correct', 'incorrect', 'unattempted', 'time_min', 'notes'])),
    },
    {
      label: 'Study log', file: `${base} study log.csv`,
      csv: () => toCSV(v.studyLogs.map((l) => ({ date: l.date, minutes: l.minutes, subject: n(l.subjectId), topic: n(l.topicId), source: l.source, studied: l.studied, completed: l.completed, not_completed: l.notCompleted, questions: l.questions, problems: l.problems, next: l.next })),
        cols(['date', 'minutes', 'subject', 'topic', 'source', 'studied', 'completed', 'not_completed', 'questions', 'problems', 'next'])),
    },
    {
      label: 'Timetable sessions', file: `${base} sessions.csv`,
      csv: () => toCSV(v.sessions.map((s) => ({ date: s.date, start: s.start, end: s.end, planned_min: blockMinutes(s.start, s.end), type: s.kind, title: s.title, subject: n(s.subjectId), topic: n(s.topicId), status: s.status, actual_min: s.actualMin ?? '', source: s.source })),
        cols(['date', 'start', 'end', 'planned_min', 'type', 'title', 'subject', 'topic', 'status', 'actual_min', 'source'])),
    },
    {
      label: 'Mock results', file: `${base} mocks.csv`,
      csv: () => toCSV([
        ...v.attempts.filter((a) => a.result).map((a) => ({ date: dateOf(a.submittedAt!), name: a.name, where: 'In this app', type: a.testType, score: a.result!.score, max: a.result!.maxScore, correct: a.result!.correct, incorrect: a.result!.incorrect, unattempted: a.result!.unattempted, time_min: Math.round(a.result!.timeSec / 60) })),
        ...v.external.map((e) => ({ date: e.date, name: e.name, where: e.provider || 'External', type: e.testType, score: e.score, max: e.maxScore, correct: e.correct, incorrect: e.incorrect, unattempted: e.unattempted, time_min: e.timeMin })),
      ], cols(['date', 'name', 'where', 'type', 'score', 'max', 'correct', 'incorrect', 'unattempted', 'time_min'])),
    },
    {
      label: 'Revisions', file: `${base} revisions.csv`,
      csv: () => toCSV(v.revisions.map((r) => ({ topic: n(r.topicId), subject: n(r.subjectId), number: r.number, due: r.dueDate, status: r.status, done: r.doneDate ?? '', time_min: r.timeMin ?? '', confidence: r.confidence ?? '', accuracy: r.accuracy ?? '', mistakes: r.mistakes ?? '' })),
        cols(['topic', 'subject', 'number', 'due', 'status', 'done', 'time_min', 'confidence', 'accuracy', 'mistakes'])),
    },
    {
      label: 'Error notebook', file: `${base} mistakes.csv`,
      csv: () => toCSV(v.errors.map((e) => ({ date: e.date, subject: n(e.subjectId), topic: n(e.topicId), reference: e.reference, type: MISTAKE_TYPES.find((m) => m[0] === e.mistakeType)?.[1], what_went_wrong: e.whatWrong, explanation: e.explanation, solution: e.solution, formula: e.formula, status: e.status })),
        cols(['date', 'subject', 'topic', 'reference', 'type', 'what_went_wrong', 'explanation', 'solution', 'formula', 'status'])),
    },
  ];
}
