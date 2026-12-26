'use client';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ChevronRight, GitFork, MousePointerClick } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

type Id = 'frozen' | 'rank' | 'matrix';
const FORKS: Record<Id, { title: string; body: React.ReactNode[]; back: string }> = {
  frozen: { title: 'Frozen weights', body: ['A frozen weight is a number that training is not allowed to change. The model still uses it, but it stays as it was.'], back: 'So “frozen” means the big model keeps everything it already knew.' },
  rank: { title: 'Rank', body: ['Rank is the width of the two small tables. A higher rank can store more kinds of change, and costs more memory.', 'Many people start at 8 or 16 and raise it only if the results are poor.'], back: 'So rank is the dial between a small update and a detailed one.' },
  matrix: { title: 'Matrix', body: ['A matrix is a table of numbers. A model is mostly a stack of very large ones.'], back: 'So the “small tables” are matrices that are cheap to train.' },
};
const GOLD_SLAB = 'slab mb-1 rounded-md bg-transparent text-primary-foreground [--slab:var(--gold)] [--under:#a5702a] hover:bg-transparent hover:brightness-100 hover:[--slab:#ffdc85] active:scale-100 active:translate-y-1 active:[--under:transparent]';

/** A working fork: go down as far as you like, and one button brings you back to the same line. */
export function ForkDemo() {
  const [trail, setTrail] = useState<Id[]>([]), [recap, setRecap] = useState<Id | null>(null), now = trail.at(-1);
  const go = (id: Id) => { setRecap(null); setTrail(t => (t.includes(id) ? t.slice(0, t.indexOf(id) + 1) : [...t, id])); };
  const Word = ({ id, children, root }: { id: Id; children: string; root?: boolean }) => (
    <button type="button" onClick={() => { if (root) { setRecap(null); setTrail([id]); } else go(id); }} aria-expanded={trail.includes(id)}
      className={`underline decoration-gold decoration-dotted decoration-2 underline-offset-[6px] transition-colors hover:bg-gold/20 ${trail[0] === id && root ? 'bg-gold/25' : ''}`}>{children}</button>
  );
  return (
    <div className="grid min-h-[380px] overflow-hidden border bg-card md:grid-cols-[1.15fr_1fr]">
      <div className="p-7 md:p-10">
        <p className="mb-5 font-mono text-xs text-muted-foreground">Lesson 5, Fine-tune with LoRA</p>
        <p className={`-mx-3 border-l-2 px-3 text-xl leading-9 transition-colors ${trail.length ? 'border-gold bg-gold/5' : 'border-transparent'}`}>
          LoRA keeps the big model <Word id="frozen" root>frozen</Word> and trains two small <Word id="matrix" root>tables</Word> beside it. Their <Word id="rank" root>rank</Word> decides how much the update can hold.
        </p>
        <AnimatePresence>
          {recap && <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" className="mt-5 flex gap-2 text-gold"><GitFork className="mt-1 size-4 shrink-0" />{FORKS[recap].back}</motion.p>}
        </AnimatePresence>
      </div>
      <div className="dots relative border-t bg-background/60 md:border-t-0 md:border-l" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {now ? (
            <motion.div key={now} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="flex h-full flex-col bg-popover p-7">
              <p className="mb-4 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">Lesson{trail.map((t, i) => <span key={t} className="flex items-center gap-1"><ChevronRight className="size-3.5" />{i === trail.length - 1 ? <b className="text-foreground">{FORKS[t].title}</b> : <button type="button" className="hover:text-foreground" onClick={() => go(t)}>{FORKS[t].title}</button>}</span>)}</p>
              {FORKS[now].body.map(b => <p key={String(b)} className="mb-3 leading-7">{b}</p>)}
              {now === 'rank' && <p className="mb-3 leading-7">New here? See <Word id="matrix">matrix</Word>.</p>}
              <Button variant="gold" className={`mt-auto self-start ${GOLD_SLAB}`} onClick={() => { setRecap(trail[0]); setTrail([]); }}><ArrowLeft />Back to the lesson</Button>
            </motion.div>
          ) : (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid h-full min-h-56 place-content-center justify-items-center gap-3 p-8 text-center text-muted-foreground">
              <MousePointerClick className="size-7 text-gold" />Click a dotted word
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
