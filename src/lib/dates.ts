import type { HHMM, ISODate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr(): ISODate {
  return toISO(new Date());
}
export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function isValidISO(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISO(s);
  return toISO(d) === s;
}
export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
/** Whole days from a to b (b − a), ignoring daylight-saving shifts. */
export function diffDays(a: ISODate, b: ISODate): number {
  const da = parseISO(a), db = parseISO(b);
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
}
export function dayOfWeek(s: ISODate): number {
  return parseISO(s).getDay();
}
/** Monday of the week containing s. */
export function weekStart(s: ISODate): ISODate {
  const dow = dayOfWeek(s);
  return addDays(s, dow === 0 ? -6 : 1 - dow);
}
export function monthStart(s: ISODate): ISODate {
  return s.slice(0, 8) + '01';
}
export function monthEnd(s: ISODate): ISODate {
  const d = parseISO(monthStart(s));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISO(d);
}
export function addMonths(s: ISODate, n: number): ISODate {
  const d = parseISO(monthStart(s));
  d.setMonth(d.getMonth() + n);
  return toISO(d);
}
export function periodStart(period: 'day' | 'week' | 'month', s: ISODate): ISODate {
  return period === 'day' ? s : period === 'week' ? weekStart(s) : monthStart(s);
}
export function periodEnd(period: 'day' | 'week' | 'month', s: ISODate): ISODate {
  const st = periodStart(period, s);
  return period === 'day' ? st : period === 'week' ? addDays(st, 6) : monthEnd(st);
}
export function nextPeriod(period: 'day' | 'week' | 'month', s: ISODate): ISODate {
  const st = periodStart(period, s);
  return period === 'day' ? addDays(st, 1) : period === 'week' ? addDays(st, 7) : addMonths(st, 1);
}
export function inRange(d: ISODate, from: ISODate, to: ISODate): boolean {
  return d >= from && d <= to;
}
export function datesBetween(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to && out.length < 1000; d = addDays(d, 1)) out.push(d);
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = DAYS;

export function fmtDate(s: ISODate | null | undefined, withYear = true): string {
  if (!s) return '—';
  const d = parseISO(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
}
export function fmtDay(s: ISODate): string {
  const d = parseISO(s);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export function fmtMonth(s: ISODate): string {
  const d = parseISO(s);
  return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()]} ${d.getFullYear()}`;
}

// ───────── Times ─────────
export function isValidTime(t: unknown): t is HHMM {
  return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}
export function toMin(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
export function fromMin(m: number): HHMM {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}
/** Duration of a block in minutes; an end earlier than the start runs past midnight. */
export function blockMinutes(start: HHMM, end: HHMM): number {
  const d = toMin(end) - toMin(start);
  return d > 0 ? d : d + 1440;
}
export function fmtTime(t: HHMM): string {
  const m = toMin(t);
  const h = Math.floor(m / 60), mm = m % 60;
  const ap = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return mm ? `${h12}:${pad(mm)} ${ap}` : `${h12} ${ap}`;
}
export function fmtMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60), r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}
export function fmtHours(min: number, digits = 1): string {
  return `${(min / 60).toFixed(digits).replace(/\.0+$/, '')}h`;
}
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}
/** Local calendar date of a timestamp. */
export function dateOf(ts: number): ISODate {
  return toISO(new Date(ts));
}
