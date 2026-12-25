'use client';
import { useSelector } from '@tanstack/react-store';
import { Pause, Play } from 'lucide-react';
import { LANGS } from '@/lib/langs';
import { prefs, setPref } from '@/lib/stores';

/** The languages scroll past. The button stops this and every other moving thing on the page. */
export function Languages() {
  const motion = useSelector(prefs, s => s.motion), all = Object.values(LANGS);
  return (
    <section aria-label="Languages" className="relative mx-auto flex max-w-6xl items-center gap-6 border-b px-5 py-8">
      <h2 className="shrink-0 font-mono text-sm text-muted-foreground">Teaches in</h2>
      <p className="sr-only">{all.map(l => l.name).join(', ')}</p>
      <div aria-hidden="true" className="flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <div className={`flex w-max ${motion ? 'animate-march' : ''}`}>
          {[...all, ...all].map((l, i) => <span key={i} lang={l.name === 'English' ? 'en' : undefined} className="px-6 text-lg whitespace-nowrap">{l.own}</span>)}
        </div>
      </div>
      <button type="button" onClick={() => setPref({ motion: !motion })} aria-label={motion ? 'Pause motion' : 'Play motion'} className="grid size-11 shrink-0 place-items-center rounded-full border border-input text-muted-foreground hover:text-foreground">
        {motion ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
    </section>
  );
}
