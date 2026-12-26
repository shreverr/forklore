'use client';
// From "I want to be able to..." to a course: questions, goal card, level check, skill map, plan. A paper joins at the level check.
import { useQuery } from '@tanstack/react-query';
import { useSelector } from '@tanstack/react-store';
import { ArrowLeft, ArrowRight, Check, CircleHelp, ClipboardList, Eye, Flag, Gauge, ListChecks, Map as MapIcon, MinusCircle, Quote, Scale, ScrollText, Search, TriangleAlert, Wrench, X, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Failed, field, LangSelect, Mic1, Options, SignedOut, Sure, Waiting } from '@/components/app/bits';
import { SkillMap } from '@/components/app/skill-map';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { prepareLesson } from '@/lib/data';
import { nextIdea, skillMap } from '@/lib/logic';
import { queryClient } from '@/lib/query';
import type { GoalCard, OverviewPart } from '@/lib/schemas';
import { useUser } from '@/lib/session';
import { draft, dropDraft, patchDraft, ready, type Draft, type Step } from '@/lib/stores';
import { rows, supabase } from '@/lib/supabase';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';

const NAMES: Record<Step, { name: string; icon: LucideIcon }> = { questions: { name: 'Questions', icon: CircleHelp }, overview: { name: 'Overview', icon: ScrollText }, card: { name: 'Goal', icon: Flag }, level: { name: 'Level', icon: Gauge }, skills: { name: 'Your map', icon: MapIcon }, plan: { name: 'Plan', icon: ListChecks } };
const go = (step: Step, more: Partial<Draft> = {}) => { patchDraft({ step, ...more }); scrollTo(0, 0); };
const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <header className="mb-8"><h1 className="font-medium tracking-tight text-[clamp(28px,4.6vw,40px)] leading-[1.15]">{children}</h1>{sub && <p className="mt-3 text-lg leading-7 text-muted-foreground">{sub}</p>}</header>;

/** Fetches one part of the draft once and keeps it there, so going back or reloading costs nothing. */
function usePart<K extends 'questions' | 'card' | 'level' | 'plan'>(d: Draft, key: K, job: () => Promise<NonNullable<Draft[K]>>) {
  const q = useQuery({ queryKey: ['draft', d.id, key], enabled: d[key] === undefined, staleTime: 0, retry: false, queryFn: async () => { const v = await job(); if (draft.get()?.id === d.id) patchDraft({ [key]: v }); return v; } });
  return { value: d[key] as NonNullable<Draft[K]> | undefined, error: d[key] === undefined && !q.isFetching ? q.error : null, retry: () => { void q.refetch(); } };
}

export function Setup() {
  const d = useSelector(draft), loaded = useSelector(ready), user = useUser(), router = useRouter();
  if (!loaded || user === undefined) return null;
  const steps: Step[] = d?.upload ? ['overview', 'level', 'skills', 'plan'] : ['questions', 'card', 'level', 'skills', 'plan'], at = d ? steps.indexOf(d.step) : -1;
  const Part = d && { questions: Questions, overview: Overview, card: Goal, level: Level, skills: Skills, plan: Plan }[d.step];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4">
          <Button variant="ghost" size="icon" aria-label="Close. Your answers are kept." onClick={() => router.push('/home')}><X className="size-5" /></Button>
          <ol aria-label="Steps" className="flex flex-1 items-center gap-2">
            {steps.map((s, i) => { const { name, icon: Icon } = NAMES[s]; return (
              <li key={s} aria-current={i === at ? 'step' : undefined} className="flex flex-1 flex-col gap-1.5"><span className={cn('h-1.5', i < at ? 'bg-mint' : i === at ? 'bg-lav' : 'bg-input/60')} /><span className={cn('flex items-center gap-1.5 text-xs max-sm:sr-only', i === at ? 'text-foreground' : 'text-muted-foreground')}>{i < at ? <Check className="size-3.5 text-mint" /> : <Icon className="size-3.5" />}{name}</span></li>
            ); })}
          </ol>
          <LangSelect compact />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
        {!d || !Part ? <div className="grid justify-items-center gap-5 py-20 text-center"><h1 className="font-medium tracking-tight text-2xl">Nothing is being set up</h1><Button asChild><Link href="/home">Start with a goal</Link></Button></div>
          : !user ? <SignedOut what="Continue to build your course" />
          : <motion.div key={d.step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}><Part d={d} /></motion.div>}
      </main>
    </div>
  );
}

