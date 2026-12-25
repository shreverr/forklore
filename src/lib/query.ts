import { QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

/** Every query runs in the browser for one signed-in learner, so one shared client is safe. */
export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (e, q) => { if (q.meta?.toast) toast.error(`${q.meta.toast} ${e.message}`); } }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { onError: e => { toast.error(e.message); } },
  },
});
