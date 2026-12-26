import { test } from 'bun:test';
import assert from 'node:assert/strict';
import type { Lang } from '@/lib/langs';
import { soundTranslation } from '@/server/sound';
import { formula, num, sameNumber, mark, nextIdea, skillMap, nextGap, byIdea, findQuote, unmark, remark, tagged, pieces, looksLikeSecret, streakInfo, prismVerdict, extractVocab } from '@/lib/logic';
import { cardsOf, fromTranslation, interactivePage, marksOf, steps, toTranslate, UI } from '@/lib/interactive';
import { checkDraft } from '@/server/check';
import { jsonSchema, Syllabus } from '@/lib/schemas';

test('a plan has no maximum length', () => {
  const item = { id: 'a', milestone: 'm', title: 't', topics: ['x', 'y'], depth: ['x', 'y'], minutes: 20, makes: 'm', needs: [] };
  assert.ok(Syllabus.safeParse({ lessons: Array.from({ length: 40 }, () => item) }).success); assert.ok(!('maxItems' in (jsonSchema(Syllabus).properties as { lessons: object }).lessons));
});
test('formulas', () => {
  const f = (s: string, v: Record<string, number> = {}) => formula(s, Object.keys(v))(v);
  assert.equal(f('2 * 4096 * r', { r: 8 }), 65536);
  assert.equal(f('-2^2'), -4); assert.equal(f('2^3^2'), 512); assert.equal(f('10 - 3 - 2'), 5); assert.equal(f('2**-1'), .5);
  assert.equal(f('if(x >= 3, max(1, x), 0)', { x: 4 }), 4); assert.equal(f('1.5e3 / 3'), 500);
  for (const bad of ['process.exit()', 'constructor', 'x', '', '1 +', '(1', '1 2', 'toString()', 'alert`1`', '__proto__']) assert.throws(() => f(bad), Error, `accepted: ${bad}`);
});
test('answers', () => {
  assert.equal(num('65,536'), 65536); assert.equal(num('०.५'), .5); assert.ok(isNaN(num('about 5'))); assert.ok(isNaN(num('')));
  assert.ok(sameNumber('0.39', '0.3906')); assert.ok(!sameNumber('5', '6'));
  assert.equal(mark({ kind: 'choice', right: 0 }, '0'), true);
  assert.equal(mark({ kind: 'text', answer: 'Overfitting', accept: [] }, 'overfitting.'), true);
  assert.equal(mark({ kind: 'text', answer: 'Overfitting' }, 'it memorised the data'), null);
});
test('level check moves up and down, then stops', () => {
  assert.equal(nextIdea(7, []), 3); assert.equal(nextIdea(7, [{ i: 3, ok: true }]), 4); assert.equal(nextIdea(7, [{ i: 3, ok: false }]), 2);
  assert.equal(nextIdea(7, [{ i: 3, ok: true }, { i: 4, ok: false }]), 2);
  assert.equal(nextIdea(4, [{ i: 1, ok: true }, { i: 2, ok: true }, { i: 3, ok: true }]), -1);
  assert.deepEqual(skillMap(['a', 'b', 'c', 'd'], [{ i: 1, ok: true, sure: true }, { i: 2, ok: false, sure: false }]), { a: 'solid', b: 'solid', c: 'new', d: 'new' });
});
test('one idea asked twice keeps its weakest answer', () => {
  const m = (idea: string, ok: boolean, sure = true) => ({ idea, ok, sure, hints: 0 });
  assert.deepEqual(byIdea([m('a', true), m('b', false), m('b', true), m('a', true, false)]).map(x => [x.idea, x.ok, x.sure, x.at]), [['a', true, false, 3], ['b', false, true, 1]]);
});
test('review gaps', () => { assert.equal(nextGap(null, true, true), 3); assert.equal(nextGap(null, false, true), 1); assert.equal(nextGap(3, true, true), 7.5); assert.equal(nextGap(60, false, true), 1); });
test('quotes must be on the page', () => {
  const pages = ['Intro text here.', 'We find that low-rank  updates\nare “sufficient” for adaptation.'];
  assert.equal(findQuote(pages, 'low rank updates are sufficient'), 2); assert.equal(findQuote(pages, 'low rank updates are always sufficient'), 0); assert.equal(findQuote(pages, 'updates'), 0);
});
test('marked words survive translation', () => {
  const s = 'The {rank|rank} is small.';
  assert.equal(unmark(s), 'The rank is small.');
  assert.equal(remark(s, 'यह rank छोटा है।'), 'यह {rank|rank} छोटा है।');
  assert.equal(remark(s, 'यह छोटा है।'), 'यह छोटा है। ({rank|rank})');
  assert.equal(tagged('a {x|one} and {y|two}'), 'a <a>one</a> and <b>two</b>');
  assert.equal(remark('a {x|one} and {y|two}', '<b>दो</b> और <a>एक</a>'), '{y|दो} और {x|एक}');
  assert.equal(remark('a {x|one} and {y|two}', '<a>एक</a> और <b>two'), '{x|एक} और {y|two}');
});
test('marked words are split for the page', () => { assert.deepEqual(pieces('The {rank|rank} is {a|small}'), [{ text: 'The ' }, { text: 'rank', id: 'rank' }, { text: ' is ' }, { text: 'small', id: 'a' }]); });
test('a translation must keep its numbers and be in the right script', () => {
  const ok = (a: string, b?: string, l: Lang = 'hi-IN') => soundTranslation(a, b, l);
  assert.ok(ok('There are 4,096 rows in this table.', 'इस table में 4096 rows हैं।')); assert.ok(!ok('There are 4,096 rows in this table.', 'इस table में 496 rows हैं।'));
  assert.ok(ok('The group got seventy one percent right in two weeks.', 'group ने 2 weeks में 71 percent सही किया।')); assert.ok(!ok('The group got seventy one percent right.', 'group ने 70 percent सही किया।'));
  assert.ok(!ok('This sentence was not translated at all.', 'This sentence was not translated at all.')); assert.ok(!ok('This sentence is meant to be in Tamil.', 'यह sentence Hindi में है।', 'ta-IN')); assert.ok(ok('LoRA', 'LoRA')); assert.ok(!ok('Hello', undefined));
});
test('generated code cannot break out of its page', () => {
  const page = interactivePage({ words: { a: '</script><b>/*CODE*/' }, code: "x('</SCRIPT><!--<script>')" }, UI, '<script id="data">/*DATA*/</script><script>/*CODE*/</script>');
  assert.equal(page.match(/<\/script/gi)?.length, 2); assert.equal(page.match(/<script/gi)?.length, 2); assert.ok(!page.includes('<!--'));
  assert.equal(JSON.parse(page.match(/id="data">(.*?)<\/script>/)![1]).words.a, '</script><b>/*CODE*/');
});
test('each step of a lesson ends with something to do', () => {
  const kinds = (s: string) => steps([...s].map(kind => ({ kind: { t: 'text', c: 'code', i: 'interactive', q: 'quiz' }[kind]! }))).map(x => [x.from, x.blocks.length]);
  assert.deepEqual(kinds('tcitiqqt'), [[0, 3], [3, 2], [5, 1], [6, 1], [7, 1]]); assert.deepEqual(kinds('ti'), [[0, 2]]);
});
test('words keep their values through a translation, or stay English', () => {
  assert.equal(toTranslate('Moved: {n} of {all}'), 'Moved: [n] of [all]');
  assert.equal(fromTranslation('Moved: {n} of {all}', '[all] में से [n] हटे'), '{all} में से {n} हटे');
  assert.equal(fromTranslation('Moved: {n}', 'हटे'), 'Moved: {n}'); assert.equal(fromTranslation('Hi', undefined), 'Hi');
});
const quiz = (idea: string, right = 0) => ({ kind: 'quiz' as const, idea, q: `${idea}?`, options: ['a', 'b'], right, why: 'w', alt: null });
test('answers become marks and review cards in the same order, and a skipped question counts as not shown', () => {
  const doc = { title: 'T', blocks: [{ kind: 'text' as const, text: 't' }, quiz('One'), quiz('Two', 1), quiz('Three')] };
  assert.deepEqual(marksOf(doc, { 1: 0, 2: 0 }).map(m => [m.idea, m.ok]), [['One', true], ['Two', false], ['Three', false]]);
  assert.deepEqual(cardsOf(doc).map(c => c.idea), ['One', 'Two', 'Three']);
  const twice = { title: 'T', blocks: [quiz('One'), { ...quiz('One'), q: 'Again?' }] };
  assert.deepEqual([marksOf(twice, { 0: 0 }).map(m => m.ok), cardsOf(twice, { 0: 0 }).map(c => c.q)], [[false], ['Again?']], 'two questions on one idea make one mark, and the missed one comes back');
  const honest = marksOf(doc, { 1: 0, 2: 0 }, { 1: false }, { 2: true });
  assert.deepEqual(honest.map(m => [m.idea, m.ok, m.sure, m.fixed]), [['One', true, false, undefined], ['Two', false, false, true], ['Three', false, false, undefined]]);
});
test('a draft loses its broken blocks, and a draft with nothing to do is rejected', () => {
  const raw = { title: 'T', promise: 'p', cast: [], can: ['a', 'b'], sources: [{ title: 'x', url: 'javascript:1' }], blocks: [{ kind: 'text' as const, text: 'Hello.' }, { kind: 'interactive' as const, brief: 'b', instead: 'i' }, { kind: 'interactive' as const, brief: 'no instead' }, quiz('One'), quiz('Bad', 9)].map(b => ({ ...b, alt: undefined })) };
  const { doc, notes } = checkDraft(raw); assert.deepEqual(doc.blocks.map(b => b.kind), ['text', 'interactive', 'quiz']); assert.equal(notes.length, 2); assert.equal(doc.sources!.length, 0);
  assert.throws(() => checkDraft({ ...raw, blocks: raw.blocks.filter(b => b.kind !== 'interactive') }), /no interactive/);
});
test('secret guard catches API keys and ignores normal logs', () => {
  assert.ok(looksLikeSecret('OPENAI_API_KEY=sk-1234567890abcdefghijklmnop'));
  assert.ok(looksLikeSecret('Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc'));
  assert.ok(looksLikeSecret('AIzaSyD1234567890abcdefghijklmnopqrstuvwx'));
  assert.ok(!looksLikeSecret('TypeError: cannot read property cache_hit of undefined'));
  assert.ok(!looksLikeSecret('p95 latency dropped from 420ms to 38ms after adding Redis'));
});
test('forgiving streak allows one rest day and resets after two', () => {
  const now = new Date('2026-12-26T10:00:00Z');
  const s1 = streakInfo(['2026-12-26T09:00:00Z', '2026-12-24T09:00:00Z', '2026-12-23T09:00:00Z'], now);
  assert.equal(s1.days, 3); assert.equal(s1.activeToday, true); assert.equal(s1.week.length, 7);
  const s2 = streakInfo(['2026-12-23T09:00:00Z'], now);
  assert.equal(s2.days, 0); assert.equal(s2.activeToday, false);
  const tz = process.env.TZ; process.env.TZ = 'Asia/Kolkata';   // 1 am and 11 pm on the same Indian day, two different UTC days
  try { assert.equal(streakInfo(['2026-12-25T19:30:00Z'], new Date('2026-12-26T17:30:00Z')).activeToday, true); } finally { process.env.TZ = tz ?? 'UTC'; }
});
test('prism verdict keeps confident answers and defers borderline ones', () => {
  assert.equal(prismVerdict(0.9), true);
  assert.equal(prismVerdict(0.1), false);
  assert.equal(prismVerdict(0.5), null);
});
test('extractVocab collects technical terms without duplicates', () => {
  const v = extractVocab(['Consistent hashing and KV cache', 'Use kv_cache or HTTP2 with LoRA and LoRA']);
  assert.ok(v.includes('KV') && v.includes('kv_cache') && v.includes('HTTP2') && v.includes('LoRA'));
  assert.equal(v.filter(x => x.toLowerCase() === 'lora').length, 1);
});
