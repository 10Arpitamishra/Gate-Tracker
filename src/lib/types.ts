/**
 * Data model. Everything the student records lives in one of the collections of `AppData`.
 * Records that belong to one preparation cycle (GATE 2028 EC, GATE 2029 EC…) carry a `cycleId`,
 * so every cycle keeps its own syllabus progress, plan, targets, mocks, revisions and analytics.
 * Notes, formulas, the question bank and the error notebook are shared so they can be reused.
 */

export type ISODate = string; // YYYY-MM-DD
export type HHMM = string; // 24h "07:30"

// ───────── Profile & cycles ─────────
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'repeater';
export type PlanningPreference = 'custom' | 'suggest' | 'suggest-edit';
export type PlanningMode = 'manual' | 'automatic' | 'hybrid';
export type Strategy = 'subject' | 'topic' | 'concepts-then-practice' | 'concepts-with-practice' | 'revision-mocks' | 'own';
export type Theme = 'light' | 'dark' | 'system';

export const DASH_SECTIONS = [
  'countdown', 'progress', 'schedule', 'targets', 'hours', 'revisions', 'tests', 'weak', 'milestone', 'quick',
] as const;
export type DashSection = (typeof DASH_SECTIONS)[number];

export interface Profile {
  name: string;
  theme: Theme;
  notifications: boolean;
  activeCycleId: string;
  dashboard: Record<DashSection, boolean>;
  onboardingSeen: boolean;
}

export interface MockSectionRule { id: string; name: string; marks: number; subjectIds: string[] }
export interface MockPattern {
  totalQuestions: number;
  totalMarks: number;
  durationMin: number;
  sections: MockSectionRule[];
  /** Fraction of the question's marks deducted for a wrong MCQ answer, by marks (1 → 1/3, 2 → 2/3 of 1 mark…). */
  mcqPenalty1: number; // marks deducted for a wrong 1-mark MCQ
  mcqPenalty2: number; // marks deducted for a wrong 2-mark MCQ
  msqPenalty: number;
  natPenalty: number;
  verifiedNote: string;
}

export interface DailyTargetDefaults { hours: number; topics: number; questions: number; pyqs: number; revisions: number; tests: number }

export interface Cycle {
  id: string;
  name: string; // "GATE 2028 EC"
  exam: string; // "GATE"
  year: number;
  paper: string; // "EC"
  paperName: string;
  targetDate: ISODate | null; // the student's own target
  officialDate: ISODate | null; // filled in when announced
  startDate: ISODate;
  hoursPerDay: number;
  studyDays: number[]; // 0 = Sunday … 6 = Saturday
  level: Level;
  planningPreference: PlanningPreference;
  planningMode: PlanningMode;
  autoTimetable: boolean;
  /** Copy my own weekly timetable into each new day automatically. */
  copyWeeklyTimetable: boolean;
  strategy: Strategy;
  strategyNote: string;
  wakeTime: HHMM;
  sleepTime: HHMM;
  revisionIntervals: number[]; // days after the topic is completed
  subjectPriority: Record<string, 1 | 2 | 3>; // 1 high … 3 low
  completedFrom: number; // status index from which a topic counts as "completed"
  mockPattern: MockPattern;
  maxCatchUpMinPerDay: number;
  archived: boolean;
  createdAt: string;
}

// ───────── Syllabus ─────────
export type NodeLevel = 'subject' | 'chapter' | 'topic' | 'subtopic';
export interface SyllabusNode {
  id: string;
  parentId: string | null;
  level: NodeLevel;
  name: string;
  order: number;
  /** true when the item appears in the official GATE syllabus document the template was checked against. */
  official: boolean;
  custom: boolean;
}

export const STATUSES = [
  'Not started',
  'Learning',
  'Concept completed',
  'Notes completed',
  'Basic practice completed',
  'Intermediate practice completed',
  'Advanced practice completed',
  'PYQs completed',
  'Revision 1 completed',
  'Revision 2 completed',
  'Topic test completed',
  'Mastered',
] as const;
export const MAX_STATUS = STATUSES.length - 1;
export const PYQ_STATUS = 7;

export type Difficulty = 'easy' | 'moderate' | 'difficult';
export interface TopicProgress {
  status: number;
  startDate: ISODate | null;
  targetDate: ISODate | null;
  completionDate: ISODate | null;
  extraMinutes: number; // time added by hand (on top of timed sessions)
  confidence: number | null; // 1–5
  difficulty: Difficulty | null;
  notes: string;
  pyqTarget: number | null; // how many PYQs the student wants to do for this topic
  updatedAt: string;
}

