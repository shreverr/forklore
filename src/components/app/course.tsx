'use client';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, ArrowUp, Check, Clock, Copy, FileText, Flag, Hammer, Layers, MinusCircle, MoreVertical, PencilLine, Plus, Share2, SkipForward, Trash2, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useState } from 'react';
import { toast } from 'sonner';
import { Meter } from '@/components/art/meter';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { addLesson, deleteCourse, useCourse, useEditCourse, useProgress } from '@/lib/data';
import type { Skills } from '@/lib/logic';
import { queryClient } from '@/lib/query';
import { useUser } from '@/lib/session';
import type { CourseRow } from '@/lib/types';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { Failed, field, SignedOut } from './bits';
import { CallTwig } from './call-twig';
import { Confirm } from './confirm';
import { SkillMap } from './skill-map';

export function Course({ id }: { id: string }) {
  const user = useUser(), q = useCourse(id);
  if (user === null) return <SignedOut what="Continue to open this course" />;
  if (q.isError) return <Failed message={q.error.message} retry={() => { void q.refetch(); }} />;
  if (q.data === undefined) return <div aria-busy="true" className="grid gap-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-72" /></div>;
  if (!q.data) return <Failed message="This course was deleted, or it belongs to another account."><Button asChild><Link href="/home">Go home</Link></Button></Failed>;
  return <Loaded key={q.data.id} c={q.data} />;
}

