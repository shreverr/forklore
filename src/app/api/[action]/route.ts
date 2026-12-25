import { ACTIONS } from '@/server/actions';
import { Oops } from '@/server/ai';
import { reply, signedIn } from '@/server/session';

/** One door for every JSON action: sign-in, input check, then a JSON, audio or streamed text reply. */
export const POST = (req: Request, { params }: { params: Promise<{ action: string }> }) => reply(async () => {
  const { action } = await params;
  if (!Object.hasOwn(ACTIONS, action)) throw new Oops(404, 'Not found.');
  const user = await signedIn(req);
  if (Number(req.headers.get('content-length')) > 1 << 20) throw new Oops(413, 'That is too large.');
  const { input, run } = ACTIONS[action as keyof typeof ACTIONS];
  const v = input.safeParse(await req.json().catch(() => null));
  if (!v.success) throw new Oops(400, v.error.issues[0]?.message === 'That is too long.' ? 'That is too long.' : 'Something in that request was missing or too long.');
  const out: unknown = await (run as (u: typeof user, v: unknown) => unknown)(user, v.data);

  if (Buffer.isBuffer(out)) return new Response(new Uint8Array(out), { headers: { 'content-type': 'audio/mpeg' } });
  if (out && typeof out === 'object' && Symbol.asyncIterator in out) {
    const it = out as AsyncGenerator<string>, first = await it.next(), enc = new TextEncoder();   // errors before the first word still get a proper status
    return new Response(new ReadableStream({
      start(c) { if (first.done) c.close(); else c.enqueue(enc.encode(first.value)); },
      async pull(c) { try { const { done, value } = await it.next(); if (done) c.close(); else c.enqueue(enc.encode(value)); } catch (e) { c.error(e); } },
      cancel() { void it.return(undefined); },
    }), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  }
  return Response.json(out);
});
