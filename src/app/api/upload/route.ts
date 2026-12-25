import { langOr } from '@/lib/langs';
import { findQuote } from '@/lib/logic';
import type { Overview } from '@/lib/schemas';
import { claude, Oops, readPaper } from '@/server/ai';
import { overview } from '@/server/prompts';
import { must, reply, signedIn, spend, underLimit } from '@/server/session';

const MB = 1 << 20;
export type Upload = { id: string; name: string; overview: Overview; unread: number[]; pages: number };

/** A paper is read page by page, saved, and summarised. Every summary line is tied to a quote that is really in the file. */
export const POST = (req: Request) => reply(async () => {
  const user = await signedIn(req), q = new URL(req.url).searchParams, name = (q.get('name') ?? '').slice(0, 200);
  if (!/\.(pdf|docx|txt|md|png|jpe?g)$/i.test(name)) throw new Oops(400, 'Use a PDF, Word, text or image file.');
  if (Number(req.headers.get('content-length')) > 50 * MB) throw new Oops(413, 'That is too large. The limit is 50 MB.');
  await underLimit(user.db, 'uploads', Number(process.env.DAILY_UPLOADS) || 4);
  spend(user.id, 50);
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 50 * MB) throw new Oops(413, 'That is too large. The limit is 50 MB.');
  const pages = (await readPaper(buf, name, langOr(q.get('lang')))).map(p => p.replaceAll('\0', ''));
  if (pages.join('').trim().length < 200) throw new Oops(422, 'No readable text was found in this file.');
  const row = must(await user.db.from('uploads').insert({ name, pages }).select('id').single()), o = await claude(overview(pages));
  const seen = (p: { text: string; quote: string }) => ({ ...p, page: findQuote(pages, p.quote) });
  const out: Upload = {
    id: row.id, name, pages: pages.length, unread: pages.flatMap((p, i) => (p.trim() ? [] : [i + 1])),
    overview: { title: o.title, question: seen(o.question), did: seen(o.did), found: seen(o.found), limits: seen(o.limits) },
  };
  return Response.json(out);
});
