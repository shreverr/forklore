'use client';
import { GitFork, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { pieces } from '@/lib/logic';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';
import { dropRecap, explain, forkOf, lesson, spot, useLessonState } from './store';

/** Text with its marked words turned into fork buttons. */
export function Marked({ text }: { text: string }) {
  return <>{pieces(text).map((p, i) => (p.id && forkOf(lesson.get()!, p.id)
    ? <button key={i} type="button" onClick={e => explain(spot(e.currentTarget, p.text, { id: p.id }))} className="inline text-left underline decoration-gold decoration-dotted decoration-2 underline-offset-[5px] transition-colors hover:bg-gold/20">{p.text}</button>
    : p.text))}</>;
}

/** A block the learner can leave for a fork and come back to. It stays lit while they are away, and shows the link back when they return. */
export function Line({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const left = useLessonState(s => s.view != null && s.from?.line === id), recap = useLessonState(s => (s.recap?.line === id ? forkOf(s, s.recap.id)?.recap ?? null : null)), text = useL(recap);
  return (
    <div data-line={id} className={cn('relative isolate scroll-mt-28', left && 'before:pointer-events-none before:absolute before:-inset-3 before:-z-10 before:border before:border-gold/60 before:bg-gold/10', className)}>
      {children}
      <AnimatePresence>{text && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-3 flex items-start gap-3 border-l-2 border-gold bg-gold/10 py-2 pr-1 pl-4 text-base leading-7">
          <GitFork className="mt-1.5 size-4 shrink-0 text-gold" /><span className="flex-1">{text}</span>
          <button type="button" aria-label="Close" onClick={dropRecap} className="grid size-8 shrink-0 place-items-center text-muted-foreground hover:text-foreground pointer-coarse:size-11"><X className="size-4" /></button>
        </motion.div>
      )}</AnimatePresence>
    </div>
  );
}
