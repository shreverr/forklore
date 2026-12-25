import { test } from 'bun:test';
import assert from 'node:assert/strict';
import type { Lang } from '@/lib/langs';
import { soundTranslation } from '@/server/sound';
import { formula, num, sameNumber, mark, nextIdea, skillMap, nextGap, byIdea, findQuote, unmark, remark, tagged, pieces } from '@/lib/logic';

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
