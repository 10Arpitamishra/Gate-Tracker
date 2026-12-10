import { useSyncExternalStore } from 'react';
import { SCHEMA_VERSION, defaultProfile, emptyData, initialData } from '../lib/defaults';
import { cycleView, type CycleView } from '../lib/view';
import { COLLECTION_KEYS, DASH_SECTIONS, type AppData, type CollectionKey } from '../lib/types';
import * as cloud from './cloud';
import { openLocal, type LocalAdapter, type LocalKind } from './storage';

export interface SaveStatus {
  local: LocalKind; state: 'idle' | 'saving' | 'saved' | 'error'; lastSaved: number | null; error?: string; persisted: boolean | null;
  cloud: 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'; email?: string; lastSync?: number; cloudError?: string;
}

let data: AppData = emptyData();
let adapter: LocalAdapter | null = null;
let status: SaveStatus = { local: 'memory', state: 'idle', lastSaved: null, persisted: null, cloud: cloud.cloudConfigured ? 'signed-out' : 'off' };
let stamps: Record<string, number> = {};
let userId: string | null = null;
const cloudDirty = new Set<CollectionKey>();
let cloudTimer: ReturnType<typeof setTimeout> | null = null;
/** On a brand-new install the starter data must never win over data already in the cloud. */
let freshInstall = false;
const listeners = new Set<() => void>();
const statusListeners = new Set<() => void>();
const dirty = new Set<CollectionKey>();
let flushQueued = false;

function emit() { listeners.forEach((l) => l()); }
function setStatus(p: Partial<SaveStatus>) { status = { ...status, ...p }; statusListeners.forEach((l) => l()); }

export const getData = () => data;
export const getStatus = () => status;
const sub = (set: Set<() => void>) => (l: () => void) => { set.add(l); return () => { set.delete(l); }; };
const subData = sub(listeners);
const subStatus = sub(statusListeners);

export function useData(): AppData {
  return useSyncExternalStore(subData, () => data);
}
export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(subStatus, () => status);
}
/** The active preparation cycle and all of its records. */
export function useCycle(): CycleView {
  const d = useData();
  return cycleView(d)!;
}

/** Fill missing collections/fields so older saves and backups keep working after updates. */
export function hydrate(raw: Record<string, unknown>): AppData {
  const base = emptyData();
  const out = { ...base } as AppData;
  for (const k of COLLECTION_KEYS) if (raw[k] !== undefined && raw[k] !== null) (out as unknown as Record<string, unknown>)[k] = raw[k];
  if (raw.timer === null) out.timer = null;
  out.meta = { ...base.meta, ...((raw.meta as object) ?? {}), schemaVersion: SCHEMA_VERSION };
  out.meta.materialized ??= {};
  const prof = (raw.profile ?? {}) as Partial<AppData['profile']>;
  const defP = defaultProfile(prof.activeCycleId ?? out.cycles[0]?.id ?? '');
  out.profile = { ...defP, ...prof, dashboard: { ...defP.dashboard, ...(prof.dashboard ?? {}) } };
  for (const k of DASH_SECTIONS) if (typeof out.profile.dashboard[k] !== 'boolean') out.profile.dashboard[k] = true;
  if (!out.cycles.some((c) => c.id === out.profile.activeCycleId) && out.cycles[0]) out.profile.activeCycleId = out.cycles[0].id;
  for (const c of out.cycles) {
    out.syllabus[c.id] ??= [];
    out.progress[c.id] ??= {};
    c.maxCatchUpMinPerDay ??= 60;
    c.copyWeeklyTimetable ??= true;
    c.completedFrom ??= 2;
    // planning is always the student's own: suggestion modes were removed (sessions they created are kept)
    c.planningMode = 'manual';
    c.planningPreference = 'custom';
    c.autoTimetable = false;
  }
  return out;
}

export async function initStore(): Promise<void> {
  adapter = await openLocal();
  setStatus({ local: adapter.kind });
  const raw = await adapter.loadAll();
  stamps = (raw._stamps as Record<string, number>) ?? {};
  const isNew = !raw.cycles || !(raw.cycles as unknown[]).length;
  data = isNew ? initialData() : hydrate(raw);
  if (isNew) { freshInstall = true; COLLECTION_KEYS.forEach((k) => dirty.add(k)); queueFlush(); }
  emit();
  try {
    if (navigator.storage?.persist) {
      const already = await navigator.storage.persisted();
      setStatus({ persisted: already || (await navigator.storage.persist()) });
    }
  } catch { /* not supported */ }
  if (cloud.cloudConfigured) void initCloud();
}

/** Replace some collections. Every change is written to the on-device database right away. */
export function setCollections(patch: Partial<AppData>): void {
  const keys = Object.keys(patch) as CollectionKey[];
  if (!keys.length) return;
  data = { ...data, ...patch };
  keys.forEach((k) => dirty.add(k));
  emit();
  queueFlush();
}
export function update(fn: (d: AppData) => Partial<AppData>): void {
  setCollections(fn(data));
}

function queueFlush() {
  if (flushQueued) return;
  flushQueued = true;
  setStatus({ state: 'saving' });
  queueMicrotask(() => void flush());
}

