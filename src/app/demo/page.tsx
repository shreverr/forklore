import type { Metadata } from 'next';
import { Document } from '@/components/document/document';
import lesson from '@/data/cache-lesson.json';
import type { Doc } from '@/lib/interactive';

export const metadata: Metadata = { title: lesson.title };
export default function DemoPage() {
  return <Document doc={lesson as unknown as Doc} goal="Run a backend that stays fast when traffic grows." close="/" next={{ href: '/new', label: 'Start with your own goal' }} />;
}
