import type { Skills } from './logic';
import type { Fork, GoalCard, Lesson, PlanItem, QuizItem } from './schemas';

export type QuizMark = { idea: string; ok: boolean; sure: boolean; hints: number; fixed?: boolean };
export type ForkNote = { parent: string | null; status: 'opened' | 'finished' | 'saved' | 'lesson'; ok?: boolean; text?: string; live?: Fork };
export type LessonState = { guess?: number; done?: Record<string, 1>; mine?: string; forks?: Record<string, ForkNote>; quiz?: QuizMark[]; trips?: number };

export type CourseRow = { id: string; title: string; goal: GoalCard; skills: Skills; syllabus: PlanItem[]; upload_id: string | null; created_at: string };
export type LessonRow = { id: string; course_id: string; key: string; data: Lesson; state: LessonState };
export type ReviewRow = { id: string; course_id: string; idea: string; item: QuizItem; gap_days: number; due_at: string; history: ({ at: string } & Omit<QuizMark, 'idea'>)[] };