export async function flush(): Promise<void> {
  flushQueued = false;
  if (!adapter || !dirty.size) { if (status.state === 'saving') setStatus({ state: 'saved' }); return; }
  const keys = [...dirty];
  dirty.clear();
  const now = Date.now();
  try {
    const stamp = !freshInstall;
    freshInstall = false;
    for (const k of keys) { await adapter.put(k, data[k]); if (stamp) { stamps[k] = now; cloudDirty.add(k); } }
    await adapter.put('_stamps', stamps);
    setStatus({ state: 'saved', lastSaved: Date.now(), error: undefined });
  } catch (e) {
    keys.forEach((k) => dirty.add(k));
    setStatus({ state: 'error', error: e instanceof Error ? e.message : String(e) });
  }
  scheduleCloudPush();
}

// ───────── Optional cloud sync (Supabase) ─────────
async function initCloud() {
  try {
    const u = await cloud.currentUser();
    await cloud.onAuthChange((nu) => {
      const changed = (nu?.id ?? null) !== userId;
      userId = nu?.id ?? null;
      setStatus({ cloud: userId ? 'synced' : 'signed-out', email: nu?.email });
      if (changed && userId) void syncNow();
    });
    userId = u?.id ?? null;
    if (/[?&]code=/.test(window.location.search)) history.replaceState(null, '', window.location.pathname + window.location.hash);
    setStatus({ cloud: userId ? 'syncing' : 'signed-out', email: u?.email });
    if (userId) await syncNow();
  } catch (e) {
    setStatus({ cloud: 'error', cloudError: e instanceof Error ? e.message : String(e) });
  }
}

/** Two-way merge: for each collection the newer copy (this device or the cloud) wins. */
export async function syncNow(): Promise<void> {
  if (!userId) return;
  setStatus({ cloud: 'syncing', cloudError: undefined });
  try {
    const rows = await cloud.pullAll();
    const patch: Record<string, unknown> = {};
    const remote: Record<string, number> = {};
    for (const r of rows) {
      const ts = new Date(r.updated_at).getTime();
      remote[r.key] = ts;
      if (!(COLLECTION_KEYS as readonly string[]).includes(r.key)) continue;
      if (ts > (stamps[r.key] ?? 0)) { patch[r.key] = r.data; stamps[r.key] = ts; }
    }
    if (Object.keys(patch).length) {
      data = hydrate({ ...data, ...patch } as unknown as Record<string, unknown>);
      for (const k of Object.keys(patch)) await adapter?.put(k, data[k as CollectionKey]);
      await adapter?.put('_stamps', stamps);
      emit();
    }
    const toPush = COLLECTION_KEYS.filter((k) => !(k in remote) || (stamps[k] ?? 0) > remote[k]);
    await cloud.pushRows(userId, toPush.map((k) => ({ key: k, data: data[k], updatedAt: stamps[k] ?? Date.now() })));
    cloudDirty.clear();
    setStatus({ cloud: 'synced', lastSync: Date.now() });
  } catch (e) {
    setStatus({ cloud: 'error', cloudError: e instanceof Error ? e.message : String(e) });
  }
}

function scheduleCloudPush() {
  if (!userId || !cloudDirty.size) return;
  if (cloudTimer) clearTimeout(cloudTimer);
  cloudTimer = setTimeout(async () => {
    const keys = [...cloudDirty];
    cloudDirty.clear();
    try {
      setStatus({ cloud: 'syncing' });
      await cloud.pushRows(userId!, keys.map((k) => ({ key: k, data: data[k], updatedAt: stamps[k] ?? Date.now() })));
      setStatus({ cloud: 'synced', lastSync: Date.now(), cloudError: undefined });
    } catch (e) {
      keys.forEach((k) => cloudDirty.add(k));
      // data is safe on this device; the cloud retries on the next change or "Sync now"
      setStatus({ cloud: 'error', cloudError: e instanceof Error ? e.message : String(e) });
    }
  }, 1500);
}
export const cloudConfigured = cloud.cloudConfigured;
export const signInWithEmail = cloud.signInWithEmail;
export async function signOut() { await cloud.signOut(); userId = null; setStatus({ cloud: 'signed-out', email: undefined }); }

// ───────── Backup ─────────
export const BACKUP_APP = 'gate-prep-tracker';
export function exportJson(): string {
  const stamped = { ...data, meta: { ...data.meta, lastBackupAt: new Date().toISOString() } };
  setCollections({ meta: stamped.meta });
  return JSON.stringify({ app: BACKUP_APP, version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: stamped }, null, 2);
}

/** Validate a backup file and return the data it holds (without applying it). */
export function readBackup(text: string): AppData {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  const p = parsed as { app?: string; data?: Record<string, unknown> };
  const raw = (p?.data ?? parsed) as Record<string, unknown>;
  if (p?.app && p.app !== BACKUP_APP) throw new Error('This backup is from a different app.');
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.cycles) || !raw.cycles.length) throw new Error('This file is not a GATE tracker backup (no preparation cycles found).');
  return hydrate(raw);
}
export function applyBackup(next: AppData): void {
  data = next;
  COLLECTION_KEYS.forEach((k) => dirty.add(k));
  emit();
  queueFlush();
}

export async function eraseAll(): Promise<void> {
  await adapter?.clear();
  stamps = {};
  applyBackup(initialData());
}

/** Test hook. */
export function __setDataForTests(d: AppData) { data = d; emit(); }
