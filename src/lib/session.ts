import type { User } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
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
    // Supabase clears a sign-in link from the address, but the router puts it back. It holds the keys to the account.
    const link = new URLSearchParams(location.hash.slice(1));
    if (link.has('access_token') || link.has('error_code')) {
      history.replaceState(null, '', location.pathname + location.search);
      if (link.has('error_code')) toast.error('That sign-in link has expired or was already used. Ask for a new one.');
    }
    const was = queryClient.getQueryData<User | null>(['user']);
    if (event === 'SIGNED_OUT' || (was && s && was.id !== s.user.id)) queryClient.removeQueries({ predicate: q => q.queryKey[0] !== 'user' && q.queryKey[0] !== 'text' });
    queryClient.setQueryData(['user'], s?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}
