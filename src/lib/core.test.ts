import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as A from '../store/actions';
import { __setDataForTests, applyBackup, exportJson, getData, hydrate, readBackup } from '../store/store';
import { accuracyOf, consistency, milestoneList, nextMilestone, topicStats, weakTopics } from './analytics';
import { addDays, diffDays, weekStart } from './dates';
import { initialData, templateSyllabus } from './defaults';
import { parseOutline, toOutline } from './outline';
import { effectiveStatus, sessionsFromTemplate } from './planner';
import { dueDateFor, suggestNext } from './revision';
import { pickQuestions, scoreAttempt, scoreQuestion } from './scoring';
import { isSample, sampleQuestions } from '../data/sampleQuestions';
import { buildIndex, nodeSummary, topicCalc } from './syllabus';
import { actualFor, targetsFor } from './targets';
import type { BankQuestion } from './types';
import { cycleView, examDate } from './view';

const T = '2026-12-11';
const view = () => cycleView(getData())!;

beforeEach(() => { __setDataForTests(initialData()); });

describe('preconfigured profile', () => {
  it('is GATE 2028 EC with a 1 Feb 2028 target, 6 h/day, custom + manual', () => {
    const c = view().cycle;
    expect(c.name).toBe('GATE 2028 EC');
    expect(c.year).toBe(2028);
    expect(c.paper).toBe('EC');
    expect(c.targetDate).toBe('2028-02-01');
    expect(c.officialDate).toBeNull();
    expect(c.hoursPerDay).toBe(6);
    expect(c.planningPreference).toBe('custom');
    expect(c.planningMode).toBe('manual');
    expect(c.autoTimetable).toBe(false);
  });
  it('does not distribute the six hours into sessions', () => {
    A.runDaily(T);
    expect(view().sessions.length).toBe(0);
  });
});

describe('syllabus', () => {
  it('contains all eight EC sections plus General Aptitude', () => {
    const idx = view().idx;
    expect(idx.subjects.map((s) => s.name)).toEqual([
      'Engineering Mathematics', 'Networks, Signals and Systems', 'Electronic Devices', 'Analog Circuits', 'Digital Circuits',
      'Control Systems', 'Communications', 'Electromagnetics', 'General Aptitude',
    ]);
    const names = new Set(idx.nodes.map((n) => n.name));
    for (const must of ['Eigenvalues and eigenvectors', 'Cauchy-Riemann equations', 'Bayes theorem', 'Wye-delta transformation', 'Z-transform', 'Solar cell', 'Clampers', 'Op-amp applications', 'Computer organization', 'Nyquist plots', 'State-space analysis', 'Error-correcting codes', 'Optical fibres', 'Antennas', 'Verbal reasoning', 'Data interpretation']) {
      expect(names.has(must), must).toBe(true);
    }
    expect(idx.topics.length).toBeGreaterThan(150);
  });
  it('round-trips the outline format', () => {
    const nodes = templateSyllabus('EC');
    const again = parseOutline(toOutline(nodes));
    expect(again.map((n) => [n.id, n.level, n.name, n.official])).toEqual(nodes.map((n) => [n.id, n.level, n.name, n.official]));
  });
  it('other papers get their own official syllabus plus GA, never the EC one', () => {
    for (const p of ['EE', 'IN', 'CS', 'DA', 'ME', 'CE', 'CH', 'BM']) {
      const nodes = templateSyllabus(p);
      const idx = buildIndex(nodes);
      const names = idx.subjects.map((n) => n.name);
      expect(names[names.length - 1], p).toBe('General Aptitude');
      expect(names.includes('Analog Circuits') && p !== 'EC', p).toBe(false);
      expect(new Set(nodes.map((n) => n.id)).size, p).toBe(nodes.length);
      expect(idx.topics.length, p).toBeGreaterThan(30);
      expect(idx.topics.every((t) => t.parentId && idx.byId.get(t.parentId)?.level === 'chapter'), p).toBe(true);
      expect(idx.subjects.some((s) => s.id === 'em'), p).toBe(p !== 'DA');
    }
    expect(templateSyllabus('OTHER').filter((n) => n.level === 'subject').map((n) => n.name)).toEqual(['General Aptitude']);
  });
  it('switching a cycle to a built-in syllabus keeps progress of shared topics', () => {
    A.setTopicProgress('ga.verbal-ability.vocabulary', { status: 4 }, T);
    A.loadBuiltInSyllabus('CS');
    const v = view();
    expect(v.idx.subjects.map((s) => s.name)).toContain('Algorithms');
    expect(v.prog['ga.verbal-ability.vocabulary'].status).toBe(4);
  });
  it('progress is calculated from topic records', () => {
    const v = view();
    const la = v.idx.byId.get('em.linear-algebra')!;
    expect(nodeSummary(v.idx, v.prog, la.id, 2).completion).toBe(0);
    A.setTopicProgress('em.linear-algebra.systems-of-linear-equations', { status: 11 }, T);
    const v2 = view();
    const s = nodeSummary(v2.idx, v2.prog, la.id, 2);
    expect(s.total).toBe(3);
    expect(s.completed).toBe(1);
    expect(s.completion).toBeCloseTo(1 / 3);
    expect(v2.prog['em.linear-algebra.systems-of-linear-equations'].completionDate).toBe(T);
    expect(v2.prog['em.linear-algebra.systems-of-linear-equations'].startDate).toBe(T);
  });
  it('a topic completes when all its subtopics do, and schedules revision 1', () => {
    const v = view();
    const topic = 'em.linear-algebra.eigenvalues-and-eigenvectors';
    const subs = v.idx.children.get(topic)!;
    for (const s of subs) A.setTopicProgress(s.id, { status: 2 }, T);
    const v2 = view();
    expect(topicCalc(v2.idx, v2.prog, topic, 2).state).toBe('completed');
    const rev = v2.revisions.filter((r) => r.topicId === topic);
    expect(rev.length).toBe(1);
    expect(rev[0].dueDate).toBe(addDays(T, 1));
  });
  it('custom topics can be added and deleted; built-in ones cannot be deleted', () => {
    const id = A.addNode('em.linear-algebra', 'LU decomposition');
    expect(view().idx.byId.get(id)?.level).toBe('topic');
    A.deleteNode(id);
    expect(view().idx.byId.get(id)).toBeUndefined();
    expect(() => A.deleteNode('em.linear-algebra.matrix-algebra')).toThrow();
  });
});

