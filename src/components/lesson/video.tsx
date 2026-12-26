'use client';
// The video lesson: spoken lines drive a live drawing.
import { createStore, useSelector } from '@tanstack/react-store';
import { ArrowRight, BookOpen, Captions, CaptionsOff, ChevronDown, CircleHelp, GitFork, Maximize, Minimize, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Options, Tip } from '@/components/app/bits';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { Chapter } from '@/lib/schemas';
import { prefs, setPref } from '@/lib/stores';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { clip, hush } from '@/lib/voice';
import { Scene } from './scene';
import { done, goStep, lesson, setPlayer, useLessonState } from './store';

type Clock = { i: number; t: number; total: number; on: boolean; started: boolean; ended: number | null; say: string };

/** Bulbul speaks each line. Without a voice, a line is timed by its length and the captions carry it. */
function makePlayer(chapters: Chapter[]) {
  const lines = chapters.flatMap((c, ch) => c.lines.map((l, b) => ({ say: l.say, ch, b, at: 0, d: l.say.split(/\s+/).length / 2.45 + 0.5 })));
  const store = createStore<Clock>({ i: 0, t: 0, total: 0, on: false, started: false, ended: null, say: '' }), set = (p: Partial<Clock>) => store.setState(s => ({ ...s, ...p }));
  const audio = typeof Audio === 'undefined' ? null : new Audio();
  let run = 0, voiced = false, hold = false, clock = 0, raf = 0;
  const time = () => { let total = 0; for (const l of lines) { l.at = total; total += l.d; } set({ total }); };
  const lastOf = (ch: number) => lines.findLastIndex(l => l.ch === ch), firstOf = (ch: number) => lines.findIndex(l => l.ch === ch);

  /** The video stops at the end, and after a part that has a question. A part can lose its question in checking. */
  const stops = (i: number) => i === lines.length - 1 || (i === lastOf(lines[i].ch) && !!chapters[lines[i].ch].question);

  async function speak(my: number) {
    voiced = false; hold = false; set({ say: '' });
    if (!prefs.get().voice || !audio) return;
    const l = lines[store.get().i]; let here = false; hold = true;
    setTimeout(() => { if (!here && my === run) set({ say: 'Preparing the voice…' }); }, 400);
    try {
      const src = await clip(l.say); here = true; if (my !== run) return;
      set({ say: '' }); audio.src = src; audio.playbackRate = prefs.get().rate;
      audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) { l.d = audio.duration; time(); } };
      audio.onended = () => next(my);
      await audio.play(); if (my !== run) return;
      voiced = true; hold = false;
      const after = lines[store.get().i + 1]; if (after) clip(after.say).catch(() => {});
    } catch (e) { here = true; if (my !== run) return; hold = false; set({ say: `Captions only. ${(e as Error).name === 'NotAllowedError' ? 'Press play again to allow sound.' : (e as Error).message}` }); }
  }
  const next = (my: number) => { const { i, on } = store.get(); if (my !== run || !on) return; if (stops(i)) return end(); set({ i: i + 1, t: 0 }); void speak(++run); };
  const frame = (now: number) => {
    if (!store.get().on) return;
    const dt = Math.min(1, (now - clock) / 1000), { i, t } = store.get(); clock = now;
    if (voiced) set({ t: audio!.currentTime }); else if (!hold) { const to = t + dt * prefs.get().rate; set({ t: to }); if (to >= lines[i].d) next(run); }
    raf = requestAnimationFrame(frame);
  };
  function play() { hush(); const { i, t } = store.get(), over = i === lines.length - 1 && t >= lines[i].d; set({ i: over ? 0 : i, t: 0, on: true, started: true, ended: null }); clock = performance.now(); void speak(++run); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function pause() { if (!store.get().on) return; run++; audio?.pause(); set({ on: false, say: '' }); }
  function go(k: number, t = 0) { const was = store.get().on; pause(); set({ i: Math.max(0, Math.min(lines.length - 1, k)), t, started: true, ended: null }); if (was) play(); }
  function end() { const ch = lines[store.get().i].ch; pause(); set({ t: lines[store.get().i].d, ended: ch }); if (ch === chapters.length - 1) done('watch'); }
  time();
  return {
    store, lines, play, pause, go,
    playing: () => store.get().on, toggle: () => (store.get().on ? pause() : play()),
    back: () => { const { i, t } = store.get(); go(t > 2 ? i : i - 1); },   // first press says this line again, the next goes further back
    forward: () => { const { i } = store.get(); if (stops(i)) end(); else go(i + 1); },
    seek: (s: number) => { const k = Math.max(0, lines.findLastIndex(l => l.at <= s)); go(k, s - lines[k].at); },
    chapter: (ch: number) => go(firstOf(ch)), again: (ch: number) => { set({ i: firstOf(ch) }); play(); }, onward: (ch: number) => { set({ i: lastOf(ch) + 1 }); play(); },
    rate: (r: number) => { setPref({ rate: r }); if (audio) audio.playbackRate = r; },
    voice: () => { const { voice, captions } = prefs.get(); setPref({ voice: !voice, captions: captions || voice }); if (store.get().on) { pause(); play(); } },
  };
}
type Player = ReturnType<typeof makePlayer>;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Video() {
  const chapters = useL(useLessonState(s => s.data.video)), p = useMemo(() => makePlayer(chapters), [chapters]), box = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false), [flash, setFlash] = useState(0), asking = useRef(false), panel = useLessonState(s => !!s.view);
  useEffect(() => {
    setPlayer(p); const hide = () => { if (document.hidden) p.pause(); }; document.addEventListener('visibilitychange', hide);
    return () => { p.pause(); setPlayer(null); document.removeEventListener('visibilitychange', hide); };
  }, [p]);
  // The whole page goes full screen and the player covers it, so menus and forks still show on top. Without the browser feature it just fills the window.
  const fill = (on: boolean) => { setFull(on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen(); };
  const tap = () => { p.toggle(); setFlash(n => n + 1); };
  useEffect(() => { const left = () => { if (!document.fullscreenElement) setFull(false); }; document.addEventListener('fullscreenchange', left); return () => document.removeEventListener('fullscreenchange', left); }, []);
  useEffect(() => { document.documentElement.style.overflow = full ? 'hidden' : ''; return () => { document.documentElement.style.overflow = ''; }; }, [full]);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const s = lesson.get(), on = e.target as HTMLElement;
      if (!box.current?.offsetParent || s?.view || s?.peek || e.metaKey || e.ctrlKey || e.altKey || on.closest('input:not([type=range]),textarea,select,[role=menu],[role=dialog],[role=listbox]') || (e.key === ' ' && on.closest('button,a,summary'))) return;
      const act = ({ ' ': tap, k: tap, ArrowRight: p.forward, ArrowLeft: p.back, m: p.voice, c: () => setPref({ captions: !prefs.get().captions }), f: () => fill(!full), ...(full && { Escape: () => fill(false) }) } as Record<string, () => void>)[e.key];
      if (act) { e.preventDefault(); act(); }
    };
    addEventListener('keydown', press); return () => removeEventListener('keydown', press);
  });
  const { i, on, started, ended, say } = useSelector(p.store, s => s, { compare: (a, b) => a.i === b.i && a.on === b.on && a.started === b.started && a.ended === b.ended && a.say === b.say });
  const { voice, captions, rate } = useSelector(prefs), l = p.lines[i], ch = chapters[l.ch];
  return (
    <figure ref={box} aria-label="Video lesson" data-line="video" className="max-sm:-mx-5">
      <div className={cn('rounded-[20px] flex flex-col border bg-card max-sm:border-x-0', full && 'fixed inset-0 z-[35] border-0', full && panel && 'lg:right-[420px]')}>
        <div className="relative flex flex-1 flex-col">
          {/* Clicking the picture plays and pauses. A click that only closes a pop-up does not. */}
          <div className="relative flex min-h-[clamp(250px,calc(100dvh-440px),520px)] flex-1 cursor-pointer flex-col overflow-hidden sm:min-h-[clamp(280px,calc(100dvh-400px),540px)]"
            onPointerDownCapture={() => { asking.current = !!lesson.get()?.peek; }} onClick={e => { if (!asking.current && ended == null && !(e.target as HTMLElement).closest('button')) tap(); }}>
            <Scene key={`scene${l.ch}`} ch={ch} line={l.b} say={l.say} playing={on} />
            {flash > 0 && started && ended == null && <span key={flash} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 m-auto grid size-20 animate-out place-items-center bg-background/80 fill-mode-forwards fade-out-0 zoom-out-125 duration-500 motion-reduce:hidden">{on ? <Play className="size-9 fill-current" /> : <Pause className="size-9 fill-current" />}</span>}
          </div>
          {captions && <p className="flex min-h-[88px] items-center justify-center border-t bg-background px-5 py-3 text-center text-[17px] leading-7 sm:text-lg">{l.say}</p>}
          {!started && <Poster p={p} chapters={chapters} />}
          {ended != null && <Between key={`ask${ended}`} p={p} ch={ended} chapters={chapters} leave={() => { fill(false); goStep('read'); }} />}
        </div>
        <div className={cn('border-t px-3 pt-1 pb-1.5 sm:px-4', full && 'tray')}>
          <Seek p={p} chapters={chapters} />
          <div className="flex items-center sm:gap-1">
            <Tip label={on ? 'Pause' : 'Play'} keys="Space"><Button variant="ghost" size="icon" aria-label={on ? 'Pause' : 'Play'} className="text-foreground sm:size-12" onClick={p.toggle}>{on ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}</Button></Tip>
            <Tip label="Hear that again" keys="←"><Button variant="ghost" size="icon" aria-label="Hear that again" onClick={p.back}><SkipBack className="size-[18px]" /></Button></Tip>
            <Tip label="Next line" keys="→"><Button variant="ghost" size="icon" aria-label="Next line" onClick={p.forward} className="max-sm:hidden"><SkipForward className="size-[18px]" /></Button></Tip>
            <Clock p={p} />
            <Parts p={p} chapters={chapters} at={l.ch} />
            <span className="flex-1" />
            <DropdownMenu><Tip label="Speed"><DropdownMenuTrigger asChild><Button variant="ghost" className="min-w-11 px-2 font-mono text-sm" aria-label={`Speed ${rate}`}>{rate}×</Button></DropdownMenuTrigger></Tip><DropdownMenuContent align="end" side="top"><DropdownMenuRadioGroup value={String(rate)} onValueChange={v => p.rate(Number(v))}>{[0.75, 1, 1.25, 1.5].map(r => <DropdownMenuRadioItem key={r} value={String(r)} className="min-h-11">{r === 1 ? 'Normal' : `${r}×`}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>
            <Tip label={captions ? 'Captions on' : 'Captions off'} keys="C"><Button variant="ghost" size="icon" aria-pressed={captions} aria-label="Captions" onClick={() => setPref({ captions: !captions })}>{captions ? <Captions className="size-5 text-foreground" /> : <CaptionsOff className="size-5" />}</Button></Tip>
            <Tip label={voice ? 'Voice on' : 'Voice off'} keys="M"><Button variant="ghost" size="icon" aria-pressed={voice} aria-label="Voice" onClick={p.voice}>{voice ? <Volume2 className="size-5 text-foreground" /> : <VolumeX className="size-5" />}</Button></Tip>
            <Tip label={full ? 'Leave full screen' : 'Full screen'} keys="F"><Button variant="ghost" size="icon" aria-label={full ? 'Leave full screen' : 'Full screen'} onClick={() => fill(!full)}>{full ? <Minimize className="size-5" /> : <Maximize className="size-5" />}</Button></Tip>
          </div>
          <p role="status" className="px-2 pb-1 text-sm text-muted-foreground empty:hidden">{say}</p>
        </div>
      </div>
      <Transcript p={p} chapters={chapters} />
    </figure>
  );
}

/** What the learner is about to spend time on, before they press play. */
function Poster({ p, chapters }: { p: Player; chapters: Chapter[] }) {
  const title = useL(useLessonState(s => s.data.title)), min = Math.max(1, Math.round(p.store.get().total / 60));
  return (
    <div onClick={p.play} className="absolute inset-0 z-20 grid cursor-pointer content-center justify-items-center gap-5 bg-card px-6 py-6 text-center">
      <p className="font-medium tracking-tight text-[clamp(22px,3.4vw,34px)] leading-tight text-balance">{title}</p>
      <p className="text-muted-foreground">About {min} {min === 1 ? 'minute' : 'minutes'}, in {chapters.length} short parts</p>
      <Button variant="gold" size="lg" onClick={e => { e.stopPropagation(); p.play(); }}><Play className="size-5 fill-current" />Play</Button>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><GitFork className="size-4 shrink-0 text-gold" />Lost? Click any box in the drawing to ask about it.</p>
    </div>
  );
}
function Clock({ p }: { p: Player }) {
  const now = useSelector(p.store, s => Math.floor(p.lines[s.i].at + Math.min(s.t, p.lines[s.i].d))), total = useSelector(p.store, s => s.total);
  return <span className="px-2 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">{mmss(now)}<span className="max-sm:hidden"> / {mmss(total)}</span></span>;
}
/** The name of the part doubles as the list of parts. */
function Parts({ p, chapters, at }: { p: Player; chapters: Chapter[]; at: number }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" className="min-w-0 shrink px-2 text-sm font-normal text-foreground sm:max-w-64" aria-label={`Part ${at + 1} of ${chapters.length}: ${chapters[at].title}. Choose a part`}><span className="truncate max-sm:hidden">{chapters[at].title}</span><span className="font-mono text-xs sm:hidden">{at + 1}/{chapters.length}</span><ChevronDown className="text-muted-foreground" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[min(340px,calc(100vw-24px))]">
        {chapters.map((c, k) => <DropdownMenuItem key={k} onSelect={() => { p.chapter(k); p.play(); }} aria-current={k === at || undefined} className={cn('min-h-12 gap-3', k === at && 'bg-accent')}><span className="w-9 shrink-0 font-mono text-xs text-muted-foreground">{mmss(p.lines.find(l => l.ch === k)!.at)}</span><span className="flex-1 leading-5">{c.title}</span>{c.question && <CircleHelp aria-label="Ends with a question" className="text-gold" />}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
/** One line for time, parts and questions. The real control is a range input lying over the drawing of it. */
function Seek({ p, chapters }: { p: Player; chapters: Chapter[] }) {
  const { i, t, total } = useSelector(p.store), sec = p.lines[i].at + Math.min(t, p.lines[i].d), starts = chapters.map((_, ch) => p.lines.find(l => l.ch === ch)!.at), [at, setAt] = useState<number | null>(null), was = useRef(false);
  const drop = () => { if (was.current) p.play(); was.current = false; };
  return (
    <div className="group relative h-7 pointer-coarse:h-9" onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total); }} onPointerLeave={() => setAt(null)}>
      <input type="range" aria-label="Position in the video" aria-valuetext={`${mmss(sec)}, part ${p.lines[i].ch + 1}`} min={0} max={total} step={0.1} value={sec} onChange={e => p.seek(+e.target.value)}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); was.current = p.playing(); p.pause(); }} onPointerUp={drop} onPointerCancel={drop} className="peer absolute inset-0 z-10 h-full w-full opacity-0" />
      <div aria-hidden="true" className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 transition-transform duration-150 group-hover:scale-y-[1.7]">
        {chapters.map((c, k) => { const from = starts[k], len = (starts[k + 1] ?? total) - from; return <span key={k} className="relative h-full border-r-[3px] border-card bg-input last:border-r-0" style={{ width: `${(len / total) * 100}%` }}><span className="absolute inset-0 origin-left bg-lav" style={{ transform: `scaleX(${Math.max(0, Math.min(1, (sec - from) / len))})` }} />{c.question && <span className="absolute inset-y-0 right-0 w-1.5 bg-gold" />}</span>; })}
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 h-5 w-3.5 -translate-1/2 bg-foreground shadow-[0_3px_0_var(--violet)] outline-offset-4 outline-ring peer-focus-visible:outline-2" style={{ left: `${(sec / total) * 100}%` }} />
      {at != null && <span aria-hidden="true" className="rounded-lg pointer-events-none absolute bottom-full z-20 mb-1 flex max-w-60 -translate-x-1/2 gap-2 border border-input bg-popover px-2.5 py-1 text-xs whitespace-nowrap" style={{ left: `clamp(80px, ${(at / total) * 100}%, calc(100% - 80px))` }}><span className="font-mono text-gold">{mmss(at)}</span><span className="truncate">{chapters[Math.max(0, starts.findLastIndex(s => s <= at))].title}</span></span>}
    </div>
  );
}
/** Every line, lit as it is spoken. Clicking one plays from there. */
function Transcript({ p, chapters }: { p: Player; chapters: Chapter[] }) {
  const now = useSelector(p.store, s => (s.started ? s.i : -1));
  return (
    <details className="group mt-3 max-sm:mx-5"><summary className="inline-flex min-h-11 items-center gap-2 text-muted-foreground hover:text-foreground"><ChevronDown className="size-4 transition-transform group-open:rotate-180" />Transcript</summary>
      <div className="mt-2 grid gap-6">{chapters.map((c, k) => <section key={k}><h2 className="mb-1 px-3 font-medium">{c.title}</h2>{p.lines.map((l, n) => l.ch === k && <button key={n} type="button" aria-current={n === now || undefined} onClick={() => { p.go(n); p.play(); }} className={cn('block w-full border-l-2 px-3 py-1.5 text-left leading-7 transition-colors hover:bg-accent/60', n === now ? 'border-gold bg-gold/10' : 'border-border text-foreground/80')}>{l.say}</button>)}</section>)}</div>
    </details>
  );
}
function Between({ p, ch, chapters, leave }: { p: Player; ch: number; chapters: Chapter[]; leave: () => void }) {
  const q = chapters[ch].question, last = ch === chapters.length - 1, [pick, setPick] = useState<number | null>(null);
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-card p-5 sm:p-8">
      <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-4">
        {q ? <><p className="flex items-center gap-2 text-sm text-gold"><CircleHelp className="size-4" />Quick check</p><p className="text-lg leading-7 font-medium">{q.q}</p><Options options={q.options} value={pick} right={pick == null ? undefined : q.right} onPick={setPick} />{pick != null && <p role="status" className="leading-7"><b className={pick === q.right ? 'text-mint' : 'text-gold'}>{pick === q.right ? 'Right.' : 'Not quite.'}</b> {q.why}</p>}</> : <p className="font-medium tracking-tight text-2xl">That is the whole video</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1"><Button variant="ghost" className="-ml-3 px-3" onClick={() => p.again(ch)}><RotateCcw />Watch this part again</Button><Button variant={q && pick == null ? 'outline' : 'gold'} onClick={() => (last ? leave() : p.onward(ch))}>{last ? <><BookOpen />Read it next</> : <>{q && pick == null ? 'Skip' : 'Next part'}<ArrowRight /></>}</Button></div>
      </div>
    </div>
  );
}
