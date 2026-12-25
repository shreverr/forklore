import type { Metadata } from 'next';
import { LessonRoute } from '@/components/lesson/lesson';

export const metadata: Metadata = { title: 'Lesson' };
export default async function LessonPage({ params }: { params: Promise<{ course: string; key: string }> }) {
  const { course, key } = await params, lessonKey = decodeURIComponent(key);
  return <LessonRoute key={course + lessonKey} course={course} lessonKey={lessonKey} />;
}
