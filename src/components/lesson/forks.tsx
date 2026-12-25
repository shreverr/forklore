'use client';
// Forks: a short answer first, then one panel however deep, and always one button back to the same line.
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowLeft, Bookmark, BookmarkCheck, BookPlus, ChevronRight, CircleCheck, CircleDashed, CornerUpLeft, GitFork, Loader2, MapIcon, SendHorizontal, Sparkles, X, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { field, Listen, Options, Tip } from '@/components/app/bits';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { api, stream } from '@/lib/api';
import { addLesson, usePages } from '@/lib/data';
import { unmark } from '@/lib/logic';
import { ensureUser, useUser } from '@/lib/session';
import type { ForkNote } from '@/lib/types';
import { useL, useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { Marked } from './line';
import { closePeek, explain, forkName, forkOf, home, jump, known, lesson, liveId, note, openFork, openMap, openPage, openPath, spot, useLessonState, type Spot } from './store';

const Live = ({ who }: { who: string }) => <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Sparkles className="size-3.5" />Live from {who}. Not checked.</p>;
const contextOf = (p: Pick<Spot, 'text' | 'passage'>) => { const s = lesson.get()!; return { goal: s.course.goal.can, lesson: s.data.title, text: p.text.slice(0, 300), passage: p.passage.slice(0, 900) }; };

/* ---------- The short answer ---------- */
export function Peek() {
  const p = useLessonState(s => s.peek), anchor = useRef<{ getBoundingClientRect: () => DOMRect }>({ getBoundingClientRect: () => new DOMRect() });
  if (p) anchor.current = { getBoundingClientRect: () => (p.el.isConnected && p.id ? p.el.getBoundingClientRect() : p.rect) };
  return (
    <Popover open={!!p} onOpenChange={o => { if (!o) closePeek(); }}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent align="start" sideOffset={10} collisionPadding={16} className="w-[min(360px,calc(100vw-32px))] rounded-md border-input p-5 shadow-xl">{p && <PeekBody key={p.text + p.line} p={p} />}</PopoverContent>
    </Popover>
  );
}
function PeekBody({ p }: { p: Spot }) {
  const ready = useLessonState(s => p.id ?? known(s, p.text)), id = ready ?? liveId(p.text), prepared = useLessonState(s => (ready ? forkOf(s, ready) : undefined)), saved = useLessonState(s => s.S.forks?.[id]?.status === 'saved');
  const shown = useL(prepared && { title: prepared.title, peek: prepared.peek }), user = useUser(), lang = useLang(), [part, setPart] = useState('');
  const live = useQuery({ queryKey: ['peek', lang, p.text, p.passage], enabled: !prepared && !!user, staleTime: Infinity, retry: false, queryFn: () => stream('peek', { ...contextOf(p), lang }, setPart) });
  const deeper = useMutation({
    mutationFn: async () => { const s = lesson.get()!, parent = p.inPanel ? s.trail.at(-1) ?? null : null, f = await api('fork', contextOf(p)); return { f, parent, row: s.id }; },
    onSuccess: ({ f, parent, row }) => { const s = lesson.get(); if (s?.id !== row) return; note(id, { parent, live: f, text: p.text }); if (s.peek === p) openFork(id, p); else toast(`Your fork on “${f.title}” is ready.`, { action: { label: 'Open', onClick: () => openPath(id) } }); },
  });
  return (
    <div className="grid gap-4">
      <Button variant="ghost" size="icon-sm" aria-label="Close" className="absolute top-3 right-3" onClick={closePeek}><X /></Button>
      <h2 className="flex items-start gap-2.5 pr-9 text-lg leading-6 font-medium"><GitFork className="mt-0.5 size-4 shrink-0 text-gold" />{shown?.title ?? (p.text.length > 60 ? `${p.text.slice(0, 57)}…` : p.text)}</h2>
      {shown ? <p className="leading-7">{shown.peek}</p>
        : !user ? <div className="grid gap-3"><p className="leading-7">This one is not prepared. Sarvam can answer it live.</p><Button size="sm" variant="secondary" className="justify-self-start" onClick={() => void ensureUser()}>Continue to ask</Button></div>
        : <><p aria-live="polite" className="leading-7">{live.error ? live.error.message : live.data ?? (part || <span className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Thinking</span>)}</p><Live who="Sarvam" /></>}
      <div className="flex flex-wrap items-center gap-2">
        {(prepared || user) && <Button size="sm" variant="gold" busy={deeper.isPending} onClick={() => (prepared ? openFork(id, p) : deeper.mutate())}>{!deeper.isPending && <ArrowDownRight />}{deeper.isPending ? 'Writing' : 'Go deeper'}</Button>}
        <Button size="sm" variant="ghost" disabled={saved} onClick={() => note(id, { status: 'saved', text: p.text.slice(0, 80), parent: p.inPanel ? lesson.get()!.trail.at(-1) ?? null : null })}>{saved ? <BookmarkCheck /> : <Bookmark />}{saved ? 'Saved' : 'Save for later'}</Button>
      </div>
    </div>
  );
}

/* ---------- Explain any selected words ---------- */
export function SelectToExplain() {
  const [p, setP] = useState<Spot | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const look = () => { clearTimeout(t); t = setTimeout(() => {
      const s = getSelection(), text = s?.toString().trim().replace(/\s+/g, ' ') ?? '', el = s?.anchorNode?.parentElement;
      if (!s || s.isCollapsed || text.length < 2 || text.length > 200 || !el?.closest('[data-line],[data-panel]') || el.closest('textarea,input') || lesson.get()?.quizzing) return setP(null);
      setP(spot(el, text, { rect: s.getRangeAt(0).getBoundingClientRect() }));
    }, 220); };
    const hide = () => setP(null);
    document.addEventListener('selectionchange', look); addEventListener('scroll', hide, true);
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', look); removeEventListener('scroll', hide, true); };
  }, []);
  if (!p) return null;
  return <Button variant="gold" size="sm" className="fixed z-50" style={{ left: Math.max(12, Math.min(p.rect.left, innerWidth - 130)), top: Math.min(p.rect.bottom + 10, innerHeight - 60) }} onPointerDown={e => e.preventDefault()} onClick={() => { explain(p); setP(null); }}><GitFork />Explain</Button>;
}

