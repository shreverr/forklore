'use client';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from '@tanstack/react-store';
import { Loader2, Mic, Square, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { api, saveMyVoice } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { prefs, setPref } from '@/lib/stores';
import { useL, useLang } from '@/lib/translate';
import { hush, speak, useListen } from '@/lib/voice';
import { toWav } from '@/lib/wav';
import { Confirm } from './confirm';

const SCRIPT = 'I am learning something new, a little at a time. Some days it is easy, and some days I have to read the same line twice. That is fine. What matters is that I can explain it to a friend in my own words, and then build something small with it.';
const HELLO = 'Hello, this is your own voice. From now on I will read your lessons to you.';
const LONGEST = 20, SHORTEST = 8;

const fresh = () => queryClient.removeQueries({ queryKey: ['clip'] });
/** Removes the voice from Sarvam. Also runs before an account is deleted, because nobody could remove it afterwards. */
export async function forgetVoice() {
  await api('dropVoice', {});
  setPref({ mine: false }); fresh(); queryClient.setQueryData(['voice'], { saved: false });
}

/** Lessons in the learner's own voice, on the account page. */
export function MyVoice() {
  const { data } = useQuery({ queryKey: ['voice'], queryFn: () => api('myVoice', {}), staleTime: Infinity }), mine = useSelector(prefs, s => s.mine), hello = useL(HELLO), { on, loading, toggle } = useListen('my-voice', [hello]);
  if (!data) return <Button variant="secondary" disabled>Add my voice</Button>;
  if (!data.saved) return <Record hello={hello} />;
  return (
    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
      <Button variant="secondary" aria-pressed={mine} onClick={() => { hush(); setPref({ mine: !mine }); }}>{mine ? 'On' : 'Off'}</Button>
      {mine && <Button variant="ghost" size="icon" aria-label={on ? 'Stop' : 'Hear my voice'} onClick={toggle}>{loading ? <Loader2 className="size-5 animate-spin" /> : on ? <Square className="size-4 fill-current" /> : <Volume2 className="size-5" />}</Button>}
      <Confirm title="Delete your voice?" text="Sarvam deletes its copy, and lessons go back to Twig’s voice." yes="Delete my voice" onYes={async () => { hush(); await forgetVoice(); toast.success('Your voice is deleted.'); }}><Button variant="ghost" size="icon" aria-label="Delete my voice"><Trash2 className="size-5" /></Button></Confirm>
    </div>
  );
}

function Record({ hello }: { hello: string }) {
  const [open, setOpen] = useState(false), [agreed, setAgreed] = useState(false), [state, setState] = useState<'idle' | 'recording' | 'working'>('idle'), [s, setS] = useState(0);
  const lang = useLang(), script = useL(SCRIPT), rec = useRef<MediaRecorder | null>(null), run = useRef(0);
  const cancel = () => { run.current++; if (rec.current?.state === 'recording') rec.current.stop(); setState('idle'); };
  useEffect(() => () => { run.current++; if (rec.current?.state === 'recording') rec.current.stop(); }, []);
  useEffect(() => {
    if (state !== 'recording') return;
    const t0 = Date.now(), t = setInterval(() => { const n = Math.floor((Date.now() - t0) / 1000); setS(n); if (n >= LONGEST && rec.current?.state === 'recording') rec.current.stop(); }, 250);
    return () => clearInterval(t);
  }, [state]);
  const start = async () => {
    hush();
    const me = ++run.current, mic = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch(() => null);
    if (me !== run.current) return mic?.getTracks().forEach(t => t.stop());
    if (!mic) return void toast.error('The microphone is blocked. Allow it in the browser and try again.');
    const parts: Blob[] = [], r = rec.current = new MediaRecorder(mic);
    r.ondataavailable = e => parts.push(e.data);
    r.onstop = async () => {
      mic.getTracks().forEach(t => t.stop());
      if (me !== run.current) return;
      setState('working');
      try {
        await saveMyVoice(await toWav(new Blob(parts, { type: r.mimeType })), lang);
        fresh(); setPref({ mine: true }); setOpen(false); toast.success('Your voice is ready.');
        void speak('my-voice', [hello]);
        queryClient.setQueryData(['voice'], { saved: true });
      } catch (e) { if (me === run.current) { toast.error((e as Error).message); setState('idle'); } }
    };
    r.start(); setS(0); setState('recording');
  };
  return (
    <Dialog open={open} onOpenChange={o => { if (state === 'working') return; setOpen(o); if (!o) cancel(); }}>
      <DialogTrigger asChild><Button variant="secondary"><Mic />Add my voice</Button></DialogTrigger>
      <DialogContent className="max-w-lg gap-5 p-7">
        <DialogTitle className="text-2xl font-medium">Read this aloud</DialogTitle>
        <DialogDescription className="text-base leading-7">Somewhere quiet, in the way you normally talk. {SHORTEST} to {LONGEST} seconds is enough.</DialogDescription>
        <p lang={lang} className="rounded-[20px] bg-muted p-5 text-lg leading-8">{script}</p>
        <label className="flex gap-3 text-[15px] leading-6"><input type="checkbox" checked={agreed} disabled={state !== 'idle'} onChange={e => setAgreed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--primary)]" />This is my own voice. Sarvam may keep a copy of it to read my lessons to me, until I delete it.</label>
        <div className="flex items-center gap-4">
          {state === 'recording'
            ? <Button variant="destructive" disabled={s < SHORTEST} onClick={() => rec.current?.stop()}><Square className="fill-current" />Done</Button>
            : <Button disabled={!agreed} busy={state === 'working'} onClick={() => void start()}>{state === 'idle' && <Mic />}{state === 'working' ? 'Making your voice' : 'Start reading'}</Button>}
          {state === 'recording' && <span role="timer" className="font-mono text-sm text-muted-foreground tabular-nums">0:{String(s).padStart(2, '0')}</span>}
          {state === 'working' && <span role="status" className="text-sm text-muted-foreground">About 15 seconds</span>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