describe('mock marking', () => {
  const q = (over: Partial<BankQuestion>): BankQuestion => ({ id: Math.random().toString(), paper: 'EC', subjectId: 'em', chapterId: null, topicId: null, type: 'MCQ', marks: 1, text: '', options: ['a', 'b', 'c', 'd'], correct: [0], natMin: null, natMax: null, solution: '', source: '', pyqYear: null, createdAt: '', ...over });
  const P = { mcqPenalty1: 1 / 3, mcqPenalty2: 2 / 3, msqPenalty: 0, natPenalty: 0 };
  const ans = (value: number[] | string | null) => ({ value, marked: false, visited: true, timeSec: 10 });
  it('MCQ: +1 / −1/3 and +2 / −2/3', () => {
    expect(scoreQuestion(q({}), ans([0]), P).marks).toBe(1);
    expect(scoreQuestion(q({}), ans([1]), P).marks).toBeCloseTo(-1 / 3);
    expect(scoreQuestion(q({ marks: 2 }), ans([1]), P).marks).toBeCloseTo(-2 / 3);
    expect(scoreQuestion(q({}), ans(null), P)).toEqual({ status: 'unattempted', marks: 0 });
  });
  it('MSQ: exact match only, no negative', () => {
    const m = q({ type: 'MSQ', marks: 2, correct: [0, 2] });
    expect(scoreQuestion(m, ans([2, 0]), P).marks).toBe(2);
    expect(scoreQuestion(m, ans([0]), P).marks === 0).toBe(true);
    expect(scoreQuestion(m, ans([0, 1, 2]), P).status).toBe('incorrect');
  });
  it('NAT: inclusive range, no negative', () => {
    const n = q({ type: 'NAT', natMin: 2.4, natMax: 2.6 });
    expect(scoreQuestion(n, ans('2.5'), P).marks).toBe(1);
    expect(scoreQuestion(n, ans('2.6'), P).marks).toBe(1);
    expect(scoreQuestion(n, ans('3'), P).marks === 0).toBe(true);
    expect(scoreQuestion(n, ans(''), P).status).toBe('unattempted');
  });
  it('totals a whole attempt', () => {
    const qs = [q({ id: 'a' }), q({ id: 'b', marks: 2 }), q({ id: 'c', type: 'NAT', natMin: 1, natMax: 1 }), q({ id: 'd' })];
    const r = scoreAttempt({ snapshot: qs, pattern: P, answers: { a: ans([0]), b: ans([3]), c: ans('1'), d: ans(null) } });
    expect(r.score).toBeCloseTo(1 - 2 / 3 + 1, 2);
    expect([r.correct, r.incorrect, r.unattempted]).toEqual([2, 1, 1]);
    expect(r.accuracy).toBeCloseTo(2 / 3);
    expect(r.maxScore).toBe(5);
  });
  it('full-length picks follow section marks and report shortfalls', () => {
    const bank = [q({ subjectId: 'ga' }), q({ subjectId: 'ga', marks: 2 }), q({ subjectId: 'em' }), q({ subjectId: 'nss', marks: 2 })];
    const { questions, shortBy } = pickQuestions(bank, { type: 'full', pattern: view().cycle.mockPattern });
    expect(questions.length).toBe(4);
    expect(shortBy['General Aptitude']).toBe(12);
    expect(shortBy['EC core subjects']).toBe(70);
  });
});

