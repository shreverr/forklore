import { dictate, hear, Oops } from '@/server/ai';
import { reply, signedIn, spend } from '@/server/session';

/** A short recording becomes clean text via Sarvam Dictate (with lesson vocab) or verbatim via Saaras v4. */
export const POST = (req: Request) => reply(async () => {
  const user = await signedIn(req), q = new URL(req.url).searchParams;
  spend(user.id, 3);
  const audio = await req.arrayBuffer();
  if (audio.byteLength > 5 << 20) throw new Oops(413, 'That recording is too long.');
  if (audio.byteLength < 500) throw new Oops(400, 'Nothing was recorded.');
  const type = (req.headers.get('content-type') ?? 'audio/webm').split(';')[0];
  if (q.get('mode') === 'saaras') return Response.json(await hear(audio, type));
  const rawVocab = q.get('vocab');
  let vocab: string[] = [];
  if (rawVocab) { try { const parsed: unknown = JSON.parse(rawVocab); if (Array.isArray(parsed)) vocab = parsed.filter((x): x is string => typeof x === 'string').slice(0, 60); } catch {} }
  const lang = q.get('lang') ?? undefined, context = q.get('context')?.slice(0, 400) ?? undefined;
  if (q.get('mode') === 'dictate') return Response.json(await dictate(audio, type, { lang, vocab, context }));
  return Response.json(await hear(audio, type));
});
