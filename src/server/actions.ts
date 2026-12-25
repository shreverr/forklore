// Everything the page can ask the server to do with JSON. The client gets its types from here.
import 'server-only';
import { z } from 'zod';
import { isDoc, isPending, marksOf, type Block, type Doc, type Pending } from '@/lib/interactive';
import { isLang, LANGS, type Lang } from '@/lib/langs';
import type { Skills } from '@/lib/logic';
import type { GoalCard, Lesson, PlanItem } from '@/lib/schemas';
import type { CourseRow, LessonRow } from '@/lib/types';
import { claude, Oops, quick, reason, say, translate } from './ai';
import { blindCheck, checkDraft, checkKeys, checkLesson, type Solver } from './check';
import * as P from './prompts';
import { must, spend, underLimit, type User } from './session';
import { tryOut } from './tryout';

const lang = z.custom<Lang>(isLang).catch('en-IN');
const line = (max: number) => z.string().trim().min(1).transform(s => s.slice(0, max));
const small = <T extends z.ZodType>(s: T, max = 20000) => s.refine(v => JSON.stringify(v ?? null).length <= max, 'That is too long.');
const uploadId = z.uuid().nullish();
const goal = small(z.looseObject({ can: z.string() }));
const skills = small(z.record(z.string(), z.enum(['solid', 'shaky', 'new'])));
const context = z.object({ goal: z.string().max(1500), lesson: z.string().max(500), passage: z.string().max(3000) });

const pagesOf = async ({ db }: User, id?: string | null): Promise<string[] | null> => (id ? must(await db.from('uploads').select('pages').eq('id', id).single()).pages : null);
const action = <I extends z.ZodType, R>(input: I, run: (u: User, v: z.infer<I>) => Promise<R> | R) => ({ input, run });

/* ---------- Writing a lesson: one job per lesson, however many times the page asks ---------- */
const jobs = ((globalThis as { forkloreJobs?: { writing: Map<string, Promise<LessonRow>>; building: Set<string> } }).forkloreJobs ??= { writing: new Map(), building: new Set() });

/** Tries twice, and tells the second try what was wrong with the first. */
async function twice<T extends z.ZodType, R>(ask: P.Ask<T>, check: (raw: z.infer<T>) => Promise<R>): Promise<R> {
  let problem = '';
  for (let n = 1; ; n++) {
    const raw = await claude({ ...ask, prompt: ask.prompt + problem });
    try { return await check(raw); } catch (e) {
      if (e instanceof Oops) throw e;
      const why = e instanceof Error ? e.message : String(e);
      console.error('lesson rejected:', why);
      if (n === 2) throw new Oops(502, 'This lesson did not pass its checks. Please try again.');
      problem = `\nAn earlier attempt was rejected: ${why}. Avoid that.`;
    }
  }
}

/** Writes the interactive a brief asks for, until it can play itself to the end in a browser. After three tries the learner gets text instead. */
async function build(doc: Doc, at: number, skills: Skills): Promise<Block> {
  const brief = P.interactive(doc, at, skills), { instead } = doc.blocks[at] as Pending;
  let next = brief;
  for (let n = 1; n <= 3; n++) {
    const raw = await claude(next), made = { words: Object.fromEntries(raw.words.map(w => [w.key, w.text])), code: raw.code }, problems = await tryOut(made);
    if (!problems.length) { console.log(`interactive ${at} of "${doc.title}": passed on try ${n}`); return { kind: 'interactive', ...made }; }
    console.log(`interactive ${at} of "${doc.title}", try ${n}:`, problems);
    next = P.repair(brief, raw, problems);
  }
  return { kind: 'text', text: instead };
}

/** Builds what is still missing from a saved document and saves each piece as it is ready, so the learner can start reading at once.
    ponytail: runs in this process. After a restart, opening the lesson starts it again. Needs a job queue on serverless hosts. */
function buildRest(u: User, row: LessonRow, skills: Skills) {
  if (!isDoc(row.data) || jobs.building.has(row.id) || !row.data.blocks.some(isPending)) return;
  jobs.building.add(row.id);
  const doc = row.data, blocks = [...doc.blocks];
  let saving = Promise.resolve();
  const all = blocks.map(async (b, at) => {
    if (!isPending(b)) return;
    blocks[at] = await build(doc, at, skills);
    saving = saving.then(async () => { must(await u.db.from('lessons').update({ data: { ...doc, blocks } }).eq('id', row.id).select('id')); });
    await saving;
  });
  void Promise.allSettled(all).then(done => { jobs.building.delete(row.id); done.forEach(d => { if (d.status === 'rejected') console.error('interactive not built:', d.reason); }); });
}

