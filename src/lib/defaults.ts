import { EC_SECTIONS, EC_SYLLABUS } from '../data/syllabus-ec';
import { OTHER_SYLLABI } from '../data/syllabus-other';
import { todayStr } from './dates';
import { parseOutline } from './outline';
import {
  DASH_SECTIONS, type AppData, type Cycle, type DailyTargetDefaults, type Milestone, type MockPattern, type Profile,
  type RecurringTarget, type SyllabusNode,
} from './types';

export const SCHEMA_VERSION = 1;

export function newId(prefix = ''): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `${prefix}${Date.now().toString(36)}${r}`;
}

export const PAPERS: { code: string; name: string }[] = [
  { code: 'EC', name: 'Electronics and Communication Engineering' },
  { code: 'EE', name: 'Electrical Engineering' },
  { code: 'IN', name: 'Instrumentation Engineering' },
  { code: 'CS', name: 'Computer Science and Information Technology' },
  { code: 'DA', name: 'Data Science and Artificial Intelligence' },
  { code: 'ME', name: 'Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering' },
  { code: 'CH', name: 'Chemical Engineering' },
  { code: 'BM', name: 'Biomedical Engineering' },
  { code: 'OTHER', name: 'Other paper' },
];
export const paperName = (code: string) => PAPERS.find((p) => p.code === code)?.name ?? code;

export const DEFAULT_REVISION_INTERVALS = [1, 3, 7, 15, 30];

export function defaultMockPattern(paper: string): MockPattern {
  return {
    totalQuestions: 65,
    totalMarks: 100,
    durationMin: 180,
    sections: paper === 'EC'
      ? EC_SECTIONS.map((s) => ({ ...s, subjectIds: [...s.subjectIds] }))
      : hasBuiltInSyllabus(paper) && paper !== 'DA'
        ? [
            { id: 'ga', name: 'General Aptitude', marks: 15, subjectIds: ['ga'] },
            { id: 'em', name: 'Engineering Mathematics', marks: 13, subjectIds: ['em'] },
            { id: 'core', name: `${paper} subject questions`, marks: 72, subjectIds: [] },
          ]
        : [
            { id: 'ga', name: 'General Aptitude', marks: 15, subjectIds: ['ga'] },
            { id: 'core', name: 'Subject questions', marks: 85, subjectIds: [] },
          ],
    mcqPenalty1: 1 / 3,
    mcqPenalty2: 2 / 3,
    msqPenalty: 0,
    natPenalty: 0,
    verifiedNote: 'Based on the GATE pattern published for recent years (65 questions, 100 marks, 3 hours). Check the official pattern for your exam year and edit these values if it changes.',
  };
}

/** Papers that ship with a built-in syllabus (EC in detail; others condensed from the official documents). */
export const hasBuiltInSyllabus = (paper: string) => paper === 'EC' || paper in OTHER_SYLLABI;

/** The template syllabus for a paper. Unknown papers start with General Aptitude only. */
export function templateSyllabus(paper: string): SyllabusNode[] {
  const all = parseOutline(EC_SYLLABUS);
  if (paper === 'EC') return all;
  const ga = new Set<string>();
  for (const n of all) if (n.id === 'ga' || (n.parentId && ga.has(n.parentId))) ga.add(n.id);
  const gaNodes = all.filter((n) => ga.has(n.id));
  const own = OTHER_SYLLABI[paper];
  if (!own) return gaNodes;
  const nodes = parseOutline(own);
  const subjects = nodes.filter((n) => !n.parentId).length;
  return [...nodes, ...gaNodes.map((n) => (n.parentId ? n : { ...n, order: subjects }))];
}

export function defaultProfile(activeCycleId: string): Profile {
  return {
    name: '',
    theme: 'light',
    notifications: false,
    activeCycleId,
    dashboard: Object.fromEntries(DASH_SECTIONS.map((s) => [s, true])) as Profile['dashboard'],
    onboardingSeen: false,
  };
}

export interface CycleInput {
  year: number;
  paper: string;
  targetDate: string | null;
  officialDate?: string | null;
  startDate?: string;
  hoursPerDay: number;
  studyDays?: number[];
  level?: Cycle['level'];
  planningPreference?: Cycle['planningPreference'];
  strategy?: Cycle['strategy'];
  name?: string;
}

export function modeForPreference(p: Cycle['planningPreference']): Cycle['planningMode'] {
  return p === 'custom' ? 'manual' : p === 'suggest' ? 'automatic' : 'hybrid';
}