// ───────── Timetable ─────────
export type BlockKind = 'study' | 'break' | 'work' | 'college' | 'coaching' | 'personal';
export interface TemplateBlock {
  id: string;
  cycleId: string;
  day: number; // 0–6
  kind: BlockKind;
  title: string;
  start: HHMM;
  end: HHMM;
  subjectId: string | null;
  chapterId: string | null;
  topicId: string | null;
  questionTarget: number | null;
  notes: string;
}
export type SessionStatus = 'planned' | 'done' | 'partial' | 'missed' | 'moved';
export interface Session {
  id: string;
  cycleId: string;
  date: ISODate;
  kind: BlockKind;
  title: string;
  start: HHMM;
  end: HHMM;
  subjectId: string | null;
  chapterId: string | null;
  topicId: string | null;
  questionTarget: number | null;
  notes: string;
  status: SessionStatus;
  actualMin: number | null;
  source: 'manual' | 'weekly' | 'suggested' | 'catch-up';
  movedTo: string | null; // id of the replacement session
  movedFrom: string | null;
  /** The student chose not to reschedule this missed work (the record is kept). */
  dismissed?: boolean;
  createdAt: string;
}

// ───────── Targets ─────────
export type Period = 'day' | 'week' | 'month';
export type TargetMetric = 'hours' | 'topics' | 'questions' | 'pyqs' | 'revisions' | 'tests';
export interface RecurringTarget {
  id: string;
  cycleId: string;
  period: Period;
  metric: TargetMetric;
  subjectId: string | null; // null = all subjects
  amount: number;
  from: ISODate; // first period start this version applies to
  to: ISODate | null; // last date it applies to (set when edited, so history keeps its old target)
}
export interface OneOffTarget {
  id: string;
  cycleId: string;
  period: Period;
  periodStart: ISODate;
  metric: TargetMetric;
  subjectId: string | null;
  amount: number;
  note: string;
  movedFrom: string | null; // description of the missed target it came from
}
/** Records that a missed target (recurring or one-off) for a period was moved to another period. */
export interface TargetMove { id: string; cycleId: string; key: string; toTargetId: string; remaining: number; date: ISODate }

// ───────── Practice ─────────
export type QType = 'conceptual' | 'numerical' | 'application' | 'pyq' | 'mixed';
export interface QuestionLog {
  id: string;
  cycleId: string;
  date: ISODate;
  subjectId: string;
  chapterId: string | null;
  topicId: string | null;
  source: string;
  pyqYear: number | null;
  type: QType;
  difficulty: Difficulty;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  timeMin: number;
  notes: string;
  createdAt: string;
}

// ───────── Mock tests ─────────
export type MockQType = 'MCQ' | 'MSQ' | 'NAT';
export interface BankQuestion {
  id: string;
  paper: string;
  subjectId: string;
  chapterId: string | null;
  topicId: string | null;
  type: MockQType;
  marks: 1 | 2;
  text: string;
  options: string[]; // 4 for MCQ/MSQ
  correct: number[]; // indexes for MCQ (one) / MSQ (one or more)
  natMin: number | null;
  natMax: number | null;
  solution: string;
  source: string;
  pyqYear: number | null;
  createdAt: string;
}
export type TestType = 'full' | 'subject' | 'chapter' | 'topic' | 'custom';
export interface AnswerState { value: number[] | string | null; marked: boolean; visited: boolean; timeSec: number }
export interface QuestionResult { qid: string; status: 'correct' | 'incorrect' | 'unattempted'; marks: number; timeSec: number }
export interface AttemptResult {
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number | null;
  timeSec: number;
  bySubject: Record<string, { score: number; max: number; correct: number; incorrect: number; unattempted: number }>;
  questions: QuestionResult[];
}
export interface MockAttempt {
  id: string;
  cycleId: string;
  name: string;
  testType: TestType;
  questionIds: string[];
  /** Snapshot of the questions as they were when the test started (editing the bank later does not change results). */
  snapshot: BankQuestion[];
  pattern: Pick<MockPattern, 'mcqPenalty1' | 'mcqPenalty2' | 'msqPenalty' | 'natPenalty'>;
  durationMin: number;
  startedAt: number;
  endsAt: number;
  submittedAt: number | null;
  autoSubmitted: boolean;
  current: number;
  answers: Record<string, AnswerState>;
  result: AttemptResult | null;
}
export interface ExternalMock {
  id: string;
  cycleId: string;
  date: ISODate;
  name: string;
  provider: string;
  testType: TestType;
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  timeMin: number;
  rank: string;
  sectionScores: { ga: number | null; em: number | null; core: number | null };
  notes: string;
}
export interface PlannedTest { id: string; cycleId: string; date: ISODate; name: string; testType: TestType; subjectId: string | null; done: boolean }