function Questions({ d }: { d: Draft }) {
  const { value, error, retry } = usePart(d, 'questions', async () => (await api('questions', { goal: d.goal })).questions), qs = useL(value);
  const first = value?.findIndex((_, i) => !d.answers[i]) ?? 0, [at, setAt] = useState<number | null>(null);
  if (error) return <Failed message={error.message} retry={retry} />;
  if (!qs) return <Waiting title="Thinking about your goal"><p>A few questions decide what to teach and what to leave out.</p></Waiting>;
  const i = at ?? (first < 0 ? qs.length - 1 : first), q = qs[i], last = i === qs.length - 1, answer = d.answers[i] ?? '';
  // Answering also pins this question, or the first letter typed would move on to the next empty one.
  const put = (v: string) => { setAt(i); patchDraft({ answers: { ...d.answers, [i]: v } }); }, on = () => (last ? go('card', { card: undefined }) : setAt(i + 1));
  return (
    <form onSubmit={e => { e.preventDefault(); on(); }}>
      <p className="mb-6 border-l-2 border-lav pl-4 text-muted-foreground">{d.goal}</p>
      <p className="mb-2 font-mono text-sm text-lav">{i + 1} of {qs.length}</p>
      <motion.div key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }}>
        <h1 id="qh" className="mb-6 text-2xl leading-9 font-medium sm:text-3xl sm:leading-10">{q.q}</h1>
        <Options options={q.chips} value={q.chips.indexOf(answer)} onPick={k => { put(q.chips[k]); setTimeout(on, 220); }} />
        <div className="relative mt-4"><input aria-labelledby="qh" value={q.chips.includes(answer) ? '' : answer} onChange={e => put(e.target.value)} maxLength={600} placeholder="Or say it your way" autoComplete="off" className={cn(field, 'h-13 pr-14')} /><Mic1 className="absolute top-1 right-1" onText={put} /></div>
      </motion.div>
      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" disabled={!i} onClick={() => setAt(i - 1)}><ArrowLeft />Back</Button>
        <Button type="submit" variant={answer ? 'default' : 'outline'}>{answer ? (last ? 'Write my goal' : 'Next') : 'Skip this one'}<ArrowRight /></Button>
      </div>
    </form>
  );
}

function Goal({ d }: { d: Draft }) {
  const { value, error, retry } = usePart(d, 'card', () => api('card', { goal: d.goal, answers: (d.questions ?? []).map((q, i) => ({ question: q.q, answer: d.answers[i] || 'not answered' })) })), c = useL(value);
  if (error) return <Failed message={error.message} retry={retry} />;
  if (!c || !value) return <Waiting title="Writing your goal"><p>Choosing what it needs, and what you can skip.</p></Waiting>;
  const save = (f: FormData) => { const next: GoalCard = { ...value }; for (const k of ['can', 'project', 'hours', 'deadline'] as const) { const v = String(f.get(k) ?? '').trim(); if (v && v !== c[k]) next[k] = v; } go('level', { card: next, level: undefined, marks: [] }); };
  return (
    <form action={save}>
      <H sub="Change anything that is not quite right.">Your goal</H>
      <div className="grid gap-5 rounded-[20px] bg-muted p-5 sm:p-7">
        <label className="grid gap-2 text-sm text-foreground/75"><span className="flex items-center gap-2"><Flag className="size-4 text-gold" />When you finish</span><textarea name="can" defaultValue={c.can} key={c.can} required maxLength={1000} className={cn(field, 'field-sizing-content resize-none py-3 text-lg leading-7 text-foreground')} /></label>
        <label className="grid gap-2 text-sm text-foreground/75"><span className="flex items-center gap-2"><Wrench className="size-4 text-gold" />The project that proves it</span><textarea name="project" defaultValue={c.project} key={c.project} required maxLength={1000} className={cn(field, 'field-sizing-content resize-none py-3 leading-7 text-foreground')} /></label>
        <div className="grid gap-5 sm:grid-cols-2">{(['hours', 'deadline'] as const).map(k => <label key={k} className="grid gap-2 text-sm text-foreground/75">{k === 'hours' ? 'Time' : 'Deadline'}<input name={k} defaultValue={c[k]} key={c[k]} maxLength={100} className={cn(field, 'h-11 text-foreground')} /></label>)}</div>
      </div>
      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <section><h2 className="mb-3 flex items-center gap-2 font-medium"><ClipboardList className="size-5 text-mint" />You will learn</h2><ul className="grid gap-2.5">{c.included.map(x => <li key={x} className="flex gap-2.5 leading-6"><Check className="mt-1 size-4 shrink-0 text-mint" />{x}</li>)}</ul></section>
        <section><h2 className="mb-3 flex items-center gap-2 font-medium"><MinusCircle className="size-5 text-muted-foreground" />You can skip</h2><ul className="grid gap-2.5">{c.skipped.map(x => <li key={x.topic} className="leading-6"><span className="text-foreground/90">{x.topic}</span><span className="block text-sm text-muted-foreground">{x.why}</span></li>)}</ul></section>
      </div>
      <div className="mt-10 flex items-center justify-between"><Button variant="ghost" onClick={() => go('questions')}><ArrowLeft />Back</Button><Button type="submit">That is my goal<ArrowRight /></Button></div>
    </form>
  );
}

