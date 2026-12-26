'use client';
import { useMutation } from '@tanstack/react-query';
import { useSelector } from '@tanstack/react-store';
import { AudioLines, Languages, LogOut, Mail, MailCheck, Sparkles, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { field, LangSelect, SignedOut } from '@/components/app/bits';
import { Confirm } from '@/components/app/confirm';
import { forgetVoice, MyVoice } from '@/components/app/my-voice';
import { Button } from '@/components/ui/button';
import { useUser } from '@/lib/session';
import { dropDraft, prefs, setPref } from '@/lib/stores';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

const Row = ({ icon: Icon, title, text, children }: { icon: typeof Mail; title: string; text: string; children: React.ReactNode }) => (
  <section className="grid gap-4 py-6 sm:grid-cols-[1fr_minmax(0,280px)] sm:items-center"><div className="flex gap-4"><Icon className="mt-0.5 size-5 shrink-0 text-lav" /><div><h2 className="font-medium">{title}</h2><p className="mt-1 text-[15px] leading-6 text-muted-foreground">{text}</p></div></div><div className="sm:justify-self-end">{children}</div></section>
);

export default function AccountPage() {
  const user = useUser(), router = useRouter(), [email, setEmail] = useState(''), motion = useSelector(prefs, s => s.motion);
  const keep = useMutation({ mutationFn: async () => { const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: location.origin + '/home' }); if (error) throw Error(error.message); } });
  if (user === undefined) return null;
  if (!user) return <SignedOut what="You are not signed in" />;
  const out = async () => { await supabase.auth.signOut(); dropDraft(); router.push('/home'); };
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 font-medium tracking-tight text-4xl">Account</h1>
      <div className="divide-y border-y">
        {user.is_anonymous
          ? <Row icon={Mail} title="Guest" text="Your work lives only in this browser until you add an email.">
              {keep.isSuccess ? <p role="status" className="flex gap-2 text-mint"><MailCheck className="size-5 shrink-0" /><span>Check the inbox of {email} to finish. <button type="button" onClick={() => keep.reset()} className="text-lav underline underline-offset-4">Use another email</button></span></p>
                : <form className="grid gap-2" onSubmit={e => { e.preventDefault(); keep.mutate(); }}><input type="email" aria-label="Email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className={cn(field, 'h-11')} /><Button type="submit" busy={keep.isPending}>Keep my work</Button></form>}
            </Row>
          : <Row icon={Mail} title={user.email ?? 'Signed in'} text="Your courses open on any device with this email.">{null}</Row>}
        <Row icon={Languages} title="Language" text="Lessons, voice and answers."><LangSelect /></Row>
        <Row icon={AudioLines} title="Your voice" text="Read one short passage, then hear every lesson in your own voice, in any of the eleven languages."><MyVoice /></Row>
        <Row icon={Sparkles} title="Motion" text="Moving art on the front page."><Button variant="secondary" aria-pressed={motion} onClick={() => setPref({ motion: !motion })}>{motion ? 'On' : 'Off'}</Button></Row>
        <Row icon={LogOut} title="Sign out" text={user.is_anonymous ? 'As a guest you cannot get back in, so your work is lost.' : 'You can come back with an email link.'}>
          {user.is_anonymous ? <Confirm title="Sign out as a guest?" text="Without an email there is no way back to your courses." yes="Sign out" onYes={async () => { await forgetVoice(); await out(); }}><Button variant="secondary">Sign out</Button></Confirm> : <Button variant="secondary" onClick={() => void out()}>Sign out</Button>}
        </Row>
        <Row icon={Trash2} title="Delete everything" text="Your account, files, courses, reviews and saved voice.">
          <Confirm title="Delete your account?" text="Your account, files, courses, lessons, reviews and saved voice will be deleted. This cannot be undone." yes="Delete everything" onYes={async () => { await forgetVoice(); const { error } = await supabase.rpc('delete_me'); if (error) throw Error('Your account was not deleted. Please try again.'); await supabase.auth.signOut({ scope: 'local' }); dropDraft(); router.push('/'); toast.success('Your account and everything in it are deleted.'); }}><Button variant="outline" className="text-coral">Delete</Button></Confirm>
        </Row>
      </div>
    </div>
  );
}