// ───────── Revision ─────────
export interface Revision {
  id: string;
  cycleId: string;
  topicId: string;
  subjectId: string;
  number: number;
  dueDate: ISODate;
  status: 'pending' | 'done' | 'skipped';
  doneDate: ISODate | null;
  timeMin: number | null;
  confidence: number | null;
  accuracy: number | null; // 0–100
  mistakes: number | null;
  notes: string;
  rescheduledFrom: ISODate | null;
}

// ───────── Notebooks ─────────
export const MISTAKE_TYPES = [
  ['conceptual', 'Conceptual mistake'],
  ['formula', 'Formula forgotten'],
  ['calculation', 'Calculation error'],
  ['silly', 'Silly mistake'],
  ['misreading', 'Misreading'],
  ['time', 'Time management'],
  ['application', 'Incorrect application'],
  ['guess', 'Guessing'],
] as const;
export type MistakeType = (typeof MISTAKE_TYPES)[number][0];
export interface ErrorEntry {
  id: string;
  cycleId: string;
  date: ISODate;
  subjectId: string;
  topicId: string | null;
  reference: string;
  mistakeType: MistakeType;
  whatWrong: string;
  explanation: string;
  solution: string;
  formula: string;
  status: 'unresolved' | 'revising' | 'resolved';
  attemptId: string | null;
  updatedAt: string;
}
export interface Formula {
  id: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  latex: string;
  derivation: string;
  explanation: string;
  example: string;
  important: boolean;
  updatedAt: string;
}
export interface Note {
  id: string;
  title: string;
  subjectId: string | null;
  topicId: string | null;
  body: string;
  points: string;
  date: ISODate;
  tags: string[];
  updatedAt: string;
}

// ───────── Study log & timer ─────────
export interface StudyLog {
  id: string;
  cycleId: string;
  date: ISODate;
  start: string | null; // ISO timestamp
  minutes: number;
  subjectId: string | null;
  topicId: string | null;
  source: 'timer' | 'manual' | 'session';
  sessionId: string | null;
  studied: string;
  completed: string;
  notCompleted: string;
  questions: number;
  problems: string;
  next: string;
}
export interface ActiveTimer {
  cycleId: string;
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
  subjectId: string | null;
  topicId: string | null;
  sessionId: string | null;
  pomodoro: { on: boolean; work: number; brk: number; phase: 'work' | 'break'; phaseStart: number; rounds: number } | null;
}

// ───────── Calendar ─────────
export interface Milestone {
  id: string;
  cycleId: string;
  title: string;
  kind: 'syllabus' | 'subject' | 'mock' | 'revision' | 'phase' | 'custom';
  /** 'exam' milestones move with the target exam date; 'fixed' stay on their date. */
  anchor: 'exam' | 'fixed';
  daysBefore: number; // used when anchor = 'exam'
  date: ISODate | null; // used when anchor = 'fixed', and frozen here once done
  done: boolean;
  doneDate: ISODate | null;
  suggested: boolean;
}

// ───────── Whole app ─────────
export interface Meta { schemaVersion: number; createdAt: string; lastBackupAt: string | null; materialized: Record<string, ISODate> }

export interface AppData {
  meta: Meta;
  profile: Profile;
  cycles: Cycle[];
  syllabus: Record<string, SyllabusNode[]>; // by cycleId
  progress: Record<string, Record<string, TopicProgress>>; // by cycleId → nodeId
  template: TemplateBlock[];
  sessions: Session[];
  recurringTargets: RecurringTarget[];
  targets: OneOffTarget[];
  targetMoves: TargetMove[];
  questionLogs: QuestionLog[];
  bank: BankQuestion[];
  attempts: MockAttempt[];
  externalMocks: ExternalMock[];
  plannedTests: PlannedTest[];
  revisions: Revision[];
  errors: ErrorEntry[];
  formulas: Formula[];
  notes: Note[];
  studyLogs: StudyLog[];
  milestones: Milestone[];
  timer: ActiveTimer | null;
}
export const COLLECTION_KEYS = [
  'meta', 'profile', 'cycles', 'syllabus', 'progress', 'template', 'sessions', 'recurringTargets', 'targets', 'targetMoves',
  'questionLogs', 'bank', 'attempts', 'externalMocks', 'plannedTests', 'revisions', 'errors', 'formulas', 'notes',
  'studyLogs', 'milestones', 'timer',
] as const;
export type CollectionKey = (typeof COLLECTION_KEYS)[number];
