// Nothing the AI writes reaches a learner until it has been through here.
import type { z } from 'zod';
import { findQuote, formula, sameNumber } from '@/lib/logic';
import type { Block, Doc, Quiz } from '@/lib/interactive';
import type { Draft, Lesson as LessonSchema, Lesson } from '@/lib/schemas';

type Choice = { options?: string[]; right?: number };
type Kind = 'choice' | 'number' | 'text';
type Answerable = Choice & { answer?: string };
const inRange = (q: Choice) => Array.isArray(q.options) && q.options.length > 1 && Number.isInteger(q.right) && q.right! >= 0 && q.right! < q.options.length;
const usable = (q: Answerable, kind: Kind) => (kind === 'choice' ? inRange(q) : kind === 'number' ? !isNaN(parseFloat(q.answer ?? '')) && sameNumber(q.answer, q.answer) : !!q.answer);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/** Repairs small faults, drops what cannot be trusted, and throws if too little is left to teach from. */
export function checkLesson(raw: z.infer<typeof LessonSchema>, pages: string[] | null): { lesson: Lesson; notes: string[] } {
  const l: Lesson = structuredClone(raw), notes: string[] = [];
  const drop = (why: string) => { notes.push(why); return false; };

  // Forks: clean ids, and every marked word must lead somewhere.
  l.forks = l.forks.filter(f => inRange(f) || drop(`fork ${f.id}: no valid check`)).map(f => ({ ...f, id: slug(f.id) || slug(f.title) }));
  const ids = new Set(l.forks.map(f => f.id));
  const marks = (s: string) => s.replace(/\{([^{}|]+)\|([^{}]+)\}/g, (_, id: string, words: string) => (ids.has(slug(id)) ? `{${slug(id)}|${words}}` : words)).replace(/\{([^{}|]*)\}/g, '$1');
  l.forks.forEach(f => { f.body = f.body.map(marks); });
  l.read = l.read.map(r => ({ ...r, text: marks(r.text) }));
  if (pages) l.read = l.read.filter(r => {
    if (r.label !== 'paper') { delete r.quote; return true; }
    r.page = findQuote(pages, r.quote ?? '');
    return r.page > 0 || drop(`quote not in the paper: ${r.quote}`);
  });
  else l.read.forEach(r => { r.label = 'background'; delete r.quote; });
  if (!l.read.length) throw Error('nothing left to read');
  if (!inRange(l.predict)) throw Error('the opening question has no valid answer');

  l.video = l.video.filter(c => {
    const s = c.scene, known = new Set(s.parts.map(p => p.id));
    if (known.size !== s.parts.length) return drop(`video "${c.title}": repeated part ids`);
    s.edges = (s.edges ?? []).filter(e => known.has(e.from) && known.has(e.to) && e.from !== e.to);
    if (s.kind === 'bars' && (s.parts.some(p => !((p.value ?? -1) >= 0)) || !s.parts.some(p => p.value! > 0))) return drop(`video "${c.title}": bars without values`);
    if (s.kind === 'grid' && s.parts.some(p => !(p.row! >= 0 && p.row! < 8 && p.col! >= 0 && p.col! < 8))) return drop(`video "${c.title}": grid cells out of place`);
    if (s.kind === 'compare') s.parts.forEach(p => { p.col = Math.max(0, Math.min((s.heads?.length || 2) - 1, p.col ?? 0)); });
    c.lines.forEach(x => { x.show = x.show.filter(i => known.has(i)); });
    if (c.question && !inRange(c.question)) c.question = null;
    return true;
  });
  if (!l.video.length) throw Error('no usable video chapter');

  const x = l.explore!;
  if (x.kind === 'sliders') {
    x.vars = (x.vars ?? []).filter(v => v.max > v.min && /^[a-z_]\w*$/i.test(v.id)).map(v => ({ ...v, step: v.step > 0 ? v.step : (v.max - v.min) / 100, value: Math.max(v.min, Math.min(v.max, v.value)) }));
    const names = x.vars.map(v => v.id), start = Object.fromEntries(x.vars.map(v => [v.id, v.value]));
    const good = (f: string) => { try { return Number.isFinite(formula(f, names)(start)); } catch { return drop(`formula: ${f}`); } };
    x.outputs = (x.outputs ?? []).filter(o => good(o.formula));
    x.says = (x.says ?? []).filter(o => good(o.when));
    if (x.curve && !(names.includes(x.curve.x) && good(x.curve.formula))) delete x.curve;
    if (!x.vars.length || !(x.outputs.length || x.curve)) l.explore = null;
  } else {
    x.items = (x.items ?? []).filter(i => x.kind === 'order' || (Number.isInteger(i.bucket) && x.buckets?.[i.bucket!] != null));
    if (x.items.length < 3 || (x.kind === 'sort' && !((x.buckets?.length ?? 0) > 1))) l.explore = null;
  }
  if (!l.explore) drop('the explore activity did not work and was left out');

  if (!usable(l.practise.alone!, l.practise.alone!.kind)) throw Error('the practice task has no valid answer');
  l.quiz = l.quiz.filter(q => usable(q, q.kind) || drop(`quiz: ${q.q}`));
  l.quiz.forEach(q => { if (q.alt && !usable(q.alt, q.kind)) q.alt = null; });
  l.sources = (l.sources ?? []).filter(s => /^https?:\/\//.test(s.url)).slice(0, 5);
  return { lesson: l, notes };
}

export type Solver = (questions: { id: string; question: string; options?: string[] }[], taught: string) => Promise<{ answers: { id: string; answer: string }[] }>;
type Entry = { id: string; kind: Kind; q: Answerable & { q: string } };

/** Solves questions again without the answer key, and returns those whose key is in doubt. A second model answers; where it disagrees, Claude decides afresh. */
async function disputed(qs: Entry[], taught: string, second: Solver, third: Solver): Promise<Entry[]> {
  const LETTERS = 'ABCDEFGH';
  if (!qs.length) return [];
  const disagree = async (list: Entry[], solver: Solver) => {
    const { answers } = await solver(list.map(({ id, kind, q }) => ({ id, question: q.q, ...(kind === 'choice' && { options: q.options!.map((o, i) => `${LETTERS[i]}. ${o}`) }) })), taught);
    const by = new Map(answers.map(a => [a.id, a.answer]));
    return list.filter(({ id, kind, q }) => !(kind === 'choice' ? String(by.get(id)).trim()[0] === LETTERS[q.right!] : sameNumber(by.get(id), q.answer)));
  };
  const doubt = await disagree(qs, second).catch((e: Error) => { console.error('second solver:', e.message); return qs; });
  if (!doubt.length) return doubt;
  return disagree(doubt, third).catch((e: Error) => { if (doubt.length === qs.length) throw e; console.error('third solver:', e.message); return doubt; });   // no tie-break, so the disputed ones go
}

/** Checks the answer keys of a lesson in eight steps. Changes the lesson in place. */
export async function blindCheck(l: Lesson, second: Solver, third: Solver): Promise<string[]> {
  const taught = [...l.terms.map(t => `${t.word}: ${t.meaning}`), ...l.read.map(r => r.text), ...l.practise.worked.steps].join('\n');
  const qs: Entry[] = [], add = (id: string, kind: Kind, q: Entry['q'] | null) => { if (q && kind !== 'text') qs.push({ id, kind, q }); };
  l.quiz.forEach((q, i) => { add(`q${i}`, q.kind, q); add(`a${i}`, q.kind, q.alt); });
  const alone = l.practise.alone;
  if (alone?.kind === 'number') add('p', 'number', { q: alone.task, answer: alone.answer });
  const doubt = await disputed(qs, taught, second, third);
  const bad = new Set(doubt.map(d => d.id));
  l.quiz.forEach((q, i) => { if (bad.has(`a${i}`)) q.alt = null; });
  l.quiz = l.quiz.filter((_, i) => !bad.has(`q${i}`));
  if (bad.has('p')) l.practise.alone = null;
  if (l.quiz.length < 3) throw Error('too few quiz questions survived checking');
  return doubt.map(d => `answer key disputed: ${d.q.q}`);
}

/** Turns a draft into a document, leaving out blocks that cannot work. Interactives are still only briefs. */
export function checkDraft(raw: z.infer<typeof Draft>): { doc: Doc; notes: string[] } {
  const notes: string[] = [];
  const blocks = raw.blocks.flatMap((b): Block[] => {
    if (b.kind === 'text' && b.text?.trim()) return [{ kind: 'text', text: b.text }];
    if (b.kind === 'code' && b.code?.trim()) return [{ kind: 'code', code: b.code, text: b.text ?? '' }];
    if (b.kind === 'interactive' && b.brief && b.instead) return [{ kind: 'interactive', brief: b.brief, instead: b.instead }];
    if (b.kind === 'quiz' && b.q && b.why && b.idea && inRange(b)) return [{ kind: 'quiz', idea: b.idea, q: b.q, options: b.options!, right: b.right!, why: b.why, alt: b.alt && inRange(b.alt) ? b.alt : null }];
    notes.push(`left out an empty or broken ${b.kind}`); return [];
  });
  if (blocks[0]?.kind !== 'text') throw Error('it does not open with text');
  if (!blocks.some(b => b.kind === 'interactive')) throw Error('it has no interactive with a brief and an "instead"');
  if (!blocks.some(b => b.kind === 'quiz')) throw Error('it has no quiz with an idea, options, a valid answer and a reason');
  return { doc: { title: raw.title, promise: raw.promise, cast: raw.cast, blocks, can: raw.can, sources: (raw.sources ?? []).filter(s => /^https?:\/\//.test(s.url)).slice(0, 5) }, notes };
}

/** Checks the answer keys of a document. Changes it in place. */
export async function checkKeys(doc: Doc, second: Solver, third: Solver): Promise<string[]> {
  const taught = doc.blocks.map(b => (b.kind === 'text' ? b.text : b.kind === 'code' ? `${b.code}\n${b.text}` : 'instead' in b ? b.instead : '')).join('\n'), quizzes = doc.blocks.filter((b): b is Quiz => b.kind === 'quiz');
  const doubt = await disputed(quizzes.flatMap((q, i): Entry[] => [{ id: `q${i}`, kind: 'choice', q }, ...(q.alt ? [{ id: `a${i}`, kind: 'choice' as const, q: q.alt }] : [])]), taught, second, third);
  const bad = new Set(doubt.map(d => d.id)), gone = new Set<Block>(quizzes.filter((_, i) => bad.has(`q${i}`)));
  quizzes.forEach((q, i) => { if (bad.has(`a${i}`)) q.alt = null; });
  doc.blocks = doc.blocks.filter(b => !gone.has(b));
  if (gone.size === quizzes.length) throw Error('no quiz survived checking');
  return doubt.map(d => `answer key disputed: ${d.q.q}`);
}
