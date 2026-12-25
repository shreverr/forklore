'use client';
import { Brain, FileText, Home, Plus, UserRound, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Logo } from '@/components/art/twig';
import { useCourses, useDue } from '@/lib/data';
import { useUser } from '@/lib/session';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { hush } from '@/lib/voice';
import { LangSelect } from './bits';

const NAV: { to: string; name: string; icon: LucideIcon }[] = [{ to: '/home', name: 'Home', icon: Home }, { to: '/review', name: 'Review', icon: Brain }, { to: '/account', name: 'Account', icon: UserRound }];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), due = useDue().data?.length ?? 0, courses = useCourses().data ?? [], user = useUser(), titles = useL(courses.map(c => c.title));
  useEffect(() => { hush(); }, [path]);
  const badge = (to: string) => to === '/review' && due > 0 && <span className="ml-auto rounded-full bg-gold px-2 font-mono text-xs font-medium text-foreground">{due}<span className="sr-only"> due</span></span>;
  return (
    <div className="lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card/50 p-4 lg:flex">
        <Link href="/" className="px-2 py-2" aria-label="Forklore front page"><Logo /></Link>
        <nav aria-label="Main" className="mt-7 grid gap-1">
          {NAV.map(({ to, name, icon: Icon }) => <Link key={to} href={to} aria-current={path === to ? 'page' : undefined} className={cn('flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors', path === to ? 'bg-accent font-medium' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground')}><Icon className="size-[18px]" />{name}{badge(to)}</Link>)}
        </nav>
        {!!courses.length && <>
          <div className="mt-8 mb-2 flex items-center justify-between px-3 text-sm text-muted-foreground"><h2>Courses</h2><Link href="/home#goal" aria-label="New course" className="grid size-8 place-items-center hover:bg-accent hover:text-foreground"><Plus className="size-4" /></Link></div>
          <nav aria-label="Courses" className="-mx-1 grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-0.5 overflow-y-auto px-1">
            {courses.map((c, i) => <Link key={c.id} href={`/course/${c.id}`} title={titles[i]} aria-current={path === `/course/${c.id}` ? 'page' : undefined} className={cn('flex h-10 items-center gap-3 rounded-lg px-3 text-sm', path === `/course/${c.id}` ? 'bg-accent' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground')}>{c.upload_id ? <FileText className="size-4 shrink-0" /> : <span aria-hidden="true" className="mx-1 size-2 shrink-0 bg-lav" />}<span className="truncate">{titles[i]}</span></Link>)}
          </nav>
        </>}
        <div className="mt-auto grid gap-3 pt-4"><LangSelect />{user?.is_anonymous && <Link href="/account" className="px-1 text-xs leading-5 text-muted-foreground hover:text-foreground">You are a guest. <span className="text-lav underline underline-offset-4">Add an email</span> to keep your work.</Link>}</div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur-sm lg:hidden"><Link href="/" aria-label="Forklore front page"><Logo /></Link><LangSelect compact /></header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-5 pt-8 pb-32 outline-none sm:px-8 lg:pt-12 lg:pb-20">{children}</main>
      </div>
      <nav aria-label="Main" className="tray fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t bg-background pt-1.5 lg:hidden">
        {NAV.map(({ to, name, icon: Icon }) => <Link key={to} href={to} aria-current={path === to ? 'page' : undefined} className={cn('relative mx-auto grid min-h-12 min-w-20 place-items-center content-center gap-0.5 text-xs', path === to ? 'text-lav' : 'text-muted-foreground')}><Icon className="size-5" />{name}{to === '/review' && due > 0 && <span className="absolute top-0 right-4 rounded-full bg-gold px-1.5 font-mono text-[11px] leading-4 font-medium text-foreground">{due}</span>}</Link>)}
      </nav>
    </div>
  );
}
