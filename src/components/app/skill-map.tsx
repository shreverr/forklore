'use client';
import { CircleCheck, CircleDashed, CircleDot } from 'lucide-react';
import type { Skill, Skills } from '@/lib/logic';
import { useL } from '@/lib/translate';
import { cn } from '@/lib/utils';

export const SKILL = {
  new: { name: 'New', icon: CircleDashed, on: 'bg-input text-foreground', ink: 'text-muted-foreground' },
  shaky: { name: 'Shaky', icon: CircleDot, on: 'bg-gold text-foreground', ink: 'text-gold' },
  solid: { name: 'Solid', icon: CircleCheck, on: 'bg-mint text-primary-foreground', ink: 'text-mint' },
} as const;
const LEVELS = ['new', 'shaky', 'solid'] as const;

/** Every idea with its level. Tapping a level corrects it. */
export function SkillMap({ skills, onChange, stack }: { skills: Skills; onChange: (idea: string, level: Skill) => void; stack?: boolean }) {
  const ideas = Object.keys(skills), names = useL(ideas);
  return (
    <ul className="grid divide-y border-y">
      {ideas.map((idea, i) => (
        <li key={idea} className={cn('flex justify-between gap-x-4 gap-y-2 py-3', stack ? 'flex-col' : 'items-center max-sm:flex-col max-sm:items-start')}>
          <span className="leading-6">{names[i]}</span>
          <span role="group" aria-label={`Level for ${names[i]}`} className="rounded-lg flex shrink-0 self-start border border-input">
            {LEVELS.map(l => { const { name, icon: Icon, on } = SKILL[l], me = skills[idea] === l; return (
              <button key={l} type="button" aria-pressed={me} onClick={() => onChange(idea, l)} className={cn('flex h-9 items-center gap-1.5 px-2.5 text-sm transition-colors first:rounded-l-[13px] last:rounded-r-[13px] pointer-coarse:h-11', me ? cn(on, 'font-medium') : 'text-muted-foreground hover:bg-accent hover:text-foreground')}><Icon className="size-4" />{name}</button>
            ); })}
          </span>
        </li>
      ))}
    </ul>
  );
}
