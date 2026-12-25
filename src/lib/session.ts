import type { User } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from './query';
import { gate } from './stores';
import { supabase } from './supabase';

const session = { queryKey: ['user'], queryFn: async (): Promise<User | null> => (await supabase.auth.getSession()).data.session?.user ?? null, staleTime: Infinity };

/** undefined while loading, null when signed out. */
export const useUser = () => useQuery(session).data;

/** Resolves true once there is a session. An email link reloads the page instead, and the saved draft carries on from there. */
export async function ensureUser(): Promise<boolean> {
  if (await queryClient.fetchQuery(session)) return true;
  return new Promise(resolve => gate.setState(() => ({ resolve })));
}
/** Keeps the cached user in step with Supabase, and forgets one learner's data when another signs in. */
export function watchSession() {
  const { data } = supabase.auth.onAuthStateChange((event, s) => {
    const was = queryClient.getQueryData<User | null>(['user']);
    if (event === 'SIGNED_OUT' || (was && s && was.id !== s.user.id)) queryClient.removeQueries({ predicate: q => q.queryKey[0] !== 'user' && q.queryKey[0] !== 'text' });
    queryClient.setQueryData(['user'], s?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}
