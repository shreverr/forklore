// The open lesson and the learner's path through it. One lesson is open at a time, so this is one TanStack Store.
import { createStore, useSelector } from '@tanstack/react-store';
import { toast } from 'sonner';
import { queryClient } from '@/lib/query';
import type { Fork, Lesson } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';
import type { CourseRow, ForkNote, LessonRow, LessonState } from '@/lib/types';
import { hush } from '@/lib/voice';

export const STEP_IDS = ['guess', 'watch', 'read', 'explore', 'practise', 'explain', 'quiz', 'finish'] as const;
export type StepId = (typeof STEP_IDS)[number];
export type OpenCourse = Pick<CourseRow, 'id' | 'title' | 'goal' | 'syllabus' | 'upload_id'>;
/** Where the learner clicked. `line` names the block they were reading, so they can be brought back to it. */
export type Spot = { text: string; passage: string; line: string | null; el: HTMLElement; rect: DOMRect; inPanel: boolean; id?: string };
type View = { kind: 'fork' } | { kind: 'map' } | { kind: 'page'; page: number; quote?: string } | null;
export type OldRow = Pick<LessonRow, 'id' | 'key' | 'state'> & { data: Lesson };
type State = {
  course: OpenCourse; id: string; key: string; data: Lesson; demo: boolean; S: LessonState; step: StepId;
  peek: Spot | null; view: View; trail: string[]; from: { line: string | null; el: HTMLElement } | null; recap: { line: string; id: string } | null; quizzing: boolean;
};
export const lesson = createStore<State | null>(null as State | null);
export const useLessonState = <T,>(pick: (s: State) => T): T => useSelector(lesson, s => pick(s!));
const set = (p: Partial<State>) => lesson.setState(s => s && { ...s, ...p });

/* ---------- Saving ---------- */
let timer: ReturnType<typeof setTimeout> | undefined, dirty = false;
export function flush() {
  clearTimeout(timer); const s = lesson.get();
  if (!dirty || !s || s.demo) return;
  dirty = false;
  queryClient.setQueryData<LessonRow>(['lesson', s.course.id, s.key], r => r && { ...r, state: s.S });
  void supabase.from('lessons').update({ state: s.S }).eq('id', s.id).then(({ error }) => { if (error) { dirty = true; toast.error('Your progress is not saving. Check the connection.'); } });
}
export const patchS = (p: Partial<LessonState>) => { lesson.setState(s => s && { ...s, S: { ...s.S, ...p } }); dirty = true; clearTimeout(timer); timer = setTimeout(flush, 800); };
export const done = (step: StepId) => { const s = lesson.get(); if (s && !s.S.done?.[step]) patchS({ done: { ...s.S.done, [step]: 1 } }); };

/* ---------- Opening and moving ---------- */
export const stepsOf = (l: Lesson) => STEP_IDS.filter(s => s !== 'explore' || l.explore);
export function openLesson(course: OpenCourse, row: OldRow, demo = false) {
  const all = stepsOf(row.data), asked = new URLSearchParams(location.search).get('step') as StepId, seen = row.state.done ?? {};
  const step = all.includes(asked) ? asked : row.state.quiz ? 'finish' : all.find(s => !seen[s]) ?? 'guess';
  opened = step; held = false;
  lesson.setState(() => ({ course, id: row.id, key: row.key, data: row.data, demo, S: { ...row.state }, step, peek: null, view: null, trail: [], from: null, recap: null, quizzing: false }));
}
export function closeLesson() { flush(); pauseVideo(); hush(); lesson.setState(() => null); }
let player: { pause: () => void; play: () => void; playing: () => boolean } | null = null, held = false, opened: StepId = 'guess';
export const setPlayer = (p: typeof player) => { player = p; };
export const pauseVideo = () => { held = false; player?.pause(); };
/** Asking about something pauses the video. Coming back starts the same line again. */
const hold = () => { const on = held || !!player?.playing(); pauseVideo(); held = on; };
const resume = () => { if (held) { held = false; player?.play(); } };
/** An open panel or quiz gets its own history entry, so the Back button closes it and stays in the lesson. */
const enter = () => { const s = lesson.get(); if (s && !s.view && !s.quizzing) history.pushState(null, '', location.href); };
export function onBack() {
  const s = lesson.get(); if (!s) return;
  if (s.view) return shut();
  if (s.quizzing) return set({ quizzing: false });
  const asked = new URLSearchParams(location.search).get('step') as StepId; show(stepsOf(s.data).includes(asked) ? asked : opened);
}
function show(step: StepId) {
  pauseVideo(); hush(); set({ step, quizzing: false, peek: null, view: null, trail: [], from: null, recap: null });
  requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>('[data-title]')].find(e => e.offsetParent)?.focus({ preventScroll: true }));
}
export function goStep(step: StepId) {
  const s = lesson.get(); if (!s) return;
  if (s.step !== step || s.quizzing) history[s.view || s.quizzing ? 'replaceState' : 'pushState'](null, '', `?step=${step}`);
  show(step); scrollTo({ top: 0, behavior: 'instant' });
}
export const startQuiz = () => { enter(); pauseVideo(); hush(); set({ quizzing: true, peek: null, view: null, trail: [], from: null, recap: null }); scrollTo({ top: 0, behavior: 'instant' }); };
export const leaveQuiz = () => history.back();

