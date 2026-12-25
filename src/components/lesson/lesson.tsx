'use client';
import { useSelector } from '@tanstack/react-store';
import { ArrowLeft, ArrowRight, Check, ChevronDown, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Failed, LangSelect, SignedOut, Tip, Waiting } from '@/components/app/bits';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DocLesson } from '@/components/document/lesson';
import { useCourse, useLesson } from '@/lib/data';
import { isDoc } from '@/lib/interactive';
import { useUser } from '@/lib/session';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { MapButton, Panel, Peek, SelectToExplain } from './forks';
import { STEPS } from './steps';
import { closeLesson, done, flush, goStep, leaveQuiz, lesson, onBack, openLesson, stepsOf, useLessonState, type OldRow, type OpenCourse, type StepId } from './store';

export function LessonRoute({ course, lessonKey }: { course: string; lessonKey: string }) {
  const user = useUser(), c = useCourse(course), l = useLesson(course, lessonKey), out = <Button asChild variant="outline"><Link href={`/course/${course}`}>Back to the course</Link></Button>;
  if (user === undefined) return null;
  if (!user) return <SignedOut what="Continue to open this lesson" />;
  if (c.data === null) return <Failed message="This course was deleted, or it belongs to another account."><Button asChild><Link href="/home">Go home</Link></Button></Failed>;
  if (c.isError || (l.isError && !l.isFetching)) return <Failed message={(c.error ?? l.error)!.message} retry={() => { void c.refetch(); void l.refetch(); }}>{out}</Failed>;
  if (!c.data || !l.data) return <Writing out={out} />;
  const { data, ...row } = l.data;
  return isDoc(data) ? <DocLesson key={row.id} course={c.data} row={{ ...row, data }} /> : <LessonView key={row.id} course={c.data} row={{ ...row, data }} />;
}
/** A saved lesson opens in a moment, so the long message waits before it appears. */
function Writing({ out }: { out: React.ReactNode }) {
  const [long, setLong] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLong(true), 900); return () => clearTimeout(t); }, []);
  return long ? <div className="px-5 pt-10"><Waiting title="Writing your lesson"><p>Claude checks the facts and writes the text, and Sarvam solves the questions to check their answers. Usually about two minutes. The parts you play with arrive while you read.</p><p className="mt-3">You can leave. It will be waiting in your course.</p></Waiting><div className="text-center">{out}</div></div> : null;
}

