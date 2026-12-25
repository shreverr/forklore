// Checks a translation without a network call, so it can be tested alone.
import type { Lang } from '@/lib/langs';

const SCRIPT: Record<string, string> = { hi: 'Devanagari', mr: 'Devanagari', bn: 'Bengali', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', od: 'Oriya', pa: 'Gurmukhi', ta: 'Tamil', te: 'Telugu' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const digits = (s: string): string[] => s.replace(/(\d),(?=\d)/g, '$1').match(/\d+/g) ?? [];

/** Narration spells numbers out. "seventy one" may come back as 71, but not as 70 or 1. */
const spelled = (s: string) => (s.toLowerCase().match(/[a-z]+/g) ?? []).flatMap((w, i, a) => {
  const t = TENS.indexOf(w), o = ONES.indexOf(w), next = ONES.indexOf(a[i + 1] ?? '');
  if (t >= 0) return [`${t * 10 + 20 + (next > 0 && next < 10 ? next : 0)}`];
  return o >= 0 && !(o > 0 && o < 10 && TENS.includes(a[i - 1] ?? '')) ? [`${o}`] : [];
});
const sameNumbers = (from: string, to: string) => {
  const got = digits(to), spare = new Set(spelled(from));
  for (const n of digits(from)) { const k = got.indexOf(n); if (k < 0) return false; got.splice(k, 1); }
  return got.every(n => spare.has(n));
};

/** A translation counts only if it is in the right script and kept every number. Short labels may stay in English. */
export const soundTranslation = (from: string, to: string | undefined, lang: Lang): to is string =>
  typeof to === 'string' && !!to.trim() && sameNumbers(from, to) && (from.length < 25 || new RegExp(`\\p{Script=${SCRIPT[lang.slice(0, 2)]}}`, 'u').test(to));
