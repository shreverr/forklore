'use client';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Brain, CalendarClock, Check, Loader2, Mic, Square, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { day, Failed, SignedOut } from '@/components/app/bits';
import { Meter } from '@/components/art/meter';
import { Twig } from '@/components/art/twig';
import { judge, otherVersion, Question, type Mark } from '@/components/lesson/question';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { saveSkills, useDue, useNextReview } from '@/lib/data';
import { isLang, type Lang } from '@/lib/langs';
import { extractVocab, nextGap } from '@/lib/logic';
import { queryClient } from '@/lib/query';
import type { QuizItem } from '@/lib/schemas';
import { useUser } from '@/lib/session';
import { rows, supabase } from '@/lib/supabase';
import { useL, useLang } from '@/lib/translate';
import type { ReviewRow } from '@/lib/types';
import { cn } from '@/lib/utils';
import { hush, speak, useMic } from '@/lib/voice';

function matchChoice(transcript: string, options: string[]): number | null {
  const s = transcript.toLowerCase().replace(/[.,!?।]/g, '').trim();
  const numMap: [RegExp, number][] = [
    [/^(a|1|one|first|पहला|एक)$|\b(option|choice)\s+(a|1|one|first)\b/i, 0],
    [/^(b|2|two|second|दूसरा|दो)$|\b(option|choice)\s+(b|2|two|second)\b/i, 1],
    [/^(c|3|three|third|तीसरा|तीन)$|\b(option|choice)\s+(c|3|three|third)\b/i, 2],
    [/^(d|4|four|fourth|चौथा|चार)$|\b(option|choice)\s+(d|4|four|fourth)\b/i, 3],
  ];
  for (const [re, idx] of numMap) if (idx < options.length && re.test(s)) return idx;
  const words = new Set(s.match(/\p{L}{3,}/gu) ?? []);
  if (!words.size) return null;
  let best = -1, score = 0;
  options.forEach((o, i) => {
    const ow = o.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
    const hit = ow.filter(w => words.has(w)).length;
    if (hit > score) { score = hit; best = i; }
  });
  return score >= 2 ? best : null;
}

