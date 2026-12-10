import { buildIndex, type SylIndex } from './syllabus';
import type {
  AppData, Cycle, ErrorEntry, ExternalMock, Milestone, MockAttempt, OneOffTarget, PlannedTest, QuestionLog, RecurringTarget,
  Revision, Session, StudyLog, TargetMove, TemplateBlock, TopicProgress,
} from './types';

/** Everything that belongs to one preparation cycle, filtered once per data change. */
export interface CycleView {
  data: AppData;
  cycle: Cycle;
  idx: SylIndex;
  prog: Record<string, TopicProgress>;
  sessions: Session[];
  template: TemplateBlock[];
  recurring: RecurringTarget[];
  targets: OneOffTarget[];
  moves: TargetMove[];
  logs: QuestionLog[];
  attempts: MockAttempt[];
  external: ExternalMock[];
  planned: PlannedTest[];
  revisions: Revision[];
  errors: ErrorEntry[];
  studyLogs: StudyLog[];
  milestones: Milestone[];
}

const cache = new WeakMap<AppData, Map<string, CycleView>>();

export function cycleView(data: AppData, cycleId?: string): CycleView | null {
  const id = cycleId ?? data.profile.activeCycleId;
  const cycle = data.cycles.find((c) => c.id === id) ?? data.cycles.find((c) => !c.archived) ?? data.cycles[0];
  if (!cycle) return null;
  let m = cache.get(data);
  if (!m) { m = new Map(); cache.set(data, m); }
  const hit = m.get(cycle.id);
  if (hit) return hit;
  const f = <T extends { cycleId: string }>(arr: T[]) => arr.filter((x) => x.cycleId === cycle.id);
  const v: CycleView = {
    data,
    cycle,
    idx: buildIndex(data.syllabus[cycle.id] ?? []),
    prog: data.progress[cycle.id] ?? {},
    sessions: f(data.sessions),
    template: f(data.template),
    recurring: f(data.recurringTargets),
    targets: f(data.targets),
    moves: f(data.targetMoves),
    logs: f(data.questionLogs),
    attempts: f(data.attempts),
    external: f(data.externalMocks),
    planned: f(data.plannedTests),
    revisions: f(data.revisions),
    errors: f(data.errors),
    studyLogs: f(data.studyLogs),
    milestones: f(data.milestones),
  };
  m.set(cycle.id, v);
  return v;
}

/** The exam date used for countdowns and milestones: the official date once known, otherwise the target date. */
export function examDate(c: Pick<Cycle, 'targetDate' | 'officialDate'>): string | null {
  return c.officialDate || c.targetDate || null;
}
