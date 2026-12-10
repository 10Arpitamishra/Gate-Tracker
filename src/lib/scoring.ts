/** Does a pattern section cover this subject? A section with no subjects listed takes every subject not listed elsewhere. */
export function sectionHas(sec: { subjectIds: string[] }, subjectId: string, all: { subjectIds: string[] }[]): boolean {
  return sec.subjectIds.length ? sec.subjectIds.includes(subjectId) : !all.some((s) => s.subjectIds.includes(subjectId));
}

import type { AnswerState, AttemptResult, BankQuestion, MockAttempt, MockPattern, QuestionResult } from './types';

type Penalties = Pick<MockPattern, 'mcqPenalty1' | 'mcqPenalty2' | 'msqPenalty' | 'natPenalty'>;

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function isAnswered(a: AnswerState | undefined): boolean {
  if (!a || a.value === null) return false;
  if (Array.isArray(a.value)) return a.value.length > 0;
  return String(a.value).trim() !== '' && Number.isFinite(Number(a.value));
}

/**
 * GATE marking (defaults, editable per cycle):
 * MCQ: +marks if correct; wrong 1-mark → −1/3, wrong 2-mark → −2/3.
 * MSQ: full marks only when exactly the right options are chosen; no partial marks, no negative marks.
 * NAT: full marks when the value is within the answer range (inclusive); no negative marks.
 */
export function scoreQuestion(q: BankQuestion, a: AnswerState | undefined, p: Penalties): { status: QuestionResult['status']; marks: number } {
  if (!isAnswered(a)) return { status: 'unattempted', marks: 0 };
  const v = a!.value;
  let right = false;
  if (q.type === 'NAT') {
    const x = Number(v);
    const lo = Math.min(q.natMin ?? 0, q.natMax ?? q.natMin ?? 0);
    const hi = Math.max(q.natMin ?? 0, q.natMax ?? q.natMin ?? 0);
    right = x >= lo - 1e-9 && x <= hi + 1e-9;
  } else {
    const chosen = [...(v as number[])].sort();
    const correct = [...q.correct].sort();
    right = chosen.length === correct.length && chosen.every((c, i) => c === correct[i]);
  }
  if (right) return { status: 'correct', marks: q.marks };
  const penalty = q.type === 'MCQ' ? (q.marks === 1 ? p.mcqPenalty1 : p.mcqPenalty2) : q.type === 'MSQ' ? p.msqPenalty : p.natPenalty;
  return { status: 'incorrect', marks: -penalty };
}

export function scoreAttempt(att: Pick<MockAttempt, 'snapshot' | 'answers' | 'pattern'>): AttemptResult {
  const res: AttemptResult = { score: 0, maxScore: 0, correct: 0, incorrect: 0, unattempted: 0, accuracy: null, timeSec: 0, bySubject: {}, questions: [] };
  for (const q of att.snapshot) {
    const a = att.answers[q.id];
    const r = scoreQuestion(q, a, att.pattern);
    const timeSec = a?.timeSec ?? 0;
    res.questions.push({ qid: q.id, status: r.status, marks: round2(r.marks), timeSec });
    res.score += r.marks;
    res.maxScore += q.marks;
    res.timeSec += timeSec;
    res[r.status]++;
    const s = (res.bySubject[q.subjectId] ??= { score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0 });
    s.score = round2(s.score + r.marks);
    s.max += q.marks;
    s[r.status]++;
  }
  res.score = round2(res.score);
  const tried = res.correct + res.incorrect;
  res.accuracy = tried ? res.correct / tried : null;
  return res;
}

/** Questions that took clearly longer than expected: more than twice the paper's average time per mark. */
export function slowQuestions(att: MockAttempt): QuestionResult[] {
  if (!att.result) return [];
  const totalMarks = att.snapshot.reduce((a, q) => a + q.marks, 0) || 1;
  const perMark = (att.durationMin * 60) / totalMarks;
  const byId = new Map(att.snapshot.map((q) => [q.id, q]));
  return att.result.questions.filter((r) => r.timeSec > 2 * perMark * (byId.get(r.qid)?.marks ?? 1) && r.timeSec >= 60);
}

/** Pick questions for a test from the bank. Full-length tests follow the section marks of the pattern. */
export function pickQuestions(bank: BankQuestion[], opts: { type: 'full' | 'subject' | 'chapter' | 'topic' | 'custom'; pattern: MockPattern; subjectId?: string; nodeIds?: string[]; count?: number; ids?: string[] }, rand = Math.random): { questions: BankQuestion[]; shortBy: Record<string, number> } {
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const shortBy: Record<string, number> = {};
  if (opts.type === 'custom' && opts.ids?.length) return { questions: bank.filter((q) => opts.ids!.includes(q.id)), shortBy };
  if (opts.type === 'full') {
    const out: BankQuestion[] = [];
    const used = new Set<string>();
    for (const sec of opts.pattern.sections) {
      const pool = shuffle(bank.filter((q) => sectionHas(sec, q.subjectId, opts.pattern.sections)));
      let marks = 0;
      for (const q of pool) {
        if (marks + q.marks > sec.marks || used.has(q.id)) continue;
        out.push(q); used.add(q.id); marks += q.marks;
        if (marks === sec.marks) break;
      }
      if (marks < sec.marks) shortBy[sec.name] = sec.marks - marks;
    }
    return { questions: out, shortBy };
  }
  const pool = bank.filter((q) => {
    if (opts.type === 'subject') return q.subjectId === opts.subjectId;
    const ids = opts.nodeIds ?? [];
    return ids.includes(q.chapterId ?? '') || ids.includes(q.topicId ?? '');
  });
  const n = Math.min(pool.length, opts.count ?? pool.length);
  return { questions: shuffle(pool).slice(0, n), shortBy };
}