function Loaded({ c }: { c: CourseRow }) {
  const progress = (useProgress().data ?? []).filter(p => p.course_id === c.id), edit = useEditCourse(c.id), router = useRouter(), { goal, plan } = useL({ goal: c.goal, plan: c.syllabus });
  const isDone = (key: string) => progress.some(p => p.key === key && p.quiz), written = (key: string) => progress.some(p => p.key === key);
  const next = c.syllabus.findIndex(s => !isDone(s.id)), done = c.syllabus.filter(s => isDone(s.id)).length, open = (i: number) => `/lesson/${c.id}/${encodeURIComponent(c.syllabus[i].id)}`;
  const swap = (i: number, j: number) => { const s = [...c.syllabus]; [s[i], s[j]] = [s[j], s[i]]; edit.mutate({ syllabus: s }); };
  const skip = (i: number) => {
    const s = c.syllabus[i], hurt = plan.filter(x => x.needs?.includes(s.id)).map(x => x.title);
    edit.mutate({ syllabus: c.syllabus.filter(x => x !== s), goal: { ...c.goal, skipped: [...(c.goal.skipped ?? []), { topic: s.title, why: 'You chose to skip this lesson.' }] } });
    // Puts back only this lesson: another may have been skipped or added since.
    const undo = () => {
      const now = queryClient.getQueryData<CourseRow | null>(['courses', c.id]) ?? c, after = new Set(c.syllabus.slice(i + 1).map(x => x.id)), at = now.syllabus.findIndex(x => after.has(x.id));
      edit.mutate({ syllabus: now.syllabus.toSpliced(at < 0 ? now.syllabus.length : at, 0, s), goal: { ...now.goal, skipped: now.goal.skipped?.filter(x => x.topic !== s.title) } });
    };
    toast(`Skipped “${plan[i].title}”.`, { description: hurt.length ? `These build on it: ${hurt.join(', ')}.` : undefined, action: { label: 'Undo', onClick: undo } });
  };
  const [menu, setMenu] = useState(false), shut = () => setMenu(false);   // its two dialogs live inside it, so it closes with them
  // Weakest first, settled when the page opens. Sorting again on every tap would move the row away and put another under the pointer.
  const [order] = useState(() => (['new', 'shaky', 'solid'] as const).flatMap(l => Object.keys(c.skills).filter(k => c.skills[k] === l)));
  const sorted: Skills = Object.fromEntries([...new Set([...order, ...Object.keys(c.skills)])].filter(k => k in c.skills).map(k => [k, c.skills[k]]));
  return (
    <>
      <header className="mb-7 sm:mb-10">
        <div className="flex items-start justify-between gap-4">
          <h1 className="font-medium tracking-tight text-[clamp(26px,4.6vw,44px)] leading-[1.12]">{goal.title}</h1>
          <div className="flex shrink-0 items-center gap-2">
            <CallTwig c={c} next={c.syllabus[next]?.title} />
            <TimelineDialog c={c} goal={goal} plan={plan} doneKeys={new Set(c.syllabus.filter(s => isDone(s.id)).map(s => s.id))} />
            <DropdownMenu open={menu} onOpenChange={setMenu}>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Course options"><MoreVertical className="size-5" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <ChangeGoal onClose={shut} c={c} can={goal.can} done={c.syllabus.filter(s => isDone(s.id))}><DropdownMenuItem onSelect={e => e.preventDefault()} className="min-h-10"><PencilLine />Change the goal</DropdownMenuItem></ChangeGoal>
                <DropdownMenuSeparator />
                <Confirm onClose={shut} title="Delete this course?" text={`${c.upload_id ? 'The file, the course' : 'The course'}, its lessons and its reviews will be deleted. This cannot be undone.`} yes="Delete it" onYes={async () => { await deleteCourse(c); router.push('/home'); }}><DropdownMenuItem variant="destructive" onSelect={e => e.preventDefault()} className="min-h-10"><Trash2 />Delete course</DropdownMenuItem></Confirm>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <p className="mt-3 flex max-w-3xl gap-3 leading-7 sm:mt-4 sm:text-lg"><Flag className="mt-1 size-5 shrink-0 text-gold" />{goal.can}</p>
        <p className="mt-2 flex max-w-3xl gap-3 leading-7 text-muted-foreground max-sm:hidden"><Wrench className="mt-1 size-5 shrink-0" />{goal.project}</p>
        <div className="mt-5 flex max-w-xl items-center gap-4 sm:mt-6"><Meter value={done} max={c.syllabus.length} on="bg-mint" className="flex-1" /><span className="font-mono text-sm text-muted-foreground">{done}/{c.syllabus.length}</span></div>
      </header>

      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section>
          <h2 className="sr-only">Lessons</h2>
          <ol className="relative">
            {plan.map((s, i) => {
              const fin = isDone(c.syllabus[i].id), now = i === next, last = i === plan.length - 1, needs = (s.needs ?? []).map(n => c.syllabus.findIndex(x => x.id === n)).filter(n => n >= 0 && n < i && !isDone(c.syllabus[n].id));
              return (
                <Fragment key={c.syllabus[i].id}>
                {s.milestone && c.syllabus[i].milestone !== c.syllabus[i - 1]?.milestone && <li className={cn('pb-2 text-sm font-medium text-muted-foreground', i > 0 && 'pt-6')}>{s.milestone}</li>}
                <li className="relative flex gap-4 pb-4 sm:gap-6">
                  {!last && <span aria-hidden="true" className={cn('absolute top-12 bottom-0 left-[21px] w-0.5', fin ? 'bg-mint' : 'bg-[repeating-linear-gradient(var(--input)_0_3px,transparent_3px_8px)]')} />}
                  <span aria-hidden="true" className={cn('relative rounded-full mt-3 grid size-11 shrink-0 place-items-center font-medium tracking-tight text-lg', fin ? 'bg-mint text-primary-foreground' : now ? 'bg-gold text-foreground' : 'bg-secondary text-muted-foreground')}>{fin ? <Check className="size-5" /> : last ? <Hammer className="size-5" /> : i + 1}</span>
                  <div className={cn('rounded-[20px] group relative min-w-0 flex-1 border p-4 transition-colors sm:p-5', now ? 'border-transparent bg-muted' : 'border-transparent hover:border-border hover:bg-card')}>
                    <div className="flex items-start gap-2">
                      <h3 className="min-w-0 flex-1 pt-1 text-lg leading-7 font-medium"><Link href={open(i)} className="after:absolute after:inset-0">{s.title}</Link></h3>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Options for ${s.title}`}><MoreVertical /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem disabled={!i} onSelect={() => swap(i, i - 1)} className="min-h-10"><ArrowUp />Move up</DropdownMenuItem>
                          <DropdownMenuItem disabled={last} onSelect={() => swap(i, i + 1)} className="min-h-10"><ArrowDown />Move down</DropdownMenuItem>
                          {!fin && plan.length > 1 && <DropdownMenuItem onSelect={() => skip(i)} className="min-h-10"><SkipForward />Skip this lesson</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    {!fin && <p className="mt-1 text-[15px] leading-6 text-muted-foreground">{s.topics.join(', ')}</p>}
                    {!fin && !!s.depth?.length && (
                      <details open={now} className="relative z-10 mt-2 w-fit text-[15px] leading-6"><summary className="cursor-pointer text-lav">What it goes into</summary>
                        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-foreground/80">{s.depth.map(x => <li key={x}>{x}</li>)}</ul>
                      </details>
                    )}
                    {!fin && s.makes && <p className={cn('mt-2 text-[15px] leading-6', !now && 'text-foreground/80')}>You make: {s.makes}</p>}
                    <p className={cn('flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground', fin ? 'mt-0.5' : 'mt-3')}>
                      {!fin && <span className="flex items-center gap-1.5"><Clock className="size-4" />{s.minutes || 20} min</span>}
                      {fin ? <span className="text-mint">Finished</span> : written(c.syllabus[i].id) && !now ? <span>Ready</span> : null}
                      {!now && needs.length > 0 && <span className="flex items-center gap-1.5"><Layers className="size-4" />Builds on {needs.map(n => n + 1).join(', ')}</span>}
                    </p>
                    {now && <Button asChild variant="gold" className="relative z-10 mt-5"><Link href={open(i)}>{done ? 'Continue' : 'Start'}<ArrowRight /></Link></Button>}
                  </div>
                </li>
                </Fragment>
              );
            })}
          </ol>
          <Add id={c.id} />
        </section>
        <aside className="grid content-start gap-10">
          <section><h2 className="mb-1 font-medium tracking-tight text-xl">Your map</h2><p className="mb-4 text-sm leading-6 text-muted-foreground">Quizzes update this. You can too.</p><SkillMap stack skills={sorted} onChange={(k, v) => edit.mutate({ skills: { ...c.skills, [k]: v } })} /></section>
          {!!goal.skipped?.length && <section><h2 className="mb-4 font-medium tracking-tight text-xl">Left out on purpose</h2><ul className="grid gap-4">{goal.skipped.map((s, i) => <li key={i} className="flex gap-3 leading-6"><MinusCircle className="mt-1 size-4 shrink-0 text-muted-foreground" /><span>{s.topic}<span className="block text-sm text-muted-foreground">{s.why}</span></span></li>)}</ul></section>}
          {c.upload_id && <p className="flex items-center gap-2 text-sm text-muted-foreground"><FileText className="size-4" />Taught from your file</p>}
        </aside>
      </div>
    </>
  );
}

function Add({ id }: { id: string }) {
  const [text, setText] = useState(''), add = useMutation({ mutationFn: () => addLesson(id, text.trim()), onSuccess: () => { setText(''); toast.success('Added before your project.'); } });
  return (
    <form className="mt-2 flex items-center gap-4 sm:gap-6" onSubmit={e => { e.preventDefault(); if (text.trim()) add.mutate(); }}>
      <span aria-hidden="true" className="rounded-lg grid size-11 shrink-0 place-items-center border border-dashed border-input text-muted-foreground"><Plus className="size-5" /></span>
      <input aria-label="Add a lesson on" value={text} onChange={e => setText(e.target.value)} maxLength={120} placeholder="Add a lesson on…" className={cn(field, 'h-11')} />
      <Button type="submit" variant="secondary" disabled={!text.trim()} busy={add.isPending}>Add</Button>
    </form>
  );
}

function TimelineDialog({ c, goal, plan, doneKeys }: { c: CourseRow; goal: CourseRow['goal']; plan: CourseRow['syllabus']; doneKeys: Set<string> }) {
  const [open, setOpen] = useState(false);
  const doneCount = doneKeys.size;
  const solidCount = Object.values(c.skills).filter(v => v === 'solid').length;
  const totalSkills = Object.keys(c.skills).length;
  const shareText = [
    `# ${goal.title}`,
    `Goal: ${goal.can}`,
    `Project: ${goal.project}`,
    `Progress: ${doneCount}/${plan.length} lessons · ${solidCount}/${totalSkills} ideas solid`,
    '',
    ...plan.map((s, i) => `${doneKeys.has(c.syllabus[i].id) ? '[x]' : '[ ]'} ${i + 1}. ${s.title}${s.makes ? ` — ${s.makes}` : ''}`),
  ].join('\n');
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareText); toast.success('Project timeline copied.'); } catch { toast.error('Could not copy to clipboard.'); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="secondary" size="sm" aria-label="Timeline"><Share2 className="size-4" /><span className="max-sm:hidden">Timeline</span></Button></DialogTrigger>
      <DialogContent className="max-h-[85dvh] max-w-lg gap-4 overflow-y-auto p-6">
        <DialogTitle className="text-2xl font-medium">Project timeline</DialogTitle>
        <DialogDescription className="text-base">{goal.project}</DialogDescription>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-[#e1f5ee] px-3 py-1 font-medium text-[#0f6e56]">{doneCount}/{plan.length} lessons done</span>
          <span className="rounded-full bg-muted px-3 py-1 font-medium text-foreground">{solidCount}/{totalSkills} ideas solid</span>
        </div>
        <ol className="grid gap-3 border-y py-4">
          {plan.map((s, i) => {
            const fin = doneKeys.has(c.syllabus[i].id);
            return (
              <li key={c.syllabus[i].id} className="flex gap-3">
                <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium', fin ? 'bg-mint text-white' : 'bg-muted text-muted-foreground')}>{fin ? <Check className="size-3.5" /> : i + 1}</span>
                <div className="min-w-0">
                  <p className={cn('font-medium', !fin && 'text-muted-foreground')}>{s.title}</p>
                  {s.makes && <p className="text-sm text-muted-foreground">{s.makes}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        <Button onClick={() => void copy()} className="justify-self-start"><Copy />Copy shareable timeline</Button>
      </DialogContent>
    </Dialog>
  );
}

function ChangeGoal({ c, can, done, onClose, children }: { onClose: () => void; c: CourseRow; can: string; done: CourseRow['syllabus']; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(can), edit = useEditCourse(c.id);
  const plan = useMutation({
    mutationFn: async () => { const goal = { ...c.goal, can: text.trim() }, rest = await api('syllabus', { goal, skills: c.skills, upload_id: c.upload_id, done: done.map(({ id, title }) => ({ id, title })) }); await edit.mutateAsync({ goal, syllabus: [...done, ...rest] }); },
    onSuccess: () => { setOpen(false); onClose(); toast.success('Your lessons are planned again.'); },
  });
  return (
    <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) onClose(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-lg gap-4 p-7">
        <DialogTitle className="text-2xl font-medium">Change the goal</DialogTitle>
        <DialogDescription className="text-base">Finished lessons stay. The rest is planned again.</DialogDescription>
        <textarea aria-label="Goal" value={text} onChange={e => setText(e.target.value)} maxLength={1000} rows={4} className={cn(field, 'py-3 leading-7')} />
        <Button className="justify-self-start" busy={plan.isPending} disabled={!text.trim()} onClick={() => plan.mutate()}>{plan.isPending ? 'Planning' : 'Plan again'}</Button>
      </DialogContent>
    </Dialog>
  );
}
