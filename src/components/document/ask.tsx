'use client';
// Twig answers questions about whatever the learner is looking at, without leaving the lesson.
import { Loader2, SendHorizontal, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { field, Mic1 } from '@/components/app/bits';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { stream } from '@/lib/api';
import { ensureUser } from '@/lib/session';
import { useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';

export function AskTwig({ goal, lesson, passage }: { goal: string; lesson: string; passage: (el?: Element | null) => string }) {
  const lang = useLang(), [open, setOpen] = useState(false), [text, setText] = useState(''), [chat, setChat] = useState<{ q: string; a: string }[]>([]), [busy, setBusy] = useState(false), [pick, setPick] = useState<{ words: string; el: Element | null; x: number; y: number } | null>(null);
  const input = useRef<HTMLInputElement>(null), opener = useRef<HTMLButtonElement>(null), end = useRef<HTMLDivElement>(null);
  const ask = async (q: string, el?: Element | null) => {
    if (!q.trim() || busy || !await ensureUser()) return;
    const put = (a: string) => setChat(c => [...c.slice(0, -1), { q, a }]);
    setText(''); setBusy(true); setChat(c => [...c, { q, a: '' }]);
    try { await stream('ask', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), passage: passage(el), text: q.slice(0, 1000), lang }, put); } catch (e) { put((e as Error).message); }
    setBusy(false);
  };
  const close = () => { setOpen(false); opener.current?.focus(); };
  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat]);
  // Selecting any words in the lesson offers to explain them.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const look = () => { clearTimeout(t); t = setTimeout(() => {
      const s = getSelection(), words = s?.toString().trim().replace(/\s+/g, ' ') ?? '', el = s?.anchorNode?.parentElement ?? null;
      if (!s || s.isCollapsed || words.length < 2 || words.length > 200 || !el?.closest('[data-step]')) return setPick(null);
      const r = s.getRangeAt(0).getBoundingClientRect(); setPick({ words, el, x: r.left, y: r.bottom });
    }, 220); };
    const hide = () => setPick(null);
    document.addEventListener('selectionchange', look); addEventListener('scroll', hide, true);
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', look); removeEventListener('scroll', hide, true); };
  }, []);
  return (
    <>
      {pick && <Button size="sm" className="fixed z-40 shadow-lg" style={{ left: Math.max(12, Math.min(pick.x, innerWidth - 140)), top: Math.min(pick.y + 10, innerHeight - 60) }} onPointerDown={e => e.preventDefault()} onClick={() => { setOpen(true); void ask(`What does “${pick.words}” mean here?`, pick.el); setPick(null); }}><Sparkles />Explain</Button>}
      {!open && <button ref={opener} type="button" onClick={() => setOpen(true)} className="fixed right-4 bottom-4 z-30 flex min-h-13 items-center gap-2.5 rounded-full border bg-background px-3 py-1.5 font-medium shadow-lg hover:bg-muted sm:pr-5 sm:pl-3.5"><Twig className="h-7 w-auto" /><span className="max-sm:sr-only">Ask Twig</span></button>}
      {open && (
        <section aria-label="Ask Twig" onKeyDown={e => { if (e.key === 'Escape') close(); }} className="fixed z-30 flex max-h-[70dvh] flex-col border bg-background shadow-xl max-sm:inset-x-0 max-sm:bottom-0 max-sm:rounded-t-[20px] sm:right-4 sm:bottom-4 sm:w-[380px] sm:rounded-[20px]">
          <header className="flex items-center gap-3 py-2 pr-2 pl-5"><Twig className="h-7 w-auto" /><h2 className="flex-1 font-medium">Ask Twig</h2><Button variant="ghost" size="icon" aria-label="Close" onClick={close}><X className="size-5" /></Button></header>
          <div className="grid min-h-0 content-start gap-4 overflow-y-auto overscroll-contain px-5 pb-4">
            {chat.length ? chat.map((c, i) => <div key={i} className="grid gap-2"><p className="justify-self-end rounded-2xl bg-muted px-4 py-2">{c.q}</p><p aria-live="polite" className="leading-7">{c.a || <Loader2 aria-label="Thinking" className="size-4 animate-spin text-muted-foreground" />}</p></div>)
              : <p className="leading-7 text-muted-foreground">Ask about anything on this page, in any language. You can also select words in the lesson.</p>}
            {!!chat.length && <p className="text-xs text-muted-foreground">Live from Sarvam. Not checked.</p>}<div ref={end} />
          </div>
          <form className="tray relative border-t px-4 pt-3" onSubmit={e => { e.preventDefault(); void ask(text); }}>
            <input ref={input} aria-label="Your question" value={text} onChange={e => setText(e.target.value)} maxLength={1000} autoComplete="off" placeholder="What is unclear?" className={cn(field, 'h-12 pr-24')} />
            <span className="absolute top-3.5 right-4.5 flex"><Mic1 onText={setText} /><Button type="submit" variant="ghost" size="icon" disabled={!text.trim() || busy} aria-label="Ask"><SendHorizontal /></Button></span>
          </form>
        </section>
      )}
    </>
  );
}
