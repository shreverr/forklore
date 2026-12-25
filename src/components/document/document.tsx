'use client';
import { ArrowRight, CalendarClock, Check, CircleCheck, CircleDot, ExternalLink, Loader2, Square, Volume2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LangSelect } from '@/components/app/bits';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { fromTranslation, interactivePage, isPending, marksOf, steps, toTranslate, UI, type Block, type Doc, type Made, type Quiz as QuizBlock } from '@/lib/interactive';
import { useL } from '@/lib/translate';
import type { LessonState } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useListen } from '@/lib/voice';
import { AskTwig } from './ask';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export type Next = { href: string; label: string };
type Props = { doc: Doc; goal: string; close: string; next: Next; state?: LessonState; onState?: (s: LessonState) => void; onFinish?: () => void };

/** A lesson that unfolds: finishing or skipping what a step ends with opens the next step. */
export function Document({ doc, goal, close, next, state = {}, onState, onFinish }: Props) {
  const [S, setS] = useState(state), latest = useRef(S), last = useRef<HTMLElement>(null), stay = useRef(!S.open), opened = useRef(false), tried = useRef<Record<number, string>>({});
  const all = steps(doc.blocks), finished = !!S.quiz, seen = finished ? all : all.filter(s => !s.from || s.from < (S.open ?? 0)), at = seen.length, ended = at === all.length;
  const said = useL(useMemo(() => ({ title: doc.title, can: doc.can ?? [], blocks: doc.blocks.map(b => (b.kind === 'text' || b.kind === 'code' ? b.text.split('\n\n') : b.kind === 'quiz' ? { q: b.q, options: b.options, why: b.why } : null)) }), [doc]));
  const patch = (p: Partial<LessonState>) => { latest.current = { ...latest.current, ...p }; setS(latest.current); onState?.(latest.current); };
  /** Opens the step after step i, and remembers an answer in the same save. */
  const go = (i: number, more: Partial<LessonState> = {}) => { stay.current = 'picks' in more; patch({ ...more, open: Math.max(latest.current.open ?? 0, (all[i + 1]?.from ?? doc.blocks.length) + 1) }); };

  // Moves to a new step, and back to the last one when the lesson is opened again. After a quiz the learner is still reading the explanation.
  // Reopening jumps: a slow scroll would miss, because the puzzles above are still growing to their size.
  useEffect(() => {
    const jump = calm() || !opened.current;
    opened.current = true;
    if (stay.current || finished) return;
    last.current?.focus({ preventScroll: true });
    last.current?.scrollIntoView({ behavior: jump ? 'auto' : 'smooth' });
  }, [at, finished]);

  /** What the learner is looking at, for a question to Twig. */
  const passage = (el?: Element | null) => {
    const i = Number(el?.closest<HTMLElement>('[data-step]')?.dataset.step ?? at - 1);
    return all.slice(Math.max(0, i - 1), i + 1).flatMap(s => s.blocks.map((b, k) => describe(b, tried.current[s.from + k]))).join('\n').slice(-2800);
  };
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-background px-3 py-2 sm:px-4">
        <Link href={close} aria-label="Close the lesson" className="grid size-11 flex-none place-items-center rounded-full hover:bg-muted"><X className="size-5" /></Link>
        <div role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={at} className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-coral transition-[width] duration-500" style={{ width: `${(at / all.length) * 100}%` }} />
        </div>
        <LangSelect compact />
      </header>
      <main id="main" className="mx-auto max-w-[640px] px-5 pt-6 pb-32 text-lg leading-[1.65]">
        <div className="mb-7 flex items-center gap-4 rounded-[20px] bg-muted p-5">
          <Twig className="w-[72px] flex-none" />
          <h1 className="text-[28px] leading-tight font-medium">{said.title}</h1>
        </div>
        {seen.map((step, i) => (
          <section key={step.from} data-step={i} ref={i === at - 1 ? last : undefined} tabIndex={-1} className="scroll-mt-20 outline-none">
            {step.blocks.map((b, k) => { const n = step.from + k, t = said.blocks[n]; return (
              b.kind === 'quiz' ? <Quiz key={n} quiz={b} said={t && !Array.isArray(t) ? t : b} picked={S.picks?.[n]} onPick={v => go(i, { picks: { ...latest.current.picks, [n]: v } })} />
              : b.kind !== 'interactive' ? <Words key={n} id={`${doc.title}-${n}`} text={Array.isArray(t) ? t.join('\n\n') : ''} code={b.kind === 'code' ? b.code : undefined} />
              : isPending(b) ? <Building key={n} />
              : <Interactive key={n} made={b} label={`Interactive in step ${i + 1}`} onDone={() => go(i)} onAttempt={a => { tried.current[n] = a; }} />
            ); })}
            {i === at - 1 && !ended && <button type="button" onClick={() => go(i)} className="-mt-4 mb-7 min-h-11 px-1 text-[15px] text-muted-foreground hover:text-foreground">Skip this for now</button>}
          </section>
        ))}
        {ended && <End doc={doc} can={said.can} S={S} next={next} onFinish={onFinish && (() => { patch({ quiz: marksOf(doc, latest.current.picks) }); onFinish(); })} />}
      </main>
      <AskTwig goal={goal} lesson={doc.title} passage={passage} />
    </div>
  );
}