async function writeLesson(u: User, course_id: string, key: string): Promise<LessonRow> {
  const c = (await u.db.from('courses').select('*').eq('id', course_id).maybeSingle()).data as CourseRow | null;
  const old = c && (await u.db.from('lessons').select('*').eq('course_id', course_id).eq('key', key).maybeSingle()).data as LessonRow | null;
  if (old) { buildRest(u, old, c.skills); return old; }
  const item = c?.syllabus.find(x => x.id === key);
  if (!c || !item) throw new Oops(404, 'That lesson is not in this course.');
  await underLimit(u.db, 'lessons', Number(process.env.DAILY_LESSONS) || 8);
  spend(u.id, 50);
  const [pages, past] = await Promise.all([pagesOf(u, c.upload_id), u.db.from('lessons').select('data,state').eq('course_id', course_id).then(must)]);
  const earlier = (past as Pick<LessonRow, 'data' | 'state'>[]).map(({ data: d, state }) => ({ title: d.title, quiz: (state.quiz ?? (isDoc(d) && state.picks ? marksOf(d, state.picks) : undefined))?.map(q => ({ idea: q.idea, right: q.ok, sure: q.sure })) }));
  const about = { goal: c.goal, skills: c.skills, plan: c.syllabus.map(x => x.title), item, earlier }, note = (title: string, notes: string[]) => { if (notes.length) console.log(`lesson "${title}":`, notes); };
  const second: Solver = (qs, taught) => reason(P.solveAloud(qs, taught)), third: Solver = (qs, taught) => claude(P.solve(qs, taught));

  const data: Lesson | Doc = pages
    ? await twice(P.lesson({ ...about, pages, web: false }), async raw => { const { lesson, notes } = checkLesson(raw, pages); notes.push(...await blindCheck(lesson, second, third)); note(lesson.title, notes); return lesson; })
    : await twice(P.draft(about), async raw => { const { doc, notes } = checkDraft(raw); notes.push(...await checkKeys(doc, second, third)); note(doc.title, notes); return doc; });
  const row = must(await u.db.from('lessons').insert({ course_id, key, data }).select().single()) as LessonRow;
  buildRest(u, row, c.skills);
  return row;
}

export const ACTIONS = {
  translate: action(z.object({ texts: small(z.array(z.string()).max(400), 60000), lang }), (u, { texts, lang }) => { spend(u.id); return translate(texts, lang).then(t => ({ texts: t })); }),
  tts: action(z.object({ text: line(2400), lang }), (u, { text, lang }) => { spend(u.id); return say(text, lang); }),

  questions: action(z.object({ goal: line(1500) }), (u, { goal }) => { spend(u.id, 5); return claude(P.goalQuestions(goal)); }),
  card: action(z.object({ goal: line(1500), answers: small(z.array(z.object({ question: z.string(), answer: z.string() }))) }), (u, v): Promise<GoalCard> => { spend(u.id, 10); return claude(P.goalCard(v.goal, v.answers)); }),
  level: action(z.object({ goal, upload_id: uploadId }), async (u, v) => {
    const pages = await pagesOf(u, v.upload_id); spend(u.id, 10);
    const { questions } = await claude(P.levelCheck(v.goal, pages));
    return questions.filter(q => q.right >= 0 && q.right < q.options.length);
  }),
  syllabus: action(z.object({ goal, skills, upload_id: uploadId, done: z.array(z.object({ id: z.string(), title: z.string() })).max(40).optional() }), async (u, v): Promise<PlanItem[]> => {
    const pages = await pagesOf(u, v.upload_id); spend(u.id, 10);
    const { lessons } = await claude(P.syllabus({ ...v, skills: v.skills as Skills, pages })), used = new Set(v.done?.map(d => d.id));
    lessons.forEach((x, i) => { const was = x.id; let id = was; while (used.has(id)) id = `${was}-${i + 1}`; used.add(id); x.id = id; });
    return lessons;
  }),
  lesson: action(z.object({ course_id: z.uuid(), key: line(100) }), (u, { course_id, key }) => {
    const id = `${u.id}:${course_id}:${key}`, going = jobs.writing.get(id);
    if (going) return going;
    const job = writeLesson(u, course_id, key).finally(() => jobs.writing.delete(id));
    jobs.writing.set(id, job);
    return job;
  }),

  fork: action(context.extend({ text: line(300) }), async (u, c) => {
    spend(u.id, 5);
    const f = await claude(P.fork(c));
    if (!(f.right in f.options)) throw new Oops(502, 'That explanation did not come out right. Please try again.');
    return f;
  }),
  feedback: action(z.object({ prompt: z.string().max(2000), points: z.array(z.string().max(1000)).max(6), answer: line(4000) }), (u, c) => { spend(u.id, 5); return claude(P.feedback(c)); }),
  grade: action(z.object({ q: z.string().max(2000), answer: z.string().max(500), accept: z.array(z.string().max(500)).max(20).optional(), given: line(500) }), (u, c) => { spend(u.id, 3); return claude(P.grade(c)); }),

  peek: action(context.extend({ text: line(300), lang }), (u, c) => { spend(u.id, 2); return quick(P.peek(c, LANGS[c.lang].name)); }),
  ask: action(context.extend({ text: line(1000), lang, upload_id: uploadId }), async (u, c) => {
    spend(u.id, 2);
    const pages = await pagesOf(u, c.upload_id);
    let paper: string | undefined;
    if (pages) {   // ponytail: word overlap picks the pages, embeddings if answers miss passages
      const words = [...new Set(`${c.text} ${c.passage}`.toLowerCase().match(/\p{L}{5,}/gu))];
      paper = pages.map((p, i) => ({ i, p, n: words.filter(w => p.toLowerCase().includes(w)).length })).sort((a, b) => b.n - a.n).slice(0, 5).map(x => `[page ${x.i + 1}] ${x.p}`).join('\n').slice(0, 24000);
    }
    return quick(P.answer({ ...c, paper }, LANGS[c.lang].name));
  }),
};
export type Actions = typeof ACTIONS;
