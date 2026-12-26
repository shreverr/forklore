// A learner's own voice, cloned by Sarvam. It is kept there under the learner's id, so nobody can ask for another person's voice and nothing is stored here.
import 'server-only';
import type { Lang } from '@/lib/langs';
import { Oops } from './ai';

type Voice = { id: string; name: string };
const nameOf = (user: string) => `forklore-${user}`;
const known = ((globalThis as { forkloreVoices?: Map<string, string | null> }).forkloreVoices ??= new Map());

async function call(path: string, method = 'GET', body?: FormData, wait = 20000): Promise<Response> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Oops(503, 'Add SARVAM_API_KEY to .env to use your own voice.');
  return fetch((process.env.SARVAM_URL || 'https://api.sarvam.ai') + path, { method, body, cache: 'no-store', signal: AbortSignal.timeout(wait), headers: { 'api-subscription-key': key } })
    .catch((e: Error) => { console.error('voices', path, e.message); throw new Oops(502, 'Sarvam could not be reached. Check the connection and try again.'); });
}
async function failed(what: string, r: Response): Promise<Oops> {
  const j = await r.json().catch(() => ({})) as { error?: { code?: string; message?: string; failure_reasons?: string[] } };
  console.error('voices', what, r.status, j.error?.code, j.error?.message);
  if (r.status === 422) return new Oops(422, j.error?.failure_reasons?.slice(0, 2).join(' ') || 'That recording was not clear enough. Try again somewhere quieter.');
  if (j.error?.code === 'TIER_LIMIT_REACHED') return new Oops(429, 'No more voices can be saved right now. Twig’s voice still works.');
  return r.status === 402 ? new Oops(402, 'The Sarvam account is out of credits.') : r.status === 429 ? new Oops(429, 'Sarvam is busy. Wait a minute and try again.') : new Oops(502, 'Sarvam could not do that. Please try again.');
}

/** The name filter also matches parts of names, so the exact one is picked here. */
async function voicesOf(user: string): Promise<Voice[]> {
  const r = await call(`/voices?${new URLSearchParams({ name: nameOf(user) })}`);
  if (!r.ok) throw await failed('list', r);
  return ((await r.json()).data?.voices ?? []).filter((v: Voice) => v.name === nameOf(user));
}
async function remove(user: string, list: Voice[]) {
  for (const v of list) { const r = await call(`/voices/delete/${v.id}`, 'DELETE'); if (!r.ok && r.status !== 404) { known.delete(user); throw await failed('delete', r); } }
}

export async function voiceOf(user: string): Promise<string | null> {
  if (!process.env.SARVAM_API_KEY) return null;
  if (!known.has(user)) known.set(user, (await voicesOf(user))[0]?.id ?? null);
  return known.get(user) ?? null;
}

/** Saves a new voice first and removes the old one after, so a bad recording never costs the learner the voice they had. */
export async function saveVoice(user: string, audio: ArrayBuffer, lang: Lang) {
  const head = Buffer.from(audio.slice(0, 44)), seconds = head.length === 44 && head.toString('latin1', 0, 4) === 'RIFF' ? (audio.byteLength - 44) / head.readUInt32LE(28) : 0;
  if (!(seconds >= 6 && seconds <= 31)) throw new Oops(400, 'Read aloud for 6 to 30 seconds.');
  const old = await voicesOf(user), f = new FormData();
  f.set('file', new Blob([audio], { type: 'audio/wav' }), 'voice.wav'); f.set('name', nameOf(user)); f.set('language', lang);
  const r = await call('/voices/create', 'POST', f, 90000);
  if (!r.ok) throw await failed('create', r);
  known.set(user, (await r.json()).data.voice_id);
  await remove(user, old).catch(() => {});   // the new voice is saved, and dropVoice removes any that stay behind
}

export async function dropVoice(user: string) {
  if (!process.env.SARVAM_API_KEY) return;
  await remove(user, await voicesOf(user));
  known.set(user, null);
}

/** Speech in the learner's own voice, or null when they have none. Never kept on disk: when the voice is deleted, nothing said in it stays. */
export async function sayAs(user: string, text: string, lang: Lang): Promise<Buffer | null> {
  const id = await voiceOf(user);
  if (!id) return null;
  const parts: Buffer[] = [];
  for (const part of text.match(/.{1,900}(?:[.!?।]\s|$)|.{1,900}/gs) ?? []) {   // Sarvam takes 1,000 characters at a time
    const f = new FormData();
    f.set('voice_id', id); f.set('text', part); f.set('language_code', lang); f.set('output_audio_codec', 'mp3');
    const r = await call('/voices/clone', 'POST', f, 60000);
    if (r.status === 404) { known.delete(user); return null; }
    if (!r.ok) throw await failed('speak', r);
    parts.push(Buffer.from((await r.json()).audio_b64, 'base64'));
  }
  return Buffer.concat(parts);
}