const describe = (b: Block, tried?: string) => (b.kind === 'text' ? b.text : b.kind === 'code' ? `${b.code}\n${b.text}` : b.kind === 'quiz' ? `Question: ${b.q} Options: ${b.options.join(' / ')}.` : isPending(b) ? '' : `An interactive picture. Its goal: ${b.words.goal} It opens with: ${b.words.start}${tried ? ` ${tried}` : ''}`);

function Words({ id, text, code }: { id: string; text: string; code?: string }) {
  const { on, loading, toggle } = useListen(id, [text]);
  return (
    <div className="group relative mb-7 grid grid-cols-[minmax(0,1fr)] gap-3.5">
      {code && <pre tabIndex={0} aria-label="Code" className="overflow-x-auto rounded-[14px] bg-foreground p-4 font-mono text-sm leading-6 text-background">{code}</pre>}
      {text.split('\n\n').map((t, i) => <p key={i}>{t}</p>)}
      <button type="button" onClick={toggle} aria-label={on ? 'Stop reading aloud' : 'Read this aloud'} className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground max-sm:-mt-3 max-sm:-ml-3 sm:absolute sm:top-[-7px] sm:-left-13 sm:opacity-40 sm:group-hover:opacity-100 sm:focus-visible:opacity-100">
        {loading ? <Loader2 className="size-4 animate-spin" /> : on ? <Square className="size-4 fill-current" /> : <Volume2 className="size-[18px]" />}
      </button>
    </div>
  );
}

const Building = () => (
  <div role="status" className="mb-7 grid min-h-80 place-content-center justify-items-center gap-4 rounded-[20px] bg-muted p-6 text-center">
    <Twig className="h-14 w-auto animate-hop" />
    <p className="font-medium">Twig is building this one for you</p>
    <p className="max-w-xs text-base leading-6 text-muted-foreground">It appears here when it has passed its test, usually within three minutes. You can skip ahead and come back.</p>
  </div>
);

export function Interactive({ made, label, onDone, onAttempt }: { made: Made; label: string; onDone?: () => void; onAttempt?: (what: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null), tell = useRef({ onDone, onAttempt }), [height, setHeight] = useState(620), [ready, setReady] = useState(false);
  const english = useMemo(() => ({ texts: Object.values(made.words).map(toTranslate), ui: Object.values(UI) }), [made]), said = useL(english);
  const html = useMemo(() => interactivePage({ code: made.code, words: Object.fromEntries(Object.entries(made.words).map(([k, w], i) => [k, fromTranslation(w, said.texts[i])])) }, Object.fromEntries(Object.keys(UI).map((k, i) => [k, said.ui[i]])) as typeof UI), [made, said]);
  useEffect(() => { tell.current = { onDone, onAttempt }; });
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      // A frame below the fold reports 0 until the browser lays it out.
      if (e.data?.type === 'size' && e.data.height > 0) setHeight(Math.max(200, Math.min(2000, e.data.height + 2)));
      if (e.data?.type === 'attempt') tell.current.onAttempt?.(`The learner last tried ${JSON.stringify(e.data.state).slice(0, 400)}, which ${e.data.solved ? 'reached' : 'did not reach'} the goal.`);
      if (e.data?.type === 'done') tell.current.onDone?.();
    };
    addEventListener('message', hear);
    setReady(true);
    return () => removeEventListener('message', hear);
  }, []);
  // Added only once someone listens, so its first message is not lost, and already filled, because a frame filled later can stay blank below the fold.
  const look = 'mb-7 block w-full rounded-[20px] border bg-background';
  return ready ? <iframe ref={frame} title={label} sandbox="allow-scripts" srcDoc={html} style={{ height }} className={look} /> : <div style={{ height }} className={look} />;
}

