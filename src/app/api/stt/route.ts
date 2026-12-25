import { hear, Oops } from '@/server/ai';
import { reply, signedIn, spend } from '@/server/session';

/** A short recording becomes text, in whatever language was spoken. */
export const POST = (req: Request) => reply(async () => {
  const user = await signedIn(req);
  spend(user.id, 3);
  const audio = await req.arrayBuffer();
  if (audio.byteLength > 5 << 20) throw new Oops(413, 'That recording is too long.');
  if (audio.byteLength < 500) throw new Oops(400, 'Nothing was recorded.');
  return Response.json(await hear(audio, (req.headers.get('content-type') ?? 'audio/webm').split(';')[0]));
});
