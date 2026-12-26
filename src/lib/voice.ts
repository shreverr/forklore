import { createStore, useSelector } from '@tanstack/react-store';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { speech, transcribe, type TranscribeOpts, type TranscribeResult } from './api';
import type { Lang } from './langs';
import { queryClient } from './query';
import { ensureUser } from './session';
import { prefs } from './stores';

/** English clips that ship with the app, by their text. */
export const recorded = new Map<string, string>();
/** Address of an audio clip in the learner's language, fetched once per visit. */
export const clip = (text: string, langOverride?: Lang): Promise<string> => {
  const lang = langOverride ?? prefs.get().lang, { mine } = prefs.get(), ready = !mine && lang === 'en-IN' && recorded.get(text);
  if (ready) return Promise.resolve(ready);
  return queryClient.fetchQuery({ queryKey: ['clip', lang, text, mine], queryFn: async () => URL.createObjectURL(await speech({ text, lang, mine })), staleTime: Infinity, gcTime: Infinity });
};

/* ---------- Read aloud: one voice at a time ---------- */
const talk = createStore<{ id: string | null; loading: boolean }>({ id: null, loading: false });
let audio: HTMLAudioElement | null = null;
export function hush() { audio?.pause(); audio = null; talk.setState(() => ({ id: null, loading: false })); }
export async function speak(id: string, texts: string[], langOverride?: Lang) {
  hush();
  if (!await ensureUser()) return;
  const me = audio = new Audio();
  talk.setState(() => ({ id, loading: true }));
  try {
    for (const t of texts) {
      me.src = await clip(t.slice(0, 2400), langOverride);
      if (audio !== me) return;
      talk.setState(() => ({ id, loading: false }));
      await new Promise<void>((ok, no) => { me.onended = () => ok(); me.onpause = () => { if (audio !== me) ok(); }; me.onerror = () => no(Error('The audio could not be played.')); me.play().catch(no); });
      if (audio !== me) return;
    }
  } catch (e) { if (audio === me) toast.error((e as Error).message); }
  if (audio === me) hush();
}
export function useListen(id: string, texts: string[], lang?: Lang) {
  const { id: now, loading } = useSelector(talk);
  return { on: now === id, loading: now === id && loading, toggle: () => (now === id ? hush() : void speak(id, texts, lang)) };
}

/* ---------- Speak instead of typing ---------- */
export function useMic(onText: (text: string) => void, opts?: TranscribeOpts & { onResult?: (res: TranscribeResult) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'working'>('idle'), rec = useRef<MediaRecorder | null>(null), run = useRef(0), now = useRef({ onText, opts });
  useEffect(() => { now.current = { onText, opts }; });   // the learner may type or switch language while speaking
  const halt = () => { if (rec.current?.state === 'recording') rec.current.stop(); };
  /** Turns the microphone off and forgets what was said. */
  const cancel = () => { run.current++; halt(); setState('idle'); };
  useEffect(() => () => { run.current++; halt(); }, []);
  const toggle = async () => {
    if (rec.current) return halt();
    if (!await ensureUser()) return;
    const me = ++run.current;
    const mic = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch(() => null);
    if (me !== run.current) return mic?.getTracks().forEach(t => t.stop());
    if (!mic) return void toast.error('The microphone is blocked. Allow it in the browser, or type instead.');
    const parts: Blob[] = [], r = rec.current = new MediaRecorder(mic);
    const end = setTimeout(() => r.state === 'recording' && r.stop(), 28000);   // Sarvam's direct endpoint takes 30 seconds; press again to add more
    r.ondataavailable = e => parts.push(e.data);
    r.onstop = async () => {
      clearTimeout(end); mic.getTracks().forEach(t => t.stop()); rec.current = null;
      if (me !== run.current) return;
      setState('working');
      try {
        const res = await transcribe(new Blob(parts, { type: r.mimeType }), now.current.opts);
        if (me !== run.current) return;
        if (!res.text) throw Error('No words were heard. Try again a little closer.');
        now.current.onText(res.text);
        now.current.opts?.onResult?.(res);
      }
      catch (e) { if (me === run.current) toast.error((e as Error).message); }
      if (me === run.current) setState('idle');
    };
    r.start(); setState('recording');
  };
  return { state, toggle, cancel };
}
