import { cn } from '@/lib/utils';

/** The number is always written next to it, so the colour is never the only signal. */
export function Meter({ value, max, className, on = 'bg-lav', label }: { value: number; max: number; className?: string; on?: string; label?: string }) {
  return (
    <div role="img" aria-label={label ?? `${value} of ${max}`} className={cn('h-2.5 overflow-hidden rounded-full bg-accent', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', on)} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}
