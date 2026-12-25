'use client';
import type { OldRow } from './store';
import data from '@/data/demo.json';
import type { LessonRow } from '@/lib/types';
import { recorded } from '@/lib/voice';
import { LessonView } from './lesson';
import type { OpenCourse } from './store';

/** A lesson the app wrote, with its voice recorded, so anyone can try it without an account. */
Object.entries(data.voice).forEach(([say, file]) => recorded.set(say, file));
export function Demo() { return <LessonView demo course={data.course as OpenCourse} row={data.row as unknown as OldRow} />; }