export function LessonView({ course, row, demo }: { course: OpenCourse; row: OldRow; demo?: boolean }) {
  const open = useSelector(lesson, s => s?.id === row.id);
  useEffect(() => {
    openLesson(course, row, demo); addEventListener('pagehide', flush); addEventListener('popstate', onBack);
    return () => { removeEventListener('pagehide', flush); removeEventListener('popstate', onBack); closeLesson(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a lesson opens once; later saves must not reopen it
  }, [row.id]);
  return open ? <Frame /> : null;
}

/** Eight steps are easier to hold as three jobs. */
const JOBS: { name: string; steps: StepId[] }[] = [{ name: 'Learn', steps: ['guess', 'watch', 'read'] }, { name: 'Use', steps: ['explore', 'practise', 'explain'] }, { name: 'Check', steps: ['quiz', 'finish'] }];

function Frame() {
  const { step, S, course, data, quizzing, view, peek, demo } = useLessonState(s => s), steps = stepsOf(data), at = steps.indexOf(step), title = useL(data.title), next = steps[at + 1], prev = steps[at - 1], n = course.syllabus.findIndex(x => x.id === lesson.get()!.key);
  const [seen, setSeen] = useState<StepId[]>([]);   // steps stay mounted once opened, so answers and the video position survive
  if (!seen.includes(step)) setSeen([...seen, step]);
  const go = (to: StepId) => { if (step === 'read' || step === 'guess' && S.guess != null) done(step); goStep(to); }, ready = !!S.done?.[step] || step === 'read', after = course.syllabus[n + 1], { icon: Now } = STEPS[step];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="flex h-16 items-center gap-1 px-2 sm:gap-3 sm:px-4">
          {quizzing ? <Tip label="Leave the quiz"><Button variant="ghost" size="icon" aria-label="Leave the quiz" onClick={leaveQuiz}><X className="size-5" /></Button></Tip> : <Tip label={demo ? 'Close' : 'Back to the course'}><Button asChild variant="ghost" size="icon"><Link href={demo ? '/' : `/course/${course.id}`} aria-label={demo ? 'Close' : 'Back to the course'}><X className="size-5" /></Link></Button></Tip>}
          {!quizzing && (
            <DropdownMenu>
              <DropdownMenuTrigger className="min-w-0 flex-1 py-1 text-left lg:hidden" aria-label={`${STEPS[step].name}, step ${at + 1} of ${steps.length}. Choose a step`}><span className="block truncate text-[15px] leading-5 font-medium">{title}</span><span className="flex items-center gap-1.5 text-xs leading-5 text-muted-foreground"><Now className="size-3.5 text-gold" />{STEPS[step].name}, {at + 1} of {steps.length}<ChevronDown className="size-3.5" /></span></DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60">{steps.map(s => { const { name, icon: Icon } = STEPS[s]; return <DropdownMenuItem key={s} onSelect={() => go(s)} aria-current={s === step ? 'step' : undefined} className={cn('min-h-11 gap-3 text-[15px]', s === step && 'bg-accent')}><Icon className={cn('size-[18px]', s === step && 'text-gold')} /><span className="flex-1">{name}</span>{S.done?.[s] && <Check aria-label="Done" className="text-mint" />}</DropdownMenuItem>; })}</DropdownMenuContent>
            </DropdownMenu>
          )}
          <div className={cn('min-w-0 flex-1', !quizzing && 'max-lg:hidden')}><p className="truncate text-[15px] leading-5 font-medium">{title}</p><p className="truncate text-xs leading-5 text-muted-foreground">{demo ? 'A finished lesson, open to try' : `Lesson ${n + 1} of ${course.syllabus.length}`}</p></div>
          {!quizzing && <MapButton />}<LangSelect compact />
        </div>
        {!quizzing && <div aria-hidden="true" className="flex gap-1 px-4 pb-2.5 lg:hidden">{steps.map(s => <span key={s} className={cn('h-1 flex-1', s === step ? 'bg-lav' : S.done?.[s] ? 'bg-mint' : 'bg-input/60')} />)}</div>}
      </header>
      <div className={cn('transition-[padding] duration-200', view && 'lg:pr-[420px]')}>
        <div className="mx-auto flex max-w-6xl">
          {!quizzing && (
            <nav aria-label="Lesson steps" className={cn('sticky top-16 hidden h-[calc(100dvh-64px)] shrink-0 overflow-y-auto py-8 pl-6 lg:block', view ? 'w-20' : 'w-52')}>
              {JOBS.map(job => (
                <div key={job.name} className="mb-5"><h2 className={cn('mb-1 px-3 text-xs text-muted-foreground', view && 'sr-only')}>{job.name}</h2>
                  <ol className="grid gap-0.5">{job.steps.filter(s => steps.includes(s)).map(s => { const { name, icon: Icon } = STEPS[s], fin = !!S.done?.[s], me = s === step; return (
                    <li key={s}><button type="button" onClick={() => go(s)} aria-current={me ? 'step' : undefined} aria-label={view ? name : undefined} className={cn('flex h-11 w-full items-center gap-3 border-l-2 px-3 text-left transition-colors', me ? 'border-gold bg-accent font-medium' : 'border-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground')}><Icon className={cn('size-[18px] shrink-0', me && 'text-gold')} />{!view && <span className="flex-1">{name}</span>}{fin && (view ? <span className="sr-only"> done</span> : <Check aria-label="done" className="size-4 shrink-0 text-mint" />)}</button></li>
                  ); })}</ol></div>
              ))}
            </nav>
          )}
          <main id="main" className={cn('min-w-0 flex-1 px-5 pt-8 pb-32 sm:px-10 lg:pt-10', step === 'watch' && 'max-sm:pt-0', quizzing && 'max-lg:pb-0', view && 'max-lg:pb-[66dvh]')}>
            {seen.map(s => { const { Body } = STEPS[s]; return <div key={s} hidden={s !== step} className={cn('mx-auto', s === 'watch' ? 'max-w-4xl' : 'max-w-[680px]')}><Body /></div>; })}
          </main>
        </div>
      </div>
      {/* The way on is always the gold button at the bottom right. The way back is always on the left. */}
      {!quizzing && (
        <div className={cn('tray fixed inset-x-0 bottom-0 z-30 border-t bg-background pt-3', view && 'max-lg:hidden lg:right-[420px]')}>
          <div className="mx-auto flex max-w-6xl"><span className={cn('hidden shrink-0 lg:block', view ? 'w-20' : 'w-52')} /><div className="min-w-0 flex-1 px-5 sm:px-10"><div className={cn('mx-auto flex items-center justify-between gap-3', step === 'watch' ? 'max-w-4xl' : 'max-w-[680px]')}>
            {prev ? <Button variant="ghost" className="-ml-3 px-3" onClick={() => go(prev)}><ArrowLeft />{STEPS[prev].name}</Button> : <span />}
            {step === 'finish'
              ? !S.quiz ? <Button variant="gold" onClick={() => go('quiz')}>Go to the quiz<ArrowRight /></Button>
                : <Button asChild variant="gold" className="min-w-0 shrink"><Link href={demo ? '/home' : after ? `/lesson/${course.id}/${encodeURIComponent(after.id)}` : `/course/${course.id}`}><span className="truncate">{demo ? 'Start with your own goal' : after ? 'Next lesson' : 'See the course'}</span><ArrowRight /></Link></Button>
              : next && (step !== 'quiz' || S.quiz) && <Button variant={!ready ? 'outline' : view || peek ? 'default' : 'gold'} onClick={() => go(next)}>{ready ? `Next: ${STEPS[next].name}` : `Skip to ${STEPS[next].name.toLowerCase()}`}<ArrowRight /></Button>}
          </div></div></div>
        </div>
      )}
      <Panel /><Peek /><SelectToExplain />
    </div>
  );
}