describe('sample question pack', () => {
  it('is labelled, linked to real syllabus topics, and every answer key scores full marks', () => {
    const idx = view().idx;
    const qs = sampleQuestions('EC', (id) => idx.byId.has(id));
    expect(qs.length).toBe(18);
    expect(qs.every((q) => isSample(q) && q.source.startsWith('Sample') && q.pyqYear === null)).toBe(true);
    expect(qs.every((q) => q.topicId && idx.byId.get(q.topicId)?.level === 'topic' && q.chapterId === idx.byId.get(q.topicId)?.parentId)).toBe(true);
    const P = { mcqPenalty1: 1 / 3, mcqPenalty2: 2 / 3, msqPenalty: 0, natPenalty: 0 };
    const answers = Object.fromEntries(qs.map((q) => [q.id, { value: q.type === 'NAT' ? String(q.natMin) : q.correct, marked: false, visited: true, timeSec: 1 }]));
    const r = scoreAttempt({ snapshot: qs, answers, pattern: P });
    expect(r.score).toBe(r.maxScore);
    expect(qs.filter((q) => q.type === 'MCQ').every((q) => q.correct.length === 1 && q.options.length === 4)).toBe(true);
    // another paper only gets the General Aptitude part
    const ga = sampleQuestions('CS', (id) => id.startsWith('ga'));
    expect(ga.every((q) => q.subjectId === 'ga')).toBe(true);
  });
});

describe('revision scheduling', () => {
  it('counts intervals from the completion date', () => {
    expect(dueDateFor(T, [1, 3, 7, 15, 30], 1)).toBe('2026-12-12');
    expect(dueDateFor(T, [1, 3, 7, 15, 30], 5)).toBe('2027-01-10');
    expect(dueDateFor(T, [1, 3], 3)).toBeNull();
  });
  it('suggests an earlier revision after a poor result', () => {
    const ok = suggestNext({ base: T, intervals: [1, 3, 7], doneNumber: 1, doneDate: '2026-12-12', confidence: 4, accuracy: 85 });
    expect(ok.suggested).toBe('2026-12-14');
    expect(ok.earlier).toBe(false);
    const poor = suggestNext({ base: T, intervals: [1, 3, 7], doneNumber: 2, doneDate: '2026-12-14', confidence: 2, accuracy: 40 });
    expect(poor.normal).toBe('2026-12-18');
    expect(poor.earlier).toBe(true);
    expect(poor.suggested! < poor.normal!).toBe(true);
  });
  it('overdue revisions show up as weak-topic reasons', () => {
    A.setTopicProgress('em.calculus.limits', { status: 2 }, '2026-12-01');
    const w = weakTopics(view(), T);
    const lim = w.find((x) => x.topic.id === 'em.calculus.limits');
    expect(lim?.reasons.map((r) => r.kind)).toContain('revision');
  });
});

