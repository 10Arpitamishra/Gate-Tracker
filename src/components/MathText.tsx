import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, useMemo } from 'react';

function render(tex: string, display: boolean): { html: string } | { error: string } {
  try {
    return { html: katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' }) };
  } catch (e) {
    return { error: e instanceof Error ? e.message.replace(/^KaTeX parse error: /, '') : String(e) };
  }
}

/** A formula written in LaTeX, shown as a rendered equation (or the error if it can't be read). */
export function MathBlock({ tex }: { tex: string }) {
  const r = useMemo(() => render(tex, true), [tex]);
  if (!tex.trim()) return null;
  if ('error' in r) return <div className="math-err" role="alert">Can’t show this formula yet: {r.error}</div>;
  return <div className="math-block" dangerouslySetInnerHTML={{ __html: r.html }} />;
}

/** Plain text where anything between $…$ (inline) or $$…$$ (block) is rendered as maths. */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const out: { t: 'text' | 'inline' | 'block'; s: string }[] = [];
    const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: 'text', s: text.slice(last, m.index) });
      out.push(m[1] !== undefined ? { t: 'block', s: m[1] } : { t: 'inline', s: m[2] });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: 'text', s: text.slice(last) });
    return out;
  }, [text]);
  return (
    <span className={`prose ${className ?? ''}`}>
      {parts.map((p, i) => {
        if (p.t === 'text') return <Fragment key={i}>{p.s}</Fragment>;
        const r = render(p.s, p.t === 'block');
        if ('error' in r) return <code key={i}>{p.s}</code>;
        return p.t === 'block' ? <div key={i} className="math-block" dangerouslySetInnerHTML={{ __html: r.html }} /> : <span key={i} dangerouslySetInnerHTML={{ __html: r.html }} />;
      })}
    </span>
  );
}
