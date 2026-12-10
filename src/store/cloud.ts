/**
 * Optional cloud sync with Supabase. Enabled only when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 * are set at build time. Data lives in one table, `gate_records`, one row per collection per user,
 * protected by row-level security (see supabase/schema.sql). The anon key is a public client key;
 * never put a service-role key in the frontend.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const cloudConfigured = !!(url && anon);

let clientPromise: Promise<SupabaseClient> | null = null;
export function client(): Promise<SupabaseClient> {
  if (!cloudConfigured) return Promise.reject(new Error('Cloud sync is not configured'));
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, anon!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'gate-tracker-auth' } }),
  );
  return clientPromise;
}

export interface CloudUser { id: string; email?: string }
export async function currentUser(): Promise<CloudUser | null> {
  if (!cloudConfigured) return null;
  const c = await client();
  const { data } = await c.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email ?? undefined } : null;
}
export async function onAuthChange(cb: (u: CloudUser | null) => void) {
  if (!cloudConfigured) return;
  const c = await client();
  c.auth.onAuthStateChange((_e, session) => cb(session?.user ? { id: session.user.id, email: session.user.email ?? undefined } : null));
}
export async function signInWithEmail(email: string) {
  const c = await client();
  const redirect = window.location.origin + window.location.pathname;
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
  if (error) throw error;
}
export async function signOut() {
  const c = await client();
  await c.auth.signOut();
}
export interface CloudRow { key: string; data: unknown; updated_at: string }
export async function pullAll(): Promise<CloudRow[]> {
  const c = await client();
  const { data, error } = await c.from('gate_records').select('key,data,updated_at');
  if (error) throw error;
  return (data ?? []) as CloudRow[];
}
export async function pushRows(userId: string, rows: { key: string; data: unknown; updatedAt: number }[]) {
  if (!rows.length) return;
  const c = await client();
  const { error } = await c.from('gate_records').upsert(
    rows.map((r) => ({ user_id: userId, key: r.key, data: r.data, updated_at: new Date(r.updatedAt).toISOString() })),
    { onConflict: 'user_id,key' },
  );
  if (error) throw error;
}