const PURPOSES: { icon: LucideIcon; name: string; line: string; can: string }[] = [
  { icon: Eye, name: 'Get the gist', line: 'The idea and why it matters', can: 'explain the main idea of' },
  { icon: Search, name: 'Understand the method', line: 'How it works, step by step', can: 'explain, step by step, the method in' },
  { icon: Scale, name: 'Judge whether to trust it', line: 'The evidence, the limits, what is missing', can: 'judge how far to trust' },
  { icon: Wrench, name: 'Use it in my own work', line: 'What to copy, change and avoid', can: 'use, in your own work, the ideas in' },
];
function Overview({ d }: { d: Draft }) {
  const up = d.upload!, o = useL(up.overview);
  const parts: [string, OverviewPart][] = [['The question', o.question], ['What they did', o.did], ['What they found', o.found], ['The limits', o.limits]];
  const pick = (p: (typeof PURPOSES)[number]) => go('level', { level: undefined, marks: [], card: { title: up.overview.title, can: `You will ${p.can} “${up.overview.title}”.`, purpose: p.name, project: 'State the claim, the evidence for it and one reason to be careful, in your own words.', included: [], skipped: [] } });
  return (
    <>
      <p className="mb-3 font-mono text-sm text-muted-foreground">{up.name}, {up.pages} {up.pages === 1 ? 'page' : 'pages'}</p>
      <H>{o.title}</H>
      {!!up.unread.length && <p className="rounded-lg mb-6 flex gap-3 border border-gold/40 bg-gold/10 p-4"><TriangleAlert className="size-5 shrink-0 text-gold" />These pages could not be read, so nothing from them is taught: {up.unread.join(', ')}.</p>}
      <dl className="grid divide-y border-y">
        {parts.map(([name, p]) => (
          <div key={name} className="grid gap-x-6 gap-y-1 py-5 sm:grid-cols-[130px_1fr]"><dt className="text-muted-foreground">{name}</dt><dd className="leading-7">{p.text}
            {p.page ? <details className="mt-2 text-sm text-muted-foreground"><summary className="inline-flex items-center gap-1.5 text-lav"><Quote className="size-3.5" />Page {p.page}</summary><p className="mt-2 border-l-2 pl-3 leading-6">“{p.quote}”</p></details> : <p className="mt-2 text-sm text-gold">No supporting passage was found, so treat this with care.</p>}</dd></div>
        ))}
      </dl>
      <h2 className="mt-10 mb-4 text-xl font-medium">What do you want from it?</h2>
      <div className="grid gap-3 sm:grid-cols-2">{PURPOSES.map(p => <button key={p.name} type="button" onClick={() => pick(p)} className="rounded-[20px] flex gap-4 border bg-card p-5 text-left transition-colors hover:border-lav hover:bg-accent/50"><p.icon className="mt-0.5 size-5 shrink-0 text-lav" /><span><span className="block font-medium">{p.name}</span><span className="text-sm text-muted-foreground">{p.line}</span></span></button>)}</div>
    </>
  );
}