/* ---------- The one panel ---------- */
export function Panel() {
  const view = useLessonState(s => s.view), trail = useLessonState(s => s.trail), at = useLessonState(s => (s.view?.kind === 'fork' ? s.trail.at(-1) : s.view?.kind === 'page' ? `page${s.view.page}` : s.view?.kind)), box = useRef<HTMLElement>(null);
  useEffect(() => { if (at) { box.current?.querySelector<HTMLElement>('[data-body]')?.scrollTo(0, 0); box.current?.focus({ preventScroll: true }); } }, [at]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !lesson.get()?.peek && lesson.get()?.view && !document.querySelector('[role=dialog]')) home(); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, []);
  return (
    <AnimatePresence>{view && (
      <motion.aside ref={box} tabIndex={-1} data-panel="" aria-label={view.kind === 'map' ? 'Fork map' : view.kind === 'page' ? 'Your paper' : 'Fork'}
        initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }}
        className="fixed z-40 flex flex-col border-input bg-popover outline-none max-lg:inset-x-0 max-lg:bottom-0 max-lg:h-[62dvh] max-lg:border-t-2 lg:top-16 lg:right-0 lg:bottom-0 lg:w-[420px] lg:border-l">
        {view.kind === 'fork' ? <ForkView key={at} trail={trail} /> : view.kind === 'map' ? <MapView /> : <PageView page={view.page} quote={view.quote} />}
      </motion.aside>
    )}</AnimatePresence>
  );
}
const Frame = ({ head, act, foot, children }: { head: React.ReactNode; act?: React.ReactNode; foot?: React.ReactNode; children: React.ReactNode }) => (
  <>
    <div className="flex min-h-14 items-center gap-2 border-b pr-2 pl-5">{head}<span className="ml-auto flex shrink-0">{act}<Tip label="Back to the lesson" keys="Esc"><Button variant="ghost" size="icon" aria-label="Back to the lesson" onClick={home}><X className="size-5" /></Button></Tip></span></div>
    <div data-body="" className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto overscroll-contain px-5 py-6">{children}</div>
    <div className="tray flex items-center gap-2 border-t px-5 pt-3">{foot}</div>
  </>
);
const Back = () => <Button variant="gold" onClick={home}><CornerUpLeft />Back to lesson</Button>;