/* ---------- Forks ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[.,;:!?"'“”()।]/g, '').trim();
export const liveId = (text: string) => `live-${norm(text).replace(/\s+/g, '-').slice(0, 60)}`;
export const forkOf = (s: State, id: string): Fork | undefined => s.data.forks.find(f => f.id === id) ?? s.S.forks?.[id]?.live;
export const forkName = (s: State, id: string) => forkOf(s, id)?.title ?? s.S.forks?.[id]?.text ?? id;
/** A prepared fork for these words, if there is one. */
export function known(s: State, text: string): string | undefined {
  const n = norm(text), words = (id: string) => s.data.forks.find(f => f.id === id)!.words.map(norm), ids = s.data.forks.map(f => f.id);
  return ids.find(id => words(id).includes(n)) ?? (n.split(/\s+/).length <= 4 ? ids.find(id => words(id).some(w => w.length > 3 && ` ${n} `.includes(` ${w} `))) : undefined) ?? (s.S.forks?.[liveId(text)]?.live ? liveId(text) : undefined);
}
export function note(id: string, p: Partial<ForkNote>) {
  const s = lesson.get(); if (!s) return;
  const old = s.S.forks?.[id], status = old?.status === 'lesson' ? 'lesson' : p.status ?? old?.status ?? 'opened';
  patchS({ forks: { ...s.S.forks, [id]: { parent: null, ...old, ...p, status } } });
}
export function explain(peek: Spot) { if (lesson.get()?.quizzing) return; hold(); set({ peek }); }
/** Turns an element the learner clicked into a spot. */
export const spot = (el: HTMLElement, text: string, more: Partial<Spot> = {}): Spot => {
  const block = el.closest<HTMLElement>('[data-line]');
  return { text, el, line: block?.dataset.line ?? null, passage: (block ?? el).textContent?.slice(0, 900) ?? '', rect: el.getBoundingClientRect(), inPanel: !!el.closest('[data-panel]'), ...more };
};
export const closePeek = () => { set({ peek: null }); if (!lesson.get()?.view) resume(); };
export function openFork(id: string, p?: Spot | null) {
  const s = lesson.get(); if (!s) return;
  const base = p && !p.inPanel ? [] : s.trail, at = base.indexOf(id), trail = at >= 0 ? base.slice(0, at + 1) : [...base, id];
  enter(); hush(); set({ peek: null, recap: null, trail, view: { kind: 'fork' }, from: p && !p.inPanel ? { line: p.line, el: p.el } : s.from });
  if (p && !p.inPanel && innerWidth < 1024) requestAnimationFrame(() => scrollBy({ top: p.el.getBoundingClientRect().top - 140 }));   // the sheet covers the lower half of a phone
  if (!s.S.forks?.[id]) note(id, { status: 'opened', parent: trail.at(-2) ?? null });
}
export const jump = (n: number) => { hush(); lesson.setState(s => s && { ...s, trail: s.trail.slice(0, n + 1), view: { kind: 'fork' } }); };
/** Opens a fork from the map with the path that led to it. */
export function openPath(id: string) {
  const s = lesson.get()!, path: string[] = [];
  for (let i: string | null | undefined = id; i && forkOf(s, i) && !path.includes(i); i = s.S.forks?.[i]?.parent) path.unshift(i);
  enter(); set({ trail: path, view: { kind: 'fork' } });
}
export const openMap = () => { enter(); hold(); set({ peek: null, view: { kind: 'map' } }); };
export function openPage(page: number, quote?: string, el?: HTMLElement) { enter(); hold(); set({ peek: null, view: { kind: 'page', page, quote }, ...(el && { trail: [], from: { line: el.closest<HTMLElement>('[data-line]')?.dataset.line ?? null, el } }) }); }
/** One button from any depth back to the line the learner left. It is the same as pressing Back in the browser. */
let leaving = false;
export const home = () => { if (lesson.get()?.view && !leaving) { leaving = true; history.back(); } };
function shut() {
  leaving = false;
  const s = lesson.get(); if (!s) return;
  const { from, trail } = s; hush();
  set({ peek: null, view: null, trail: [], from: null, recap: from?.line && trail[0] ? { line: from.line, id: trail[0] } : null });
  if (trail.length) patchS({ trips: (s.S.trips ?? 0) + 1 });
  requestAnimationFrame(() => { if (!from?.el.isConnected) return; const r = from.el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 140) from.el.scrollIntoView({ block: 'center', behavior: 'instant' }); from.el.focus({ preventScroll: true }); });
  resume();
}
export const dropRecap = () => set({ recap: null });
