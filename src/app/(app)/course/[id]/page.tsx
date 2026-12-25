import { Course } from '@/components/app/course';

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) { return <Course id={(await params).id} />; }
