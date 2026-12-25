'use client';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Brain, CalendarClock, Check, CircleCheck, CircleDot, CirclePlay, ExternalLink, EyeOff, FileText, Flag, GitFork, Lightbulb, MessageCircle, Quote, SlidersHorizontal, Target, ThumbsUp, TriangleAlert, Wrench, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { day, field, Listen, Mic1, Options } from '@/components/app/bits';
import { Meter } from '@/components/art/meter';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { prepareLesson, saveSkills } from '@/lib/data';
import { byIdea, nextGap, num, unmark } from '@/lib/logic';
import { queryClient } from '@/lib/query';
import { ensureUser } from '@/lib/session';
import { rows, supabase } from '@/lib/supabase';
import type { QuizMark } from '@/lib/types';
import { useL, useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { Lab } from './labs';
import { Line, Marked } from './line';
import { judge, Question, type Mark } from './question';
import { done, forkName, goStep, lesson, openPage, openPath, patchS, startQuiz, useLessonState, type StepId } from './store';
import { Video } from './video';

export const STEPS: Record<StepId, { name: string; icon: LucideIcon; Body: React.FC }> = {
  guess: { name: 'Guess', icon: Lightbulb, Body: Guess }, watch: { name: 'Watch', icon: CirclePlay, Body: Watch }, read: { name: 'Read', icon: BookOpen, Body: Read }, explore: { name: 'Explore', icon: SlidersHorizontal, Body: Explore },
  practise: { name: 'Practise', icon: Target, Body: Practise }, explain: { name: 'Explain', icon: MessageCircle, Body: Explain }, quiz: { name: 'Quiz', icon: Brain, Body: Quiz }, finish: { name: 'Finish', icon: Flag, Body: Finish },
};
const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <header className="mb-8"><h1 data-title="" tabIndex={-1} className="font-pixel text-[clamp(28px,4.4vw,40px)] leading-[1.15] outline-none">{children}</h1>{sub && <p className="mt-3 text-lg leading-8 text-foreground/80">{sub}</p>}</header>;
const Say = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => <p role="status" className="mt-5 flex gap-3 leading-7">{ok ? <Check className="mt-1 size-5 shrink-0 text-mint" /> : <Lightbulb className="mt-1 size-5 shrink-0 text-gold" />}<span>{children}</span></p>;

function Guess() {
  const d = useLessonState(s => s.data), l = useL({ title: d.title, promise: d.promise, predict: d.predict, terms: d.terms }), guess = useLessonState(s => s.S.guess);
  return (
    <>
      <Title sub={l.promise}>{l.title}</Title>
      <Line id="guess" className="border border-violet bg-[#2c203c] p-5 sm:p-7">
        <p className="mb-2 flex items-center gap-2 text-sm text-gold"><Lightbulb className="size-4" />Guess before you learn it</p>
        <h2 className="mb-5 text-xl leading-8 font-medium">{l.predict.q}</h2>
        <Options options={l.predict.options} value={guess} right={guess == null ? undefined : l.predict.right} onPick={i => { patchS({ guess: i }); done('guess'); }} />
        {guess != null && <Say ok={guess === l.predict.right}>{guess === l.predict.right ? 'Good guess. ' : 'Not this time. Guessing first still helps. '}{l.predict.reveal}</Say>}
      </Line>
      <h2 className="mt-12 mb-4 font-pixel text-xl">Words to know</h2>
      <dl className="grid gap-px border bg-border sm:grid-cols-2">{l.terms.map((t, i) => <Line key={i} id={`term-${i}`} className="bg-card p-5"><dt className="font-medium text-lav">{t.word}{d.terms[i].word !== t.word && <span className="font-normal text-muted-foreground"> ({d.terms[i].word})</span>}</dt><dd className="mt-1.5 leading-7">{t.meaning}</dd></Line>)}</dl>
    </>
  );
}
function Watch() { return <><h1 data-title="" tabIndex={-1} className="sr-only">Watch</h1><Video /></>; }

const LABEL = { paper: { name: 'The paper says', icon: FileText, ink: 'text-gold' }, background: { name: 'Background we added', icon: BookOpen, ink: 'text-lav' }, comment: { name: 'Our comment', icon: MessageCircle, ink: 'text-mint' } };
function Read() {
  const d = useLessonState(s => s.data), paper = useLessonState(s => !!s.course.upload_id), read = useL(d.read);
  return (
    <>
      <Title>Read</Title>
      <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3"><Listen id="read" texts={read.map(r => unmark(r.text))} /><p className="flex items-center gap-2 text-sm text-muted-foreground"><GitFork className="size-4 text-gold" />Click a dotted word, or select any words.</p></div>
      <div className="grid gap-7">
        {read.map((r, i) => { const { name, icon: Icon, ink } = LABEL[r.label], src = d.read[i]; return (
          <Line key={i} id={`read-${i}`}>
            {paper && <p className={cn('mb-1.5 flex flex-wrap items-center gap-2 text-sm', ink)}><Icon className="size-4" />{name}{!!src.page && <button type="button" onClick={e => openPage(src.page!, src.quote, e.currentTarget)} className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline underline-offset-4 hover:text-foreground"><Quote className="size-3" />page {src.page}</button>}</p>}
            <p className="text-lg leading-[1.85]"><Marked text={r.text} /></p>
          </Line>
        ); })}
      </div>
      {!!d.sources?.length && <section className="mt-12 border-t pt-6"><h2 className="mb-3 text-sm text-muted-foreground">Sources</h2><ul className="grid gap-1">{d.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-2 text-lav underline-offset-4 hover:underline">{s.title}<ExternalLink className="size-3.5 shrink-0" /></a></li>)}</ul></section>}
    </>
  );
}
function Explore() { const x = useL(useLessonState(s => s.data.explore))!; return <><Title sub={x.task}>Explore</Title><Line id="lab"><Lab x={x} onDone={() => done('explore')} /></Line></>; }

function Practise() {
  const raw = useLessonState(s => s.data.practise), pr = useL(raw), was = useLessonState(s => !!s.S.done?.practise), [ok, setOk] = useState({ faded: was || !raw.faded.steps.some(s => s.blank), alone: was || !raw.alone });
  const pass = (k: 'faded' | 'alone') => { const now = { ...ok, [k]: true }; setOk(now); if (now.faded && now.alone) done('practise'); };
  const Box = ({ n, icon: Icon, name, fin, id, children }: { n: string; icon: LucideIcon; name: string; fin?: boolean; id: string; children: React.ReactNode }) => <Line id={id} className="border bg-card p-5 sm:p-7"><p className={cn('mb-3 flex items-center gap-2 text-sm', fin ? 'text-mint' : 'text-lav')}>{fin ? <CircleCheck className="size-4" /> : <Icon className="size-4" />}<span className="sr-only">{n}</span>{name}</p>{children}</Line>;
  return (
    <>
      <Title>Practise</Title>
      <div className="grid gap-5">
        {Box({ n: 'First.', id: 'worked', icon: ThumbsUp, name: 'Worked for you', children: <><p className="mb-4 text-lg leading-8 font-medium">{pr.worked.task}</p><ol className="grid gap-3">{pr.worked.steps.map((s, i) => <li key={i} className="flex gap-3.5 leading-7"><span className="mt-0.5 grid size-6 shrink-0 place-items-center bg-secondary font-mono text-xs">{i + 1}</span>{s}</li>)}</ol></> })}
        {Box({ n: 'Second.', id: 'faded', icon: Wrench, name: 'Finish this one', fin: ok.faded, children: <Faded pr={pr.faded} raw={raw.faded} onOk={() => pass('faded')} /> })}
        {pr.alone && raw.alone && Box({ n: 'Third.', id: 'alone', icon: Target, name: 'On your own', fin: ok.alone, children: <Alone pr={pr.alone} raw={raw.alone} onOk={() => pass('alone')} /> })}
      </div>
    </>
  );
}
type Practice = import('@/lib/schemas').Lesson['practise'];
function Faded({ pr, raw, onOk }: { pr: Practice['faded']; raw: Practice['faded']; onOk: () => void }) {
  const [v, setV] = useState<Record<number, string>>({}), [say, setSay] = useState(''), blanks = raw.steps.flatMap((s, i) => (s.blank ? [i] : []));
  const check = useMutation({
    mutationFn: () => Promise.all(blanks.map(i => { const s = raw.steps[i]; return judge({ kind: isNaN(num(s.blank)) ? 'text' : 'number', q: `${raw.task} ${s.text}`, answer: s.blank }, v[i]); })),
    onSuccess: r => { const miss = r.indexOf(false); setSay(miss < 0 ? '' : `Look again at step ${blanks[miss] + 1}. The worked example makes the same move.`); if (miss < 0) onOk(); },
  });
  const bad = (i: number) => check.data?.[blanks.indexOf(i)] === false;
  return (
    <form onSubmit={async e => { e.preventDefault(); if (blanks.some(i => !v[i]?.trim())) return setSay('Fill in every blank first. A guess is fine.'); if (await ensureUser()) check.mutate(); }}>
      <p className="mb-4 text-lg leading-8 font-medium">{pr.task}</p>
      <ol className="grid gap-4">{pr.steps.map((s, i) => <li key={i} className="flex gap-3.5 leading-7"><span className="mt-0.5 grid size-6 shrink-0 place-items-center bg-secondary font-mono text-xs">{i + 1}</span>{raw.steps[i].blank ? <label className="grid flex-1 gap-2">{s.text}<input value={v[i] ?? ''} aria-invalid={bad(i) || undefined} onChange={e => setV({ ...v, [i]: e.target.value })} autoComplete="off" maxLength={300} className={cn(field, 'h-11 max-w-xs', bad(i) && 'border-coral')} /></label> : s.text}</li>)}</ol>
      {check.data?.every(Boolean) ? <Say ok>Right.</Say> : <>{say && <Say ok={false}>{say}</Say>}{!!blanks.length && <Button type="submit" variant="secondary" className="mt-5" busy={check.isPending}>{!check.isPending && <Check />}Check</Button>}</>}
    </form>
  );
}
function Alone({ pr, raw, onOk }: { pr: NonNullable<Practice['alone']>; raw: NonNullable<Practice['alone']>; onOk: () => void }) {
  const [v, setV] = useState(''), [say, setSay] = useState(''), [hints, setHints] = useState(0);
  const check = useMutation({ mutationFn: () => judge({ ...raw, q: raw.task }, v), onSuccess: ok => { setSay(ok ? '' : 'Not yet. A hint may help.'); if (ok) onOk(); } });
  return (
    <form onSubmit={async e => { e.preventDefault(); if (!v.trim()) return setSay('Write an answer first. A guess is fine.'); if (raw.kind === 'number' && isNaN(num(v))) return setSay('Type a number. Commas are fine.'); if (raw.kind === 'number' || await ensureUser()) check.mutate(); }}>
      <p className="mb-4 text-lg leading-8 font-medium">{pr.task}</p>
      <input aria-label="Your answer" value={v} onChange={e => setV(e.target.value)} autoComplete="off" maxLength={500} inputMode={raw.kind === 'number' ? 'decimal' : undefined} placeholder={raw.kind === 'number' ? 'A number' : 'Your answer'} className={cn(field, 'h-12 max-w-md')} />
      {hints > 0 && <ul className="mt-4 grid gap-2">{pr.hints.slice(0, hints).map(h => <li key={h} className="flex gap-3 leading-7"><Lightbulb className="mt-1.5 size-4 shrink-0 text-gold" />{h}</li>)}</ul>}
      {check.data ? <Say ok>Right, and with no example to lean on.</Say> : <>{say && <Say ok={false}>{say}</Say>}<div className="mt-5 flex gap-2"><Button type="submit" variant="secondary" busy={check.isPending}>{!check.isPending && <Check />}Check</Button><Button variant="ghost" disabled={hints >= pr.hints.length} onClick={() => setHints(hints + 1)}><Lightbulb />Hint</Button></div></>}
    </form>
  );
}

function Explain() {
  const raw = useLessonState(s => s.data.explain), x = useL(raw), mine = useLessonState(s => s.S.mine ?? ''), [say, setSay] = useState('');
  const check = useMutation({ mutationFn: () => api('feedback', { prompt: raw.prompt, points: raw.points, answer: mine.trim() }), onSettled: () => done('explain'), onError: () => {} }), f = useL(check.data);
  const parts = f && [{ k: 'You have this', v: f.right, icon: CircleCheck, ink: 'text-mint' }, { k: 'Think about', v: f.missing, icon: Lightbulb, ink: 'text-lav' }, { k: 'Fix this', v: f.wrong, icon: TriangleAlert, ink: 'text-gold' }].filter(p => p.v);
  return (
    <>
      <Title sub={x.prompt}>Explain it back</Title>
      <form onSubmit={async e => { e.preventDefault(); if (mine.trim().length < 20) return setSay('Write a sentence or two first. A rough answer is fine.'); setSay(''); if (await ensureUser()) check.mutate(); }}>
        <div className="border border-input bg-card focus-within:border-lav"><textarea aria-label="Your explanation" value={mine} onChange={e => patchS({ mine: e.target.value })} maxLength={4000} rows={6} placeholder="From memory, in any language" className="field-sizing-content block min-h-44 w-full resize-none bg-transparent p-5 text-lg leading-8 outline-none placeholder:text-muted-foreground/70" />
          <div className="flex items-center justify-between border-t p-3"><Mic1 label="Speak" onText={t => patchS({ mine: mine ? `${mine} ${t}` : t })} /><Button type="submit" busy={check.isPending}>{check.isPending ? 'Reading' : 'Check my explanation'}</Button></div></div>
        {say && <Say ok={false}>{say}</Say>}
      </form>
      {parts && <div role="status" className="mt-6 grid gap-px border bg-border">{parts.map(p => <div key={p.k} className="flex gap-4 bg-card p-5"><p.icon className={cn('mt-1 size-5 shrink-0', p.ink)} /><div><h2 className="font-medium">{p.k}</h2><p className="mt-1 leading-7">{p.v}</p></div></div>)}<p className="bg-card px-5 py-3 text-xs text-muted-foreground">Feedback from Claude. It can be wrong.</p></div>}
      {check.error && <div role="alert" className="mt-6 border p-5"><p>{check.error.message} Compare your answer with these points:</p><ul className="mt-3 grid gap-2">{x.points.map(p => <li key={p} className="flex gap-3 leading-7"><Check className="mt-1.5 size-4 shrink-0 text-lav" />{p}</li>)}</ul></div>}
    </>
  );
}

/* ---------- Quiz ---------- */
async function finish(marks: QuizMark[]) {
  const s = lesson.get()!; patchS({ quiz: marks, done: { ...s.S.done, quiz: 1, finish: 1 } });
  if (s.demo) return;
  const { course, data, key } = s;
  await saveSkills(course.id, marks);
  const items = byIdea(marks).map(m => { const gap = nextGap(null, m.ok && !m.hints, m.sure); return { course_id: course.id, idea: m.idea, item: data.quiz[m.at], gap_days: gap, due_at: new Date(Date.now() + gap * 864e5).toISOString() }; });
  await rows(supabase.from('reviews').upsert(items, { onConflict: 'course_id,idea' }));
  await rows(supabase.from('lessons').update({ state: lesson.get()?.S ?? s.S }).eq('id', s.id));
  await Promise.all([queryClient.invalidateQueries({ queryKey: ['due'] }), queryClient.invalidateQueries({ queryKey: ['progress'] })]);
  const next = course.syllabus[course.syllabus.findIndex(x => x.id === key) + 1]; if (next) prepareLesson(course.id, next.id);   // written now, so it opens without a wait
}
function Quiz() {
  const quiz = useLessonState(s => s.data.quiz), on = useLessonState(s => s.quizzing), past = useLessonState(s => s.S.quiz), [marks, setMarks] = useState<QuizMark[]>([]);
  const save = useMutation({ mutationFn: finish }), i = marks.length;
  const next = (m: Mark) => { const all = [...marks, { idea: quiz[i].idea, ...m }]; if (all.length < quiz.length) return setMarks(all); save.mutate(all); goStep('finish'); };
  if (on) return (
    <div className="[--dock:0px] [--room:calc(100dvh-148px)]">
      <div className="mb-6 flex items-center gap-4 lg:mb-10"><Meter value={i + 1} max={quiz.length} cells={quiz.length} className="flex-1" label={`Question ${i + 1} of ${quiz.length}`} /><span className="font-mono text-sm text-muted-foreground">{i + 1}/{quiz.length}</span></div>
      <Question key={i} item={quiz[i]} last={i === quiz.length - 1} onDone={next} />
    </div>
  );
  return (
    <div className="grid justify-items-center gap-6 border border-violet bg-[#2c203c] px-6 py-14 text-center sm:py-20">
      <Twig className="h-16 w-auto" /><h1 data-title="" tabIndex={-1} className="font-pixel text-[clamp(28px,4.4vw,40px)] leading-tight outline-none">{quiz.length} questions, from memory</h1>
      <ul className="grid gap-3 text-left leading-7"><li className="flex gap-3"><EyeOff className="mt-1 size-5 shrink-0 text-gold" />The lesson closes while you answer.</li><li className="flex gap-3"><Lightbulb className="mt-1 size-5 shrink-0 text-gold" />Hints are there if you are stuck.</li><li className="flex gap-3"><Wrench className="mt-1 size-5 shrink-0 text-gold" />A miss gets a new explanation and a new question.</li></ul>
      <Button variant="gold" size="lg" onClick={() => { setMarks([]); startQuiz(); }}>{past ? 'Take it again' : 'Start the quiz'}</Button>
    </div>
  );
}

function Finish() {
  const s = useLessonState(x => x), lang = useLang(), m = s.S.quiz, can = useL(s.data.can), order = byIdea(m ?? []).sort((a, b) => +(b.sure && !b.ok) - +(a.sure && !a.ok) || +a.ok - +b.ok), names = useL(order.map(x => x.idea));
  const saved = Object.entries(s.S.forks ?? {}).filter(([id, f]) => f.status === 'saved' && (f.live || s.data.forks.some(x => x.id === id))), savedNames = useL(saved.map(([id]) => forkName(s, id)));
  const next = s.course.syllabus[s.course.syllabus.findIndex(x => x.id === s.key) + 1], nextTitle = useL(next?.title ?? ''), right = m?.filter(x => x.ok).length ?? 0, soon = m?.some(x => !x.ok || !x.sure || x.hints);
  const word = (x: QuizMark) => (x.ok ? (x.hints ? 'Right, with hints' : x.sure ? 'Solid' : 'Right, but a guess') : x.fixed ? 'Fixed after a repair' : 'Shaky');
  if (!m) return <><Title sub="Take the quiz to see which ideas are solid.">Almost there</Title></>;
  return (
    <>
      <div className="mb-10 flex items-center gap-6 border border-violet bg-[#2c203c] p-6 sm:p-8"><Twig className="h-20 w-auto animate-hop max-sm:h-14" /><div><h1 data-title="" tabIndex={-1} className="font-pixel text-[clamp(28px,4.4vw,42px)] leading-tight outline-none">{right} of {m.length} first time</h1><Meter value={right} max={m.length} cells={m.length} on="bg-mint" className="mt-4 w-48 max-w-full" /></div></div>
      <section><h2 className="mb-3 font-pixel text-xl">Your ideas</h2>
        <ul className="divide-y border-y">{order.map((x, i) => { const solid = x.ok && x.sure && !x.hints; return <li key={x.idea} className="flex gap-4 py-4">{solid ? <CircleCheck className="mt-1 size-5 shrink-0 text-mint" /> : <CircleDot className="mt-1 size-5 shrink-0 text-gold" />}<span className="min-w-0 flex-1 leading-7">{names[i]}{x.sure && !x.ok && <span className="block text-sm leading-6 text-muted-foreground">You were sure and missed it. That is the most useful mistake to find.</span>}</span><span className={cn('shrink-0 text-sm leading-7', solid ? 'text-mint' : 'text-gold')}>{word(x)}</span></li>; })}</ul>
        <p className="mt-5 flex gap-3 leading-7"><CalendarClock className="mt-1 size-5 shrink-0 text-lav" />{s.demo ? 'In your own course, these come back for review just before you would forget them.' : `The first review is on ${day(Date.now() + (soon ? 1 : 3) * 864e5, lang)}.`}</p>
      </section>
      <section className="mt-10"><h2 className="mb-3 font-pixel text-xl">What you can do now</h2><ul className="grid gap-2.5">{can.map(x => <li key={x} className="flex gap-3 leading-7"><Check className="mt-1 size-5 shrink-0 text-mint" />{x}</li>)}</ul></section>
      {!!saved.length && <section className="mt-10"><h2 className="mb-3 font-pixel text-xl">Saved for later</h2><div className="flex flex-wrap gap-2">{saved.map(([id], i) => <Button key={id} variant="secondary" size="sm" onClick={() => openPath(id)}><GitFork className="text-gold" />{savedNames[i]}</Button>)}</div></section>}
      {!s.demo && next && <section className="mt-10"><h2 className="mb-3 font-pixel text-xl">Up next</h2><Link href={`/lesson/${s.course.id}/${encodeURIComponent(next.id)}`} className="flex items-center gap-4 border bg-card p-5 transition-colors hover:border-lav hover:bg-accent/40"><span className="min-w-0 flex-1"><span className="block text-lg leading-7 font-medium">{nextTitle}</span><span className="text-sm text-muted-foreground">{next.minutes || 20} min</span></span><ArrowRight className="size-5 shrink-0" /></Link><Link href={`/course/${s.course.id}`} className="mt-3 inline-flex min-h-11 items-center text-lav underline-offset-4 hover:underline">See the whole course</Link></section>}
    </>
  );
}
