import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54421',
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'missing-key',
  { auth: { flowType: 'implicit' } },   // the email link may be opened in another browser
);

/** Rows, or a readable error. */
export async function rows<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) { console.error(error); throw Error('Could not reach your saved work. Check the connection and try again.'); }
  return data as T;
}
