'use client';
import { useSelector } from '@tanstack/react-store';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, MailCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { queryClient } from '@/lib/query';
import { closeGate, gate } from '@/lib/stores';
import { supabase } from '@/lib/supabase';

export function SignIn() {
  const open = useSelector(gate, s => !!s.resolve), [email, setEmail] = useState('');
  const guest = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.auth.signInAnonymously(); if (error || !data.user) throw Error('Guest access did not work. Try the email link.'); return data.user; },
    onSuccess: user => { queryClient.setQueryData(['user'], user); closeGate(true); }, onError: () => {},
  });
  const link = useMutation({
    mutationFn: async () => { const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }); if (error) throw Error(`The email was not sent. ${error.message}`); },
    onError: () => {},
  });
  const problem = guest.error ?? link.error;
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) closeGate(false); }}>
      <DialogContent className="max-w-sm gap-5 p-7">
        <Twig className="h-14 w-auto justify-self-start" />
        <div>
          <DialogTitle className="text-2xl font-medium">Save your progress</DialogTitle>
          <DialogDescription className="mt-2 text-[15px]">Your goal, lessons and reviews need a place to live.</DialogDescription>
        </div>
        <Button size="lg" className="w-full text-base" busy={guest.isPending} onClick={() => guest.mutate()}>{!guest.isPending && <UserRound />}Continue as guest</Button>
        <div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or keep it on every device</div>
        {link.isSuccess
          ? <p role="status" className="rounded-lg flex gap-3 border border-mint/40 bg-mint/10 p-3 text-sm"><MailCheck className="size-5 shrink-0 text-mint" /><span>Check the inbox of {email} and open the link. What you typed is saved here. <button type="button" onClick={() => link.reset()} className="text-lav underline underline-offset-4">Use another email</button></span></p>
          : <form className="flex gap-2" onSubmit={e => { e.preventDefault(); link.mutate(); }}>
              <input type="email" required autoComplete="email" aria-label="Email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base" />
              <Button type="submit" variant="secondary" size="icon" busy={link.isPending} aria-label="Email me a sign-in link">{!link.isPending && <ArrowRight />}</Button>
            </form>}
        {problem && <p role="alert" className="text-sm text-coral">{problem.message}</p>}
        <p className="text-xs leading-relaxed text-muted-foreground">By continuing you confirm you are 18 or over. Files and answers are processed by Sarvam and Claude. You can delete everything at any time.</p>
      </DialogContent>
    </Dialog>
  );
}
