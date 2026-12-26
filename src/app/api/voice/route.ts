import { langOr } from '@/lib/langs';
import { Oops } from '@/server/ai';
import { reply, signedIn, spend } from '@/server/session';
import { saveVoice } from '@/server/voices';

/** A WAV recording of the learner reading aloud becomes their own voice, once they have agreed to it. */
export const POST = (req: Request) => reply(async () => {
  const user = await signedIn(req), q = new URL(req.url).searchParams;
  if (q.get('agreed') !== 'yes') throw new Oops(400, 'Tick the box to agree first.');
  if (Number(req.headers.get('content-length')) > 5 << 20) throw new Oops(413, 'That recording is too long.');
  spend(user.id, 100);
  const audio = await req.arrayBuffer();
  if (audio.byteLength > 5 << 20) throw new Oops(413, 'That recording is too long.');
  await saveVoice(user.id, audio, langOr(q.get('lang')));
  return Response.json({ saved: true });
});
