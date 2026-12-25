// Lessons are kept in English and shown in the learner's language. English shows at once and is replaced when Sarvam answers.
import { useQuery } from '@tanstack/react-query';
import { useSelector } from '@tanstack/react-store';
import { api } from './api';
import type { Lang } from './langs';
import { remark, tagged } from './logic';
import { useUser } from './session';
import { prefs } from './stores';

const KEEP = new Set(['id', 'kind', 'idea', 'answer', 'accept', 'blank', 'words', 'quote', 'url', 'show', 'from', 'to', 'formula', 'when', 'x', 'needs', 'sources', 'unit', 'status', 'parent', 'name', 'page']);
const seen = new Map<string, string>();

/** Visits every string a learner reads. Code, symbols and the paper/background labels stay as they are. */
export function deep(v: unknown, f: (s: string) => string, key = '', code = false): unknown {
  if (typeof v === 'string') return KEEP.has(key) || (code && key === 'label') || !v.trim() ? v : f(v);
  if (Array.isArray(v)) return v.map(x => deep(x, f, key, code));
  if (!v || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>, symbols = code || o.kind === 'code' || o.kind === 'equation', block = 'text' in o && 'label' in o;
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, KEEP.has(k) || (block && k === 'label') ? x : deep(x, f, k, symbols)]));
}

async function translated<T>(v: T, lang: Lang): Promise<T> {
  const need = new Set<string>();
  deep(v, s => { const t = tagged(s); if (!seen.has(lang + t)) need.add(t); return s; });
  const texts = [...need];
  for (let i = 0; i < texts.length; i += 300) {
    const part = texts.slice(i, i + 300), out = (await api('translate', { texts: part, lang })).texts;
    part.forEach((t, k) => seen.set(lang + t, out[k]));
  }
  return deep(v, s => { const t = seen.get(lang + tagged(s)); return t ? remark(s, t) : s; }) as T;
}

/** The same value with everything a learner reads in their language. Falls back to English. */
export function useL<T>(v: T): T {
  const lang = useSelector(prefs, s => s.lang), user = useUser();
  const { data } = useQuery({
    queryKey: ['text', lang, v], queryFn: () => translated(v, lang),
    enabled: lang !== 'en-IN' && v != null && !!user, staleTime: Infinity, gcTime: Infinity, retry: false,
    meta: { toast: 'Showing English for now.' },
  });
  return lang === 'en-IN' ? v : data ?? v;
}
export const useLang = () => useSelector(prefs, s => s.lang);