export function makeCycle(input: CycleInput, subjects: SyllabusNode[]): Cycle {
  const pref = input.planningPreference ?? 'custom';
  const mode = modeForPreference(pref);
  return {
    id: newId('cy'),
    name: input.name?.trim() || `GATE ${input.year} ${input.paper}`,
    exam: 'GATE',
    year: input.year,
    paper: input.paper,
    paperName: paperName(input.paper),
    targetDate: input.targetDate,
    officialDate: input.officialDate ?? null,
    startDate: input.startDate ?? todayStr(),
    hoursPerDay: input.hoursPerDay,
    studyDays: input.studyDays ?? [0, 1, 2, 3, 4, 5, 6],
    level: input.level ?? 'beginner',
    planningPreference: pref,
    planningMode: mode,
    autoTimetable: mode === 'automatic',
    copyWeeklyTimetable: true,
    strategy: input.strategy ?? 'own',
    strategyNote: '',
    wakeTime: '06:00',
    sleepTime: '23:00',
    revisionIntervals: [...DEFAULT_REVISION_INTERVALS],
    subjectPriority: Object.fromEntries(subjects.filter((s) => s.level === 'subject').map((s) => [s.id, 2])) as Record<string, 2>,
    completedFrom: 2,
    mockPattern: defaultMockPattern(input.paper),
    maxCatchUpMinPerDay: 60,
    archived: false,
    createdAt: new Date().toISOString(),
  };
}

/** Suggested milestones, anchored to the exam date so they move when the date changes. All editable. */
export function suggestedMilestones(cycleId: string): Milestone[] {
  const m = (title: string, kind: Milestone['kind'], daysBefore: number): Milestone => ({
    id: newId('ms'), cycleId, title, kind, anchor: 'exam', daysBefore, date: null, done: false, doneDate: null, suggested: true,
  });
  return [
    m('Finish first pass of the syllabus', 'syllabus', 150),
    m('Start full-length mock tests', 'mock', 120),
    m('Finish all PYQs once', 'revision', 75),
    m('Final revision begins', 'phase', 30),
  ];
}

export function dailyTargetsToRecurring(cycleId: string, t: Partial<DailyTargetDefaults>, from: string): RecurringTarget[] {
  const out: RecurringTarget[] = [];
  const map: [keyof DailyTargetDefaults, RecurringTarget['metric']][] = [
    ['hours', 'hours'], ['topics', 'topics'], ['questions', 'questions'], ['pyqs', 'pyqs'], ['revisions', 'revisions'], ['tests', 'tests'],
  ];
  for (const [k, metric] of map) {
    const amount = Number(t[k] ?? 0);
    if (amount > 0) out.push({ id: newId('rt'), cycleId, period: 'day', metric, subjectId: null, amount, from, to: null });
  }
  return out;
}

export function emptyData(): AppData {
  return {
    meta: { schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString(), lastBackupAt: null, materialized: {} },
    profile: defaultProfile(''),
    cycles: [],
    syllabus: {},
    progress: {},
    template: [],
    sessions: [],
    recurringTargets: [],
    targets: [],
    targetMoves: [],
    questionLogs: [],
    bank: [],
    attempts: [],
    externalMocks: [],
    plannedTests: [],
    revisions: [],
    errors: [],
    formulas: [],
    notes: [],
    studyLogs: [],
    milestones: [],
    timer: null,
  };
}

/**
 * First-run data: the preconfigured GATE 2028 EC profile.
 * 1 Feb 2028 is the student's own target date, not an official exam date.
 * Study time is 6 h/day but nothing is distributed automatically (Custom preference, Manual mode).
 */
export function initialData(): AppData {
  const d = emptyData();
  const syllabus = templateSyllabus('EC');
  const cycle = makeCycle({ year: 2028, paper: 'EC', targetDate: '2028-02-01', hoursPerDay: 6, planningPreference: 'custom' }, syllabus);
  cycle.autoTimetable = false;
  d.cycles = [cycle];
  d.syllabus = { [cycle.id]: syllabus };
  d.progress = { [cycle.id]: {} };
  d.profile = defaultProfile(cycle.id);
  d.milestones = suggestedMilestones(cycle.id);
  d.recurringTargets = dailyTargetsToRecurring(cycle.id, { hours: 6 }, cycle.startDate);
  return d;
}
