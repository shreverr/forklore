'use client';
import { useSelector } from '@tanstack/react-store';
import { ArrowRight, Brain, CalendarClock, CirclePlay, FileText, Flame, Hammer, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { day, Failed } from '@/components/app/bits';
import { Composer } from '@/components/app/composer';
import { Meter } from '@/components/art/meter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCourses, useDue, useNextReview, useProgress } from '@/lib/data';
import { streakInfo } from '@/lib/logic';
import { useUser } from '@/lib/session';
import { draft } from '@/lib/stores';
import { useL, useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';

export default function HomePage() {
  const user = useUser(), courses = useCourses(), progress = useProgress(), due = useDue().data ?? [], upcoming = useNextReview().data, lang = useLang(), setup = useSelector(draft);
  const list = useL((courses.data ?? []).map(c => ({ title: c.title, plan: c.syllabus.map(s => s.title) })));
  if (user === undefined || (user && (courses.isPending || progress.isPending) && !courses.isError)) return <div aria-busy="true" className="grid gap-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-44" /><Skeleton className="h-44" /></div>;
  if (courses.isError) return <Failed message={courses.error.message} retry={() => { void courses.refetch(); }} />;

  const finished = new Set((progress.data ?? []).filter(p => p.quiz).map(p => p.course_id + p.key));
  const written = new Set((progress.data ?? []).map(p => p.course_id + p.key));
  const rows = (courses.data ?? []).map((c, i) => { const next = c.syllabus.findIndex(s => !finished.has(c.id + s.id)); return { ...c, name: list[i].title, plan: list[i].plan, next, done: c.syllabus.filter(s => finished.has(c.id + s.id)).length }; });
  const now = rows.find(r => r.next >= 0 && r.done) ?? rows.find(r => r.next >= 0);
  const totalDone = rows.reduce((n, r) => n + r.done, 0);
  const solidSkills = rows.reduce((n, r) => n + Object.values(r.skills).filter(s => s === 'solid').length, 0);
  const streak = streakInfo([
    ...(progress.data ?? []).flatMap(p => [p.lastAt, p.created_at].filter((x): x is string => !!x)),
    ...(courses.data ?? []).map(c => c.created_at),
  ]);
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const resume = setup && (
    <Link href="/new" className="rounded-lg flex items-center gap-4 border border-dashed border-input p-4 transition-colors hover:border-lav hover:bg-accent/40">
      <Hammer className="size-5 shrink-0 text-lav" /><span className="min-w-0 flex-1"><span className="block text-sm text-muted-foreground">Carry on setting up</span><span className="block truncate">{setup.goal || setup.upload?.name}</span></span><ArrowRight className="size-5 shrink-0" />
    </Link>
  );
  if (!rows.length) return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-medium tracking-tight text-[clamp(32px,5vw,48px)] leading-[1.1]">What do you want to be able to do?</h1>
      <p className="mt-4 mb-8 text-lg text-muted-foreground">Forklore checks what you know, then teaches only the gap.</p>
      {resume && <div className="mb-5">{resume}</div>}
      <Composer examples />
      <Link href="/demo" className="mt-8 inline-flex items-center gap-2 text-lav underline-offset-4 hover:underline"><CirclePlay className="size-4" />See a finished lesson first</Link>
    </div>
  );
  return (
    <div className="grid gap-12">
      <section>
        <h1 className="mb-6 font-medium tracking-tight text-4xl">Pick up where you left off</h1>
        <div className={cn('grid gap-4', !!due.length && 'md:grid-cols-[1.7fr_1fr]')}>
          {now ? (
            <div className="relative flex flex-col rounded-[20px] bg-muted p-6 sm:p-7">
              <p className="text-sm text-foreground/75">{now.name}</p>
              <h2 className="mt-2 mb-6 text-2xl leading-8 font-medium">{now.plan[now.next]}</h2>
              <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-4">
                <Button asChild variant="gold"><Link href={`/lesson/${now.id}/${encodeURIComponent(now.syllabus[now.next].id)}`}>{now.done ? 'Next lesson' : 'Start lesson 1'}<ArrowRight /></Link></Button>
                <span className="font-mono text-sm text-foreground/75">{now.syllabus[now.next].minutes || 20} min</span>
                {written.has(now.id + now.syllabus[now.next].id) && <span className="inline-flex items-center gap-1 rounded-full bg-[#e1f5ee] px-2.5 py-0.5 text-xs font-medium text-[#0f6e56]"><Sparkles className="size-3" />Ready to open</span>}
              </div>
            </div>
          ) : <div className="rounded-[20px] flex items-center gap-4 border bg-card p-6"><Trophy className="size-7 text-gold" /><p>Every lesson is finished. Set a new goal below.</p></div>}
          {!!due.length && <div className="rounded-[20px] flex flex-col border bg-card p-6 sm:p-7">
            <Brain className="size-6 text-gold" /><p className="mt-4 font-medium tracking-tight text-4xl">{due.length}</p><p className="mt-1 mb-6 text-muted-foreground">{due.length === 1 ? 'idea is due for review' : 'ideas are due for review'}</p>
            <Button asChild className="mt-auto self-start"><Link href="/review">Review now</Link></Button>
          </div>}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border bg-card px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="inline-flex items-center gap-2 font-medium"><Flame className={cn('size-4', streak.days ? 'text-coral' : 'text-muted-foreground')} />{streak.days} {streak.days === 1 ? 'day' : 'days'} streak <span className="font-normal text-muted-foreground">(1 rest day allowed)</span></span>
            <span className="text-muted-foreground"><strong className="font-medium text-foreground">{totalDone}</strong> {totalDone === 1 ? 'lesson' : 'lessons'} finished</span>
            <span className="text-muted-foreground"><strong className="font-medium text-foreground">{solidSkills}</strong> {solidSkills === 1 ? 'idea' : 'ideas'} solid</span>
          </div>
          <div aria-label="Last 7 days activity" className="flex items-center gap-1.5">
            {streak.week.map((on, i) => {
              const d = new Date(); d.setDate(d.getDate() - (6 - i));
              const label = dayLabels[(d.getDay() + 6) % 7];
              return <span key={i} title={on ? 'Active' : 'Rest day'} className={cn('grid size-7 place-items-center rounded-full font-mono text-[11px]', on ? 'bg-mint text-white' : 'bg-muted text-muted-foreground')}>{label}</span>;
            })}
          </div>
        </div>
        {!due.length && upcoming && <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="size-4 shrink-0 text-lav" />Nothing to review today. Next: {day(upcoming, lang)}.</p>}
        {resume && <div className="mt-4">{resume}</div>}
      </section>
      <section>
        <h2 className="mb-5 font-medium tracking-tight text-2xl">Courses</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {rows.map(c => (
            <li key={c.id}><Link href={`/course/${c.id}`} className="rounded-[20px] flex h-full flex-col border bg-card p-5 transition-colors hover:border-lav hover:bg-accent/40">
              <span className="flex items-start gap-3 text-lg leading-7">{c.upload_id && <FileText className="mt-1 size-5 shrink-0 text-lav" />}{c.name}</span>
              <span className="mt-auto pt-6"><Meter value={c.done} max={c.syllabus.length} on="bg-mint" /><span className="mt-2.5 block text-sm text-muted-foreground">{c.done} of {c.syllabus.length} lessons</span></span>
            </Link></li>
          ))}
        </ul>
      </section>
      <section><h2 className="mb-5 font-medium tracking-tight text-2xl">Start something new</h2><Composer /></section>
    </div>
  );
}
