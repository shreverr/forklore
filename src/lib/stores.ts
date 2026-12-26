// App state that is not server data. Server data lives in TanStack Query.
import { createStore, type Store } from '@tanstack/react-store';
import type { Upload } from '@/app/api/upload/route';
import { isLang, type Lang } from './langs';
import type { LevelMark, Skills } from './logic';
import type { GoalCard, GoalQuestions, LevelQuestion, PlanItem } from './schemas';

/* ---------- Preferences ---------- */
export type Prefs = { lang: Lang; rate: number; voice: boolean; captions: boolean; motion: boolean; mine: boolean };   // mine: read aloud in the learner's own voice
export const prefs = createStore<Prefs>({ lang: 'en-IN', rate: 1, voice: true, captions: true, motion: true, mine: false });
export const setPref = (p: Partial<Prefs>) => prefs.setState(s => ({ ...s, ...p }));

/* ---------- A course being set up. Kept in the browser, so a reload or an email sign-in does not lose it. ---------- */
export type Step = 'questions' | 'overview' | 'card' | 'level' | 'skills' | 'plan';
export type Draft = {
  id: string; step: Step; goal: string; answers: Record<number, string>; marks: LevelMark[];
  questions?: GoalQuestions['questions']; card?: GoalCard; upload?: Upload; level?: LevelQuestion[]; skills?: Skills; plan?: PlanItem[];
};
export const draft = createStore<Draft | null>(null as Draft | null);
export const patchDraft = (p: Partial<Draft>) => draft.setState(d => (d ? { ...d, ...p } : d));
export const beginDraft = (d: Pick<Draft, 'step'> & Partial<Draft>) => draft.setState(() => ({ id: crypto.randomUUID(), goal: '', answers: {}, marks: [], ...d }));
export const dropDraft = () => draft.setState(() => null);

/* ---------- Sign-in dialog. ensureUser() opens it and waits for the result. ---------- */
export const gate = createStore<{ resolve: ((ok: boolean) => void) | null }>({ resolve: null });
export const closeGate = (ok: boolean) => { const { resolve } = gate.get(); gate.setState(() => ({ resolve: null })); resolve?.(ok); };

/* ---------- Browser storage ---------- */
export const ready = createStore(false as boolean);
const keep = <T>(key: string, store: Store<T>, valid: (v: unknown) => boolean) => {
  try { const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null'); if (v && valid(v)) store.setState(s => ({ ...s, ...(v as T) })); } catch {}
  store.subscribe(v => { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch {} });
};
/** Runs once after the first paint, so the server and the browser agree on the first render. */
export function loadStores() {
  if (ready.get()) return;
  keep('forklore-prefs', prefs, v => isLang((v as Prefs).lang));
  keep('forklore-draft', draft, v => typeof (v as Draft).step === 'string' && typeof (v as Draft).id === 'string');
  ready.setState(() => true);
}
