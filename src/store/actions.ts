/**
 * Every change to saved data goes through these functions. They never rewrite history:
 * completed sessions, logs, mock results and revisions are kept when plans change.
 */
import { addDays, nextPeriod, periodStart, todayStr } from '../lib/dates';
import {
  dailyTargetsToRecurring, defaultMockPattern, makeCycle, newId, suggestedMilestones, templateSyllabus, type CycleInput,
} from '../lib/defaults';
import { parseOutline } from '../lib/outline';
import { nowRoundedMin, sessionMinutes, sessionsFromTemplate, suggestSessions, type CatchUpProposal } from '../lib/planner';
import { dueDateFor } from '../lib/revision';
import { scoreAttempt } from '../lib/scoring';
import { blankProgress, buildIndex, descendants, topicCalc, topicOf } from '../lib/syllabus';
import type { TargetRow } from '../lib/targets';
import { cycleView } from '../lib/view';
import type {
  AppData, BankQuestion, Cycle, DailyTargetDefaults, ErrorEntry, ExternalMock, Formula, ISODate, Milestone, MockAttempt,
  NodeLevel, Note, OneOffTarget, Period, PlannedTest, Profile, QuestionLog, RecurringTarget, Revision, Session, StudyLog,
  SyllabusNode, TemplateBlock, TestType, TopicProgress,
} from '../lib/types';
import { getData, setCollections, update } from './store';

const now = () => new Date().toISOString();
function upsert<T extends { id: string }>(arr: T[], item: T): T[] {
  const i = arr.findIndex((x) => x.id === item.id);
  if (i < 0) return [...arr, item];
  const out = [...arr];
  out[i] = item;
  return out;
}
const activeId = () => getData().profile.activeCycleId;
const activeCycle = () => getData().cycles.find((c) => c.id === activeId())!;