/** The trail comes in as a prop, so the panel still has it while it slides away. */
function ForkView({ trail }: { trail: string[] }) {
  const id = trail.at(-1)!, raw = useLessonState(s => forkOf(s, id))!, st = useLessonState(s => s.S.forks?.[id]), names = useL(trail.map(t => forkName(lesson.get()!, t))), f = useL(raw);
  const demo = useLessonState(s => s.demo), course = useLessonState(s => s.course), [pick, setPick] = useState<number | null>(null), plain = f.body.map(unmark);
  const add = useMutation({ mutationFn: () => addLesson(course.id, raw.title), onSuccess: () => { note(id, { status: 'lesson' }); toast.success('Added to your course.'); } });
  const answer = (i: number) => { setPick(i); note(id, { status: 'finished', ok: i === raw.right }); };
  return (
    <Frame
      head={<nav aria-label="Where you are" className="flex min-w-0 items-center gap-1 overflow-x-auto py-2 text-sm whitespace-nowrap"><button type="button" onClick={home} className="py-2 text-muted-foreground hover:text-foreground">Lesson</button>{names.map((n, i) => <span key={i} className="flex items-center gap-1"><ChevronRight className="size-3.5 text-muted-foreground" /><button type="button" aria-current={i === names.length - 1 ? 'page' : undefined} onClick={() => jump(i)} className={cn('max-w-36 truncate py-2', i === names.length - 1 ? 'font-medium' : 'text-muted-foreground hover:text-foreground')}>{n}</button></span>)}</nav>}
      act={<Tip label={st?.status === 'saved' ? 'Saved for later' : 'Save for later'}><Button variant="ghost" size="icon" aria-label={st?.status === 'saved' ? 'Saved for later' : 'Save for later'} disabled={st?.status === 'lesson'} aria-pressed={st?.status === 'saved'} onClick={() => note(id, { status: st?.status === 'saved' ? 'opened' : 'saved' })}>{st?.status === 'saved' ? <BookmarkCheck className="size-5 text-gold" /> : <Bookmark className="size-5" />}</Button></Tip>}
      foot={<><Back />{trail.length > 1 && <Button variant="ghost" className="min-w-0 shrink px-3" onClick={() => jump(trail.length - 2)}><ArrowLeft /><span className="truncate">{names.at(-2)}</span></Button>}</>}>
      <div>
        <div className="flex items-start justify-between gap-3"><h2 className="text-2xl leading-8 font-medium">{f.title}</h2><Listen id={`fork-${id}`} texts={plain} /></div>
        {raw === st?.live && <div className="mt-2"><Live who="Claude" /></div>}
        {st?.status === 'finished' && pick == null && <p className="mt-2 flex items-center gap-1.5 text-sm text-mint"><CircleCheck className="size-4" />You finished this one before</p>}
      </div>
      {trail.length >= 3 && <div className="rounded-lg flex items-center gap-3 border border-gold/50 bg-gold/10 p-3.5 text-[15px] leading-6"><MapIcon className="size-5 shrink-0 text-gold" /><span className="flex-1">You are {trail.length} levels deep. It is fine to save this and go back.</span></div>}
      <div className="grid gap-4">{f.body.map((b, i) => <p key={i} className="text-[17px] leading-8"><Marked text={b} /></p>)}</div>
      <section className="border-t pt-6"><h3 className="mb-4 leading-7 font-medium">{f.q}</h3><Options keys={false} options={f.options} value={pick} right={pick == null ? undefined : f.right} onPick={answer} />{pick != null && <p role="status" className="mt-4 leading-7"><b className={pick === f.right ? 'text-mint' : 'text-gold'}>{pick === f.right ? 'Right.' : 'Not quite.'}</b> {f.why}</p>}</section>
      <Ask passage={plain.join(' ')} upload_id={course.upload_id} />
      {!demo && <div className="flex items-center justify-between gap-4 border-t pt-5 text-[15px] leading-6 text-muted-foreground"><span>{st?.status === 'lesson' ? 'This is a lesson in your course now.' : 'Worth more than a detour?'}</span>{st?.status !== 'lesson' && <Button size="sm" variant="secondary" busy={add.isPending} onClick={() => add.mutate()}>{!add.isPending && <BookPlus />}Make it a lesson</Button>}</div>}
    </Frame>
  );
}

