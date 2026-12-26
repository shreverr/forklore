import FRAME from '../../.claude/skills/forklore-interactive/frame.html' with { type: 'text' };
import type { QuizItem } from './schemas';
import type { QuizMark } from './types';

/** A lesson as an interactive document. See CONTEXT.md for the terms. */
export type Made = { words: Record<string, string>; code: string };
export type Choice = { q: string; options: string[]; right: number };
export type Quiz = { kind: 'quiz'; idea?: string; why: string; alt?: Choice | null } & Choice;
/** Being written: `brief` says what to build, and `instead` is the text shown if it never passes its test. */
export type Pending = { kind: 'interactive'; brief: string; instead: string };
export type Block = { kind: 'text'; text: string } | { kind: 'code'; code: string; text: string } | ({ kind: 'interactive' } & Made) | Pending | Quiz;
export type Doc = { title: string; promise?: string; cast?: { thing: string; colour: string }[]; blocks: Block[]; can?: string[]; sources?: { title: string; url: string }[] };

export const isPending = (b: Block): b is Pending => b.kind === 'interactive' && !('code' in b);
export const isDoc = (d: object): d is Doc => 'blocks' in d;

export const UI = { check: 'Check', next: 'Continue', again: 'Next one', hint: 'Hint', show: 'Show me', skip: 'Skip' };

/** Puts generated words and code into the skill's frame. The result must only ever run in an iframe with sandbox="allow-scripts". */
export function interactivePage({ words, code }: Made, ui = UI, frame: string = FRAME) {
  const fill = {
    DATA: JSON.stringify({ words, ui }).replace(/</g, '\\u003c'),
    CODE: code.replace(/<(?=\/script|script)/gi, '\\x3c').replace(/<!--/g, '\\x3c!--'),
  };
  return frame.replace(/\/\*(DATA|CODE)\*\//g, (_, key: keyof typeof fill) => fill[key]);
}

/* Words hold values as {n}. Translators keep [n] in place, so they travel that way. One that comes back without its values stays English. */
export const toTranslate = (s: string) => s.replace(/\{(\w+)\}/g, '[$1]');
const values = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
export const fromTranslation = (english: string, translated: string | undefined) => { const t = translated?.replace(/\[(\w+)\]/g, '{$1}') ?? ''; return t && values(t) === values(english) ? t : english; };

/** One question for each idea: the weakest answer speaks for it, so a miss or lucky guess is never hidden. */
const asked = (doc: Doc, picks: Record<number, number>, sure: Record<number, boolean> = {}, repaired: Record<number, boolean> = {}) => {
  const rank = (ok: boolean, isSure: boolean) => (!ok ? 0 : isSure ? 2 : 1);
  const by = new Map<string, { q: Quiz; ok: boolean; isSure: boolean; fixed?: boolean }>();
  doc.blocks.forEach((b, i) => {
    if (b.kind !== 'quiz') return;
    const idea = b.idea ?? doc.title, ok = picks[i] === b.right, isSure = ok && (sure[i] ?? true), fixed = !ok && i in repaired ? repaired[i] : undefined, had = by.get(idea);
    if (!had || rank(ok, isSure) < rank(had.ok, had.isSure)) by.set(idea, { q: b, ok, isSure, ...(fixed !== undefined && { fixed }) });
  });
  return [...by];
};
/** What the answers showed about each idea. A question left out or only guessed comes back tomorrow. */
export const marksOf = (doc: Doc, picks: Record<number, number> = {}, sure: Record<number, boolean> = {}, repaired: Record<number, boolean> = {}): QuizMark[] =>
  asked(doc, picks, sure, repaired).map(([idea, { ok, isSure, fixed }]) => ({ idea, ok, sure: isSure, hints: 0, ...(fixed !== undefined && { fixed }) }));
/** The same questions as review cards, in the same order as marksOf. */
export const cardsOf = (doc: Doc, picks: Record<number, number> = {}, sure: Record<number, boolean> = {}, repaired: Record<number, boolean> = {}): QuizItem[] =>
  asked(doc, picks, sure, repaired).map(([idea, { q }]) => ({ idea, kind: 'choice', q: q.q, options: q.options, right: q.right, why: q.why, fix: q.why, hints: [], alt: q.alt ?? null }));

/** Groups blocks so that each step ends with something to do. The last step may be text alone. `from` is the index of its first block. */
export function steps<B extends { kind: string }>(blocks: B[]): { from: number; blocks: B[] }[] {
  const out: { from: number; blocks: B[] }[] = [{ from: 0, blocks: [] }];
  blocks.forEach((b, i) => { out.at(-1)!.blocks.push(b); if ((b.kind === 'interactive' || b.kind === 'quiz') && i < blocks.length - 1) out.push({ from: i + 1, blocks: [] }); });
  return out;
}
