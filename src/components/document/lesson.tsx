'use client';
// A document inside a course: it keeps the learner's place, and turns answers into skills and reviews.
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { finishDoc, prepareLesson, saveState } from '@/lib/data';
import { isDoc, steps, type Doc } from '@/lib/interactive';
import type { CourseRow, LessonRow, LessonState } from '@/lib/types';
import { hush } from '@/lib/voice';
import { Document } from './document';

export function DocLesson({ course, row }: { course: CourseRow; row: LessonRow & { data: Doc } }) {
  const next = course.syllabus[course.syllabus.findIndex(x => x.id === row.key) + 1], asked = useRef(false), now = useRef<LessonState>(row.state);
  useEffect(() => hush, []);
  const ahead = async () => { if (asked.current || !next) return; asked.current = true; await saveState(row, now.current); prepareLesson(course.id, next.id); };   // written now, so it opens without a wait
  return <Document doc={row.data} goal={course.goal.can} close={`/course/${course.id}`} state={row.state}
    next={next ? { href: `/lesson/${course.id}/${encodeURIComponent(next.id)}`, label: 'Next lesson' } : { href: `/course/${course.id}`, label: 'See the course' }}
    onState={s => { now.current = s; void saveState(row, s); if (isDoc(row.data) && (s.open ?? 0) > steps(row.data.blocks).at(-1)!.from) void ahead(); }}
    onFinish={() => { finishDoc(course.id, row, now.current).catch((e: Error) => toast.error(e.message)); void ahead(); }} />;
}
