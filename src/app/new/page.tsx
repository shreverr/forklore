import type { Metadata } from 'next';
import { Setup } from '@/components/setup/setup';

export const metadata: Metadata = { title: 'New course' };
export default function NewPage() { return <Setup />; }
