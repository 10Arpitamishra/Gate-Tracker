import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

// A fake Supabase table: one row per collection, like supabase/schema.sql.
const table = new Map<string, { key: string; data: unknown; updated_at: string }>();
vi.mock('./cloud', () => ({
  cloudConfigured: true,
  currentUser: async () => ({ id: 'user-1', email: 'me@example.com' }),
  onAuthChange: async () => {},
  signInWithEmail: async () => {},
  signOut: async () => {},
  pullAll: async () => [...table.values()],
  pushRows: async (_u: string, rows: { key: string; data: unknown; updatedAt: number }[]) => {
    for (const r of rows) table.set(r.key, { key: r.key, data: JSON.parse(JSON.stringify(r.data)), updated_at: new Date(r.updatedAt).toISOString() });
  },
}));

const store = await import('./store');
const A = await import('./actions');

describe('cloud sync', () => {
  it('pushes local data, pulls newer cloud data, and never loses a newer local change', async () => {
    (globalThis as unknown as { window: unknown }).window = { location: { search: '', pathname: '/', hash: '' } };
    // the cloud already holds a cycle from another device: a fresh install must not overwrite it
    table.set('profile', { key: 'profile', updated_at: new Date(Date.now() - 86_400_000).toISOString(), data: { name: 'From laptop' } });
    await store.initStore();
    await new Promise((r) => setTimeout(r, 50));
    await store.syncNow();
    expect(store.getData().profile.name).toBe('From laptop');
    expect(store.getData().cycles.length).toBe(1); // starter data kept where the cloud had nothing
    A.updateCycle(store.getData().cycles[0].id, { hoursPerDay: 5 });
    await new Promise((r) => setTimeout(r, 20));
    await store.syncNow();
    expect(table.get('cycles')).toBeTruthy();
    expect(store.getStatus().cloud).toBe('synced');

    // another device writes a newer note
    const later = new Date(Date.now() + 60_000).toISOString();
    table.set('notes', { key: 'notes', updated_at: later, data: [{ id: 'n1', title: 'From my phone', subjectId: null, topicId: null, body: '', points: '', date: '2026-12-11', tags: [], updatedAt: later }] });
    await store.syncNow();
    expect(store.getData().notes[0]?.title).toBe('From my phone');

    // a local change after that is pushed up
    A.updateProfile({ name: 'Arpita' });
    await store.flush();
    await store.syncNow();
    expect((table.get('profile')!.data as { name: string }).name).toBe('Arpita');
    // the note from the other device is still there
    expect((table.get('notes')!.data as { title: string }[])[0].title).toBe('From my phone');
  });
});
