// Who is asking, what they may spend, and how errors leave the server.
import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Oops } from './ai';

export type User = { db: SupabaseClient; id: string };

/** The learner's own Supabase session. Row level security applies to everything done with it. */
export async function signedIn(req: Request): Promise<User> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Oops(503, 'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.');
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) throw new Oops(401, 'Please sign in first.');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Oops(401, 'Your session has ended. Please sign in again.');
  return { db, id: data.user.id };
}

export const must = <T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (error) { console.error('database:', error.message); throw new Oops(500, 'The database did not accept that. Please try again.'); }
  return data as NonNullable<T>;
};

// ponytail: counters live in memory, so a restart clears them. Move to a table if this runs on more than one machine.
const ledger = ((globalThis as { forkloreLedger?: { day: string; spent: Map<string, number> } }).forkloreLedger ??= { day: '', spent: new Map() });
export function spend(id: string, n = 1) {
  const today = new Date().toDateString();
  if (ledger.day !== today) { ledger.day = today; ledger.spent.clear(); }
  for (const [k, max] of [[id, 3000], ['everyone', 30000]] as const) {
    const v = (ledger.spent.get(k) ?? 0) + n;
    if (v > max) throw new Oops(429, 'Today’s free limit has been reached. Your lessons and reviews stay open.');
    ledger.spent.set(k, v);
  }
}
export async function underLimit(db: SupabaseClient, table: 'lessons' | 'uploads', max: number) {
  const { count, error } = await db.from(table).select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 864e5).toISOString());
  if (error) must({ data: null, error });
  if ((count ?? 0) >= max) throw new Oops(429, `You have made ${count} ${table} in the last day, which is the free limit. Everything you already have stays open.`);
}

/** Runs a route and turns errors into { error } with the right status. */
export async function reply(job: () => Promise<Response>): Promise<Response> {
  try { return await job(); } catch (e) {
    if (!(e instanceof Oops)) console.error(e);
    return Response.json({ error: e instanceof Oops ? e.message : 'Something went wrong. Please try again.' }, { status: e instanceof Oops ? e.status : 500 });
  }
}
