'use client';
// Small pieces used on every app page.
import { useIsFetching } from '@tanstack/react-query';
import { Check, HelpCircle, Languages, Loader2, Mic, RotateCcw, Square, ThumbsUp, UserRound, Volume2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import { LANGS, langOr, type Lang } from '@/lib/langs';
import { ensureUser } from '@/lib/session';
import { setPref } from '@/lib/stores';
import { useLang } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { useListen, useMic } from '@/lib/voice';
import type { TranscribeOpts, TranscribeResult } from '@/lib/api';

export const card = 'border bg-card';
export const field = 'w-full rounded-md border border-input bg-background px-3.5 text-base placeholder:text-muted-foreground/80 focus-visible:border-lav focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lav';

/** Names an icon button on hover and focus, with its key. Touch screens do not show it, so nothing may depend on it. */
export const Tip = ({ label, keys, children }: { label: string; keys?: string; children: React.ReactNode }) => (
  <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger><TooltipContent sideOffset={6} className="flex items-center gap-2">{label}{keys && <kbd className="rounded-lg border border-background/30 px-1.5 font-mono text-[11px]">{keys}</kbd>}</TooltipContent></Tooltip>
);

/** The answer and how sure the learner is are one action. The main button is always on the right. */
export function Sure({ ready, onPick, children, className }: { ready: boolean; onPick: (sure: boolean) => void; children?: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className={cn('mb-3 text-sm', ready ? 'text-foreground' : 'text-muted-foreground')}>{ready ? 'How sure are you?' : 'Answer first, then say how sure you are.'}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" className="max-sm:flex-1 max-sm:px-3" disabled={!ready} onClick={() => onPick(false)}><HelpCircle />I’m guessing</Button>
        <Button data-sure="" variant="gold" className="max-sm:flex-1 max-sm:px-3" disabled={!ready} onClick={() => onPick(true)}><ThumbsUp />I’m sure</Button>
        {children}
      </div>
    </div>
  );
}

export function Mic1({ onText, className, label, opts }: { onText: (t: string) => void; className?: string; label?: string; opts?: TranscribeOpts & { onResult?: (res: TranscribeResult) => void } }) {
  const { state, toggle } = useMic(onText, opts), rec = state === 'recording';
  return (
    <Button variant={rec ? 'destructive' : 'ghost'} size={label ? 'default' : 'icon'} className={cn(rec && 'mb-0', label && 'px-3', className)} disabled={state === 'working'} aria-pressed={rec} aria-label={rec ? 'Stop recording' : 'Speak instead of typing'} onClick={() => void toggle()}>
      {state === 'working' ? <Loader2 className="size-5 animate-spin" /> : rec ? <Square className="size-4 animate-pulse fill-current" /> : <Mic className="size-5" />}
      {label && (rec ? 'Stop' : state === 'working' ? 'Writing it down' : label)}
    </Button>
  );
}

export function Listen({ id, texts }: { id: string; texts: string[] }) {
  const { on, loading, toggle } = useListen(id, texts);
  return <Button variant="secondary" size="sm" aria-pressed={on} onClick={toggle}>{loading ? <Loader2 className="animate-spin" /> : on ? <Square className="fill-current" /> : <Volume2 />}{on ? 'Stop' : 'Listen'}</Button>;
}

export function LangSelect({ compact }: { compact?: boolean }) {
  const lang = useLang();
  return (
    <Select value={lang} onValueChange={v => setPref({ lang: langOr(v) })}>
      <SelectTrigger aria-label={`Language: ${LANGS[lang].name}`} className={cn('h-11 gap-2 rounded-md border-input bg-transparent shadow-none hover:bg-accent/60 data-[size=default]:h-11', compact ? 'max-sm:w-11 max-sm:justify-center max-sm:px-0 max-sm:[&>svg:last-child]:hidden' : 'w-full')}>
        <span className="flex items-center gap-2"><Languages className="size-4 text-muted-foreground" /><span className={compact ? 'max-sm:hidden' : ''}>{LANGS[lang].own}</span></span>
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-h-[min(440px,var(--radix-select-content-available-height))]">{(Object.keys(LANGS) as Lang[]).map(k => <SelectItem key={k} value={k} className="min-h-10"><span className="min-w-20">{LANGS[k].own}</span>{LANGS[k].own !== LANGS[k].name && <span className="text-muted-foreground">{LANGS[k].name}</span>}</SelectItem>)}</SelectContent>
    </Select>
  );
}
export function TranslatingPill() {
  const busy = useIsFetching({ queryKey: ['text'] }), lang = useLang();
  if (!busy) return null;
  return <p role="status" className="rounded-lg fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 border border-input bg-popover px-4 py-2 text-sm shadow-lg lg:bottom-6"><Loader2 className="size-4 animate-spin text-lav" />Translating into {LANGS[lang].own}</p>;
}

/** Choices as large rows. Number keys pick one. `right` settles the question and shows the answer. */
export function Options({ options, value, right, wrong, onPick, keys = true, cols }: { options: string[]; value?: number | null; right?: number; wrong?: number; onPick: (i: number) => void; keys?: boolean; cols?: boolean }) {
  const settled = right != null || wrong != null;
  useEffect(() => {
    if (!keys || settled) return;
    const press = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input,textarea,select,[role=dialog],[role=listbox],[role=menu]')) return; const n = Number(e.key); if (n >= 1 && n <= options.length) onPick(n - 1); };
    addEventListener('keydown', press); return () => removeEventListener('keydown', press);
  });
  return (
    <div className={cn('grid gap-2.5', cols && 'sm:grid-cols-2')}>
      {options.map((o, i) => {
        const good = i === right, bad = settled && !good && (i === wrong || (right != null && i === value)), on = value === i;
        return (
          <button key={i} type="button" disabled={settled} aria-pressed={on} onClick={() => onPick(i)}
            className={cn('rounded-[20px] group flex min-h-13 items-center gap-3.5 border border-input bg-card px-4 py-3 text-left leading-6 transition-colors enabled:hover:border-lav enabled:hover:bg-accent/50',
              on && !settled && 'border-lav bg-accent', good && 'border-mint bg-mint/10', bad && 'border-coral bg-coral/10', settled && !good && !bad && 'opacity-50')}>
            <span aria-hidden="true" className={cn('rounded-lg grid size-6 shrink-0 place-items-center border border-input font-mono text-xs text-muted-foreground', on && !settled && 'border-lav bg-lav text-primary-foreground', good && 'border-mint bg-mint text-primary-foreground', bad && 'border-coral bg-coral text-primary-foreground')}>{good ? <Check className="size-4" /> : bad ? <X className="size-4" /> : i + 1}</span>
            <span className="min-w-0">{o}</span>{good && <span className="sr-only">Right answer</span>}
          </button>
        );
      })}
    </div>
  );
}

/** A wait the learner can trust: what is happening, how long it usually takes, and how long it has been. */
export function Waiting({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  const [s, setS] = useState(0);
  useEffect(() => { const t0 = Date.now(), t = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 1000); return () => clearInterval(t); }, []);
  return (
    <div role="status" className={cn('mx-auto grid max-w-md justify-items-center gap-5 py-16 text-center', className)}>
      <Twig className="h-16 w-auto animate-hop" />
      <h1 className="font-medium tracking-tight text-2xl sm:text-3xl">{title}</h1>
      {children && <div className="text-muted-foreground">{children}</div>}
      <div aria-hidden="true" className="flex h-2 w-56 gap-[2px]">{Array.from({ length: 24 }, (_, i) => <span key={i} className="h-full flex-1 animate-build bg-lav" style={{ animationDelay: `${i * 0.05}s`, animationTimingFunction: 'ease-in-out' }} />)}</div>
      {s > 4 && <p aria-hidden="true" className="font-mono text-xs text-muted-foreground tabular-nums">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</p>}
    </div>
  );
}
export function Failed({ message, retry, children }: { message: string; retry?: () => void; children?: React.ReactNode }) {
  return (
    <div role="alert" className="mx-auto grid max-w-md justify-items-center gap-5 py-16 text-center">
      <Twig className="h-14 w-auto opacity-60 grayscale" />
      <h1 className="font-medium tracking-tight text-2xl">That did not work</h1>
      <p className="text-muted-foreground">{message}</p>
      <div className="flex flex-wrap justify-center gap-3">{retry && <Button onClick={retry}><RotateCcw />Try again</Button>}{children}</div>
    </div>
  );
}
export function SignedOut({ what }: { what: string }) {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-5 py-20 text-center">
      <Twig className="h-16 w-auto" />
      <h1 className="font-medium tracking-tight text-2xl">{what}</h1>
      <Button onClick={() => void ensureUser()}><UserRound />Continue</Button>
    </div>
  );
}
export const day = (d: number | string | Date, lang: Lang) => new Date(d).toLocaleDateString(lang, { weekday: 'long', month: 'long', day: 'numeric' });