function Quiz({ quiz, said, picked, onPick }: { quiz: QuizBlock; said: Pick<QuizBlock, 'q' | 'options' | 'why'>; picked?: number; onPick: (i: number) => void }) {
  const done = picked != null;
  return (
    <div className="mb-7 rounded-[20px] border p-5">
      <h2 className="mb-3.5 text-[19px] leading-snug font-medium">{said.q}</h2>
      <div className="grid gap-2.5">
        {said.options.map((o, i) => (
          <button key={i} type="button" disabled={done} aria-pressed={picked === i} onClick={() => onPick(i)}
            className={cn('min-h-12 rounded-[14px] bg-muted px-5 py-2.5 text-left text-[17px] enabled:hover:bg-border', done && i === quiz.right && 'bg-mint text-[19px] font-medium text-white', picked === i && i !== quiz.right && 'bg-coral/12 text-destructive')}>{o}</button>
        ))}
      </div>
      <p aria-live="polite" className={cn(done && 'mt-3.5')}>{done && `${picked === quiz.right ? 'Right.' : 'Not this one.'} ${said.why}`}</p>
    </div>
  );
}

/** The end of the lesson: what it gave, and the way on. */
function End({ doc, can, S, next, onFinish }: { doc: Doc; can: string[]; S: LessonState; next: Next; onFinish?: () => void }) {
  const quizzes = doc.blocks.filter(b => b.kind === 'quiz').length, left = quizzes - Object.keys(S.picks ?? {}).length, names = useL((S.quiz ?? []).map(m => m.idea)), onward = <Button asChild size="lg"><Link href={next.href}><span className="truncate">{next.label}</span><ArrowRight /></Link></Button>;
  if (onFinish && !S.quiz) return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t pt-7">
      <Button size="lg" onClick={onFinish}><Check />Finish lesson</Button>
      {left > 0 && <p className="text-base text-muted-foreground">{left === 1 ? 'You skipped one question. It comes' : `You skipped ${left} questions. They come`} back in tomorrow’s review.</p>}
    </div>
  );
  return (
    <div role="status" className="grid gap-7 rounded-[20px] bg-muted p-6">
      {!!can.length && <section><h2 className="mb-3 text-[22px] font-medium">What you can do now</h2><ul className="grid gap-2">{can.map(c => <li key={c} className="flex gap-3 leading-7"><Check className="mt-1 size-5 flex-none text-mint" />{c}</li>)}</ul></section>}
      {!!S.quiz?.length && <section><h2 className="mb-3 text-[22px] font-medium">Your ideas</h2>
        <ul className="grid gap-2">{S.quiz.map((m, i) => <li key={i} className="flex gap-3 leading-7">{m.ok ? <CircleCheck className="mt-1 size-5 flex-none text-mint" /> : <CircleDot className="mt-1 size-5 flex-none text-gold" />}<span className="flex-1">{names[i]}</span><span className={cn('text-base', m.ok ? 'text-mint' : 'text-gold')}>{m.ok ? 'You have it' : 'Back tomorrow'}</span></li>)}</ul>
        <p className="mt-4 flex gap-3 text-base leading-6 text-muted-foreground"><CalendarClock className="size-5 flex-none" />Each idea returns for a short review just before you would forget it.</p></section>}
      <div>{onward}</div>
      {!!doc.sources?.length && <section className="border-t pt-5 text-base"><h2 className="mb-2 font-medium">Where the facts come from</h2><ul className="grid gap-1.5">{doc.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-2 text-lav underline-offset-4 hover:underline"><ExternalLink className="mt-1.5 size-4 flex-none" />{s.title}</a></li>)}</ul></section>}
    </div>
  );
}
