// Typed calls to our own server. Names, inputs and results come from server/actions.ts.
import type { z } from 'zod';
import type { Actions } from '@/server/actions';
import type { Upload } from '@/app/api/upload/route';
import { supabase } from './supabase';

type Name = keyof Actions;
type Input<K extends Name> = z.input<Actions[K]['input']>;
type Output<K extends Name> = Awaited<ReturnType<Actions[K]['run']>>;

async function post(path: string, body: BodyInit, type: string): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw Error('Please sign in first.');
  const r = await fetch(`/api/${path}`, { method: 'POST', headers: { authorization: `Bearer ${session.access_token}`, 'content-type': type }, body })
    .catch(() => { throw Error('The server did not answer. Check the connection and try again.'); });
  if (!r.ok) throw Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'Something went wrong. Please try again.');
  return r;
}
const send = <K extends Name>(name: K, input: Input<K>) => post(name, JSON.stringify(input), 'application/json');

type StreamAction = 'peek' | 'ask' | 'reexplain' | 'projectCoach';
export const api = async <K extends Exclude<Name, 'tts' | StreamAction>>(name: K, input: Input<K>): Promise<Output<K>> => (await send(name, input)).json();
export const speech = async (input: Input<'tts'>): Promise<Blob> => (await send('tts', input)).blob();
export const upload = async (file: File): Promise<Upload> => (await post(`upload?${new URLSearchParams({ name: file.name, lang: 'en-IN' })}`, file, 'application/octet-stream')).json();
export const saveMyVoice = async (wav: Blob, lang: string): Promise<void> => { await post(`voice?${new URLSearchParams({ lang, agreed: 'yes' })}`, wav, 'audio/wav'); };

/** Calls to Twig go through the voice agent SDK, which needs the session as a header. */
export const callHeaders = async () => ({ authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token ?? ''}` });
export const callsOn = async (): Promise<{ on: boolean }> => { const r = await fetch('/api/call', { headers: await callHeaders() }); return r.ok ? r.json() : { on: false }; };

export type TranscribeOpts = { mode?: 'dictate' | 'saaras'; lang?: string; vocab?: string[]; context?: string };
export type TranscribeResult = { text: string; transcript?: string; lang: string; engine?: 'dictate' | 'saaras' };
export const transcribe = async (audio: Blob, opts?: TranscribeOpts): Promise<TranscribeResult> => {
  const params = new URLSearchParams();
  if (opts?.mode) params.set('mode', opts.mode);
  if (opts?.lang) params.set('lang', opts.lang);
  if (opts?.vocab?.length) params.set('vocab', JSON.stringify(opts.vocab.slice(0, 60)));
  if (opts?.context) params.set('context', opts.context.slice(0, 400));
  const qs = params.toString();
  return (await post(qs ? `stt?${qs}` : 'stt', audio, audio.type)).json();
};

/** The model sometimes repeats the clicked words with the tag they came in. */
export const tidy = (t: string) => t.replace(/<(notes|passage|learner|paper)>[^<]*<\/\1>\s*/g, '').replace(/<\/?(notes|passage|learner|paper)>/g, '').replace(/^<[^>]*$/, '');

/** Quick answers arrive word by word. onText gets everything so far. */
export async function stream<K extends StreamAction>(name: K, input: Input<K>, onText: (all: string) => void): Promise<string> {
  const r = await send(name, input), reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let all = '';
  for (;;) { const { done, value } = await reader.read(); if (done) break; all += value; onText(tidy(all)); }
  if (!all) throw Error('No answer came back. Please try again.');
  return tidy(all);
}
