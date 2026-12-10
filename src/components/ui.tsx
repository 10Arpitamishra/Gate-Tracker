import { cloneElement, isValidElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { Icon } from './icons';

export function Card({ title, sub, actions, children, className = '', id, testId }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; id?: string; testId?: string }) {
  return (
    <section className={`card ${className}`} id={id} data-testid={testId}>
      {(title || actions) && (
        <div className="card-head">
          <div className="grow">
            {title && <h2>{title}</h2>}
            {sub && <div className="sub">{sub}</div>}
          </div>
          {actions && <div className="btn-group">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {actions && <div className="btn-group">{actions}</div>}
    </div>
  );
}

export function Bar({ value, tone, thin, label }: { value: number; tone?: 'violet' | 'orange'; thin?: boolean; label?: string }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={`bar ${tone ?? ''} ${thin ? 'thin' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={label}>
      <span style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function Ring({ value, label }: { value: number; label?: string }) {
  const p = Math.round(Math.max(0, Math.min(1, value || 0)) * 100);
  return <div className="ring" style={{ ['--p' as string]: p }} role="img" aria-label={label ?? `${p}%`}><span>{p}%</span></div>;
}

export function Stat({ label, value, sub, tone, testId }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: 'hi' | 'warn' | 'info'; testId?: string }) {
  return (
    <div className={`stat ${tone ?? ''}`} data-testid={testId}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Badge({ tone, children, title }: { tone?: 'sun' | 'orange' | 'violet' | 'dark' | 'outline'; children: ReactNode; title?: string }) {
  return <span className={`badge ${tone ?? ''}`} title={title}>{children}</span>;
}

export function Alert({ tone = 'info', children }: { tone?: 'warn' | 'info' | 'good'; children: ReactNode }) {
  return (
    <div className={`alert ${tone}`} role={tone === 'warn' ? 'alert' : undefined}>
      {tone === 'warn' && <Icon name="warn" size={17} />}
      <div className="grow">{children}</div>
    </div>
  );
}

const modalStack: number[] = [];
let modalSeq = 0;

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const me = ++modalSeq;
    modalStack.push(me);
    // only the top-most dialog reacts to Escape
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && modalStack[modalStack.length - 1] === me) { e.stopPropagation(); closeRef.current(); } };
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=date]), select, textarea');
    if (window.matchMedia?.('(pointer: fine)').matches) first?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('keydown', h);
      const i = modalStack.indexOf(me);
      if (i >= 0) modalStack.splice(i, 1);
      if (!modalStack.length) document.body.style.overflow = '';
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost icon sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * A labelled form field. Use `group` when the content is a set of buttons (segmented control, chips, stars):
 * a <label> would otherwise give every button the label's text as its name.
 */
export function Field({ label, hint, error, children, className, group }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; group?: boolean }) {
  const helpId = useId();
  const help = error ? <div className="err" id={helpId} role="alert">{error}</div> : hint ? <div className="hint" id={helpId}>{hint}</div> : null;
  if (group) return <div role="group" aria-label={typeof label === 'string' ? label : undefined} className={`field ${className ?? ''}`}><span>{label}</span>{children}{help}</div>;
  if (!help) return <label className={`field ${className ?? ''}`}><span>{label}</span>{children}</label>;
  // Hints and errors sit outside the <label> so they describe the field instead of becoming part of its name.
  const control = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-describedby': helpId, ...(error ? { 'aria-invalid': true } : {}) }) : children;
  return <div className={`field ${className ?? ''}`}><label className="field-in"><span>{label}</span>{control}</label>{help}</div>;
}

export function NumInput({ value, onChange, min = 0, max, step = 1, allowEmpty, ...rest }: { value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; step?: number; allowEmpty?: boolean; 'aria-label'?: string; id?: string; name?: string; placeholder?: string }) {
  return (
    <input className="input num" type="number" inputMode="decimal" min={min} max={max} step={step}
      value={value === null || !Number.isFinite(value) ? '' : value}
      onChange={(e) => {
        if (e.target.value === '') return onChange(allowEmpty ? null : 0);
        let n = Number(e.target.value);
        if (!Number.isFinite(n)) return;
        if (max !== undefined && n > max) n = max;
        onChange(n);
      }} {...rest} />
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} className={`tab ${value === t.value ? 'on' : ''}`} onClick={() => onChange(t.value)}>{t.label}</button>
      ))}
    </div>
  );
}

export function Stars({ value, onChange, label = 'Confidence' }: { value: number | null; onChange: (v: number | null) => void; label?: string }) {
  return (
    <div className="stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${label} ${n} of 5`} className={value !== null && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? null : n)}>{n}</button>
      ))}
    </div>
  );
}

export function Empty({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{children}{action}</div>;
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>;
}

export const pctText = (v: number | null | undefined, digits = 0) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(digits)}%`);
export const plural = (n: number, w: string, p = `${w}s`) => `${n} ${n === 1 ? w : p}`;
