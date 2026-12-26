// The exact shape of everything the AI writes. Types, runtime checks and the JSON schema sent to the model all come from here.
import { z } from 'zod';

const text = z.string();
const choice = { q: text, options: z.array(text).min(2).max(4), right: z.number().int(), why: text };

export const GoalQuestions = z.object({ questions: z.array(z.object({ q: text, chips: z.array(text).min(2).max(4) })).min(3).max(5) });
export const GoalCard = z.object({
  title: text, can: text, project: text, hours: text, deadline: text,
  included: z.array(text).min(3).max(12),
  skipped: z.array(z.object({ topic: text, why: text })).min(2).max(6),
});
const quoted = z.object({ text, quote: text });
export const Overview = z.object({ title: text, question: quoted, did: quoted, found: quoted, limits: quoted });
export const LevelCheck = z.object({ questions: z.array(z.object({ idea: text, q: text, options: z.array(text).min(3).max(4), right: z.number().int() })).min(4).max(9) });
/** "depth" is what the lesson must get to the bottom of. The lesson writer is held to it. */
export const PlanItem = z.object({ id: text, milestone: text, title: text, topics: z.array(text).min(2).max(4), depth: z.array(text).min(2).max(4), minutes: z.number().int(), makes: text, needs: z.array(text) });
/** No upper limit: the goal decides how long a course is (ADR 0004). */
export const Syllabus = z.object({ lessons: z.array(PlanItem).min(1) });

export const Scene = z.object({
  kind: z.enum(['flow', 'compare', 'bars', 'grid', 'equation', 'code']),
  parts: z.array(z.object({ id: text, label: text, note: text.optional(), value: z.number().optional(), col: z.number().int().optional(), row: z.number().int().optional() })).min(2).max(24),
  edges: z.array(z.object({ from: text, to: text, label: text.optional() })).optional(),
  heads: z.array(text).optional(),
  unit: text.optional(),
});
const answer = { options: z.array(text).optional(), right: z.number().int().optional(), answer: text.optional(), accept: z.array(text).optional() };
export const QuizItem = z.object({
  idea: text, kind: z.enum(['choice', 'number', 'text']), q: text, ...answer,
  hints: z.array(text).min(3).max(3), why: text, fix: text,
  alt: z.object({ q: text, ...answer }),
});
export const Fork = z.object({ title: text, peek: text, body: z.array(text).min(2).max(3), ...choice, recap: text });
export const Lesson = z.object({
  title: text, promise: text,
  predict: z.object({ q: text, options: z.array(text).min(3).max(4), right: z.number().int(), reveal: text }),
  terms: z.array(z.object({ word: text, meaning: text })).min(2).max(3),
  read: z.array(z.object({ label: z.enum(['paper', 'background', 'comment']), text, quote: text.optional() })).min(3).max(6),
  video: z.array(z.object({ title: text, scene: Scene, lines: z.array(z.object({ say: text, show: z.array(text) })).min(3).max(5), question: z.object(choice) })).min(3).max(4),
  explore: z.object({
    kind: z.enum(['sliders', 'order', 'sort']), task: text, why: text,
    vars: z.array(z.object({ id: text, label: text, min: z.number(), max: z.number(), step: z.number(), value: z.number() })).optional(),
    outputs: z.array(z.object({ label: text, formula: text, unit: text })).optional(),
    curve: z.object({ x: text, formula: text, label: text }).optional(),
    says: z.array(z.object({ when: text, text })).optional(),
    items: z.array(z.object({ text, bucket: z.number().int().optional() })).optional(),
    buckets: z.array(text).optional(),
  }),
  practise: z.object({
    worked: z.object({ task: text, steps: z.array(text).min(2).max(5) }),
    faded: z.object({ task: text, steps: z.array(z.object({ text, blank: text.optional() })).min(2).max(5) }),
    alone: z.object({ task: text, kind: z.enum(['number', 'text']), answer: text, accept: z.array(text), hints: z.array(text).min(2).max(3) }),
  }),
  explain: z.object({ prompt: text, points: z.array(text).min(3).max(4) }),
  quiz: z.array(QuizItem).min(5).max(6),
  forks: z.array(Fork.extend({ id: text, words: z.array(text).min(1).max(4) })).min(5).max(8),
  can: z.array(text).min(2).max(4),
  sources: z.array(z.object({ title: text, url: text })).optional(),
});
/** A lesson as a document. One flat shape for every block, because models fill it more reliably than a union. server/check.ts sorts them out. */
export const Draft = z.object({
  title: text, promise: text,
  cast: z.array(z.object({ thing: text, colour: z.enum(['coral', 'green', 'purple', 'amber']) })).max(4),
  blocks: z.array(z.object({
    kind: z.enum(['text', 'code', 'interactive', 'quiz']),
    text: text.optional(), code: text.optional(), brief: text.optional(), instead: text.optional(),
    idea: text.optional(), q: text.optional(), options: z.array(text).optional(), right: z.number().int().optional(), why: text.optional(),
    alt: z.object({ q: text, options: z.array(text), right: z.number().int() }).optional(),
  })).min(6).max(24),
  can: z.array(text).min(2).max(4),
  sources: z.array(z.object({ title: text, url: text })).optional(),
});
export const Interactive = z.object({ design: text, words: z.array(z.object({ key: text, text })), code: text });
export const Feedback = z.object({ right: text, missing: text, wrong: text });
export const Grade = z.object({ ok: z.boolean() });
export const Triage = z.object({
  intent: z.enum(['clarify', 'prerequisite_gap', 'deeper', 'off_topic']),
  intentConfidence: z.number(),
  needsFork: z.number(),
  grounded: z.number(),
  confusion: z.number(),
  suggestedTopic: z.string().optional(),
});
export const ProjectVerdict = z.object({
  status: z.enum(['working', 'concept_error', 'setup_error', 'needs_detail']),
  confidence: z.number(),
  readyForNext: z.number(),
});
export const Answers = z.object({ answers: z.array(z.object({ id: text, answer: text })) });
export const WorkedAnswers = z.object({ answers: z.array(z.object({ id: text, working: text, answer: text })) });

