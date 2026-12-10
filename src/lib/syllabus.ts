import { MAX_STATUS, type SyllabusNode, type TopicProgress } from './types';

export interface SylIndex {
  nodes: SyllabusNode[];
  byId: Map<string, SyllabusNode>;
  children: Map<string | null, SyllabusNode[]>;
  subjects: SyllabusNode[];
  topics: SyllabusNode[]; // level 'topic'
  units: SyllabusNode[]; // every topic and subtopic
}

const idxCache = new WeakMap<SyllabusNode[], SylIndex>();

export function buildIndex(nodes: SyllabusNode[]): SylIndex {
  const hit = idxCache.get(nodes);
  if (hit) return hit;
  const byId = new Map<string, SyllabusNode>();
  const children = new Map<string | null, SyllabusNode[]>();
  for (const n of nodes) {
    byId.set(n.id, n);
    const k = children.get(n.parentId) ?? [];
    k.push(n);
    children.set(n.parentId, k);
  }
  for (const list of children.values()) list.sort((a, b) => a.order - b.order);
  const ordered: SyllabusNode[] = [];
  const walk = (pid: string | null) => { for (const n of children.get(pid) ?? []) { ordered.push(n); walk(n.id); } };
  walk(null);
  const idx: SylIndex = {
    nodes: ordered,
    byId,
    children,
    subjects: children.get(null) ?? [],
    topics: ordered.filter((n) => n.level === 'topic'),
    units: ordered.filter((n) => n.level === 'topic' || n.level === 'subtopic'),
  };
  idxCache.set(nodes, idx);
  return idx;
}

export function ancestors(idx: SylIndex, id: string | null | undefined): SyllabusNode[] {
  const out: SyllabusNode[] = [];
  let n = id ? idx.byId.get(id) : undefined;
  while (n) { out.unshift(n); n = n.parentId ? idx.byId.get(n.parentId) : undefined; }
  return out;
}
export function subjectOf(idx: SylIndex, id: string | null | undefined): SyllabusNode | undefined {
  return ancestors(idx, id)[0];
}
/** The topic-level node for a topic or subtopic id. */
export function topicOf(idx: SylIndex, id: string | null | undefined): SyllabusNode | undefined {
  return ancestors(idx, id).find((n) => n.level === 'topic');
}
export function chapterOf(idx: SylIndex, id: string | null | undefined): SyllabusNode | undefined {
  return ancestors(idx, id).find((n) => n.level === 'chapter');
}
export function pathLabel(idx: SylIndex, id: string | null | undefined, from = 1): string {
  return ancestors(idx, id).slice(from).map((n) => n.name).join(' › ');
}
export function nodeName(idx: SylIndex, id: string | null | undefined, fallback = '—'): string {
  return (id && idx.byId.get(id)?.name) || fallback;
}
export function descendants(idx: SylIndex, id: string): SyllabusNode[] {
  const out: SyllabusNode[] = [];
  const walk = (pid: string) => { for (const c of idx.children.get(pid) ?? []) { out.push(c); walk(c.id); } };
  walk(id);
  return out;
}
export function topicsUnder(idx: SylIndex, id: string): SyllabusNode[] {
  const n = idx.byId.get(id);
  if (!n) return [];
  if (n.level === 'topic') return [n];
  if (n.level === 'subtopic') return [];
  return descendants(idx, id).filter((d) => d.level === 'topic');
}

export const blankProgress = (): TopicProgress => ({
  status: 0, startDate: null, targetDate: null, completionDate: null, extraMinutes: 0, confidence: null,
  difficulty: null, notes: '', pyqTarget: null, updatedAt: '',
});

export type TopicState = 'not-started' | 'in-progress' | 'completed';

export interface TopicCalc { value: number; state: TopicState; status: number }

/**
 * Progress of one topic, from saved records only.
 * value: 0–1 (status stage / Mastered). A topic with subtopics uses the higher of its own status and the
 * average of its subtopics, so marking either the topic or all its subtopics moves it forward.
 * completed: own status ≥ the "counts as completed" stage, or every subtopic is.
 */
export function topicCalc(idx: SylIndex, prog: Record<string, TopicProgress>, topicId: string, completedFrom: number): TopicCalc {
  const own = prog[topicId]?.status ?? 0;
  const subs = idx.children.get(topicId) ?? [];
  const ownV = own / MAX_STATUS;
  if (!subs.length) {
    return { value: ownV, status: own, state: own >= completedFrom ? 'completed' : own > 0 ? 'in-progress' : 'not-started' };
  }
  const sv = subs.map((s) => prog[s.id]?.status ?? 0);
  const avg = sv.reduce((a, b) => a + b, 0) / sv.length / MAX_STATUS;
  const allDone = sv.every((v) => v >= completedFrom);
  const any = own > 0 || sv.some((v) => v > 0);
  return {
    value: Math.max(ownV, avg),
    status: own,
    state: own >= completedFrom || allDone ? 'completed' : any ? 'in-progress' : 'not-started',
  };
}

export interface ProgressSummary {
  total: number; completed: number; inProgress: number; notStarted: number;
  value: number; // weighted stage progress 0–1
  completion: number; // completed / total 0–1
}

export function summarize(idx: SylIndex, prog: Record<string, TopicProgress>, topics: SyllabusNode[], completedFrom: number): ProgressSummary {
  let completed = 0, inProgress = 0, sum = 0;
  for (const t of topics) {
    const c = topicCalc(idx, prog, t.id, completedFrom);
    sum += c.value;
    if (c.state === 'completed') completed++;
    else if (c.state === 'in-progress') inProgress++;
  }
  const total = topics.length;
  return {
    total, completed, inProgress, notStarted: total - completed - inProgress,
    value: total ? sum / total : 0,
    completion: total ? completed / total : 0,
  };
}

export function nodeSummary(idx: SylIndex, prog: Record<string, TopicProgress>, nodeId: string | null, completedFrom: number): ProgressSummary {
  const topics = nodeId ? topicsUnder(idx, nodeId) : idx.topics;
  return summarize(idx, prog, topics, completedFrom);
}