export default function ReviewPage() {
  const user = useUser(), lang = useLang(), upcoming = useNextReview().data, due = useDue().data ?? [];
  const [i, setI] = useState(0), [good, setGood] = useState(0), [voiceMode, setVoiceMode] = useState(false);
  useEffect(() => hush, []);

  // One sitting keeps its own list, so answered cards do not shift under the learner.
  const q = useQuery({ queryKey: ['sitting', user?.id], enabled: !!user, staleTime: Infinity, gcTime: 0, queryFn: () => rows<(ReviewRow & { courses: { title: string } })[]>(supabase.from('reviews').select('*,courses(title)').lte('due_at', new Date().toISOString()).order('due_at').limit(8)) });
  if (user === null) return <SignedOut what="Continue to see your reviews" />;
  if (q.isError) return <Failed message={q.error.message} retry={() => { void q.refetch(); }} />;
  if (!q.data) return <div aria-busy="true" className="mx-auto grid max-w-2xl gap-4"><Skeleton className="h-3" /><Skeleton className="h-40" /></div>;
  const list = q.data, r = list[i], more = due.filter(d => !list.some(x => x.id === d.id)).length;   // a sitting is short, so some may be left
  if (!r) return (
    <div className="mx-auto grid max-w-md justify-items-center gap-5 py-14 text-center">
      <Twig className={`h-20 w-auto ${list.length ? 'animate-hop' : ''}`} />
      <h1 className="font-medium tracking-tight text-3xl">{list.length ? `You recalled ${good} of ${list.length}` : 'Nothing is due'}</h1>
      <p className="flex items-center gap-2 leading-7 text-muted-foreground">{more ? `${more} more ${more === 1 ? 'idea is' : 'ideas are'} due today.` : upcoming ? <><CalendarClock className="size-5 shrink-0" />Next review: {day(upcoming, lang)}</> : 'Finish a lesson quiz and its ideas will come back here.'}</p>
      {!!more && <Button onClick={() => { setI(0); setGood(0); void queryClient.resetQueries({ queryKey: ['sitting'] }); }}>Keep going<ArrowRight /></Button>}
      <Button asChild variant={more ? 'ghost' : 'default'}><Link href="/home">Go home<ArrowRight /></Link></Button>
    </div>
  );

  const item = r.history.length % 2 === 0 && r.item.alt ? otherVersion(r.item) : r.item;
  const answer = async (m: Mark) => {
    const gap = nextGap(r.gap_days, m.ok && !m.hints, m.sure); if (m.ok) setGood(good + 1); setI(i + 1);
    try {
      await rows(supabase.from('reviews').update({ gap_days: gap, due_at: new Date(Date.now() + gap * 864e5).toISOString(), history: [...r.history, { at: new Date().toISOString(), ...m }] }).eq('id', r.id));
      await saveSkills(r.course_id, [{ idea: r.idea, ...m }]);
      await queryClient.invalidateQueries({ queryKey: ['due'] });
    } catch (e) { toast.error((e as Error).message); }
  };
  const dueReason = r.history.length === 0 ? 'First review · 1 day gap' : `Seen ${r.history.length}× · ${Math.round(r.gap_days)} day gap`;

  return (
    <div className="mx-auto max-w-2xl [--dock:calc(56px+max(12px,env(safe-area-inset-bottom)))] [--room:calc(100dvh-250px)] max-lg:-mb-14">
      <div className="mb-3 flex items-center gap-4">
        <Meter value={i + 1} max={list.length} className="flex-1" label={`Review ${i + 1} of ${list.length}`} />
        <span className="font-mono text-sm text-muted-foreground">{i + 1}/{list.length}</span>
      </div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Brain className="size-4 text-gold" />
          <span>{r.courses.title}</span>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{dueReason}</span>
        </div>
        <Button
          variant={voiceMode ? 'default' : 'secondary'}
          size="sm"
          aria-pressed={voiceMode}
          onClick={() => { const next = !voiceMode; setVoiceMode(next); if (!next) hush(); }}
        >
          {voiceMode ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          Voice review
        </Button>
      </div>

      {voiceMode ? (
        <VoiceCard
          key={r.id}
          item={item}
          courseTitle={r.courses.title}
          lang={lang}
          last={i === list.length - 1}
          onDone={m => void answer(m)}
          onExit={() => { hush(); setVoiceMode(false); }}
        />
      ) : (
        /* The two versions take turns, so the answer is recalled and not recognised. */
        <Question key={r.id} item={item} last={i === list.length - 1} onDone={m => void answer(m)} />
      )}
    </div>
  );
}

function VoiceCard({
  item, courseTitle, lang, last, onDone, onExit,
}: {
  item: QuizItem; courseTitle: string; lang: Lang; last: boolean; onDone: (m: Mark) => void; onExit: () => void;
}) {
  const { alt: _, ...plain } = item;
  const q = useL(plain);
  const [heard, setHeard] = useState<{ text: string; engine?: 'dictate' | 'saaras'; lang: Lang } | null>(null);
  const [checking, setChecking] = useState(false);
  const [verdict, setVerdict] = useState<{ ok: boolean; confidence?: number; engine?: 'prism' | 'claude' } | null>(null);
  const here = useRef(true);   // an answer still being checked must not speak after the learner has moved on
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const vocab = useMemo(() => extractVocab([item.idea, courseTitle, item.q, ...(item.options ?? []), item.answer ?? '']), [item, courseTitle]);

  const readPrompt = (targetLang: Lang = lang) => {
    const lines = q.kind === 'choice' && q.options
      ? `${q.q} ${q.options.map((o, idx) => `Option ${idx + 1}: ${o}.`).join(' ')}`
      : q.q;
    void speak(`voice-review-${item.idea}`, [lines], targetLang);
  };

  useEffect(() => {
    readPrompt(lang);
    return hush;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per card
  }, [item.q]);

  const evaluate = async (transcript: string, spokenLang: Lang) => {
    setChecking(true);
    try {
      let ok = false;
      let meta: { confidence?: number; engine?: 'prism' | 'claude' } = {};
      if (item.kind === 'choice' && item.options && item.right != null) {
        const picked = matchChoice(transcript, item.options);
        if (picked !== null) {
          ok = picked === item.right;
        } else {
          const g = await api('grade', { q: item.q, answer: item.options[item.right], given: transcript });
          ok = g.ok; meta = { confidence: g.confidence, engine: g.engine };
        }
      } else {
        const g = await judge(item, transcript);
        ok = g.ok; meta = { confidence: g.confidence, engine: g.engine };
      }
      if (!here.current) return;
      setVerdict({ ok, ...meta });
      const expected = item.kind === 'choice' && item.options && item.right != null ? item.options[item.right] : item.answer ?? '';
      const feedback = ok ? `Right. ${q.why}` : `Not quite. The answer is ${expected}. ${q.fix}`;
      void speak(`voice-fb-${item.idea}`, [feedback], spokenLang);
    } catch (e) {
      if (here.current) toast.error((e as Error).message);
    }
    setChecking(false);
  };

  const mic = useMic(() => {}, {
    mode: 'dictate',
    lang,
    vocab,
    context: `${courseTitle}: ${item.idea}`,
    onResult: res => {
      const spokenLang = isLang(res.lang) ? res.lang : lang;
      setHeard({ text: res.text, engine: res.engine, lang: spokenLang });
      void evaluate(res.text, spokenLang);
    },
  });

  const expected = q.kind === 'choice' && q.options && q.right != null ? q.options[q.right] : q.answer;
  return (
    <div className="grid gap-5 rounded-[24px] border bg-card p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium tracking-wide text-lav uppercase">Hands-free · Dictate → Prism → Bulbul</p>
        <button type="button" disabled={mic.state !== 'idle' || checking} onClick={() => readPrompt(lang)} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium enabled:hover:bg-accent disabled:opacity-50">
          <Volume2 className="size-3.5" />Replay
        </button>
      </div>
      <h2 className="text-2xl leading-9 font-medium">{q.q}</h2>
      {q.kind === 'choice' && q.options && (
        <ol className="grid gap-2 text-[16px]">
          {q.options.map((o, idx) => (
            <li key={idx} className={cn('rounded-[14px] bg-muted px-4 py-2.5', verdict && idx === q.right && 'bg-mint font-medium text-white')}>
              <span className="mr-2 font-mono text-sm opacity-75">{idx + 1}.</span>{o}
            </li>
          ))}
        </ol>
      )}
      {!verdict ? (
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            size="lg"
            variant={mic.state === 'recording' ? 'destructive' : 'default'}
            disabled={mic.state === 'working' || checking}
            className="rounded-full"
            onClick={() => { hush(); void mic.toggle(); }}
          >
            {mic.state === 'working' || checking ? (
              <><Loader2 className="size-5 animate-spin" />{checking ? 'Checking with Prism…' : 'Listening with Dictate…'}</>
            ) : mic.state === 'recording' ? (
              <><Square className="size-4 animate-pulse fill-current" />Tap when done</>
            ) : (
              <><Mic className="size-5" />Speak your answer</>
            )}
          </Button>
          <Button variant="ghost" onClick={onExit}>Type or tap instead</Button>
        </div>
      ) : (
        <div role="status" className={cn('grid gap-3 rounded-[18px] p-4', verdict.ok ? 'bg-[#e1f5ee] text-[#0f6e56]' : 'bg-[#faeeda] text-[#854f0b]')}>
          <p className="flex flex-wrap items-center gap-2 text-lg font-medium">
            {verdict.ok ? <Check className="size-5" /> : <X className="size-5" />}
            {verdict.ok ? 'Right' : 'Not quite'}
            {verdict.engine === 'prism' && verdict.confidence != null && (
              <span className="rounded-full bg-background/80 px-2.5 py-0.5 text-xs font-normal text-foreground">Sarvam Prism · {Math.round(verdict.confidence * 100)}%</span>
            )}
          </p>
          {heard && <p className="text-sm text-foreground/80">You said: “{heard.text}”</p>}
          <p className="text-[15px] leading-6 text-foreground">{verdict.ok ? q.why : <>The answer is <b>{expected}</b>. {q.fix}</>}</p>
          <Button className="mt-1 justify-self-start" onClick={() => onDone({ ok: verdict.ok, sure: verdict.ok, hints: 0 })}>
            {last ? 'See how you did' : 'Next question'}<ArrowRight />
          </Button>
        </div>
      )}
    </div>
  );
}
