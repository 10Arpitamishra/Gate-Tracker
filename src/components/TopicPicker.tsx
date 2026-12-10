import { useMemo } from 'react';
import { ancestors, type SylIndex } from '../lib/syllabus';
import { Field } from './ui';

export interface TopicSel { subjectId: string | null; chapterId: string | null; topicId: string | null }

/** Subject → chapter → topic (or subtopic) pickers. Any level can be left as "Any". */
export function TopicPicker({ idx, value, onChange, requireSubject, allowSubtopic = true, labels = true }: {
  idx: SylIndex; value: TopicSel; onChange: (v: TopicSel) => void; requireSubject?: boolean; allowSubtopic?: boolean; labels?: boolean;
}) {
  const chapters = useMemo(() => (value.subjectId ? idx.children.get(value.subjectId) ?? [] : []), [idx, value.subjectId]);
  const topics = useMemo(() => {
    if (!value.chapterId) return [];
    const out: { id: string; name: string }[] = [];
    for (const t of idx.children.get(value.chapterId) ?? []) {
      out.push({ id: t.id, name: t.name });
      if (allowSubtopic) for (const s of idx.children.get(t.id) ?? []) out.push({ id: s.id, name: `  · ${s.name}` });
    }
    return out;
  }, [idx, value.chapterId, allowSubtopic]);
  const L = (s: string) => (labels ? s : <span className="sr-only">{s}</span>);
  return (
    <>
      <Field label={L('Subject')}>
        <select className="select" value={value.subjectId ?? ''} aria-label="Subject" onChange={(e) => onChange({ subjectId: e.target.value || null, chapterId: null, topicId: null })}>
          {!requireSubject && <option value="">Any subject</option>}
          {requireSubject && !value.subjectId && <option value="">Choose a subject</option>}
          {idx.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label={L('Chapter')}>
        <select className="select" value={value.chapterId ?? ''} aria-label="Chapter" disabled={!value.subjectId} onChange={(e) => onChange({ ...value, chapterId: e.target.value || null, topicId: null })}>
          <option value="">Any chapter</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label={L('Topic')}>
        <select className="select" value={value.topicId ?? ''} aria-label="Topic" disabled={!value.chapterId} onChange={(e) => onChange({ ...value, topicId: e.target.value || null })}>
          <option value="">Any topic</option>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
    </>
  );
}

/** Build a full selection from any node id (useful for presets). */
export function selFrom(idx: SylIndex, id: string | null | undefined): TopicSel {
  const a = ancestors(idx, id);
  return {
    subjectId: a.find((n) => n.level === 'subject')?.id ?? null,
    chapterId: a.find((n) => n.level === 'chapter')?.id ?? null,
    topicId: a.find((n) => n.level === 'topic' || n.level === 'subtopic') ? a[a.length - 1].id : null,
  };
}
