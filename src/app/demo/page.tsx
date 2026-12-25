import type { Metadata } from 'next';
import { Demo } from '@/components/lesson/demo';

export const metadata: Metadata = { title: 'A finished lesson' };
export default function DemoPage() { return <Demo />; }
