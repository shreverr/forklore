'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

/** Asks once before something that cannot be undone. */
export function Confirm({ title, text, yes, onYes, onClose, children }: { onClose?: () => void; title: string; text: string; yes: string; onYes: () => Promise<void>; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog onOpenChange={o => { if (!o) onClose?.(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md gap-4 p-7">
        <DialogTitle className="text-2xl font-medium">{title}</DialogTitle>
        <DialogDescription className="text-base leading-7">{text}</DialogDescription>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button variant="destructive" busy={busy} onClick={async () => { setBusy(true); try { await onYes(); } catch (e) { toast.error((e as Error).message); } setBusy(false); }}>{yes}</Button>
          <DialogClose asChild><Button variant="ghost">Keep it</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
