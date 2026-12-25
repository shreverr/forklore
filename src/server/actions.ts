// Everything the page can ask the server to do with JSON. The client gets its types from here.
import 'server-only';
import { z } from 'zod';
import { isLang, LANGS, type Lang } from '@/lib/langs';
import type { Skills } from '@/lib/logic';
import type { GoalCard, Lesson, PlanItem } from '@/lib/schemas';
import type { CourseRow, LessonRow, LessonState } from '@/lib/types';
import { claude, Oops, quick, reason, say, translate } from './ai';
import { blindCheck, checkLesson } from './check';
import * as P from './prompts';
import { must, spend, underLimit, type User } from './session';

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
const writing = ((globalThis as { forkloreWriting?: Map<string, Promise<LessonRow>> }).forkloreWriting ??= new Map());

async function writeLesson(u: User, course_id: string, key: string): Promise<LessonRow> {
  const old = (await u.db.from('lessons').select('*').eq('course_id', course_id).eq('key', key).maybeSingle()).data as LessonRow | null;
  if (old) return old;
  const c = (await u.db.from('courses').select('*').eq('id', course_id).maybeSingle()).data as CourseRow | null;
  const item = c?.syllabus.find(x => x.id === key);
  if (!c || !item) throw new Oops(404, 'That lesson is not in this course.');
  await underLimit(u.db, 'lessons', Number(process.env.DAILY_LESSONS) || 8);
  spend(u.id, 50);
  const [pages, past] = await Promise.all([pagesOf(u, c.upload_id), u.db.from('lessons').select('title:data->title,state').eq('course_id', course_id).then(must)]);
  const earlier = (past as unknown as { title: string; state: LessonState }[]).map(p => ({ title: p.title, quiz: p.state.quiz?.map(q => ({ idea: q.idea, right: q.ok, sure: q.sure })) }));
  const ask = P.lesson({ goal: c.goal, skills: c.skills, plan: c.syllabus.map(x => x.title), item, earlier, pages, web: !pages });

  let data: Lesson, problem = '';
  for (let n = 1; ; n++) {
    const raw = await claude({ ...ask, prompt: ask.prompt + problem });
    try {
      const { lesson, notes } = checkLesson(raw, pages);
      notes.push(...await blindCheck(lesson, (qs, taught) => reason(P.solveAloud(qs, taught)), (qs, taught) => claude(P.solve(qs, taught))));
      if (notes.length) console.log(`lesson "${lesson.title}":`, notes);
      data = lesson; break;
    } catch (e) {
      if (e instanceof Oops) throw e;
      const why = e instanceof Error ? e.message : String(e);
      console.error('lesson rejected:', why);
      if (n === 2) throw new Oops(502, 'This lesson did not pass its checks. Please try again.');
      problem = `\nAn earlier attempt was rejected: ${why}. Avoid that.`;
    }
  }
  return must(await u.db.from('lessons').insert({ course_id, key, data }).select().single()) as LessonRow;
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
    const id = `${u.id}:${course_id}:${key}`, going = writing.get(id);
    if (going) return going;
    const job = writeLesson(u, course_id, key).finally(() => writing.delete(id));
    writing.set(id, job);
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