function Ask({ passage, upload_id }: { passage: string; upload_id: string | null }) {
  const lang = useLang(), [text, setText] = useState(''), [chat, setChat] = useState<{ q: string; a: string }[]>([]), [busy, setBusy] = useState(false);
  const send = async () => {
    const q = text.trim(); if (!q || busy || !await ensureUser()) return;
    const s = lesson.get()!, put = (a: string) => setChat(c => [...c.slice(0, -1), { q, a }]);
    setText(''); setBusy(true); setChat(c => [...c, { q, a: '' }]);
    try { await stream('ask', { goal: s.course.goal.can, lesson: s.data.title, passage: passage.slice(0, 2500), text: q, lang, upload_id }, put); } catch (e) { put((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="grid gap-4 border-t pt-6">
      {chat.map((c, i) => <div key={i} className="grid gap-2"><p className="justify-self-end bg-accent px-3.5 py-2">{c.q}</p><p aria-live="polite" className="leading-7">{c.a || <Loader2 className="size-4 animate-spin text-muted-foreground" />}</p></div>)}
      {!!chat.length && <Live who="Sarvam" />}
      <form className="relative" onSubmit={e => { e.preventDefault(); void send(); }}><input aria-label="Ask about this" value={text} onChange={e => setText(e.target.value)} placeholder="Still unclear? Ask about it" maxLength={1000} autoComplete="off" className={cn(field, 'h-12 pr-13')} /><Button type="submit" variant="ghost" size="icon" className="absolute top-0.5 right-0.5" disabled={!text.trim() || busy} aria-label="Ask"><SendHorizontal /></Button></form>
    </section>
  );
}

/* ---------- Everything opened or saved ---------- */
const STATUS: Record<ForkNote['status'], { name: string; icon: LucideIcon; ink: string }> = { opened: { name: 'Opened', icon: CircleDashed, ink: 'text-muted-foreground' }, finished: { name: 'Finished', icon: CircleCheck, ink: 'text-mint' }, saved: { name: 'Saved for later', icon: Bookmark, ink: 'text-gold' }, lesson: { name: 'Now a lesson', icon: BookPlus, ink: 'text-lav' } };
function MapView() {
  const all = useLessonState(s => s.S.forks) ?? {}, trail = useLessonState(s => s.trail), ids = Object.keys(all), names = useL(ids.map(i => forkName(lesson.get()!, i)));
  const kids = (p: string | null) => ids.filter(i => (all[i].parent ?? null) === p || (p === null && !!all[i].parent && !all[all[i].parent!]));
  const tree = (p: string | null, depth = 0): React.ReactNode => { const k = depth < 9 ? kids(p) : []; return !!k.length && (
    <ul className={cn('grid gap-1', depth > 0 && 'mt-1 ml-[19px] border-l border-dashed border-input pl-3')}>{k.map(i => { const { name, icon: Icon, ink } = STATUS[all[i].status], can = !!forkOf(lesson.get()!, i); return (
      <li key={i}><button type="button" disabled={!can} onClick={() => openPath(i)} className="flex min-h-12 w-full items-center gap-3 px-2.5 py-2 text-left transition-colors enabled:hover:bg-accent"><Icon className={cn('size-5 shrink-0', ink)} /><span><span className="block leading-6">{names[ids.indexOf(i)]}</span><span className="text-sm text-muted-foreground">{can ? name : 'Saved question. Select the words again to ask.'}</span></span></button>{tree(i, depth + 1)}</li>
    ); })}</ul>
  ); };
  return (
    <Frame head={<h2 className="flex items-center gap-2 font-medium tracking-tight text-lg"><MapIcon className="size-5 text-gold" />Fork map</h2>} foot={<><Back />{!!trail.length && <Button variant="ghost" onClick={() => jump(trail.length - 1)}><ArrowLeft />Last fork</Button>}</>}>
      {tree(null) || <div className="grid justify-items-center gap-3 py-12 text-center text-muted-foreground"><GitFork className="size-8 text-gold" /><p className="max-w-60 leading-7">Nothing here yet. Click a dotted word, or select any words in the lesson.</p></div>}
    </Frame>
  );
}

/* ---------- The paper ---------- */
const strip = (s: string) => s.replace(/<\/(tr|p|li)>/g, '\n').replace(/<\/t[dh]>/g, '  ').replace(/<[^>]+>/g, '');
function PageView({ page, quote }: { page: number; quote?: string }) {
  const upload = useLessonState(s => s.course.upload_id), q = usePages(upload, true), t = strip(q.data?.[page - 1] ?? ''), words = quote?.match(/[\p{L}\p{M}\p{N}]+/gu), hit = words && t.match(new RegExp(words.join('[^\\p{L}\\p{M}\\p{N}]+'), 'iu')), mark = useRef<HTMLElement>(null);
  useEffect(() => { mark.current?.scrollIntoView({ block: 'center' }); }, [page, t]);
  return (
    <Frame head={<h2 className="font-medium tracking-tight text-lg">Page {page}</h2>} foot={<><Back /><span className="ml-auto flex"><Button variant="ghost" size="icon" aria-label="Page before" disabled={page < 2} onClick={() => openPage(page - 1, quote)}><ArrowLeft /></Button><Button variant="ghost" size="icon" aria-label="Page after" disabled={page >= (q.data?.length ?? 0)} onClick={() => openPage(page + 1, quote)}><ArrowLeft className="rotate-180" /></Button></span></>}>
      {q.isPending ? <Loader2 className="size-5 animate-spin" /> : q.error ? <p role="alert">{q.error.message}</p> : <p className="leading-8 whitespace-pre-wrap">{hit ? <>{t.slice(0, hit.index)}<mark ref={mark} className="rounded bg-[#fac775] px-0.5">{hit[0]}</mark>{t.slice(hit.index! + hit[0].length)}</> : t || 'This page could not be read.'}</p>}
    </Frame>
  );
}
export function MapButton() {
  const n = useLessonState(s => Object.keys(s.S.forks ?? {}).length);
  return <Button variant="ghost" className="px-3" onClick={openMap} aria-label={`Fork map, ${n} ${n === 1 ? 'fork' : 'forks'}`}><GitFork className="size-5 text-gold" /><span className="text-sm max-sm:hidden">Forks</span>{n > 0 && <span className="font-mono text-sm">{n}</span>}</Button>;
}
