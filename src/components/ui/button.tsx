import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-[transform,background-color,color,border-color,opacity,filter] duration-150 select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:brightness-115 active:scale-[0.98]',
        gold: 'bg-primary text-primary-foreground hover:brightness-115 active:scale-[0.98]',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent active:scale-[0.98]',
        outline: 'border border-input bg-transparent hover:border-lav hover:bg-accent/60 active:bg-accent',
        ghost: 'text-muted-foreground hover:bg-accent/70 hover:text-foreground active:bg-accent',
        destructive: 'bg-destructive text-white hover:brightness-115 active:scale-[0.98]',
        link: 'text-lav underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 rounded-lg px-5 text-[15px]',
        sm: 'h-9 rounded-md px-3.5 text-sm pointer-coarse:h-11',
        lg: 'h-14 rounded-2xl px-9 text-lg',
        icon: 'size-11 rounded-full',
        'icon-sm': 'size-9 rounded-full pointer-coarse:size-11',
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
