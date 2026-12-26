// Pure rules shared by the server, the page and the tests. No DOM, no network.

/* Safe formulas for interactive labs. The AI writes "4096 * r * 2"; nothing here can run code. */
type Fn = (...a: number[]) => number;
const FN: Record<string, Fn> = { min: Math.min, max: Math.max, sqrt: Math.sqrt, ln: Math.log, log: Math.log, log2: Math.log2, log10: Math.log10, exp: Math.exp, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, sin: Math.sin, cos: Math.cos, tanh: Math.tanh, pow: Math.pow, if: (c, a, b) => (c ? a : b) };
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
type Vars = Record<string, number>;
type Expr = (v: Vars) => number;
type Ops = Record<string, (a: number, b: number) => number>;
export function formula(src: string, names: string[]): Expr {
  const s = String(src).replace(/\*\*/g, '^').replace(/\s+/g, '');
  const tok: string[] = s.match(/\d+(?:\.\d+)?(?:e[+-]?\d+)?|[a-z_]\w*|<=|>=|==|!=|[-+*/^%(),<>]/gi) || [];
  if (!s || s.length > 300 || /\w\s+\w/.test(src) || tok.join('') !== s) throw Error('Bad formula: ' + src);
  let i = 0;
  const eat = (t: string) => (tok[i] === t ? ++i : 0), need = (t: string) => { if (!eat(t)) throw Error(`Expected ${t} in ${src}`); };
  const chain = (next: () => Expr, ops: Ops) => (): Expr => { let a = next(); while (has(ops, tok[i] ?? '')) { const f = ops[tok[i++]], l = a, r = next(); a = (v: Vars) => f(l(v), r(v)); } return a; };
  const atom = (): Expr => {
    const t = tok[i++];
    if (t === '(') { const e = top(); need(')'); return e; }
    if (/^\d/.test(t)) return () => +t;
    if (t && has(FN, t) && eat('(')) { const args = [top()]; while (eat(',')) args.push(top()); need(')'); return v => FN[t](...args.map(a => a(v))); }
    if (names.includes(t)) return v => +v[t];
    if (t === 'pi') return () => Math.PI;
    throw Error(`Unknown "${t}" in ${src}`);
  };
  const power = (): Expr => { const a = atom(); if (!eat('^')) return a; const b = unary(); return v => a(v) ** b(v); };
  const unary = (): Expr => { if (eat('-')) { const a = unary(); return v => -a(v); } return power(); };
  const mul = chain(unary, { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b });
  const add = chain(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const top: () => Expr = chain(add, { '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) });
  const out = top();
  if (i !== tok.length) throw Error('Bad formula: ' + src);
  return out;
}

/* Answers */
export const num = (s: unknown): number => { const v = String(s ?? '').replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966)).replace(/[,\s_₹$%]/g, ''); return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(v) ? +v : NaN; };
export const sameNumber = (a: unknown, b: unknown) => { const x = num(a), y = num(b); return Math.abs(x - y) <= Math.max(1e-9, Math.abs(y) * .01); };
const plain = (s: unknown) => String(s).toLowerCase().replace(/[.,;:!?"'“”‘’()]/g, '').replace(/\s+/g, ' ').trim();
/** true, false, or null when wording has to be judged by the AI. */
export type Markable = { kind: 'choice' | 'number' | 'text'; right?: number; answer?: string; accept?: string[] };
export function mark(q: Markable, v: string | number): boolean | null {
  if (q.kind === 'choice') return +v === q.right;
  if (q.kind === 'number') return sameNumber(v, q.answer);
  return [q.answer, ...(q.accept || [])].some(a => plain(a) === plain(v)) || null;
}

/* Level check: ideas run from basic to advanced. Start in the middle, go up on a right answer, down on a wrong one. */
export type LevelMark = { i: number; ok: boolean; sure: boolean };
export function nextIdea(count: number, answers: Pick<LevelMark, 'i' | 'ok'>[]): number {   // answers = [{ i, ok }] in the order given
  if (!answers.length) return Math.floor((count - 1) / 2);
  if (answers.length >= 8) return -1;
  const asked = new Set(answers.map(a => a.i)), last = answers.at(-1)!, step = last.ok ? 1 : -1;
  for (let i = last.i + step; i >= 0 && i < count; i += step) if (!asked.has(i)) return i;
  return -1;
}
export type Skill = 'solid' | 'shaky' | 'new';
export type Skills = Record<string, Skill>;
export function skillMap(ideas: string[], answers: LevelMark[]): Skills {
  const by = new Map(answers.map(a => [a.i, a])), top = Math.max(-1, ...answers.filter(a => a.ok).map(a => a.i)), out: Skills = {};
  ideas.forEach((idea, i) => { const a = by.get(i); out[idea] = a ? (a.ok ? (a.sure ? 'solid' : 'shaky') : a.sure ? 'shaky' : 'new') : i < top ? 'solid' : 'new'; });
  return out;
}

/* Review gaps: one day if shaky, three if right, then widening. */
export const nextGap = (gap: number | null, ok: boolean, sure: boolean): number => (!ok ? 1 : gap == null ? (sure ? 3 : 1) : Math.min(120, Math.max(3, gap * (sure ? 2.5 : 1.5))));

/* A quiz can ask about one idea more than once. The weakest answer speaks for the idea, so a miss is never hidden. */
const strength = (m: { ok: boolean; sure: boolean; hints: number }) => (!m.ok ? 0 : m.sure && !m.hints ? 2 : 1);
export function byIdea<T extends { idea: string; ok: boolean; sure: boolean; hints: number }>(marks: T[]): (T & { at: number })[] {
  const out = new Map<string, T & { at: number }>();
  marks.forEach((m, at) => { const was = out.get(m.idea); if (!was || strength(m) < strength(was)) out.set(m.idea, { ...m, at }); });
  return [...out.values()];
}

/* Paper quotes: a "the paper says" line is only shown if its words are really on a page. */
const squash = (s: string) => String(s).normalize('NFKC').toLowerCase().replace(/<[^>]+>/g, ' ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
export function findQuote(pages: string[], quote: string): number {   // page number from 1, or 0
  const q = squash(quote);
  return q.split(' ').length < 4 ? 0 : pages.findIndex(p => ` ${squash(p)} `.includes(` ${q} `)) + 1;
}

/* Marked words are written {forkId|words}. Voice reads them unmarked; translation sends them as tags and puts them back after. */
const MARK = /\{([\w-]+)\|([^{}]+)\}/g;
export const unmark = (s: string) => s.replace(MARK, '$2');
const letter = (i: number) => String.fromCharCode(97 + i);   // a translator keeps <a>words</a> in place, but not {id|words}
export const tagged = (s: string) => { let i = 0; return s.replace(MARK, (_, _id, words) => { const c = letter(i++); return `<${c}>${words}</${c}>`; }); };
/** Puts the fork marks back into a translation. A mark the translator dropped is matched by its English words, or listed at the end. */
export function remark(original: string, translated: string): string {
  const marks = [...original.matchAll(MARK)], lost: string[] = [];
  if (!marks.length) return translated;
  let out = translated.replace(/[{}]/g, '');
  const kept = marks.map(([, id], i) => { const c = letter(i), was = out; out = out.replace(new RegExp(`<${c}>([^<>|]+)</${c}>`), (_, w: string) => `{${id}|${w}}`); return out !== was; });
  out = out.replace(/<\/?[a-z]>/g, '');
  marks.forEach(([, id, words], i) => {
    if (kept[i]) return;
    const at = out.toLowerCase().indexOf(words.toLowerCase()), inside = at >= 0 && /\{[^}]*$/.test(out.slice(0, at));
    if (at < 0 || inside) lost.push(`{${id}|${words}}`); else out = `${out.slice(0, at)}{${id}|${out.slice(at, at + words.length)}}${out.slice(at + words.length)}`;
  });
  return lost.length ? `${out} (${lost.join(', ')})` : out;
}

/** Splits "read {lora|LoRA} first" into plain and marked pieces for rendering. */
export function pieces(s: string): { text: string; id?: string }[] {
  const out: { text: string; id?: string }[] = []; let at = 0;
  for (const m of s.matchAll(MARK)) { if (m.index > at) out.push({ text: s.slice(at, m.index) }); out.push({ text: m[2], id: m[1] }); at = m.index + m[0].length; }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}

/* Secret guard: learners bring back outputs and errors, never API keys (ADR 0003). */
const SECRET_RE = /\b(sk-[a-zA-Z0-9_-]{16,}|AIza[0-9A-Za-z_-]{30,}|ghp_[0-9A-Za-z]{24,}|xox[baprs]-[0-9A-Za-z-]{16,}|AKIA[0-9A-Z]{16})\b|api[_-]?key\s*[:=]\s*['"]?[a-zA-Z0-9_-]{16,}|bearer\s+[a-zA-Z0-9._-]{24,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/i;
export const looksLikeSecret = (s: string) => SECRET_RE.test(s);

/* Forgiving streak: one rest day is allowed between active days without resetting the count. */
export function streakInfo(dates: (string | Date)[], now: Date = new Date()): { days: number; activeToday: boolean; week: boolean[] } {
  const dayKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const shift = (d: Date, delta: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + delta));
  const seen = new Set(dates.map(x => new Date(x)).filter(d => !isNaN(d.getTime())).map(dayKey));
  const today = shift(now, 0), week = Array.from({ length: 7 }, (_, i) => seen.has(dayKey(shift(today, i - 6))));
  const activeToday = seen.has(dayKey(today));
  let start = activeToday ? 0 : seen.has(dayKey(shift(today, -1))) ? -1 : seen.has(dayKey(shift(today, -2))) ? -2 : 99;
  if (start === 99) return { days: 0, activeToday: false, week };
  let days = 0, missed = 0;
  for (let i = start; i >= -365; i--) {
    if (seen.has(dayKey(shift(today, i)))) { days++; missed = 0; }
    else { missed++; if (missed > 1) break; }
  }
  return { days, activeToday, week };
}

/* Sarvam Prism probability triage: confident yes, confident no, or unsure (fall back to another check). */
export const prismVerdict = (pYes: number, hi = 0.78, lo = 0.22): boolean | null => (pYes >= hi ? true : pYes <= lo ? false : null);

/* Extracts short technical keyterms from a lesson for Sarvam Dictate custom vocabulary. */
export function extractVocab(parts: string[], max = 40): string[] {
  const seen = new Map<string, string>();
  const add = (w: string) => { const c = w.trim().replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9+-]+$/g, ''); if (c.length < 2 || c.length > 36) return; const k = c.toLowerCase(); if (!seen.has(k)) seen.set(k, c); };
  for (const s of parts) {
    for (const m of s.matchAll(/\b([A-Z]{2,}[0-9A-Za-z-]*|[A-Z][a-z]+[A-Z][a-zA-Z0-9]*|[a-z]+_[a-z0-9_]+|[a-z]+[0-9]+[a-zA-Z0-9]*)\b/g)) add(m[1]);
    if (s.length <= 40 && !s.includes('.')) add(s);
    if (seen.size >= max) break;
  }
  return [...seen.values()].slice(0, max);
}
