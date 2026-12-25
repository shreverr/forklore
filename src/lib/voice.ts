import { createStore, useSelector } from '@tanstack/react-store';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { speech, transcribe } from './api';
import { queryClient } from './query';
import { ensureUser } from './session';
import { prefs } from './stores';

/** English clips that ship with the app, by their text. */
export const recorded = new Map<string, string>();
/** Address of an audio clip in the learner's language, fetched once per visit. */
export const clip = (text: string): Promise<string> => {
  const { lang } = prefs.get(), ready = lang === 'en-IN' && recorded.get(text);
  if (ready) return Promise.resolve(ready);
  return queryClient.fetchQuery({ queryKey: ['clip', lang, text], queryFn: async () => URL.createObjectURL(await speech({ text, lang })), staleTime: Infinity, gcTime: Infinity });
};

/* ---------- Read aloud: one voice at a time ---------- */
const talk = createStore<{ id: string | null; loading: boolean }>({ id: null, loading: false });
let audio: HTMLAudioElement | null = null;
export function hush() { audio?.pause(); audio = null; talk.setState(() => ({ id: null, loading: false })); }
async function speak(id: string, texts: string[]) {
  hush();
  if (!await ensureUser()) return;
  const me = audio = new Audio();
  talk.setState(() => ({ id, loading: true }));
  try {
    for (const t of texts) {
      me.src = await clip(t.slice(0, 2400));
      if (audio !== me) return;
      talk.setState(() => ({ id, loading: false }));
      await new Promise<void>((ok, no) => { me.onended = () => ok(); me.onpause = () => { if (audio !== me) ok(); }; me.onerror = () => no(Error('The audio could not be played.')); me.play().catch(no); });
      if (audio !== me) return;
    }
  } catch (e) { if (audio === me) toast.error((e as Error).message); }
  if (audio === me) hush();
}
export function useListen(id: string, texts: string[]) {
  const { id: now, loading } = useSelector(talk);
  return { on: now === id, loading: now === id && loading, toggle: () => (now === id ? hush() : void speak(id, texts)) };
}

/* ---------- Speak instead of typing ---------- */
export function useMic(onText: (text: string) => void) {
  const [state, setState] = useState<'idle' | 'recording' | 'working'>('idle'), rec = useRef<MediaRecorder | null>(null);
  const toggle = async () => {
    if (rec.current) return rec.current.stop();
    if (!await ensureUser()) return;
    const mic = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch(() => null);
    if (!mic) return void toast.error('The microphone is blocked. Allow it in the browser, or type instead.');
    const parts: Blob[] = [], r = rec.current = new MediaRecorder(mic);
    const end = setTimeout(() => r.state === 'recording' && r.stop(), 28000);   // Sarvam's direct endpoint takes 30 seconds; press again to add more
    r.ondataavailable = e => parts.push(e.data);
    r.onstop = async () => {
      clearTimeout(end); mic.getTracks().forEach(t => t.stop()); rec.current = null; setState('working');
      try { const { text } = await transcribe(new Blob(parts, { type: r.mimeType })); if (!text) throw Error('No words were heard. Try again a little closer.'); onText(text); }
      catch (e) { toast.error((e as Error).message); }
      setState('idle');
    };
    r.start(); setState('recording');
  };
  return { state, toggle };
}
