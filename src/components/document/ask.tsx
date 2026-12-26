'use client';
// Twig answers questions about whatever the learner is looking at, with Sarvam Dictate voice input, Prism triage, 105B streaming, and Bulbul voice output.
import { GitFork, Loader2, Mic, SendHorizontal, Sparkles, Square, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { field, Mic1 } from '@/components/app/bits';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { api, stream } from '@/lib/api';
import { isLang, type Lang } from '@/lib/langs';
import type { Triage } from '@/lib/schemas';
import { ensureUser } from '@/lib/session';
import { useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { hush, speak, useListen, useMic } from '@/lib/voice';

type Turn = { id: number; q: string; a: string; passage: string; failed?: boolean; triage?: Triage; engine?: 'dictate' | 'saaras'; spokenLang?: Lang };
export type AskTrigger = { key: number; question: string; passage: string } | null;

const INTENT_LABEL: Record<Triage['intent'], { label: string; tone: string }> = {
  clarify: { label: 'Clarify', tone: 'bg-muted text-foreground' },
  prerequisite_gap: { label: 'Prerequisite gap', tone: 'bg-[#faeeda] text-[#854f0b]' },
  deeper: { label: 'Going deeper', tone: 'bg-[#e1f5ee] text-[#0f6e56]' },
  off_topic: { label: 'Side question', tone: 'bg-muted text-muted-foreground' },
};

function ReadReply({ id, text, lang }: { id: string; text: string; lang: Lang }) {
  const { on, loading, toggle } = useListen(id, [text], lang);
  return (
    <button type="button" onClick={toggle} aria-label={on ? 'Stop reading the reply' : 'Read reply aloud'} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">
      {loading ? <Loader2 className="size-3 animate-spin" /> : on ? <Square className="size-2.5 fill-current" /> : <Volume2 className="size-3" />}{on ? 'Stop' : 'Listen'}
    </button>
  );
}

export function AskTwig({
  goal, lesson, passage, vocab = [], trigger, onFork,
}: {
  goal: string;
  lesson: string;
  passage: (el?: Element | null) => string;
  vocab?: string[];
  trigger?: AskTrigger;
  onFork?: (text: string, passage: string) => void;
}) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [text, setText] = useState('');
  const [chat, setChat] = useState<Turn[]>([]);
  const [going, setGoing] = useState(0), busy = going > 0;
  const [pick, setPick] = useState<{ words: string; el: Element | null; x: number; y: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const lastTrigger = useRef<number>(0);
  const turns = useRef(0);
  const aloud = useRef(false);   // read when a reply is complete: the panel may have been closed since
  useEffect(() => { aloud.current = open && voiceMode; }, [open, voiceMode]);

  const ask = async (q: string, opts: { el?: Element | null; passageOverride?: string; langOverride?: Lang; engine?: 'dictate' | 'saaras' } = {}) => {
    const clean = q.trim();
    if (!clean || !await ensureUser()) return;
    const ctxPassage = (opts.passageOverride ?? passage(opts.el)).slice(0, 3000);
    const useLangCode = opts.langOverride ?? lang;
    const id = ++turns.current;
    const update = (patch: Partial<Turn>) => setChat(c => c.map(t => (t.id === id ? { ...t, ...patch } : t)));
    setText(t => (t.trim() === clean ? '' : t));   // a half-written question survives Explain
    setGoing(n => n + 1);
    setChat(c => [...c, { id, q: clean, a: '', passage: ctxPassage, engine: opts.engine, spokenLang: useLangCode }]);

    const triageJob = api('triage', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), passage: ctxPassage, text: clean.slice(0, 1000) })
      .then(t => update({ triage: t }))
      .catch(() => {});

    try {
      const full = await stream('ask', { goal: goal.slice(0, 1500), lesson: lesson.slice(0, 500), passage: ctxPassage, text: clean.slice(0, 1000), lang: useLangCode }, a => update({ a }));
      if (aloud.current && full) void speak(`twig-reply-${id}`, [full], useLangCode);
    } catch (e) {
      update({ a: (e as Error).message, failed: true });
    }
    await triageJob;
    setGoing(n => n - 1);
  };

  // External trigger (e.g., learner clicked "Ask Twig about your last try" below an interactive).
  useEffect(() => {
    if (!trigger || trigger.key === lastTrigger.current) return;
    lastTrigger.current = trigger.key;
    setOpen(true);
    void ask(trigger.question, { passageOverride: trigger.passage });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per trigger key
  }, [trigger]);

  const voiceTurn = useMic(
    () => {},
    {
      mode: 'dictate',
      lang,
      vocab,
      context: lesson,
      onResult: res => {
        const heardLang = isLang(res.lang) ? res.lang : lang;
        void ask(res.text, { langOverride: heardLang, engine: res.engine });
      },
    },
  );

  const quiet = () => { hush(); voiceTurn.cancel(); };
  const close = () => { quiet(); setOpen(false); opener.current?.focus(); };
  useEffect(() => { if (open && !voiceMode) input.current?.focus({ preventScroll: true }); }, [open, voiceMode]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat]);

  // Selecting any words in the lesson offers both Explain and Take a fork.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const look = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const s = getSelection();
        const words = s?.toString().trim().replace(/\s+/g, ' ') ?? '';
        const el = s?.anchorNode?.parentElement ?? null;
        if (!s || s.isCollapsed || words.length < 2 || words.length > 200 || !el?.closest('[data-step]')) return setPick(null);
        const r = s.getRangeAt(0).getBoundingClientRect();
        setPick({ words, el, x: r.left, y: r.bottom });
      }, 220);
    };
    const hide = () => setPick(null);
    document.addEventListener('selectionchange', look);
    addEventListener('scroll', hide, true);
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', look); removeEventListener('scroll', hide, true); };
  }, []);

  const dictateOpts = { mode: 'dictate' as const, lang, vocab, context: lesson };

  return (
    <>
      {pick && (
        <div
          className="fixed z-40 flex items-center gap-1 rounded-xl border bg-background p-1 shadow-lg"
          style={{ left: Math.max(12, Math.min(pick.x, innerWidth - (onFork ? 225 : 140))), top: Math.min(pick.y + 10, innerHeight - 60) }}
          onPointerDown={e => e.preventDefault()}
        >
          <Button size="sm" onClick={() => { setOpen(true); void ask(`What does “${pick.words}” mean here?`, { el: pick.el }); setPick(null); }}>
            <Sparkles />Explain
          </Button>
          {onFork && (
            <Button size="sm" variant="secondary" onClick={() => { onFork(pick.words, passage(pick.el)); setPick(null); }}>
              <GitFork />Fork
            </Button>
          )}
        </div>
      )}
      {!open && (
        <button
          ref={opener}
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-4 z-30 flex min-h-13 items-center gap-2.5 rounded-full border bg-background px-3 py-1.5 font-medium shadow-lg hover:bg-muted sm:pr-5 sm:pl-3.5"
        >
          <Twig className="h-7 w-auto" />
          <span className="max-sm:sr-only">Ask Twig</span>
        </button>
      )}
      {open && (
        <section
          aria-label="Ask Twig"
          onKeyDown={e => { if (e.key === 'Escape') close(); }}
          className="fixed z-30 flex max-h-[76dvh] flex-col border bg-background shadow-xl max-sm:inset-x-0 max-sm:bottom-0 max-sm:rounded-t-[20px] sm:right-4 sm:bottom-4 sm:w-[400px] sm:rounded-[20px]"
        >
          <header className="flex items-center gap-2.5 border-b py-2 pr-2 pl-4">
            <Twig className="h-7 w-auto" />
            <div className="min-w-0 flex-1">
              <h2 className="leading-tight font-medium">Ask Twig</h2>
              <p className="truncate text-[11px] text-muted-foreground">Dictate · Prism · 105B · Bulbul</p>
            </div>
            <Button
              variant={voiceMode ? 'default' : 'ghost'}
              size="sm"
              aria-pressed={voiceMode}
              onClick={() => { const next = !voiceMode; setVoiceMode(next); if (!next) quiet(); }}
              title="Speak and hear replies aloud"
            >
              {voiceMode ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              <span className="text-xs">Voice</span>
            </Button>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={close}><X className="size-5" /></Button>
          </header>

          <div className="grid min-h-0 content-start gap-4 overflow-y-auto overscroll-contain px-5 py-4">
            {chat.length ? chat.map(c => {
              const info = c.triage ? INTENT_LABEL[c.triage.intent] : null;
              const suggestFork = !!onFork && !c.failed && !!c.triage && (c.triage.intent === 'prerequisite_gap' || c.triage.needsFork >= 0.55);
              return (
                <div key={c.id} className="grid gap-2">
                  <div className="justify-self-end rounded-2xl bg-muted px-4 py-2 text-[15px] leading-6">
                    <p>{c.q}</p>
                    {c.engine && <p className="mt-1 text-[11px] text-muted-foreground">Transcribed via {c.engine === 'dictate' ? 'Sarvam Dictate' : 'Saaras v4'}</p>}
                  </div>
                  <div className="grid gap-2">
                    <p aria-live="polite" className={cn('text-[15px] leading-7', c.failed && 'text-coral')}>
                      {c.a || <Loader2 aria-label="Thinking" className="size-4 animate-spin text-muted-foreground" />}
                    </p>
                    {c.failed && <Button size="sm" variant="secondary" className="justify-self-start" onClick={() => { setChat(all => all.filter(t => t.id !== c.id)); void ask(c.q, { passageOverride: c.passage, langOverride: c.spokenLang, engine: c.engine }); }}>Try again</Button>}
                    {c.a && !c.failed && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {info && (
                          <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium', info.tone)}>
                            {info.label} · {Math.round((c.triage?.intentConfidence ?? 0.5) * 100)}%
                          </span>
                        )}
                        {c.triage && c.triage.grounded >= 0.6 && (
                          <span className="inline-flex items-center rounded-full bg-[#e1f5ee] px-2.5 py-0.5 text-[11px] font-medium text-[#0f6e56]">
                            Grounded in lesson
                          </span>
                        )}
                        <ReadReply id={`twig-reply-${c.id}`} text={c.a} lang={c.spokenLang ?? lang} />
                      </div>
                    )}
                    {suggestFork && c.a && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="justify-self-start"
                        onClick={() => onFork(c.q.slice(0, 120), passage())}
                      >
                        <GitFork className="size-3.5" />Take a 1-minute fork
                      </Button>
                    )}
                  </div>
                </div>
              );
            }) : (
              <p className="text-[15px] leading-7 text-muted-foreground">
                Ask about anything on this page, in English or any Indian language. Select words to explain or take a quick fork, or switch on Voice to talk hands-free.
              </p>
            )}
            <div ref={end} />
          </div>

          {voiceMode ? (
            <div className="tray flex flex-col items-center gap-2 border-t px-5 pt-4">
              <Button
                size="lg"
                variant={voiceTurn.state === 'recording' ? 'destructive' : 'default'}
                disabled={voiceTurn.state === 'working' || busy}
                className="w-full rounded-full"
                onClick={() => void voiceTurn.toggle()}
              >
                {voiceTurn.state === 'working' ? (
                  <><Loader2 className="size-5 animate-spin" />Listening with Dictate…</>
                ) : voiceTurn.state === 'recording' ? (
                  <><Square className="size-4 animate-pulse fill-current" />Tap to send</>
                ) : (
                  <><Mic className="size-5" />Speak to Twig</>
                )}
              </Button>
              <button type="button" onClick={() => { quiet(); setVoiceMode(false); }} className="text-xs text-muted-foreground hover:text-foreground">
                Switch back to typing
              </button>
            </div>
          ) : (
            <form className="tray relative border-t px-4 pt-3" onSubmit={e => { e.preventDefault(); if (!busy) void ask(text); }}>
              <input
                ref={input}
                aria-label="Your question"
                value={text}
                onChange={e => setText(e.target.value)}
                maxLength={1000}
                autoComplete="off"
                placeholder="What is unclear?"
                className={cn(field, 'h-12 pr-24')}
              />
              <span className="absolute top-3.5 right-4.5 flex">
                <Mic1 opts={dictateOpts} onText={setText} />
                <Button type="submit" variant="ghost" size="icon" disabled={!text.trim() || busy} aria-label="Ask">
                  <SendHorizontal />
                </Button>
              </span>
            </form>
          )}
        </section>
      )}
    </>
  );
}