describe('study plan', () => {
  it('never creates sessions on its own; only copies the student’s own weekly timetable when they turned that on', () => {
    A.runDaily(T);
    expect(view().sessions.length).toBe(0);
    const c = view().cycle;
    const dow = new Date(T + 'T00:00').getDay();
    A.saveTemplateBlock({ id: 'b1', cycleId: c.id, day: dow, kind: 'study', title: 'Maths', start: '07:00', end: '09:00', subjectId: 'em', chapterId: null, topicId: null, questionTarget: 20, notes: '' });
    const next = addDays(T, 7); // same weekday next week
    A.runDaily(next);
    const s = view().sessions;
    expect(s.length).toBe(1);
    expect([s[0].title, s[0].date]).toEqual(['Maths', next]);
    A.runDaily(next); // idempotent
    expect(view().sessions.length).toBe(1);
    expect(sessionsFromTemplate(view().template, c.id, addDays(T, 1)).length).toBe(0);
  });
  it('a past session that was not done shows as missed, and nothing reschedules it', () => {
    const s = { ...A.blankSession(addDays(T, -2)), title: 'Laplace' };
    A.saveSession(s);
    A.runDaily(addDays(T, 1));
    const all = view().sessions.filter((x) => x.title === 'Laplace');
    expect(all.length).toBe(1);
    expect(effectiveStatus(all[0], T)).toBe('missed');
  });
  it('completing a session records time, questions and a short note once', () => {
    const s = A.blankSession(T);
    A.saveSession(s);
    A.completeSession(s.id, 'partial', 45, { questions: 12, note: 'Did half the sheet' });
    A.completeSession(s.id, 'done', 90, { questions: 20, note: 'Finished' });
    const logs = view().studyLogs.filter((l) => l.sessionId === s.id);
    expect(logs.length).toBe(1);
    expect([logs[0].minutes, logs[0].questions, logs[0].studied]).toEqual([90, 20, 'Finished']);
    A.completeSession(s.id, 'planned', null);
    expect(view().studyLogs.filter((l) => l.sessionId === s.id).length).toBe(0);
  });
  it('older saves with suggestion modes are migrated to manual planning without losing sessions', () => {
    const d = initialData();
    d.cycles[0].planningMode = 'automatic';
    d.cycles[0].autoTimetable = true;
    d.sessions = [{ ...A.blankSession(T), cycleId: d.cycles[0].id, source: 'suggested' }];
    const h = hydrate(JSON.parse(JSON.stringify(d)));
    expect([h.cycles[0].planningMode, h.cycles[0].autoTimetable]).toEqual(['manual', false]);
    expect(h.sessions.length).toBe(1);
  });
});

describe('targets', () => {
  beforeEach(() => {
    const d = initialData();
    d.cycles[0].startDate = '2026-12-01';
    d.recurringTargets = d.recurringTargets.map((r) => ({ ...r, from: '2026-12-01' }));
    __setDataForTests(d);
  });
  it('no targets apply before the cycle started', () => {
    expect(targetsFor(view(), 'day', '2026-11-20', T).length).toBe(0);
  });
  it('editing a recurring target keeps the old amount for past days', () => {
    const r = view().recurring[0];
    expect(r.metric).toBe('hours');
    A.saveRecurring({ ...r, amount: 4 }, T);
    const v = view();
    const past = targetsFor(v, 'day', addDays(T, -3), T);
    const now = targetsFor(v, 'day', T, T);
    expect(past.find((x) => x.metric === 'hours')?.amount).toBe(6);
    expect(now.find((x) => x.metric === 'hours')?.amount).toBe(4);
  });
  it('counts actual study time from the study log and flags missed days without completing them', () => {
    A.saveStudyLog({ ...A.blankLog(addDays(T, -1)), minutes: 120 });
    const v = view();
    expect(actualFor(v, 'hours', null, addDays(T, -1), addDays(T, -1))).toBe(2);
    const row = targetsFor(v, 'day', addDays(T, -1), T).find((x) => x.metric === 'hours')!;
    expect(row.state).toBe('missed');
    expect(row.remaining).toBe(4);
    A.moveTarget(row, T, T);
    const v2 = view();
    expect(targetsFor(v2, 'day', addDays(T, -1), T).find((x) => x.metric === 'hours')!.state).toBe('moved');
    expect(targetsFor(v2, 'day', T, T).some((x) => x.kind === 'one-off' && x.amount === 4)).toBe(true);
  });
});

