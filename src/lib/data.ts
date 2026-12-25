// Saved work, read and written straight from the browser. Row level security keeps each learner to their own rows.
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from './api';
import { byIdea } from './logic';
import { queryClient } from './query';
import { useUser } from './session';
import { rows, supabase } from './supabase';
import type { CourseRow, LessonRow, QuizMark, ReviewRow } from './types';

const now = () => new Date().toISOString();
export type Progress = { course_id: string; key: string; quiz: QuizMark[] | null; title: string };

export const useCourses = () => useQuery({ queryKey: ['courses'], enabled: !!useUser(), queryFn: () => rows<CourseRow[]>(supabase.from('courses').select('*').order('created_at', { ascending: false })) });
export const useProgress = () => useQuery({ queryKey: ['progress'], enabled: !!useUser(), queryFn: () => rows<Progress[]>(supabase.from('lessons').select('course_id,key,title:data->>title,quiz:state->quiz')) });
export const useCourse = (id: string) => useQuery({ queryKey: ['courses', id], enabled: !!useUser(), queryFn: () => rows<CourseRow | null>(supabase.from('courses').select('*').eq('id', id).maybeSingle()) });
export const useDue = () => useQuery({ queryKey: ['due'], enabled: !!useUser(), refetchInterval: 10 * 60000, queryFn: () => rows<(ReviewRow & { courses: { title: string } })[]>(supabase.from('reviews').select('*,courses(title)').lte('due_at', now()).order('due_at').limit(20)) });
export const useNextReview = () => useQuery({ queryKey: ['due', 'next'], enabled: !!useUser(), queryFn: async () => (await rows<{ due_at: string }[]>(supabase.from('reviews').select('due_at').gt('due_at', now()).order('due_at').limit(1)))[0]?.due_at ?? null });

const lessonQuery = (course_id: string, key: string) => ({ queryKey: ['lesson', course_id, key], staleTime: Infinity, retry: false });
/** An existing lesson opens at once. A missing one is written, which takes a minute or two. */
export const useLesson = (course_id: string, key: string) => useQuery({
  ...lessonQuery(course_id, key), enabled: !!useUser(),
  queryFn: async () => (await rows<LessonRow | null>(supabase.from('lessons').select('*').eq('course_id', course_id).eq('key', key).maybeSingle())) ?? api('lesson', { course_id, key }),
});
/** Write a lesson ahead of time, so it opens without a wait. */
export const prepareLesson = (course_id: string, key: string) => { void queryClient.prefetchQuery({ ...lessonQuery(course_id, key), queryFn: () => api('lesson', { course_id, key }) }).then(() => queryClient.invalidateQueries({ queryKey: ['progress'] })); };

export const usePages = (id: string | null, on: boolean) => useQuery({ queryKey: ['pages', id], enabled: on && !!id, staleTime: Infinity, queryFn: async () => (await rows<{ pages: string[] }>(supabase.from('uploads').select('pages').eq('id', id!).single())).pages });

/** Changes a course on screen first, then in the database, and puts it back if that fails. */
export const useEditCourse = (id: string) => useMutation({
  mutationFn: (patch: Partial<CourseRow>) => rows(supabase.from('courses').update(patch).eq('id', id)),
  onMutate: async patch => {
    await queryClient.cancelQueries({ queryKey: ['courses'] });
    const was = queryClient.getQueryData<CourseRow | null>(['courses', id]);
    queryClient.setQueryData<CourseRow | null>(['courses', id], c => c && { ...c, ...patch });
    return { was };
  },
  onError: (_e, _v, ctx) => { queryClient.setQueryData(['courses', id], ctx?.was); },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
});
/** The file goes with its course, and lessons and reviews go through the cascades. */
export const deleteCourse = async (c: Pick<CourseRow, 'id' | 'upload_id'>) => {
  await rows(c.upload_id ? supabase.from('uploads').delete().eq('id', c.upload_id) : supabase.from('courses').delete().eq('id', c.id));
  queryClient.removeQueries({ queryKey: ['courses', c.id] });
  await queryClient.invalidateQueries();
};
/** A new topic goes before the last lesson, which is the project. */
export const addLesson = async (id: string, title: string) => {
  const { syllabus: s } = await rows<Pick<CourseRow, 'syllabus'>>(supabase.from('courses').select('syllabus').eq('id', id).single());
  s.splice(Math.max(0, s.length - 1), 0, { id: `own-${Date.now().toString(36)}`, title, topics: [title], minutes: 15, makes: '', needs: [] });
  await rows(supabase.from('courses').update({ syllabus: s }).eq('id', id));
  await queryClient.invalidateQueries({ queryKey: ['courses'] });
};
export const saveSkills = async (course_id: string, marks: Pick<QuizMark, 'idea' | 'ok' | 'sure' | 'hints'>[]) => {
  const { skills } = await rows<Pick<CourseRow, 'skills'>>(supabase.from('courses').select('skills').eq('id', course_id).single());
  byIdea(marks).forEach(m => { skills[m.idea] = m.ok && m.sure && !m.hints ? 'solid' : 'shaky'; });
  await rows(supabase.from('courses').update({ skills }).eq('id', course_id));
  await queryClient.invalidateQueries({ queryKey: ['courses'] });
};
