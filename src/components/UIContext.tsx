import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todayStr } from '../lib/dates';
import type { ErrorEntry, ExternalMock, Formula, ISODate, Note, QuestionLog, Session, StudyLog } from '../lib/types';
import { runDaily } from '../store/actions';
import { Modal } from './ui';

export type GlobalModal =
  | { kind: 'session'; session?: Session; date?: ISODate }
  | { kind: 'log'; log?: QuestionLog; preset?: Partial<QuestionLog> }
  | { kind: 'error'; entry?: ErrorEntry; preset?: Partial<ErrorEntry> }
  | { kind: 'formula'; formula?: Formula; preset?: Partial<Formula> }
  | { kind: 'note'; note?: Note; preset?: Partial<Note> }
  | { kind: 'topic'; topicId?: string }
  | { kind: 'external'; mock?: ExternalMock }
  | { kind: 'timer'; subjectId?: string | null; topicId?: string | null; sessionId?: string | null }
  | { kind: 'studylog'; log?: StudyLog; preset?: Partial<StudyLog> };

interface ConfirmOpts { title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean }
interface UI {
  today: ISODate;
  modal: GlobalModal | null;
  open: (m: GlobalModal) => void;
  close: () => void;
  toast: (msg: string, tone?: 'bad') => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  ask: (o: AskOpts) => Promise<string | null>;
}
interface AskOpts { title: string; label: string; initial?: string; confirmLabel?: string }
const Ctx = createContext<UI | null>(null);
export const useUI = () => useContext(Ctx)!;

/** Today's date, re-checked every 30 s so the app rolls over at midnight while open. */
function useToday() {
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const id = setInterval(() => {
      const t = todayStr();
      setToday((prev) => { if (prev !== t) runDaily(t); return t; });
    }, 30_000);
    return () => clearInterval(id);
  }, []);
  return today;
}

export function useNow(ms = 1000, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const today = useToday();
  const [modal, setModal] = useState<GlobalModal | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone?: 'bad' }[]>([]);
  const [confirmState, setConfirm] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const confirmRef = useRef(confirmState);
  confirmRef.current = confirmState;
  const toast = useCallback((msg: string, tone?: 'bad') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirm({ ...o, resolve })), []);
  const done = (v: boolean) => { confirmRef.current?.resolve(v); setConfirm(null); };
  const [askState, setAsk] = useState<(AskOpts & { resolve: (v: string | null) => void }) | null>(null);
  const [askText, setAskText] = useState('');
  const ask = useCallback((o: AskOpts) => new Promise<string | null>((resolve) => { setAskText(o.initial ?? ''); setAsk({ ...o, resolve }); }), []);
  const answer = (v: string | null) => { askState?.resolve(v && v.trim() ? v.trim() : null); setAsk(null); };
  const value = useMemo<UI>(() => ({ today, modal, open: setModal, close: () => setModal(null), toast, confirm, ask }), [today, modal, toast, confirm, ask]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={!!confirmState} onClose={() => done(false)} title={confirmState?.title ?? ''}
        footer={<>
          <button className="btn" onClick={() => done(false)}>Cancel</button>
          <button className={`btn ${confirmState?.danger ? 'danger' : 'primary'}`} onClick={() => done(true)} data-testid="confirm-ok">{confirmState?.confirmLabel ?? 'Confirm'}</button>
        </>}>
        {confirmState?.body && <div className="muted">{confirmState.body}</div>}
      </Modal>
      <Modal open={!!askState} onClose={() => answer(null)} title={askState?.title ?? ''}
        footer={<>
          <button className="btn" onClick={() => answer(null)}>Cancel</button>
          <button className="btn primary" disabled={!askText.trim()} onClick={() => answer(askText)} data-testid="ask-ok">{askState?.confirmLabel ?? 'Save'}</button>
        </>}>
        <form onSubmit={(e) => { e.preventDefault(); answer(askText); }}>
          <label className="field"><span>{askState?.label}</span><input className="input" value={askText} onChange={(e) => setAskText(e.target.value)} /></label>
        </form>
      </Modal>
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.tone ?? ''}`} role="status">{t.msg}</div>)}
      </div>
    </Ctx.Provider>
  );
}
