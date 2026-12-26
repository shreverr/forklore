'use client';
// One question from memory, used by the quiz, its repairs and reviews.
import { ArrowRight, Check, Lightbulb, Loader2, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { field, Mic1, Options, Sure } from '@/components/app/bits';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { mark, num, type Markable } from '@/lib/logic';
import type { QuizItem } from '@/lib/schemas';
import type { QuizMark } from '@/lib/types';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';

export type Mark = Omit<QuizMark, 'idea'>;
/** Marks an answer. Wording that is not an exact match goes to Sarvam Prism first, then Claude if unsure. */
export async function judge(q: Markable & { q: string }, given: string): Promise<{ ok: boolean; confidence?: number; engine?: 'prism' | 'claude' }> {
  const exact = mark(q, given);
  if (exact !== null) return { ok: exact };
  return api('grade', { q: q.q, answer: q.answer ?? '', accept: q.accept, given });
}
/** The second question on the same idea. Nothing of the first one's answer may carry over. */
export const otherVersion = (q: QuizItem): QuizItem => ({ ...q, hints: [], options: undefined, right: undefined, answer: undefined, accept: undefined, ...q.alt, alt: null, why: elsewhere(q, q.why), fix: elsewhere(q, q.fix) });
/** Explanations are written for the first version. A sum in them would contradict the second one's numbers. */
const elsewhere = (q: QuizItem, text: string) => (q.kind === 'number' && text ? `With the numbers from your lesson: ${text}` : text);

/** A miss gives another explanation, then a fresh question on the same idea. */
export function Question({ item, last, onDone }: { item: QuizItem; last: boolean; onDone: (m: Mark) => void }) {
  const [missed, setMissed] = useState<Mark | null>(null);
  return missed ? <Ask key="again" item={otherVersion(item)} missed={missed} last={last} onDone={onDone} /> : <Ask key="first" item={item} last={last} onDone={onDone} onAgain={setMissed} />;
}

function Ask({ item, missed, last, onDone, onAgain }: { item: QuizItem; missed?: Mark; last: boolean; onDone: (m: Mark) => void; onAgain?: (m: Mark) => void }) {
  const { alt, ...plain } = item, q = useL(plain), [v, setV] = useState(''), [hints, setHints] = useState(0), [say, setSay] = useState(''), [phase, setPhase] = useState<'ask' | 'checking' | 'self' | 'done'>('ask'), [res, setRes] = useState<{ ok: boolean; sure: boolean; confidence?: number; engine?: 'prism' | 'claude' } | null>(null);
  const title = useRef<HTMLHeadingElement>(null), tray = useRef<HTMLDivElement>(null), typed = q.kind !== 'choice', repair = !missed && !!alt;
  useEffect(() => { title.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }); }, []);
  useEffect(() => { if (res) tray.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), tray.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [res]);
  const sure = useRef(false), settle = (ok: boolean, meta?: { confidence?: number; engine?: 'prism' | 'claude' }) => { setRes({ ok, sure: sure.current, ...meta }); setPhase('done'); };
  const check = async (isSure: boolean) => {
    if (q.kind === 'number' && isNaN(num(v))) return setSay('Type a number. Commas are fine.');
    setSay(''); sure.current = isSure; setPhase('checking');
    try { const r = await judge(item, v); settle(r.ok, { confidence: r.confidence, engine: r.engine }); } catch { setPhase('self'); }   // model could not be reached, so the learner compares
  };
  const answer = typed ? q.answer : q.options![q.right!], m: Mark | null = res && (missed ? { ...missed, fixed: res.ok } : { ...res, hints });
  return (
    <div className="max-lg:flex max-lg:min-h-(--room) max-lg:flex-col">
      {missed && <p className="mb-3 flex items-center gap-2 text-gold"><RotateCcw className="size-4" />Same idea, new question</p>}
      <h2 ref={title} tabIndex={-1} className="mb-7 text-2xl leading-9 font-medium outline-none">{q.q}</h2>
      {typed
        ? <div className="relative"><input aria-label="Your answer" value={v} onChange={e => setV(e.target.value)} disabled={phase !== 'ask'} onKeyDown={e => { if (e.key === 'Enter' && v.trim()) { e.preventDefault(); tray.current?.querySelector<HTMLElement>('[data-sure]')?.focus(); } }} autoComplete="off" maxLength={500} inputMode={q.kind === 'number' ? 'decimal' : undefined} placeholder={q.kind === 'number' ? 'A number' : 'A word or a short phrase'} className={cn(field, 'h-14 pr-14 text-lg')} />{q.kind === 'text' && phase === 'ask' && <Mic1 className="absolute top-1.5 right-1.5" onText={setV} />}</div>
        : <Options options={q.options!} value={v === '' ? null : +v} onPick={i => setV(String(i))} right={res ? (res.ok || !repair ? q.right : undefined) : undefined} wrong={res && !res.ok ? +v : undefined} />}
      {hints > 0 && <ul className="mt-5 grid gap-2">{q.hints.slice(0, hints).map(h => <li key={h} className="flex gap-3 leading-7"><Lightbulb className="mt-1.5 size-4 shrink-0 text-gold" />{h}</li>)}</ul>}
      {say && <p role="alert" className="mt-4 text-gold">{say}</p>}
      {phase === 'ask' && hints < q.hints.length && <Button variant="ghost" className="mt-3 -ml-3 self-start px-3" onClick={() => setHints(hints + 1)}><Lightbulb className="text-gold" />{hints ? 'Another hint' : 'Hint'}</Button>}
      {/* One place for the answer, the result and the way on. On a phone it stays under the thumb. */}
      <div ref={tray} className={cn('mt-6 scroll-mb-8 max-lg:sticky max-lg:bottom-(--dock) max-lg:-mx-5 max-lg:mt-auto max-lg:max-h-[60dvh] max-lg:overflow-y-auto max-lg:border-t max-lg:bg-background max-lg:px-5 max-lg:py-4 sm:max-lg:-mx-10 sm:max-lg:px-10', res && (res.ok ? 'border-mint/60 max-lg:bg-[#e1f5ee] lg:border lg:bg-mint/10 lg:p-6' : 'border-gold/60 max-lg:bg-[#faeeda] lg:border lg:bg-gold/10 lg:p-6'))}>
        {phase === 'ask' && <Sure ready={!!v.trim()} onPick={sure => void check(sure)} />}
        {phase === 'checking' && <p role="status" className="flex min-h-19 items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Checking your wording</p>}
        {phase === 'self' && <div className="grid gap-4"><p>The answer is <b>{q.answer}</b>. Did yours mean the same?</p><div className="flex gap-3"><Button variant="outline" onClick={() => settle(false)}>No</Button><Button onClick={() => settle(true)}>Yes</Button></div></div>}
        {res && m && (
          <div role="status">
            <p className="flex flex-wrap items-center gap-2.5 text-lg font-medium">{res.ok ? <Check className="size-5 text-mint" /> : <X className="size-5 text-gold" />}{res.ok ? 'Right' : missed ? 'Not yet' : 'Not quite'}{res.engine === 'prism' && res.confidence != null && <span className="rounded-full bg-background/80 px-2.5 py-0.5 text-xs font-normal text-muted-foreground">Graded by Sarvam Prism · {Math.round(res.confidence * 100)}%</span>}</p>
            {res.ok ? <p className="mt-2 leading-7">{missed ? 'That idea is back on track.' : q.why}</p> : <>
              {!repair && <p className="mt-2 leading-7">The answer is <b>{answer}</b>.</p>}
              {missed ? <p className="mt-2 leading-7">It comes back tomorrow.</p> : <p className="mt-2 leading-7">{q.fix}</p>}
            </>}
            <div className="mt-5 flex flex-row-reverse flex-wrap items-center justify-between gap-3">{!res.ok && repair ? <><Button variant="gold" className="max-sm:flex-1" onClick={() => onAgain?.(m)}><RotateCcw />Try a new question</Button><Button variant="ghost" className="px-3" onClick={() => onDone(m)}>{last ? 'Finish' : 'Skip'}</Button></> : <Button variant="gold" className="max-sm:flex-1" onClick={() => onDone(m)}>{last ? 'See how you did' : 'Next question'}<ArrowRight /></Button>}</div>
          </div>
        )}
      </div>
    </div>
  );
}