function Level({ d }: { d: Draft }) {
  const { value, error, retry } = usePart(d, 'level', () => api('level', { goal: d.card!, upload_id: d.upload?.id })), qs = useL(value), [pick, setPick] = useState<number | null>(null);
  if (error) return <Failed message={error.message} retry={retry} />;
  if (!qs || !value) return <Waiting title="Finding your starting point"><p>Working back from your goal to the ideas it rests on.</p></Waiting>;
  const i = nextIdea(value.length, d.marks);
  if (i < 0) return <Failed message="The level check has ended."><Button onClick={() => go('skills', { skills: skillMap(value.map(q => q.idea), d.marks) })}>Continue</Button></Failed>;
  const mark = (ok: boolean, sure: boolean) => {
    const marks = [...d.marks, { i, ok, sure }]; setPick(null);
    if (nextIdea(value.length, marks) < 0) go('skills', { marks, skills: skillMap(value.map(q => q.idea), marks), plan: undefined }); else patchDraft({ marks });
  };
  return (
    <motion.div key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }}>
      <p className="mb-3 text-muted-foreground"><span className="font-mono text-sm text-lav">Question {d.marks.length + 1}</span>. No score. This only finds where to start.</p>
      <h1 className="mb-7 text-2xl leading-9 font-medium">{qs[i].q}</h1>
      <Options options={qs[i].options} value={pick} onPick={setPick} />
      <Sure className="mt-6" ready={pick != null} onPick={sure => mark(pick === value[i].right, sure)}><Button variant="ghost" className="max-sm:w-full sm:ml-auto" onClick={() => mark(false, false)}>I don’t know</Button></Sure>
    </motion.div>
  );
}

function Skills({ d }: { d: Draft }) {
  const skills = d.skills ?? {}, solid = Object.values(skills).filter(s => s === 'solid').length;
  return (
    <>
      <H sub={solid ? `You already have ${solid} of ${Object.keys(skills).length}. Lessons skip those.` : 'Lessons will build these from the ground up.'}>What you know so far</H>
      <SkillMap skills={skills} onChange={(k, v) => patchDraft({ skills: { ...skills, [k]: v } })} />
      <div className="mt-8 flex items-center justify-between gap-4"><p className="text-sm text-muted-foreground">Looks wrong? Tap a level to fix it.</p><Button onClick={() => go('plan', { plan: undefined })}>Plan my lessons<ArrowRight /></Button></div>
    </>
  );
}

function Plan({ d }: { d: Draft }) {
  const router = useRouter();
  const q = useQuery({
    queryKey: ['draft', d.id, 'course'], retry: false, staleTime: Infinity,
    queryFn: async () => {
      const plan = d.plan ?? await api('syllabus', { goal: d.card!, skills: d.skills!, upload_id: d.upload?.id });
      if (draft.get()?.id === d.id) patchDraft({ plan });
      const [{ id }] = await rows<{ id: string }[]>(supabase.from('courses').insert({ title: d.card!.title.slice(0, 200), goal: d.card, skills: d.skills, syllabus: plan, upload_id: d.upload?.id ?? null }).select('id'));
      await queryClient.invalidateQueries({ queryKey: ['courses'] });
      prepareLesson(id, plan[0].id);   // written while the learner reads the plan
      const mine = draft.get()?.id === d.id, open = () => router.push(`/course/${id}`);
      if (mine && location.pathname === '/new') open(); else toast.success('Your course is ready.', { action: { label: 'Open', onClick: open }, duration: 15000 });   // whoever left while it was written is not pulled back
      if (mine) dropDraft();
      return id;
    },
  });
  if (q.error && !q.isFetching) return <Failed message={q.error.message} retry={() => { void q.refetch(); }} />;
  return <Waiting title="Planning your lessons"><p>Working out what each lesson has to go into. A big goal can take a minute or two.</p></Waiting>;
}