/** JSON schema for a model. Integer limits and the $schema line only confuse strict decoders. */
export const jsonSchema = (s: z.ZodType): Record<string, unknown> => {
  const { $schema: _, ...out } = z.toJSONSchema(s, { override: ({ jsonSchema: j }) => { if (j.type === 'integer') { delete j.minimum; delete j.maximum; } } });
  return out;
};

export type GoalQuestions = z.infer<typeof GoalQuestions>;
export type GoalCard = Omit<z.infer<typeof GoalCard>, 'hours' | 'deadline'> & { hours?: string; deadline?: string; purpose?: string };
export type OverviewPart = z.infer<typeof quoted> & { page: number };
export type Overview = { title: string } & Record<'question' | 'did' | 'found' | 'limits', OverviewPart>;
export type LevelQuestion = z.infer<typeof LevelCheck>['questions'][number];
/** Courses planned before "depth" and "milestone" existed, and lessons a learner adds, have neither. */
export type PlanItem = Omit<z.infer<typeof PlanItem>, 'depth' | 'milestone'> & { depth?: string[]; milestone?: string };
export type Scene = z.infer<typeof Scene>;
export type Fork = z.infer<typeof Fork>;
export type MarkedFork = Fork & { id: string; words: string[] };
type RawLesson = z.infer<typeof Lesson>;
export type QuizItem = Omit<z.infer<typeof QuizItem>, 'alt'> & { alt: z.infer<typeof QuizItem>['alt'] | null };
export type Chapter = Omit<RawLesson['video'][number], 'question'> & { question: RawLesson['video'][number]['question'] | null };
export type Explore = RawLesson['explore'];
export type ReadBlock = RawLesson['read'][number] & { page?: number };
/** A lesson after checking: anything that could not be trusted is null or gone. */
export type Lesson = Omit<RawLesson, 'quiz' | 'video' | 'explore' | 'read' | 'practise'> & {
  quiz: QuizItem[]; video: Chapter[]; explore: Explore | null; read: ReadBlock[];
  practise: Omit<RawLesson['practise'], 'alone'> & { alone: RawLesson['practise']['alone'] | null };
};
export type Feedback = z.infer<typeof Feedback>;
export type Triage = z.infer<typeof Triage>;
export type ProjectVerdict = z.infer<typeof ProjectVerdict>;