describe('cycles', () => {
  it('a second cycle keeps its own progress and records', () => {
    const first = view().cycle.id;
    A.setTopicProgress('em.calculus.limits', { status: 5 }, T);
    A.addQuestionLogs([{ id: 'q1', cycleId: first, date: T, subjectId: 'em', chapterId: null, topicId: 'em.calculus.limits', source: '', pyqYear: null, type: 'numerical', difficulty: 'easy', attempted: 10, correct: 8, incorrect: 2, unattempted: 0, timeMin: 20, notes: '', createdAt: '' }]);
    const second = A.createCycle({ year: 2029, paper: 'EC', targetDate: '2029-02-03', hoursPerDay: 4 }, { copyFrom: first, carryUnfinished: true, keepCompleted: true, copyTimetable: false, copyTargets: false });
    const v2 = view();
    expect(v2.cycle.id).toBe(second);
    expect(v2.prog['em.calculus.limits']?.status).toBe(5); // carried forward, not marked complete
    expect(v2.logs.length).toBe(0);
    A.setTopicProgress('em.calculus.limits', { status: 11 }, T);
    expect(cycleView(getData(), first)!.prog['em.calculus.limits'].status).toBe(5);
    A.setActiveCycle(first);
    expect(view().logs.length).toBe(1);
  });
  it('milestones follow the exam date until done', () => {
    const v = view();
    expect(examDate(v.cycle)).toBe('2028-02-01');
    const first = nextMilestone(v, T)!;
    expect(first.when).toBe(addDays('2028-02-01', -first.daysBefore));
    A.toggleMilestone(first.id, first.when, T);
    A.updateCycle(v.cycle.id, { targetDate: '2028-02-10' });
    const list = milestoneList(view());
    expect(list.find((m) => m.id === first.id)!.when).toBe(first.when); // frozen once done
    const other = list.find((m) => !m.done)!;
    expect(other.when).toBe(addDays('2028-02-10', -other.daysBefore));
  });
});

describe('analytics', () => {
  it('accuracy and consistency come from real logs only', () => {
    const v = view();
    expect(topicStats(v, T).size).toBe(0);
    expect(weakTopics(v, T).length).toBe(0);
    expect(consistency(v, T).streak).toBe(0);
    A.addQuestionLogs([{ id: 'q', cycleId: v.cycle.id, date: T, subjectId: 'em', chapterId: null, topicId: 'em.calculus.limits', source: '', pyqYear: null, type: 'numerical', difficulty: 'easy', attempted: 10, correct: 4, incorrect: 6, unattempted: 0, timeMin: 20, notes: '', createdAt: '' }]);
    const s = topicStats(view(), T).get('em.calculus.limits')!;
    expect(accuracyOf(s)).toBeCloseTo(0.4);
    expect(weakTopics(view(), T)[0].reasons[0].kind).toBe('accuracy');
  });
});

describe('backup', () => {
  it('round-trips everything and rejects foreign files', () => {
    A.setTopicProgress('em.calculus.limits', { status: 3, notes: 'ε–δ' }, T);
    const json = exportJson();
    const back = readBackup(json);
    expect(back.progress[back.profile.activeCycleId]['em.calculus.limits'].notes).toBe('ε–δ');
    __setDataForTests(initialData());
    applyBackup(back);
    expect(view().prog['em.calculus.limits'].status).toBe(3);
    expect(() => readBackup('{"hello":1}')).toThrow();
    expect(() => readBackup('not json')).toThrow();
  });
  it('fills fields missing from older saves', () => {
    const d = initialData();
    const raw = JSON.parse(JSON.stringify(d));
    delete raw.notes; delete raw.profile.dashboard.weak; delete raw.cycles[0].maxCatchUpMinPerDay;
    const h = hydrate(raw);
    expect(h.notes).toEqual([]);
    expect(h.profile.dashboard.weak).toBe(true);
    expect(h.cycles[0].maxCatchUpMinPerDay).toBe(60);
  });
});

describe('dates', () => {
  it('works across months and weeks', () => {
    expect(diffDays('2026-12-11', '2028-02-01')).toBe(417);
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
    expect(buildIndex([]).topics.length).toBe(0);
  });
});