// ───────── Profile & cycles ─────────
export function updateProfile(patch: Partial<Profile>) {
  update((d) => ({ profile: { ...d.profile, ...patch } }));
}
export function updateCycle(id: string, patch: Partial<Cycle>) {
  update((d) => ({ cycles: d.cycles.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
}
export function setActiveCycle(id: string) {
  updateProfile({ activeCycleId: id });
  runDaily();
}
export function archiveCycle(id: string, archived: boolean) {
  updateCycle(id, { archived });
  const d = getData();
  if (archived && d.profile.activeCycleId === id) {
    const other = d.cycles.find((c) => !c.archived && c.id !== id);
    if (other) updateProfile({ activeCycleId: other.id });
  }
}

export interface NewCycleOptions {
  copyFrom: string | null;
  carryUnfinished: boolean; // keep the status of topics that were started but not finished
  keepCompleted: boolean; // keep completed topics as completed (otherwise they start again)
  copyTimetable: boolean;
  copyTargets: boolean;
  syllabusText?: string; // outline for papers without a built-in syllabus
  dailyTargets?: Partial<DailyTargetDefaults>;
}

export function createCycle(input: CycleInput, opt: NewCycleOptions): string {
  const d = getData();
  const src = opt.copyFrom ? cycleView(d, opt.copyFrom) : null;
  let nodes: SyllabusNode[];
  if (opt.syllabusText?.trim()) nodes = parseOutline(opt.syllabusText, { custom: true });
  else if (src && src.cycle.paper === input.paper) nodes = src.idx.nodes.map((n) => ({ ...n }));
  else nodes = templateSyllabus(input.paper);
  const cycle = makeCycle(input, nodes);
  const progress: Record<string, TopicProgress> = {};
  if (src && src.cycle.paper === input.paper && (opt.carryUnfinished || opt.keepCompleted)) {
    const idx = buildIndex(nodes);
    for (const n of idx.units) {
      const p = src.prog[n.id];
      if (!p || !p.status) continue;
      const done = p.status >= src.cycle.completedFrom;
      if ((done && opt.keepCompleted) || (!done && opt.carryUnfinished)) {
        progress[n.id] = { ...p, notes: p.notes, updatedAt: now() };
      }
    }
  }
  if (src) {
    cycle.subjectPriority = { ...cycle.subjectPriority, ...src.cycle.subjectPriority };
    cycle.revisionIntervals = [...src.cycle.revisionIntervals];
    cycle.wakeTime = src.cycle.wakeTime;
    cycle.sleepTime = src.cycle.sleepTime;
  }
  const template = src && opt.copyTimetable ? src.template.map((b) => ({ ...b, id: newId('tb'), cycleId: cycle.id })) : [];
  const recurring = src && opt.copyTargets
    ? src.recurring.filter((r) => !r.to).map((r) => ({ ...r, id: newId('rt'), cycleId: cycle.id, from: cycle.startDate }))
    : dailyTargetsToRecurring(cycle.id, opt.dailyTargets ?? { hours: cycle.hoursPerDay }, cycle.startDate);
  setCollections({
    cycles: [...d.cycles, cycle],
    syllabus: { ...d.syllabus, [cycle.id]: nodes },
    progress: { ...d.progress, [cycle.id]: progress },
    template: [...d.template, ...template],
    recurringTargets: [...d.recurringTargets, ...recurring],
    milestones: [...d.milestones, ...suggestedMilestones(cycle.id)],
    profile: { ...d.profile, activeCycleId: cycle.id },
  });
  runDaily();
  return cycle.id;
}

/** True when a cycle has no records of its own yet (used by onboarding to reuse it instead of adding a new one). */
export function cycleIsEmpty(cycleId: string): boolean {
  const v = cycleView(getData(), cycleId);
  if (!v) return true;
  return !Object.keys(v.prog).length && !v.sessions.length && !v.logs.length && !v.attempts.length && !v.external.length
    && !v.revisions.length && !v.studyLogs.length && !v.template.length && !v.errors.length;
}

export interface OnboardingAnswers extends CycleInput { dailyTargets: Partial<DailyTargetDefaults>; strategyNote?: string; name?: string }
export function applyOnboarding(a: OnboardingAnswers): string {
  const d = getData();
  const cur = d.cycles.find((c) => c.id === d.profile.activeCycleId);
  if (cur && cycleIsEmpty(cur.id)) {
    // replace the untouched starter cycle so a new student doesn't see someone else's profile
    const nodes = cur.paper === a.paper ? d.syllabus[cur.id] : templateSyllabus(a.paper);
    const fresh = makeCycle(a, nodes);
    const cycle: Cycle = { ...fresh, id: cur.id, createdAt: cur.createdAt, strategyNote: a.strategyNote ?? '' };
    setCollections({
      cycles: d.cycles.map((c) => (c.id === cur.id ? cycle : c)),
      syllabus: { ...d.syllabus, [cur.id]: nodes },
      recurringTargets: [...d.recurringTargets.filter((r) => r.cycleId !== cur.id), ...dailyTargetsToRecurring(cur.id, a.dailyTargets, cycle.startDate)],
      profile: { ...d.profile, onboardingSeen: true, name: a.name ?? d.profile.name },
    });
    return cur.id;
  }
  const id = createCycle(a, { copyFrom: null, carryUnfinished: false, keepCompleted: false, copyTimetable: false, copyTargets: false, dailyTargets: a.dailyTargets });
  updateCycle(id, { strategyNote: a.strategyNote ?? '' });
  updateProfile({ onboardingSeen: true, name: a.name ?? getData().profile.name });
  return id;
}

// ───────── Syllabus ─────────
/**
 * Update one topic or subtopic. Start date is filled when work begins, completion date when the topic
 * reaches the "counts as completed" stage (cleared if it goes back). The first revision is scheduled
 * automatically when a topic is completed, using the cycle's revision intervals.
 */
export function setTopicProgress(nodeId: string, patch: Partial<TopicProgress>, today = todayStr()) {
  const d = getData();
  const v = cycleView(d)!;
  const cycle = v.cycle;
  const prev = v.prog[nodeId] ?? blankProgress();
  const next: TopicProgress = { ...prev, ...patch, updatedAt: now() };
  if (patch.status !== undefined) {
    if (next.status > 0 && !next.startDate) next.startDate = today;
    if (next.status >= cycle.completedFrom && !next.completionDate) next.completionDate = today;
    if (next.status < cycle.completedFrom && prev.status >= cycle.completedFrom && patch.completionDate === undefined) next.completionDate = null;
  }
  const map = { ...v.prog, [nodeId]: next };
  // completion of the topic (directly or via all subtopics)
  const topic = topicOf(v.idx, nodeId);
  let revisions = d.revisions;
  if (topic) {
    const before = topicCalc(v.idx, v.prog, topic.id, cycle.completedFrom).state;
    const after = topicCalc(v.idx, map, topic.id, cycle.completedFrom).state;
    if (after === 'completed' && before !== 'completed') {
      const tp = map[topic.id] ?? blankProgress();
      if (!tp.completionDate) map[topic.id] = { ...tp, completionDate: today, startDate: tp.startDate ?? today, updatedAt: now() };
      const hasRev = d.revisions.some((r) => r.cycleId === cycle.id && r.topicId === topic.id);
      const due = dueDateFor(map[topic.id].completionDate ?? today, cycle.revisionIntervals, 1);
      if (!hasRev && due) {
        const subj = descendantsRoot(v.idx, topic.id);
        revisions = [...revisions, newRevision(cycle.id, topic.id, subj, 1, due)];
      }
    }
    if (after !== 'completed' && before === 'completed' && map[topic.id]?.completionDate && (map[topic.id]?.status ?? 0) < cycle.completedFrom) {
      map[topic.id] = { ...map[topic.id], completionDate: null };
    }
  }
  setCollections({ progress: { ...d.progress, [cycle.id]: map }, revisions });
}
function descendantsRoot(idx: ReturnType<typeof buildIndex>, id: string): string {
  let n = idx.byId.get(id);
  while (n?.parentId) n = idx.byId.get(n.parentId);
  return n?.id ?? '';
}
function newRevision(cycleId: string, topicId: string, subjectId: string, number: number, dueDate: ISODate): Revision {
  return { id: newId('rv'), cycleId, topicId, subjectId, number, dueDate, status: 'pending', doneDate: null, timeMin: null, confidence: null, accuracy: null, mistakes: null, notes: '', rescheduledFrom: null };
}

const CHILD: Record<NodeLevel, NodeLevel | null> = { subject: 'chapter', chapter: 'topic', topic: 'subtopic', subtopic: null };
export function addNode(parentId: string | null, name: string, level?: NodeLevel): string {
  const d = getData();
  const cid = activeId();
  const nodes = d.syllabus[cid] ?? [];
  const parent = parentId ? nodes.find((n) => n.id === parentId) : null;
  const lv = level ?? (parent ? CHILD[parent.level] : 'subject');
  if (!lv) throw new Error('Subtopics cannot have children.');
  const order = nodes.filter((n) => n.parentId === parentId).length;
  const node: SyllabusNode = { id: newId('n'), parentId, level: lv, name: name.trim(), order, official: false, custom: true };
  const cycles = lv === 'subject' ? d.cycles.map((c) => (c.id === cid ? { ...c, subjectPriority: { ...c.subjectPriority, [node.id]: 2 as const } } : c)) : d.cycles;
  setCollections({ syllabus: { ...d.syllabus, [cid]: [...nodes, node] }, cycles });
  return node.id;
}
export function renameNode(id: string, name: string) {
  const d = getData();
  const cid = activeId();
  setCollections({ syllabus: { ...d.syllabus, [cid]: d.syllabus[cid].map((n) => (n.id === id ? { ...n, name: name.trim() } : n)) } });
}
/** Only topics the student added can be deleted (built-in syllabus items stay so progress is never lost by accident). */
export function deleteNode(id: string) {
  const d = getData();
  const cid = activeId();
  const idx = buildIndex(d.syllabus[cid]);
  const n = idx.byId.get(id);
  if (!n || !n.custom) throw new Error('Only topics you added yourself can be deleted.');
  const gone = new Set([id, ...descendants(idx, id).map((x) => x.id)]);
  const prog = { ...d.progress[cid] };
  for (const g of gone) delete prog[g];
  setCollections({
    syllabus: { ...d.syllabus, [cid]: d.syllabus[cid].filter((x) => !gone.has(x.id)) },
    progress: { ...d.progress, [cid]: prog },
  });
}
/**
 * Switch the active cycle to the built-in syllabus of a paper. Topics with the same id keep their progress;
 * topics the student added are kept when their parent still exists.
 */
export function loadBuiltInSyllabus(paper: string): number {
  const d = getData();
  const cid = activeId();
  const fresh = templateSyllabus(paper);
  const ids = new Set(fresh.map((n) => n.id));
  const custom = (d.syllabus[cid] ?? []).filter((n) => n.custom && !ids.has(n.id));
  const keep: SyllabusNode[] = [];
  const all = new Set(ids);
  for (let pass = 0; pass < 4; pass++) for (const n of custom) if (!all.has(n.id) && (!n.parentId || all.has(n.parentId))) { keep.push(n); all.add(n.id); }
  const nodes = [...fresh, ...keep];
  // progress of topics not in the new syllabus is kept, so switching back restores it
  const subjects = nodes.filter((n) => n.level === 'subject');
  setCollections({
    syllabus: { ...d.syllabus, [cid]: nodes },
    cycles: d.cycles.map((c) => (c.id === cid ? { ...c, subjectPriority: Object.fromEntries(subjects.map((s) => [s.id, c.subjectPriority[s.id] ?? 2])) as Cycle['subjectPriority'], mockPattern: c.paper === paper ? c.mockPattern : defaultMockPattern(paper) } : c)),
  });
  return fresh.length;
}

export function importSyllabus(text: string, mode: 'append' | 'replace') {
  const d = getData();
  const cid = activeId();
  const parsed = parseOutline(text, { custom: true });
  if (!parsed.length) throw new Error('No syllabus lines found.');
  const cur = d.syllabus[cid] ?? [];
  let nodes: SyllabusNode[];
  if (mode === 'replace') nodes = parsed;
  else {
    const taken = new Set(cur.map((n) => n.id));
    const remap = new Map<string, string>();
    nodes = [...cur];
    let order = cur.filter((n) => !n.parentId).length;
    for (const n of parsed) {
      let id = n.id;
      while (taken.has(id)) id = `${n.id}-${Math.random().toString(36).slice(2, 6)}`;
      taken.add(id);
      remap.set(n.id, id);
      nodes.push({ ...n, id, parentId: n.parentId ? remap.get(n.parentId)! : null, order: n.parentId ? n.order : order++ });
    }
  }
  const subjects = nodes.filter((n) => n.level === 'subject');
  setCollections({
    syllabus: { ...d.syllabus, [cid]: nodes },
    cycles: d.cycles.map((c) => (c.id === cid ? { ...c, subjectPriority: Object.fromEntries(subjects.map((s) => [s.id, c.subjectPriority[s.id] ?? 2])) as Cycle['subjectPriority'] } : c)),
  });
  return parsed.length;
}

// ───────── Weekly timetable & sessions ─────────
export function saveTemplateBlock(b: TemplateBlock) { update((d) => ({ template: upsert(d.template, b) })); }
export function deleteTemplateBlock(id: string) { update((d) => ({ template: d.template.filter((b) => b.id !== id) })); }
export function copyTemplateDay(fromDay: number, toDays: number[]) {
  update((d) => {
    const cid = activeId();
    const src = d.template.filter((b) => b.cycleId === cid && b.day === fromDay);
    const keep = d.template.filter((b) => !(b.cycleId === cid && toDays.includes(b.day)));
    const copies = toDays.flatMap((day) => src.map((b) => ({ ...b, id: newId('tb'), day })));
    return { template: [...keep, ...copies] };
  });
}

export function blankSession(date: ISODate, start = '09:00', end = '10:30'): Session {
  return {
    id: newId('se'), cycleId: activeId(), date, kind: 'study', title: '', start, end, subjectId: null, chapterId: null, topicId: null,
    questionTarget: null, notes: '', status: 'planned', actualMin: null, source: 'manual', movedTo: null, movedFrom: null, createdAt: now(),
  };
}
export function saveSession(s: Session) { update((d) => ({ sessions: upsert(d.sessions, s) })); }
export function deleteSession(id: string) {
  update((d) => ({
    sessions: d.sessions.filter((s) => s.id !== id).map((s) => (s.movedTo === id ? { ...s, movedTo: null, status: 'planned' as const } : s)),
    studyLogs: d.studyLogs.map((l) => (l.sessionId === id ? { ...l, sessionId: null } : l)),
  }));
}
export function duplicateSession(id: string, date?: ISODate) {
  const s = getData().sessions.find((x) => x.id === id);
  if (!s) return;
  saveSession({ ...s, id: newId('se'), date: date ?? s.date, status: 'planned', actualMin: null, movedTo: null, movedFrom: null, source: 'manual', createdAt: now() });
}
/**
 * "Move to another day". A future session that hasn't happened yet just changes date.
 * A past (missed/partial) session keeps its record, marked as moved, and a new session is created.
 */
export function moveSession(id: string, date: ISODate, start?: string, end?: string, today = todayStr()) {
  const d = getData();
  const s = d.sessions.find((x) => x.id === id);
  if (!s) return;
  if (s.status === 'planned' && s.date >= today) {
    saveSession({ ...s, date, start: start ?? s.start, end: end ?? s.end });
    return;
  }
  const remaining = s.status === 'partial' ? Math.max(15, sessionMinutes(s) - (s.actualMin ?? 0)) : sessionMinutes(s);
  const st = start ?? s.start;
  const en = end ?? addMinutes(st, remaining);
  const copy: Session = { ...s, id: newId('se'), date, start: st, end: en, status: 'planned', actualMin: null, source: 'catch-up', movedFrom: s.id, movedTo: null, createdAt: now() };
  setCollections({
    sessions: [...d.sessions.map((x) => (x.id === id ? { ...x, status: x.status === 'partial' ? x.status : ('moved' as const), movedTo: copy.id } : x)), copy],
  });
}
function addMinutes(t: string, m: number): string {
  const x = (+t.slice(0, 2) * 60 + +t.slice(3) + m) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}
export function applyCatchUp(props: CatchUpProposal[]) {
  const d = getData();
  const byOrig = new Map<string, string[]>();
  const created: Session[] = [];
  for (const p of props) {
    const s = d.sessions.find((x) => x.id === p.sessionId);
    if (!s) continue;
    const c: Session = { ...s, id: newId('se'), date: p.date, start: p.start, end: p.end, status: 'planned', actualMin: null, source: 'catch-up', movedFrom: s.id, movedTo: null, notes: s.notes, createdAt: now() };
    created.push(c);
    byOrig.set(s.id, [...(byOrig.get(s.id) ?? []), c.id]);
  }
  setCollections({
    sessions: [
      ...d.sessions.map((s) => (byOrig.has(s.id) ? { ...s, status: s.status === 'partial' ? s.status : ('moved' as const), movedTo: byOrig.get(s.id)![0] } : s)),
      ...created,
    ],
  });
  return created.length;
}

/** Mark a session complete or partly complete; the actual time goes into the study log (once). */
export function completeSession(id: string, status: 'done' | 'partial' | 'planned', actualMin: number | null) {
  const d = getData();
  const s = d.sessions.find((x) => x.id === id);
  if (!s) return;
  const sessions = d.sessions.map((x) => (x.id === id ? { ...x, status, actualMin: status === 'planned' ? null : actualMin } : x));
  let studyLogs = d.studyLogs;
  const linked = d.studyLogs.find((l) => l.sessionId === id && l.source === 'session');
  const timed = d.studyLogs.some((l) => l.sessionId === id && l.source === 'timer');
  if (status === 'planned' || s.kind !== 'study' || !actualMin) {
    if (linked) studyLogs = studyLogs.filter((l) => l.id !== linked.id);
  } else if (!timed) {
    const log: StudyLog = {
      ...(linked ?? blankLog(s.date)), sessionId: id, source: 'session', minutes: actualMin, subjectId: s.subjectId, topicId: s.topicId,
      studied: linked?.studied || s.title,
    };
    studyLogs = upsert(studyLogs, log);
  }
  setCollections({ sessions, studyLogs });
}

export function fillFromTemplate(dates: ISODate[]): number {
  const d = getData();
  const cid = activeId();
  const add: Session[] = [];
  for (const date of dates) {
    if (d.sessions.some((s) => s.cycleId === cid && s.date === date && s.source === 'weekly')) continue;
    add.push(...sessionsFromTemplate(d.template, cid, date));
  }
  if (add.length) setCollections({ sessions: [...d.sessions, ...add] });
  return add.length;
}
export function addSessions(list: Session[]) {
  if (list.length) update((d) => ({ sessions: [...d.sessions, ...list] }));
}

/**
 * Runs when the app opens and when the date changes: copies the student's own weekly timetable into
 * today (if they turned that on), and in Automatic mode fills an empty day with suggestions.
 * It never touches a day that already has sessions.
 */
export function runDaily(today = todayStr()) {
  const d = getData();
  const v = cycleView(d);
  if (!v) return;
  const cid = v.cycle.id;
  if ((d.meta.materialized[cid] ?? '') >= today) return;
  let sessions = d.sessions;
  if (v.cycle.copyWeeklyTimetable && v.template.length && !sessions.some((s) => s.cycleId === cid && s.date === today && s.source === 'weekly')) {
    sessions = [...sessions, ...sessionsFromTemplate(d.template, cid, today)];
  }
  if (v.cycle.planningMode === 'automatic' && v.cycle.autoTimetable) {
    const sugg = suggestSessions({ cycle: v.cycle, idx: v.idx, progress: v.prog, template: v.template, sessions: sessions.filter((s) => s.cycleId === cid), revisions: v.revisions, from: today, days: 1, nowMin: today === todayStr() ? nowRoundedMin() : 0 });
    sessions = [...sessions, ...sugg];
  }
  setCollections({ sessions, meta: { ...d.meta, materialized: { ...d.meta.materialized, [cid]: today } } });
}

// ───────── Targets ─────────
export function saveRecurring(t: RecurringTarget, today = todayStr()) {
  const d = getData();
  const old = d.recurringTargets.find((r) => r.id === t.id);
  const ps = periodStart(t.period, today);
  if (!old) { setCollections({ recurringTargets: [...d.recurringTargets, { ...t, from: t.from || ps }] }); return; }
  if (old.from >= ps || (old.period !== t.period)) {
    // not used in any finished period yet (or changed shape): edit in place
    if (old.period !== t.period && old.from < ps) {
      setCollections({ recurringTargets: [...d.recurringTargets.map((r) => (r.id === old.id ? { ...r, to: addDays(periodStart(old.period, today), -1) } : r)), { ...t, id: newId('rt'), from: ps, to: null }] });
    } else setCollections({ recurringTargets: upsert(d.recurringTargets, { ...t, from: old.from }) });
    return;
  }
  // keep the old amount for past periods; the new amount applies from the current period
  setCollections({
    recurringTargets: [...d.recurringTargets.map((r) => (r.id === old.id ? { ...r, to: addDays(ps, -1) } : r)), { ...t, id: newId('rt'), from: ps, to: null }],
  });
}
export function deleteRecurring(id: string, today = todayStr()) {
  const d = getData();
  const r = d.recurringTargets.find((x) => x.id === id);
  if (!r) return;
  const ps = periodStart(r.period, today);
  if (r.from >= ps) setCollections({ recurringTargets: d.recurringTargets.filter((x) => x.id !== id) });
  else setCollections({ recurringTargets: d.recurringTargets.map((x) => (x.id === id ? { ...x, to: addDays(ps, -1) } : x)) });
}
export function saveOneOff(t: OneOffTarget) { update((d) => ({ targets: upsert(d.targets, t) })); }
export function deleteOneOff(id: string) { update((d) => ({ targets: d.targets.filter((t) => t.id !== id), targetMoves: d.targetMoves.filter((m) => m.toTargetId !== id) })); }
/** Move what is left of a missed target to another day/week/month. The missed record stays as it was. */
export function moveTarget(row: TargetRow, toDate: ISODate, today = todayStr()) {
  const d = getData();
  const target: OneOffTarget = {
    id: newId('ot'), cycleId: activeId(), period: row.period, periodStart: periodStart(row.period, toDate), metric: row.metric,
    subjectId: row.subjectId, amount: row.remaining, note: '', movedFrom: row.periodStart,
  };
  setCollections({
    targets: [...d.targets, target],
    targetMoves: [...d.targetMoves, { id: newId('tm'), cycleId: activeId(), key: row.key, toTargetId: target.id, remaining: row.remaining, date: today }],
  });
}
export function defaultMoveDate(period: Period, from: ISODate, today = todayStr()): ISODate {
  const n = nextPeriod(period, from);
  return n < periodStart(period, today) ? periodStart(period, today) : n;
}

// ───────── Practice ─────────
export function saveQuestionLog(l: QuestionLog) { update((d) => ({ questionLogs: upsert(d.questionLogs, l) })); }
export function deleteQuestionLog(id: string) { update((d) => ({ questionLogs: d.questionLogs.filter((l) => l.id !== id) })); }
export function addQuestionLogs(list: QuestionLog[]) { update((d) => ({ questionLogs: [...d.questionLogs, ...list] })); }

// ───────── Mock tests ─────────
export function saveBankQuestion(q: BankQuestion) { update((d) => ({ bank: upsert(d.bank, q) })); }
export function deleteBankQuestion(id: string) { update((d) => ({ bank: d.bank.filter((q) => q.id !== id) })); }
export function addBankQuestions(list: BankQuestion[]) { update((d) => ({ bank: [...d.bank, ...list] })); }

export function startAttempt(opts: { name: string; testType: TestType; questions: BankQuestion[]; durationMin: number }): string {
  const c = activeCycle();
  const t = Date.now();
  const att: MockAttempt = {
    id: newId('at'), cycleId: c.id, name: opts.name, testType: opts.testType, questionIds: opts.questions.map((q) => q.id),
    snapshot: opts.questions.map((q) => ({ ...q })),
    pattern: { mcqPenalty1: c.mockPattern.mcqPenalty1, mcqPenalty2: c.mockPattern.mcqPenalty2, msqPenalty: c.mockPattern.msqPenalty, natPenalty: c.mockPattern.natPenalty },
    durationMin: opts.durationMin, startedAt: t, endsAt: t + opts.durationMin * 60000, submittedAt: null, autoSubmitted: false, current: 0,
    answers: Object.fromEntries(opts.questions.map((q, i) => [q.id, { value: null, marked: false, visited: i === 0, timeSec: 0 }])),
    result: null,
  };
  update((d) => ({ attempts: [...d.attempts, att] }));
  return att.id;
}
export function updateAttempt(id: string, fn: (a: MockAttempt) => MockAttempt) {
  update((d) => ({ attempts: d.attempts.map((a) => (a.id === id && !a.submittedAt ? fn(a) : a)) }));
}
export function submitAttempt(id: string, auto = false) {
  update((d) => ({
    attempts: d.attempts.map((a) => {
      if (a.id !== id || a.submittedAt) return a;
      const submittedAt = auto ? Math.min(Date.now(), a.endsAt) : Date.now();
      return { ...a, submittedAt, autoSubmitted: auto, result: scoreAttempt(a) };
    }),
  }));
}
export function deleteAttempt(id: string) { update((d) => ({ attempts: d.attempts.filter((a) => a.id !== id) })); }
export function saveExternal(m: ExternalMock) { update((d) => ({ externalMocks: upsert(d.externalMocks, m) })); }
export function deleteExternal(id: string) { update((d) => ({ externalMocks: d.externalMocks.filter((m) => m.id !== id) })); }
export function savePlannedTest(t: PlannedTest) { update((d) => ({ plannedTests: upsert(d.plannedTests, t) })); }
export function deletePlannedTest(id: string) { update((d) => ({ plannedTests: d.plannedTests.filter((t) => t.id !== id) })); }

// ───────── Revision ─────────
export function addRevision(topicId: string, dueDate: ISODate) {
  const v = cycleView(getData())!;
  const existing = v.revisions.filter((r) => r.topicId === topicId);
  const number = existing.length ? Math.max(...existing.map((r) => r.number)) + 1 : 1;
  const subj = descendantsRoot(v.idx, topicId);
  update((d) => ({ revisions: [...d.revisions, newRevision(v.cycle.id, topicId, subj, number, dueDate)] }));
}
export function rescheduleRevision(id: string, date: ISODate) {
  update((d) => ({ revisions: d.revisions.map((r) => (r.id === id ? { ...r, dueDate: date, rescheduledFrom: r.rescheduledFrom ?? r.dueDate } : r)) }));
}
export function deleteRevision(id: string) { update((d) => ({ revisions: d.revisions.filter((r) => r.id !== id) })); }
export function completeRevision(id: string, res: { doneDate: ISODate; timeMin: number | null; confidence: number | null; accuracy: number | null; mistakes: number | null; notes: string; nextDate: ISODate | null; updateStatus: boolean }) {
  const d = getData();
  const r = d.revisions.find((x) => x.id === id);
  if (!r) return;
  let revisions = d.revisions.map((x) => (x.id === id ? { ...x, status: 'done' as const, doneDate: res.doneDate, timeMin: res.timeMin, confidence: res.confidence, accuracy: res.accuracy, mistakes: res.mistakes, notes: res.notes } : x));
  if (res.nextDate && !revisions.some((x) => x.topicId === r.topicId && x.cycleId === r.cycleId && x.status === 'pending')) {
    revisions = [...revisions, newRevision(r.cycleId, r.topicId, r.subjectId, r.number + 1, res.nextDate)];
  }
  let progress = d.progress;
  const map = { ...(d.progress[r.cycleId] ?? {}) };
  const p = map[r.topicId] ?? blankProgress();
  const patch: Partial<TopicProgress> = {};
  if (res.updateStatus) {
    const target = r.number === 1 ? 8 : r.number >= 2 ? 9 : p.status;
    if (p.status < target) patch.status = target;
  }
  if (res.confidence !== null) patch.confidence = res.confidence;
  if (Object.keys(patch).length) {
    map[r.topicId] = { ...p, ...patch, updatedAt: now() };
    progress = { ...d.progress, [r.cycleId]: map };
  }
  if (res.timeMin) {
    const log: StudyLog = { ...blankLog(res.doneDate), cycleId: r.cycleId, minutes: res.timeMin, subjectId: r.subjectId, topicId: r.topicId, source: 'manual', studied: `Revision ${r.number}` };
    setCollections({ revisions, progress, studyLogs: [...d.studyLogs, log] });
  } else setCollections({ revisions, progress });
}
export function undoRevision(id: string) {
  update((d) => ({ revisions: d.revisions.map((r) => (r.id === id ? { ...r, status: 'pending' as const, doneDate: null } : r)) }));
}

// ───────── Notebooks ─────────
export function saveError(e: ErrorEntry) { update((d) => ({ errors: upsert(d.errors, { ...e, updatedAt: now() }) })); }
export function deleteError(id: string) { update((d) => ({ errors: d.errors.filter((e) => e.id !== id) })); }
export function saveFormula(f: Formula) { update((d) => ({ formulas: upsert(d.formulas, { ...f, updatedAt: now() }) })); }
export function deleteFormula(id: string) { update((d) => ({ formulas: d.formulas.filter((f) => f.id !== id) })); }
export function saveNote(n: Note) { update((d) => ({ notes: upsert(d.notes, { ...n, updatedAt: now() }) })); }
export function deleteNote(id: string) { update((d) => ({ notes: d.notes.filter((n) => n.id !== id) })); }

// ───────── Focus timer & study log ─────────
export function blankLog(date: ISODate): StudyLog {
  return { id: newId('sl'), cycleId: activeId(), date, start: null, minutes: 0, subjectId: null, topicId: null, source: 'manual', sessionId: null, studied: '', completed: '', notCompleted: '', questions: 0, problems: '', next: '' };
}
export function startTimer(opts: { subjectId: string | null; topicId: string | null; sessionId?: string | null; pomodoro?: { work: number; brk: number } | null }) {
  const t = Date.now();
  setCollections({
    timer: {
      cycleId: activeId(), startedAt: t, pausedAt: null, pausedMs: 0, subjectId: opts.subjectId, topicId: opts.topicId, sessionId: opts.sessionId ?? null,
      pomodoro: opts.pomodoro ? { on: true, work: opts.pomodoro.work, brk: opts.pomodoro.brk, phase: 'work', phaseStart: t, rounds: 0 } : null,
    },
  });
}
export function updateTimer(patch: Partial<NonNullable<AppData['timer']>>) {
  const tm = getData().timer;
  if (tm) setCollections({ timer: { ...tm, ...patch } });
}
export function pauseTimer() { const tm = getData().timer; if (tm && !tm.pausedAt) updateTimer({ pausedAt: Date.now() }); }
export function resumeTimer() { const tm = getData().timer; if (tm?.pausedAt) updateTimer({ pausedMs: tm.pausedMs + (Date.now() - tm.pausedAt), pausedAt: null }); }
/** Focused time so far, excluding pauses and Pomodoro breaks are counted only while the timer runs in a work phase. */
export function timerElapsedMs(tm: NonNullable<AppData['timer']>, at = Date.now()): number {
  const end = tm.pausedAt ?? at;
  return Math.max(0, end - tm.startedAt - tm.pausedMs);
}
export function discardTimer() { setCollections({ timer: null }); }
export function saveStudyLog(l: StudyLog) {
  const d = getData();
  let sessions = d.sessions;
  if (l.sessionId && l.source === 'timer') {
    sessions = sessions.map((s) => {
      if (s.id !== l.sessionId) return s;
      const total = d.studyLogs.filter((x) => x.sessionId === s.id && x.id !== l.id && x.source === 'timer').reduce((a, x) => a + x.minutes, 0) + l.minutes;
      return { ...s, actualMin: total, status: total >= sessionMinutes(s) ? 'done' : 'partial' };
    });
  }
  // a timer log replaces a by-hand session log for the same session so time isn't counted twice
  const logs = l.sessionId && l.source === 'timer' ? d.studyLogs.filter((x) => !(x.sessionId === l.sessionId && x.source === 'session')) : d.studyLogs;
  setCollections({ studyLogs: upsert(logs, l), sessions });
}
export function deleteStudyLog(id: string) { update((d) => ({ studyLogs: d.studyLogs.filter((l) => l.id !== id) })); }

// ───────── Milestones ─────────
export function saveMilestone(m: Milestone) { update((d) => ({ milestones: upsert(d.milestones, m) })); }
export function deleteMilestone(id: string) { update((d) => ({ milestones: d.milestones.filter((m) => m.id !== id) })); }
export function toggleMilestone(id: string, when: ISODate | null, today = todayStr()) {
  update((d) => ({
    milestones: d.milestones.map((m) => {
      if (m.id !== id) return m;
      // freeze the date once done so later exam-date changes don't rewrite history
      return m.done ? { ...m, done: false, doneDate: null, date: m.anchor === 'exam' ? null : m.date } : { ...m, done: true, doneDate: today, date: when ?? m.date };
    }),
  }));
}

// ───────── Settings ─────────
/** Restore the cycle's settings to defaults. Records (progress, logs, mocks, revisions…) are kept. */
export function restoreCycleDefaults(cycleId: string) {
  const d = getData();
  const c = d.cycles.find((x) => x.id === cycleId);
  if (!c) return;
  const fresh = makeCycle({ year: c.year, paper: c.paper, targetDate: c.targetDate, hoursPerDay: c.hoursPerDay }, d.syllabus[c.id] ?? []);
  updateCycle(cycleId, {
    revisionIntervals: fresh.revisionIntervals, mockPattern: fresh.mockPattern, wakeTime: fresh.wakeTime, sleepTime: fresh.sleepTime,
    subjectPriority: fresh.subjectPriority, completedFrom: fresh.completedFrom, maxCatchUpMinPerDay: fresh.maxCatchUpMinPerDay,
    studyDays: fresh.studyDays,
  });
  updateProfile({ dashboard: Object.fromEntries(Object.keys(d.profile.dashboard).map((k) => [k, true])) as Profile['dashboard'], theme: 'light' });
}
