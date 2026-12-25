import { cn } from '@/lib/utils';

/** A bar made of blocks. The number is always written next to it, so the colour is never the only signal. */
export function Meter({ value, max, cells = 32, className, on = 'bg-lav', label }: { value: number; max: number; cells?: number; className?: string; on?: string; label?: string }) {
  const lit = max ? Math.round((value / max) * cells) : 0;
  return (
    <div role="img" aria-label={label ?? `${value} of ${max}`} className={cn('flex h-2 gap-[2px]', className)}>
      {Array.from({ length: cells }, (_, i) => <span key={i} className={cn('h-full flex-1', i < lit ? on : 'bg-input/50')} />)}
    </div>
  );
}
