import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-[transform,background-color,color,border-color,opacity] duration-150 select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'slab mb-1 text-primary-foreground [--slab:var(--primary)] hover:[--slab:#fff] active:translate-y-1 active:[--under:transparent]',
        gold: 'slab mb-1 text-primary-foreground [--slab:var(--gold)] [--under:#a5702a] hover:[--slab:#ffdc85] active:translate-y-1 active:[--under:transparent]',
        secondary: 'border bg-secondary text-secondary-foreground hover:border-input hover:bg-accent active:bg-muted',
        outline: 'border border-input bg-transparent hover:border-lav hover:bg-accent/60 active:bg-accent',
        ghost: 'text-muted-foreground hover:bg-accent/70 hover:text-foreground active:bg-accent',
        destructive: 'slab mb-1 text-primary-foreground [--slab:var(--coral)] [--under:#8f3f3a] active:translate-y-1 active:[--under:transparent]',
        link: 'text-lav underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 rounded-md px-5 text-[15px]',
        sm: 'h-9 rounded-md px-3.5 text-sm pointer-coarse:h-11',
        lg: 'h-14 rounded-md px-9 text-lg',
        icon: 'size-11 rounded-md',
        'icon-sm': 'size-9 rounded-md pointer-coarse:size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type Props = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean; busy?: boolean };
export function Button({ className, variant, size, asChild, busy, disabled, children, ...props }: Props) {
  if (asChild) return <Slot.Root className={cn(buttonVariants({ variant, size }), className)} {...props}>{children}</Slot.Root>;
  return (
    <button type="button" className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <Loader2 className="animate-spin" />}
      {children}
    </button>
  );
}
