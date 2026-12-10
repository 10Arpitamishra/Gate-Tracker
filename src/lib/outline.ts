import type { NodeLevel, SyllabusNode } from './types';

const PREFIX: Record<string, NodeLevel> = { S: 'subject', C: 'chapter', T: 'topic', '-': 'subtopic' };
const DEPTH: Record<NodeLevel, number> = { subject: 0, chapter: 1, topic: 2, subtopic: 3 };

export function slug(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'item';
}

/**
 * Parse a syllabus outline. Each line starts with `S`, `C`, `T` or `-` (subject, chapter, topic, subtopic).
 * An optional `@id` after a subject name fixes its id, and a trailing `*` marks an official syllabus item.
 * Indentation-only outlines are also accepted (0, 2, 4, 6 spaces or tabs → the four levels).
 */
export function parseOutline(text: string, opts: { custom?: boolean } = {}): SyllabusNode[] {
  const nodes: SyllabusNode[] = [];
  const stack: (SyllabusNode | null)[] = [null, null, null, null];
  const used = new Set<string>();
  const counters = new Map<string, number>();
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    let level: NodeLevel | undefined;
    let rest = raw.trim();
    const m = /^([SCT-])\s+(.*)$/.exec(rest);
    if (m) {
      level = PREFIX[m[1]];
      rest = m[2];
    } else {
      const indent = raw.replace(/\t/g, '  ').match(/^ */)![0].length;
      level = (['subject', 'chapter', 'topic', 'subtopic'] as NodeLevel[])[Math.min(3, Math.floor(indent / 2))];
      rest = rest.replace(/^[-*•]\s*/, '');
    }
    let official = false;
    if (/\s\*$/.test(rest) || rest === '*') { official = true; rest = rest.replace(/\s*\*$/, ''); }
    let fixedId: string | null = null;
    const idm = /\s@([a-z0-9-]+)$/i.exec(rest);
    if (idm) { fixedId = idm[1]; rest = rest.slice(0, idm.index); }
    const name = rest.trim();
    if (!name) continue;
    const depth = DEPTH[level];
    // find nearest parent above this depth
    let parent: SyllabusNode | null = null;
    for (let d = depth - 1; d >= 0; d--) if (stack[d]) { parent = stack[d]; break; }
    if (depth > 0 && !parent) throw new Error(`"${name}" has no subject above it. Start the outline with a subject line (S Name).`);
    let id = fixedId ?? (parent ? `${parent.id}.${slug(name)}` : slug(name));
    if (used.has(id)) { let i = 2; while (used.has(`${id}-${i}`)) i++; id = `${id}-${i}`; }
    used.add(id);
    const key = parent?.id ?? '_root';
    const order = counters.get(key) ?? 0;
    counters.set(key, order + 1);
    const node: SyllabusNode = { id, parentId: parent?.id ?? null, level, name, order, official, custom: !!opts.custom };
    nodes.push(node);
    stack[depth] = node;
    for (let d = depth + 1; d < 4; d++) stack[d] = null;
  }
  return nodes;
}

/** Turn nodes back into the outline format (used for syllabus export). */
export function toOutline(nodes: SyllabusNode[]): string {
  const kids = new Map<string | null, SyllabusNode[]>();
  for (const n of nodes) {
    const k = kids.get(n.parentId) ?? [];
    k.push(n);
    kids.set(n.parentId, k);
  }
  const out: string[] = [];
  const walk = (pid: string | null) => {
    for (const n of (kids.get(pid) ?? []).sort((a, b) => a.order - b.order)) {
      const p = n.level === 'subject' ? 'S' : n.level === 'chapter' ? 'C' : n.level === 'topic' ? 'T' : '-';
      out.push(`${n.level === 'subject' && out.length ? '\n' : ''}${p} ${n.name}${n.level === 'subject' ? ` @${n.id}` : ''}${n.official ? ' *' : ''}`);
      walk(n.id);
    }
  };
  walk(null);
  return out.join('\n') + '\n';
}
