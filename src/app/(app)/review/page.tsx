'use client';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Brain, CalendarClock } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { day, Failed, SignedOut } from '@/components/app/bits';
import { Meter } from '@/components/art/meter';
import { Twig } from '@/components/art/twig';
import { otherVersion, Question, type Mark } from '@/components/lesson/question';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { saveSkills, useNextReview } from '@/lib/data';
import { nextGap } from '@/lib/logic';
import { queryClient } from '@/lib/query';
import { useUser } from '@/lib/session';
import { rows, supabase } from '@/lib/supabase';
import type { ReviewRow } from '@/lib/types';
import { useLang } from '@/lib/translate';

export default function ReviewPage() {
  const user = useUser(), lang = useLang(), upcoming = useNextReview().data, [i, setI] = useState(0), [good, setGood] = useState(0);
  // One sitting keeps its own list, so answered cards do not shift under the learner.
  const q = useQuery({ queryKey: ['sitting', user?.id], enabled: !!user, staleTime: Infinity, gcTime: 0, queryFn: () => rows<(ReviewRow & { courses: { title: string } })[]>(supabase.from('reviews').select('*,courses(title)').lte('due_at', new Date().toISOString()).order('due_at').limit(8)) });
  if (user === null) return <SignedOut what="Continue to see your reviews" />;
  if (q.isError) return <Failed message={q.error.message} retry={() => { void q.refetch(); }} />;
  if (!q.data) return <div aria-busy="true" className="mx-auto grid max-w-2xl gap-4"><Skeleton className="h-3" /><Skeleton className="h-40" /></div>;
  const list = q.data, r = list[i];
  if (!r) return (
    <div className="mx-auto grid max-w-md justify-items-center gap-5 py-14 text-center">
      <Twig className={`h-20 w-auto ${list.length ? 'animate-hop' : ''}`} />
      <h1 className="font-pixel text-3xl">{list.length ? `You recalled ${good} of ${list.length}` : 'Nothing is due'}</h1>
      <p className="flex items-center gap-2 leading-7 text-muted-foreground">{upcoming ? <><CalendarClock className="size-5 shrink-0" />Next review: {day(upcoming, lang)}</> : 'Finish a lesson quiz and its ideas will come back here.'}</p>
      <Button asChild><Link href="/home">Go home<ArrowRight /></Link></Button>
    </div>
  );
  const answer = async (m: Mark) => {
    const gap = nextGap(r.gap_days, m.ok && !m.hints, m.sure); if (m.ok) setGood(good + 1); setI(i + 1);
    try {
      await rows(supabase.from('reviews').update({ gap_days: gap, due_at: new Date(Date.now() + gap * 864e5).toISOString(), history: [...r.history, { at: new Date().toISOString(), ...m }] }).eq('id', r.id));
      await saveSkills(r.course_id, [{ idea: r.idea, ...m }]);
      await queryClient.invalidateQueries({ queryKey: ['due'] });
    } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <div className="mx-auto max-w-2xl [--dock:calc(56px+max(12px,env(safe-area-inset-bottom)))] [--room:calc(100dvh-250px)] max-lg:-mb-14">
      <div className="mb-3 flex items-center gap-4"><Meter value={i + 1} max={list.length} cells={list.length} className="flex-1" label={`Review ${i + 1} of ${list.length}`} /><span className="font-mono text-sm text-muted-foreground">{i + 1}/{list.length}</span></div>
      <p className="mb-8 flex items-center gap-2 text-sm text-muted-foreground"><Brain className="size-4 text-gold" />{r.courses.title}</p>
      {/* The two versions take turns, so the answer is recalled and not recognised. */}
      <Question key={r.id} item={r.history.length % 2 === 0 && r.item.alt ? otherVersion(r.item) : r.item} last={i === list.length - 1} onDone={m => void answer(m)} />
    </div>
  );
}
