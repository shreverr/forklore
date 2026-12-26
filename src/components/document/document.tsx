'use client';
import {
  ArrowRight, CalendarClock, Check, CircleCheck, CircleDot, Copy, ExternalLink, GitFork, HelpCircle,
  Layers, Lightbulb, Loader2, ShieldCheck, Sparkles, Square, Terminal, TriangleAlert, Volume2, X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { LangSelect } from '@/components/app/bits';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { api, stream } from '@/lib/api';
import { fromTranslation, interactivePage, isPending, marksOf, steps, toTranslate, UI, type Block, type Doc, type Made, type Quiz as QuizBlock } from '@/lib/interactive';
import { extractVocab, looksLikeSecret } from '@/lib/logic';
import type { Fork, ProjectVerdict } from '@/lib/schemas';
import { ensureUser } from '@/lib/session';
import { useL, useLang } from '@/lib/translate';
import type { LessonState } from '@/lib/types';
import { cn } from '@/lib/utils';
import { hush, useListen } from '@/lib/voice';
import { AskTwig, type AskTrigger } from './ask';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export type Next = { href: string; label: string };
type Props = { doc: Doc; goal: string; close: string; next: Next; state?: LessonState; onState?: (s: LessonState) => void; onFinish?: () => void };

/** A lesson that unfolds: finishing or skipping what a step ends with opens the next step. */
export function Document({ doc, goal, close, next, state = {}, onState, onFinish }: Props) {
  const [S, setS] = useState(state), latest = useRef(S), last = useRef<HTMLElement>(null), stay = useRef(!S.open), opened = useRef(false), tried = useRef<Record<number, string>>({});
  const [failedTry, setFailedTry] = useState<Record<number, string>>({});
  const [trigger, setTrigger] = useState<AskTrigger>(null);
  const [forkReq, setForkReq] = useState<{ text: string; passage: string } | null>(null);
  const [showChecks, setShowChecks] = useState(false);

  const all = steps(doc.blocks), finished = !!S.quiz, seen = finished ? all : all.filter(s => !s.from || s.from < (S.open ?? 0)), at = seen.length, ended = at === all.length;
  const said = useL(useMemo(() => ({ title: doc.title, promise: doc.promise ?? '', can: doc.can ?? [], blocks: doc.blocks.map(b => (b.kind === 'text' || b.kind === 'code' ? b.text.split('\n\n') : b.kind === 'quiz' ? { q: b.q, options: b.options, why: b.why } : null)) }), [doc]));
  const vocab = useMemo(() => extractVocab([
    doc.title,
    ...(doc.cast ?? []).map(c => c.thing),
    ...doc.blocks.flatMap(b => (b.kind === 'text' || b.kind === 'code' ? [b.text, b.kind === 'code' ? b.code : ''] : b.kind === 'quiz' ? [b.idea ?? '', b.q] : [])),
  ]), [doc]);
  const interactivesCount = doc.blocks.filter(b => b.kind === 'interactive').length;
  const quizzesCount = doc.blocks.filter(b => b.kind === 'quiz').length;

  useEffect(() => hush, []);

  const patch = (p: Partial<LessonState>) => {
    latest.current = { ...latest.current, ...p, lastAt: new Date().toISOString() };
    setS(latest.current);
    onState?.(latest.current);
  };
  /** Opens the step after step i, and remembers an answer in the same save. */
  const go = (i: number, more: Partial<LessonState> = {}) => { stay.current = 'picks' in more; patch({ ...more, open: Math.max(latest.current.open ?? 0, (all[i + 1]?.from ?? doc.blocks.length) + 1) }); };

  // Moves to a new step, and back to the last one when the lesson is opened again. After a quiz the learner is still reading the explanation.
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
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-background/95 px-3 py-2 backdrop-blur-sm sm:px-4">
        <Link href={close} aria-label="Close the lesson" className="grid size-11 flex-none place-items-center rounded-full hover:bg-muted"><X className="size-5" /></Link>
        <div role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={at} className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-coral transition-[width] duration-500" style={{ width: `${(at / all.length) * 100}%` }} />
        </div>
        <button
          type="button"
          onClick={() => setShowChecks(v => !v)}
          aria-expanded={showChecks}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#e1f5ee] px-3 text-xs font-medium text-[#0f6e56] hover:brightness-95"
        >
          <ShieldCheck className="size-3.5" />
          <span className="max-sm:hidden">Verified</span>
        </button>
        <LangSelect compact />
      </header>

      <main id="main" className="mx-auto max-w-[640px] px-5 pt-6 pb-32 text-lg leading-[1.65]">
        {showChecks && (
          <div className="mb-6 rounded-[20px] border bg-[#e1f5ee]/55 p-4 text-sm leading-6">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-[#0f6e56]">How this lesson was checked</p>
              <button type="button" onClick={() => setShowChecks(false)} aria-label="Hide verification details" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
            </div>
            <ul className="mt-2.5 grid gap-1.5 text-[13px] text-foreground/90">
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint" />{interactivesCount} {interactivesCount === 1 ? 'interactive' : 'interactives'} sandboxed (<code className="font-mono text-xs">allow-scripts</code>) and self-played in headless Chrome before reaching you.</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint" />{quizzesCount} quiz {quizzesCount === 1 ? 'question' : 'questions'} blind-solved by Sarvam 105B without the answer key.</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint" />Translations in 10 Indian languages verified for script and exact numbers (105B + Mayura fallback).</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint" />Live Q&amp;A triaged by Sarvam Prism, voiced with Dictate / Saaras v4 and Bulbul v3.</li>
            </ul>
          </div>
        )}

        <div className="mb-7 flex items-center gap-4 rounded-[20px] bg-muted p-5">
          <Twig className="w-[72px] flex-none" />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-medium">{said.title}</h1>
            {doc.promise && <p className="mt-1.5 text-[15px] leading-snug text-muted-foreground">{said.promise}</p>}
          </div>
        </div>

        {seen.map((step, i) => (
          <section key={step.from} data-step={i} ref={i === at - 1 ? last : undefined} tabIndex={-1} className="scroll-mt-20 outline-none">
            {step.blocks.map((b, k) => {
              const n = step.from + k, t = said.blocks[n];
              return b.kind === 'quiz' ? (
                <Quiz
                  key={n}
                  quiz={b}
                  said={t && !Array.isArray(t) ? t : b}
                  picked={S.picks?.[n]}
                  sure={S.sure?.[n]}
                  repaired={S.repaired?.[n]}
                  onPick={(v, isSure) => go(i, { picks: { ...latest.current.picks, [n]: v }, sure: { ...latest.current.sure, [n]: isSure } })}
                  onRepair={ok => patch({ repaired: { ...latest.current.repaired, [n]: ok } })}
                />
              ) : b.kind !== 'interactive' ? (
                <Words
                  key={n}
                  id={`${doc.title}-${n}`}
                  goal={goal}
                  lesson={doc.title}
                  text={Array.isArray(t) ? t.join('\n\n') : ''}
                  sourceText={b.text}
                  code={b.kind === 'code' ? b.code : undefined}
                />
              ) : isPending(b) ? (
                <Building key={n} />
              ) : (
                <div key={n} className="mb-7">
                  <Interactive
                    made={b}
                    label={`Interactive in step ${i + 1}`}
                    onDone={() => { setFailedTry(f => { const next = { ...f }; delete next[n]; return next; }); go(i); }}
                    onAttempt={(what, solved) => {
                      tried.current[n] = what;
                      if (!solved) setFailedTry(f => ({ ...f, [n]: what }));
                    }}
                  />
                  {failedTry[n] && (
                    <div className="-mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTrigger({
                          key: Date.now(),
                          question: 'Why did my last attempt not reach the goal? Give me one nudge without spoiling the answer.',
                          passage: `${describe(b, failedTry[n])}`.slice(-2400),
                        })}
                        className="inline-flex items-center gap-2 rounded-full border bg-muted/70 px-3.5 py-1.5 text-sm text-foreground hover:border-lav hover:bg-muted"
                      >
                        <HelpCircle className="size-4 text-lav" />Ask Twig about your last try
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {i === at - 1 && !ended && <button type="button" onClick={() => go(i)} className="-mt-4 mb-7 min-h-11 px-1 text-[15px] text-muted-foreground hover:text-foreground">Skip this for now</button>}
          </section>
        ))}

        {ended && (
          <End
            doc={doc}
            goal={goal}
            can={said.can}
            S={S}
            next={next}
            onSaveProject={(note, status) => patch({ projectNote: note, projectStatus: status })}
            onFinish={onFinish && (() => { patch({ quiz: marksOf(doc, latest.current.picks, latest.current.sure, latest.current.repaired) }); onFinish(); })}
          />
        )}
      </main>

      {forkReq && (
        <DocForkCard
          goal={goal}
          lesson={doc.title}
          topic={forkReq.text}
          passage={forkReq.passage}
          onClose={() => setForkReq(null)}
          onDone={(ok, forkTitle) => {
            const key = `doc-${forkReq.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
            patch({ forks: { ...latest.current.forks, [key]: { parent: null, status: 'finished', ok, text: forkTitle } } });
          }}
        />
      )}

      <AskTwig
        goal={goal}
        lesson={doc.title}
        passage={passage}
        vocab={vocab}
        trigger={trigger}
        onFork={(text, ctx) => void ensureUser().then(ok => { if (ok) setForkReq({ text, passage: ctx }); })}
      />
    </div>
  );
}

const describe = (b: Block, tried?: string) => (b.kind === 'text' ? b.text : b.kind === 'code' ? `${b.code}\n${b.text}` : b.kind === 'quiz' ? `Question: ${b.q} Options: ${b.options.join(' / ')}.` : isPending(b) ? '' : `An interactive picture. Its goal: ${b.words.goal} It opens with: ${b.words.start}${tried ? ` ${tried}` : ''}`);

type AltMode = 'simpler' | 'deeper' | 'analogy';
const ALT_META: { id: AltMode; label: string; icon: typeof Sparkles }[] = [
  { id: 'simpler', label: 'Simpler', icon: Sparkles },
  { id: 'deeper', label: 'Deeper', icon: Layers },
  { id: 'analogy', label: 'Analogy', icon: Lightbulb },
];

function Words({ id, goal, lesson, text, sourceText, code }: { id: string; goal: string; lesson: string; text: string; sourceText: string; code?: string }) {
  const lang = useLang();
  const { on, loading, toggle } = useListen(id, [text]);
  const [alt, setAlt] = useState<{ mode: AltMode; text: string } | null>(null), run = useRef(0);   // only the latest request may write
  const closeAlt = () => { run.current++; setAlt(null); };

  const runAlt = async (mode: AltMode) => {
    if (alt?.mode === mode) return closeAlt();
    if (!await ensureUser()) return;
    const me = ++run.current;
    setAlt({ mode, text: '' });
    try {
      await stream('reexplain', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), passage: (code ? `${code}\n${sourceText}` : sourceText).slice(0, 3000), mode, lang }, chunk => {
        if (me === run.current) setAlt({ mode, text: chunk });
      });
    } catch (e) {
      if (me !== run.current) return;
      closeAlt();
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="group relative mb-7 grid grid-cols-[minmax(0,1fr)] gap-3.5">
      {code && <pre tabIndex={0} aria-label="Code" className="overflow-x-auto rounded-[14px] bg-foreground p-4 font-mono text-sm leading-6 text-background">{code}</pre>}
      {text.split('\n\n').map((t, i) => <p key={i}>{t}</p>)}
      <div className="-mt-1 flex flex-wrap items-center gap-1.5 opacity-75 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        {ALT_META.map(({ id: mode, label, icon: Icon }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={alt?.mode === mode}
            onClick={() => void runAlt(mode)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors',
              alt?.mode === mode ? 'bg-primary text-primary-foreground' : 'bg-muted/80 text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" />{label}
          </button>
        ))}
        <button
          type="button"
          onClick={toggle}
          aria-label={on ? 'Stop reading aloud' : 'Read this aloud'}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted/80 px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : on ? <Square className="size-3 fill-current" /> : <Volume2 className="size-3.5" />}
          {on ? 'Stop' : 'Listen'}
        </button>
      </div>
      {alt && (
        <div role="status" className="rounded-[18px] border bg-muted p-4 text-[16px] leading-7">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-lav uppercase">{alt.mode} · Sarvam 105B</span>
            <button type="button" onClick={closeAlt} aria-label="Close alternative explanation" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
          </div>
          {alt.text ? alt.text.split('\n\n').map((p, i) => <p key={i} className={i > 0 ? 'mt-2' : undefined}>{p}</p>) : <Loader2 aria-label="Rewriting" className="size-4 animate-spin text-lav" />}
        </div>
      )}
    </div>
  );
}

function DocForkCard({
  goal, lesson, topic, passage, onClose, onDone,
}: {
  goal: string; lesson: string; topic: string; passage: string; onClose: () => void; onDone: (ok: boolean, title: string) => void;
}) {
  const [data, setData] = useState<Fork | null>(null);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const said = useL(data);

  useEffect(() => {
    let alive = true;
    setErr('');
    (async () => {
      try {
        const res = await api('docFork', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), passage: passage.slice(0, 3000), text: topic.slice(0, 300) });
        if (alive) setData(res);
      } catch (e) {
        if (alive) setErr((e as Error).message);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch once per fork request
  }, [topic, tries]);

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="block max-h-[85dvh] overflow-y-auto rounded-[24px]">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-lav"><GitFork className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-lav uppercase">Quick fork</p>
            <DialogTitle className="text-xl leading-snug font-medium">{said?.title ?? topic}</DialogTitle>
          </div>
          <Button variant="ghost" size="icon" aria-label="Close fork" onClick={onClose}><X className="size-5" /></Button>
        </div>

        {err ? (
          <div role="alert" className="grid justify-items-start gap-3"><p className="text-sm text-coral">{err}</p><Button size="sm" onClick={() => setTries(n => n + 1)}>Try again</Button></div>
        ) : !said || !data ? (
          <div className="flex items-center gap-3 py-8 text-muted-foreground"><Loader2 className="size-5 animate-spin text-lav" />Writing a quick side explanation…</div>
        ) : (
          <div className="grid gap-4 text-[16px] leading-7">
            <p className="rounded-[14px] bg-muted p-4 font-medium">{said.peek}</p>
            {said.body.map((p, i) => <p key={i}>{p}</p>)}
            <div className="rounded-[16px] border p-4">
              <p className="mb-3 font-medium">{said.q}</p>
              <div className="grid gap-2">
                {said.options.map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={pick != null}
                    onClick={() => { setPick(i); onDone(i === data.right, data.title); }}
                    className={cn(
                      'min-h-11 rounded-[12px] bg-muted px-4 py-2 text-left text-[15px] enabled:hover:bg-border',
                      pick != null && i === data.right && 'bg-mint font-medium text-white',
                      pick === i && i !== data.right && 'bg-coral/15 text-destructive',
                    )}
                  >{o}</button>
                ))}
              </div>
              {pick != null && (
                <p className="mt-3 text-sm leading-6">{pick === data.right ? 'Got it.' : 'Close.'} {said.why}</p>
              )}
            </div>
            {pick != null && <p className="rounded-[14px] bg-[#e1f5ee] px-4 py-3 text-sm font-medium text-[#0f6e56]">{said.recap}</p>}
            <Button onClick={onClose} className="justify-self-end">{pick != null ? 'Return to lesson' : 'Close'}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const Building = () => (
  <div role="status" className="mb-7 grid min-h-80 place-content-center justify-items-center gap-4 rounded-[20px] bg-muted p-6 text-center">
    <Twig className="h-14 w-auto animate-hop" />
    <p className="font-medium">Twig is building this one for you</p>
    <p className="max-w-xs text-base leading-6 text-muted-foreground">It appears here when it has passed its test, usually within three minutes. You can skip ahead and come back.</p>
  </div>
);

export function Interactive({ made, label, onDone, onAttempt }: { made: Made; label: string; onDone?: () => void; onAttempt?: (what: string, solved: boolean) => void }) {
  const frame = useRef<HTMLIFrameElement>(null), tell = useRef({ onDone, onAttempt }), [height, setHeight] = useState(620), [ready, setReady] = useState(false);
  const english = useMemo(() => ({ texts: Object.values(made.words).map(toTranslate), ui: Object.values(UI) }), [made]), said = useL(english);
  const html = useMemo(() => interactivePage({ code: made.code, words: Object.fromEntries(Object.entries(made.words).map(([k, w], i) => [k, fromTranslation(w, said.texts[i])])) }, Object.fromEntries(Object.keys(UI).map((k, i) => [k, said.ui[i]])) as typeof UI), [made, said]);
  useEffect(() => { tell.current = { onDone, onAttempt }; });
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      if (e.data?.type === 'size' && e.data.height > 0) setHeight(Math.max(200, Math.min(2000, e.data.height + 2)));
      if (e.data?.type === 'attempt') tell.current.onAttempt?.(`The learner last tried ${JSON.stringify(e.data.state).slice(0, 400)}, which ${e.data.solved ? 'reached' : 'did not reach'} the goal.`, !!e.data.solved);
      if (e.data?.type === 'done') tell.current.onDone?.();
    };
    addEventListener('message', hear);
    setReady(true);
    return () => removeEventListener('message', hear);
  }, []);
  const look = 'mb-7 block w-full rounded-[20px] border bg-background';
  return ready ? <iframe ref={frame} title={label} sandbox="allow-scripts" srcDoc={html} style={{ height }} className={look} /> : <div style={{ height }} className={look} />;
}

function Quiz({
  quiz, said, picked, sure, repaired, onPick, onRepair,
}: {
  quiz: QuizBlock; said: Pick<QuizBlock, 'q' | 'options' | 'why'>; picked?: number; sure?: boolean; repaired?: boolean;
  onPick: (i: number, isSure: boolean) => void; onRepair: (ok: boolean) => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const [altPick, setAltPick] = useState<number | null>(null);
  const done = picked != null;
  const wrong = done && picked !== quiz.right;
  const altDone = altPick != null || repaired != null;   // the saved result outlives a reload, the tapped option does not
  const altSaid = useL(quiz.alt);
  return (
    <div className="mb-7 rounded-[20px] border p-5">
      <h2 className="mb-3.5 text-[19px] leading-snug font-medium">{said.q}</h2>
      <div className="grid gap-2.5">
        {said.options.map((o, i) => (
          <button
            key={i}
            type="button"
            disabled={done}
            aria-pressed={done ? picked === i : draft === i}
            onClick={() => setDraft(i)}
            className={cn(
              'min-h-12 rounded-[14px] bg-muted px-5 py-2.5 text-left text-[17px] transition-colors enabled:hover:bg-border',
              !done && draft === i && 'bg-accent ring-2 ring-lav',
              done && i === quiz.right && 'bg-mint text-[18px] font-medium text-white',
              picked === i && i !== quiz.right && 'bg-coral/12 text-destructive',
            )}
          >{o}</button>
        ))}
      </div>
      {!done && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="mr-auto text-sm text-muted-foreground">{draft == null ? 'Pick an option, then say how sure you are.' : 'How sure are you?'}</span>
          <Button variant="outline" size="sm" disabled={draft == null} onClick={() => onPick(draft!, false)}>I’m guessing</Button>
          <Button variant="default" size="sm" disabled={draft == null} onClick={() => onPick(draft!, true)}>I’m sure</Button>
        </div>
      )}
      {done && (
        <div aria-live="polite" className="mt-3.5 text-[16px] leading-6">
          <p>
            <strong>{wrong ? 'Not this one.' : sure === false ? 'Right (guessed — comes back tomorrow).' : 'Right.'}</strong>{' '}
            {said.why}
          </p>
        </div>
      )}
      {wrong && altSaid && (
        <div className="mt-4 rounded-[16px] bg-muted p-4">
          <p className="mb-1 text-xs font-medium tracking-wide text-[#854f0b] uppercase">Same idea, fresh try</p>
          <p className="mb-3 text-[16px] font-medium">{altSaid.q}</p>
          <div className="grid gap-2">
            {altSaid.options.map((o, i) => (
              <button
                key={i}
                type="button"
                disabled={altDone}
                onClick={() => { setAltPick(i); onRepair(i === quiz.alt!.right); }}
                className={cn(
                  'min-h-11 rounded-[12px] bg-background px-4 py-2 text-left text-[15px] enabled:hover:bg-accent/60',
                  altDone && i === quiz.alt!.right && 'bg-mint font-medium text-white',
                  altPick === i && i !== quiz.alt!.right && 'bg-coral/15 text-destructive',
                )}
              >{o}</button>
            ))}
          </div>
          {altDone && (
            <p className="mt-2.5 text-sm font-medium text-foreground/85">
              {(repaired ?? (altPick === quiz.alt!.right)) ? 'Better — it still comes back tomorrow to lock it in.' : 'No worries. This idea comes back tomorrow.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const STATUS_UI: Record<ProjectVerdict['status'], { label: string; tone: string }> = {
  working: { label: 'Working', tone: 'bg-[#e1f5ee] text-[#0f6e56]' },
  concept_error: { label: 'Concept check', tone: 'bg-[#faeeda] text-[#854f0b]' },
  setup_error: { label: 'Setup issue', tone: 'bg-[#faece7] text-[#993c1d]' },
  needs_detail: { label: 'Needs more detail', tone: 'bg-muted text-foreground' },
};

/** Optional ADR 0003 workspace check-in: paste output or an error (never API keys) and get Sarvam Prism status + 105B coaching. */
function WorkspaceCheckIn({
  goal, lesson, savedNote, savedStatus, onSave,
}: {
  goal: string; lesson: string; savedNote?: string; savedStatus?: string; onSave: (note: string, status: string) => void;
}) {
  const lang = useLang();
  const [open, setOpen] = useState(!!savedNote);
  const [output, setOutput] = useState(savedNote ?? '');
  const [secretWarn, setSecretWarn] = useState(false);
  const [verdict, setVerdict] = useState<ProjectVerdict | null>(null);
  const [coach, setCoach] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const clean = output.trim();
    if (!clean || busy) return;
    if (looksLikeSecret(clean)) { setSecretWarn(true); return; }
    setSecretWarn(false);
    if (!await ensureUser()) return;
    setBusy(true);
    setCoach('');
    try {
      const v = await api('projectCheck', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), output: clean.slice(0, 3000) });
      setVerdict(v);
      onSave(clean, v.status);
      await stream('projectCoach', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), output: clean.slice(0, 3000), status: v.status, lang }, setCoach);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-6 flex w-full items-center gap-3 rounded-[20px] border border-dashed border-input bg-card p-4 text-left text-[15px] transition-colors hover:border-lav hover:bg-muted/50"
      >
        <Terminal className="size-5 shrink-0 text-lav" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Bring back your workspace output</span>
          <span className="block text-sm text-muted-foreground">Paste a result or error from your project for quick feedback from Twig.</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  const badge = verdict ? STATUS_UI[verdict.status] : savedStatus && savedStatus in STATUS_UI ? STATUS_UI[savedStatus as ProjectVerdict['status']] : null;
  return (
    <section className="mb-6 rounded-[20px] border bg-card p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-medium"><Terminal className="size-5 text-lav" />Workspace check-in</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Collapse workspace check-in" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
      </div>
      <p className="mb-3 text-sm leading-6 text-muted-foreground">Paste an output, log, or error from your own workspace. Never paste API keys or passwords.</p>
      <textarea
        rows={3}
        maxLength={3000}
        value={output}
        onChange={e => { setOutput(e.target.value); setSecretWarn(looksLikeSecret(e.target.value)); }}
        placeholder="e.g. TypeError: cannot index key 'cache_hit' or your benchmark numbers…"
        className="w-full rounded-[12px] border border-input bg-background p-3 font-mono text-sm leading-6 placeholder:text-muted-foreground/70 focus-visible:border-lav focus-visible:outline-none"
      />
      {secretWarn && (
        <p role="alert" className="mt-2 flex items-center gap-2 text-sm text-coral">
          <TriangleAlert className="size-4 shrink-0" />This looks like an API key or token. Remove it before sending.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="sm" busy={busy} disabled={!output.trim() || secretWarn} onClick={() => void submit()}>
          {busy ? 'Checking…' : 'Check with Twig'}
        </Button>
        {badge && (
          <span className={cn('inline-flex items-center rounded-full px-3 py-1 text-xs font-medium', badge.tone)}>
            {badge.label}{verdict ? ` · ${Math.round(verdict.confidence * 100)}% (Prism)` : ''}
          </span>
        )}
      </div>
      {coach && <p aria-live="polite" className="mt-3 rounded-[14px] bg-muted p-4 text-[15px] leading-6">{coach}</p>}
    </section>
  );
}

/** The end of the lesson: what it gave, workspace check-in, shareable update, and the way on. */
function End({
  doc, goal, can, S, next, onFinish, onSaveProject,
}: {
  doc: Doc; goal: string; can: string[]; S: LessonState; next: Next; onFinish?: () => void; onSaveProject: (note: string, status: string) => void;
}) {
  const quizzes = doc.blocks.filter(b => b.kind === 'quiz').length, left = quizzes - Object.keys(S.picks ?? {}).length;
  const shownMarks = S.quiz ?? (quizzes ? marksOf(doc, S.picks, S.sure, S.repaired) : []);
  const names = useL(shownMarks.map(m => m.idea));
  const onward = <Button asChild size="lg"><Link href={next.href}><span className="truncate">{next.label}</span><ArrowRight /></Link></Button>;
  const statusOf = (m: (typeof shownMarks)[number]) => (
    m.ok && m.sure ? { label: 'You have it', tone: 'text-mint' }
    : m.ok ? { label: 'Guessed · back tomorrow', tone: 'text-gold' }
    : m.fixed ? { label: 'Repaired · back tomorrow', tone: 'text-gold' }
    : { label: 'Back tomorrow', tone: 'text-gold' }
  );
  const share = async () => {
    const mastered = shownMarks.filter(m => m.ok && m.sure).length;
    const total = shownMarks.length;
    const line = `Just finished “${doc.title}” in Forklore${total ? ` (${mastered}/${total} ideas solid)` : ''}. ${can[0] ? `Now I can: ${can[0]}.` : ''}`.trim();
    try { await navigator.clipboard.writeText(line); toast.success('Copied a short learning update.'); } catch { toast.error('Could not copy to clipboard.'); }
  };

  const finishing = onFinish && !S.quiz;
  return (
    <div className={finishing ? undefined : 'grid gap-6'}>
      {/* One place before and after finishing, so Twig's feedback stays on screen. */}
      <WorkspaceCheckIn goal={goal} lesson={doc.title} savedNote={S.projectNote} savedStatus={S.projectStatus} onSave={onSaveProject} />
      {finishing ? <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t pt-7">
        <Button size="lg" onClick={onFinish}><Check />Finish lesson</Button>
        {left > 0 && <p className="text-base text-muted-foreground">{left === 1 ? 'You skipped one question. It comes' : `You skipped ${left} questions. They come`} back in tomorrow’s review.</p>}
      </div> : <div role="status" className="grid gap-7 rounded-[20px] bg-muted p-6">
        {!!can.length && <section><h2 className="mb-3 text-[22px] font-medium">What you can do now</h2><ul className="grid gap-2">{can.map(c => <li key={c} className="flex gap-3 leading-7"><Check className="mt-1 size-5 flex-none text-mint" />{c}</li>)}</ul></section>}
        {!!shownMarks.length && <section><h2 className="mb-3 text-[22px] font-medium">Your ideas</h2>
          <ul className="grid gap-2">{shownMarks.map((m, i) => { const st = statusOf(m); return <li key={i} className="flex gap-3 leading-7">{m.ok && m.sure ? <CircleCheck className="mt-1 size-5 flex-none text-mint" /> : <CircleDot className="mt-1 size-5 flex-none text-gold" />}<span className="flex-1">{names[i]}</span><span className={cn('text-sm sm:text-base', st.tone)}>{st.label}</span></li>; })}</ul>
          <p className="mt-4 flex gap-3 text-base leading-6 text-muted-foreground"><CalendarClock className="size-5 flex-none" />Each idea returns for a short review just before you would forget it.</p></section>}
        <div className="flex flex-wrap items-center gap-3">
          {onward}
          <Button variant="outline" size="lg" onClick={() => void share()}><Copy />Copy update</Button>
        </div>
        {!!doc.sources?.length && <section className="border-t pt-5 text-base"><h2 className="mb-2 font-medium">Where the facts come from</h2><ul className="grid gap-1.5">{doc.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-2 text-lav underline-offset-4 hover:underline"><ExternalLink className="mt-1.5 size-4 flex-none" />{s.title}</a></li>)}</ul></section>}
      </div>}
    </div>
  );
}
