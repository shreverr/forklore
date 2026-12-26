'use client';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Logo } from '@/components/art/twig';
import { Button } from '@/components/ui/button';

const LINKS = [['#gap', 'Only the gap'], ['#fork', 'Forks'], ['#lesson', 'Inside a lesson'], ['#faq', 'FAQ']];
const SLAB = 'slab mb-1 rounded-md bg-transparent text-primary-foreground [--slab:var(--primary)] hover:bg-transparent hover:brightness-100 hover:[--slab:#fff] active:scale-100 active:translate-y-1 active:[--under:transparent]';

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Forklore home"><Logo className="font-pixel font-normal tracking-normal" /></Link>
        <nav aria-label="Main" className="hidden gap-8 text-sm font-medium md:flex">
          {LINKS.map(([to, name]) => <a key={to} href={to} className="py-3 text-foreground/80 hover:text-lav">{name}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="max-md:hidden"><Link href="/demo">Try a lesson</Link></Button>
          <Button asChild size="sm" className={SLAB}><Link href="/home">Open Forklore</Link></Button>
          <Button variant="ghost" size="icon-sm" className="md:hidden" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</Button>
        </div>
      </div>
      {open && (
        <nav aria-label="Main" className="grid border-t px-5 py-2 md:hidden" onClick={() => setOpen(false)}>
          {LINKS.map(([to, name]) => <a key={to} href={to} className="py-3">{name}</a>)}
          <Link href="/demo" className="py-3">Try a lesson</Link>
        </nav>
      )}
    </header>
  );
}
