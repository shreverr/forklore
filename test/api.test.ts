// Every route against local Supabase, with stand-ins for Claude and Sarvam. Needs `supabase start` and .env.
import { afterAll, mock, setDefaultTimeout, test } from 'bun:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument } from 'pdf-lib';
import { isPending, type Doc } from '@/lib/interactive';
import type { Lesson, PlanItem } from '@/lib/schemas';
import { wav } from '@/lib/wav';
import { fakeSarvam, seen } from './fakes/sarvam';

setDefaultTimeout(30000);
const cache = mkdtempSync(join(tmpdir(), 'fl-test-'));
Object.assign(process.env, { CLAUDE_BIN: join(import.meta.dir, 'fakes/claude.ts'), SARVAM_URL: 'http://127.0.0.1:4189', SARVAM_API_KEY: 'test', SARVAM_AGENTS_URL: 'http://127.0.0.1:4189', SARVAM_CALLS_URL: 'http://127.0.0.1:4189', CACHE_DIR: cache, DAILY_LESSONS: '1', FAKE_DELAY: '50' });
await mock.module('server-only', () => ({}));   // the marker package refuses to load outside a server bundle
const action = await import('@/app/api/[action]/route'), upload = await import('@/app/api/upload/route'), stt = await import('@/app/api/stt/route'), voice = await import('@/app/api/voice/route'), call = await import('@/app/api/call/[[...path]]/route');

const U = process.env.NEXT_PUBLIC_SUPABASE_URL!, K = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, fake = fakeSarvam(4189);
type Person = { c: ReturnType<typeof createClient<any>>; id: string; token: string };
const people: Person[] = [];
const person = async (): Promise<Person> => { const c = createClient<any>(U, K, { auth: { persistSession: false } }), { data, error } = await c.auth.signInAnonymously(); if (error) throw error; const p = { c, id: data.user!.id, token: data.session!.access_token }; people.push(p); return p; };
const post = (p: { token: string } | null, name: string, body: object | Buffer): Promise<Response> => {
  const req = new Request(`http://localhost/api/${name}`, { method: 'POST', headers: p ? { authorization: `Bearer ${p.token}` } : {}, body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body) }), route = name.split('?')[0];
  return route === 'upload' ? upload.POST(req) : route === 'stt' ? stt.POST(req) : route === 'voice' ? voice.POST(req) : action.POST(req, { params: Promise.resolve({ action: route }) });
};
const course = async (p: Person, extra = {}) => { const { data, error } = await p.c.from('courses').insert({ title: 'T', goal: { can: 'x' }, syllabus: [{ id: 'compound', title: 'Compound growth' }], ...extra }).select().single(); assert.ifError(error); return data; };
const visible = async (p: Person, table: string) => (await p.c.from(table).select('id')).data!.length;
afterAll(async () => { for (const p of people) await p.c.rpc('delete_me'); fake.close(); fake.closeAllConnections(); rmSync(cache, { recursive: true, force: true }); });

test('no session, no service', async () => {
  for (const n of ['translate', 'lesson', 'peek', 'upload']) assert.equal((await post(null, n, {})).status, 401, n);
  assert.equal((await post({ token: 'junk' }, 'lesson', {})).status, 401);
  const p = await person();
  assert.equal((await post(p, 'constructor', {})).status, 404);
  assert.equal((await post(p, 'questions', { goal: '' })).status, 400);
});

test('a lesson is checked, stored once, and private to its owner', async () => {
  const a = await person(), b = await person(), c = await course(a), ask = () => post(a, 'lesson', { course_id: c.id, key: 'compound' }).then(r => r.json());
  const [one, two] = await Promise.all([ask(), ask()]); assert.equal(one.id, two.id, 'two requests share one job');
  const d1 = one.data as Doc, kinds = (d: Doc) => d.blocks.map(b => b.kind);
  assert.deepEqual(d1.blocks.flatMap(b => (b.kind === 'quiz' ? [b.idea] : [])), ['Compounding'], 'the disputed answer key is dropped'); assert.equal(d1.sources!.length, 1, 'javascript: link dropped');
  assert.ok(d1.blocks.some(isPending), 'the text arrives before the interactives are built');
  await a.c.from('lessons').update({ state: { open: 2 } }).eq('id', one.id);
  let row = one; for (let n = 0; n < 50 && row.data.blocks.some(isPending); n++) { await Bun.sleep(400); row = (await a.c.from('lessons').select('*').eq('id', one.id).single()).data; }
  assert.deepEqual(kinds(row.data), ['text', 'interactive', 'text', 'text', 'quiz', 'code', 'text'], 'one is repaired after failing in the browser, and one that never works becomes text');
  assert.ok(row.data.blocks[1].code.includes('0.4 / r.steep')); assert.match(row.data.blocks[3].text, /here is the idea/); assert.equal(row.state.open, 2, 'building never touches the learner’s place');
  assert.equal((await post(b, 'lesson', { course_id: c.id, key: 'compound' })).status, 404);
  for (const t of ['courses', 'lessons', 'reviews', 'uploads']) assert.equal(await visible(b, t), 0, t);
  assert.ok((await b.c.from('lessons').insert({ course_id: c.id, key: 'x', data: {} })).error, 'cannot attach to another person’s course');
  assert.ok((await b.c.from('courses').insert({ user_id: a.id, title: 'x', goal: {} })).error, 'cannot write as someone else');
  assert.equal((await b.c.from('courses').delete().eq('id', c.id).select()).data!.length, 0);
  assert.equal((await createClient(U, K).from('courses').select('id')).data, null, 'signed-out visitors see nothing');
  const d = await course(a, { title: 'second' }), over = await post(a, 'lesson', { course_id: d.id, key: 'compound' }); assert.equal(over.status, 429); assert.match((await over.json()).error, /free limit/);
  assert.equal((await post(a, 'lesson', { course_id: c.id, key: 'compound' })).status, 200, 'existing lessons stay open at the limit');
});

test('a plan says how deep each lesson goes, and never reuses a finished lesson’s id', async () => {
  const p = await person(), r = await post(p, 'syllabus', { goal: { can: 'x' }, skills: { Percentages: 'solid' }, done: [{ id: 'compound', title: 'Compound growth' }] }), plan = await r.json() as PlanItem[]; assert.equal(r.status, 200);
  assert.ok(plan.every(l => l.milestone && l.depth!.length >= 2)); assert.deepEqual(plan.map(l => l.id), ['compound-1', 'inflation', 'project']);
});

test('a paper: pages in order, quotes checked against the text', async () => {
  const p = await person(), pdf = await PDFDocument.create(); for (let i = 0; i < 3; i++) pdf.addPage();
  const r = await post(p, 'upload?name=paper.pdf', Buffer.from(await pdf.save())), up = await r.json(); assert.equal(r.status, 200, up.error);
  assert.deepEqual([up.overview.did.page, up.overview.found.page, up.unread], [2, 0, [3]]);
  const { data } = await p.c.from('uploads').select('pages').single(); assert.equal(data!.pages[0], 'Low-rank adaptation of large models\n\nSecond block.');
  const c = await course(p, { upload_id: up.id }), l = (await (await post(p, 'lesson', { course_id: c.id, key: 'compound' })).json()).data as Lesson;
  assert.deepEqual(l.read.map(x => [x.label, x.page]), [['paper', 2], ['background', undefined], ['comment', undefined]], 'the invented quote is gone');
  assert.deepEqual(l.quiz.map(q => q.idea), ['Compounding', 'Rate', 'Principal', 'Time'], 'the disputed answer key is dropped'); assert.equal(l.explore!.outputs!.length, 1, 'unsafe formula dropped');
  assert.ok(l.read.at(-1)!.text.endsWith('better rate.'), 'mark without a fork becomes plain text'); assert.ok(l.read[0].text.includes('{rate|rate}'));
  assert.ok(l.video[0].scene.edges!.every(e => e.to !== 'zzz') && !l.video[0].lines[2].show.includes('ghost'));
  await p.c.from('uploads').delete().eq('id', up.id); assert.equal(await visible(p, 'lessons'), 0, 'deleting a file deletes its lessons');
  assert.equal((await post(p, 'upload?name=x.exe', Buffer.from('hi'))).status, 400);
});

test('long PDFs are read in parts of 20 pages', async () => {
  const p = await person(), pdf = await PDFDocument.create(); for (let i = 0; i < 45; i++) pdf.addPage();
  const n = seen.filter(s => s.path.endsWith('/parse')).length; assert.equal((await post(p, 'upload?name=long.pdf', Buffer.from(await pdf.save()))).status, 200);
  assert.equal(seen.filter(s => s.path.endsWith('/parse')).length - n, 3);
});

test('translation is batched, kept in order and cached', async () => {
  const p = await person(), texts = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} about growth.`).concat('42', 'x'.repeat(30) + '. ' + 'Long words here. '.repeat(90)), left = 'This whole sentence was left in English, all 9 words.', count = () => seen.filter(s => s.path === '/translate' || s.b.response_format?.json_schema.name === 'translations').length; texts.push(left);
  const go = async () => (await (await post(p, 'translate', { texts, lang: 'hi-IN' })).json()).texts, n = count(), out = await go(), used = count() - n;
  assert.equal(out[7], 'हिं Sentence number 7 about growth.'); assert.equal(out[60], '42'); assert.equal(out[62], 'हिं ' + left, 'Mayura redoes a text the chat model skipped'); assert.ok(out[61].length > 1400); assert.ok(used < 8, `${used} calls`);
  assert.deepEqual(await go(), out); assert.equal(count() - n, used, 'second time is free');
});

test('voice in, voice out, quick answers', async () => {
  const p = await person();
  assert.ok((await (await post(p, 'tts', { text: 'Hello there', lang: 'ta-IN' })).arrayBuffer()).byteLength > 1000); assert.equal(seen.findLast(s => s.path === '/text-to-speech')!.b.language_code, 'ta-IN');
  assert.equal((await (await post(p, 'stt', Buffer.alloc(2000))).json()).lang, 'hi-IN');
  assert.equal(await (await post(p, 'peek', { goal: 'g', lesson: 'l', text: 'rank', passage: 'x', lang: 'hi-IN' })).text(), 'A quick answer <b>from</b> Sarvam.'); assert.match(seen.findLast(s => s.path.includes('chat'))!.b.messages![1].content, /Hindi/);
});

test('Sarvam Prism triage, grading, workspace check-in, reexplain, and Dictate work end to end', async () => {
  const p = await person();
  const tr = await (await post(p, 'triage', { goal: 'g', lesson: 'Caching', passage: 'Hash ring', text: 'What is hashing?' })).json();
  assert.equal(tr.intent, 'prerequisite_gap'); assert.ok(tr.needsFork > 0.7);
  const gr = await (await post(p, 'grade', { q: 'What reduces misses?', answer: 'Consistent hashing', given: 'hash ring placement' })).json();
  assert.equal(gr.ok, true); assert.equal(gr.engine, 'prism');
  assert.equal((await post(p, 'projectCheck', { goal: 'g', lesson: 'l', output: 'api_key=sk-1234567890abcdefghijklmnop' })).status, 400);
  const pc = await (await post(p, 'projectCheck', { goal: 'g', lesson: 'l', output: 'p95 dropped to 18ms' })).json();
  assert.equal(pc.status, 'working');
  assert.ok((await (await post(p, 'reexplain', { goal: 'g', lesson: 'l', passage: 'A cache keeps hot values.', mode: 'simpler', lang: 'hi-IN' })).text()).length > 5);
  const dc = await (await post(p, 'stt?mode=dictate&lang=hi-IN&vocab=%5B%22KV%22%5D&context=Caching', Buffer.alloc(2000))).json();
  assert.equal(dc.engine, 'dictate'); assert.equal(dc.text, 'मुझे KV cache सीखना है');
});

test('lessons in the learner’s own voice: asked for, private, and gone when deleted', async () => {
  const a = await person(), b = await person(), hz = 8000, rec = (s: number) => wav(new Float32Array(hz * s).fill(.1), hz).arrayBuffer().then(x => Buffer.from(x));
  const hears = async (p: Person, text = 'Hello') => Buffer.from(await (await post(p, 'tts', { text, lang: 'ta-IN', mine: true })).arrayBuffer()).toString('latin1'), saved = async (p: Person) => (await (await post(p, 'myVoice', {})).json()).saved;
  assert.equal((await post(a, 'voice?lang=hi-IN', await rec(10))).status, 400, 'nothing is cloned before they agree'); assert.equal((await post(null, 'voice?agreed=yes', await rec(10))).status, 401);
  assert.equal((await post(a, 'voice?agreed=yes', await rec(2))).status, 400, 'too short'); assert.equal((await post(a, 'voice?agreed=yes', Buffer.alloc(300000))).status, 400, 'not a WAV');
  assert.ok((await hears(a)).startsWith('RIFF'), 'Twig reads until there is a voice'); assert.equal(await saved(a), false);
  assert.equal((await post(a, 'voice?agreed=yes&lang=hi-IN', await rec(10))).status, 200); assert.equal(await saved(a), true);
  const first = await hears(a); assert.match(first, /^voice svc-\d+;$/); assert.equal((await hears(a, 'A long line of the lesson. '.repeat(70))).split(';').length, 4, 'long text goes in parts');
  assert.equal(await saved(b), false); assert.ok((await hears(b)).startsWith('RIFF'), 'one learner never gets another’s voice');
  assert.equal((await post(a, 'voice?agreed=yes', await rec(10))).status, 200); assert.notEqual(await hears(a), first, 'a new recording replaces the old one');
  assert.equal((await post(a, 'dropVoice', {})).status, 200); assert.equal(await saved(a), false); assert.ok((await hears(a)).startsWith('RIFF'));
});

test('written by Sarvam, a lesson rests on pages the researcher really opened', async () => {
  const p = await person(), c = await course(p); process.env.LLM_PROVIDER = 'sarvam';
  try {
    const r = await post(p, 'lesson', { course_id: c.id, key: 'compound' }), d = (await r.json()).data as Doc; assert.equal(r.status, 200);
    assert.deepEqual(d.sources, [{ title: 'Growth', url: 'https://example.com/growth' }], 'the invented source is gone');
    const told = seen.findLast(s => s.b.messages?.[1].content.includes('Write the lesson <notes>'))!.b.messages![1].content; assert.ok(told.includes('Growth earns growth.') && !told.includes('Never read.'));
  } finally { delete process.env.LLM_PROVIDER; }
});

test('calls to Twig: off until set up, and the page cannot pick the agent', async () => {
  const p = await person(), ask = (path?: string[], token = p.token) => call.GET(new Request('http://localhost/api/call', { headers: { authorization: `Bearer ${token}` } }), { params: Promise.resolve({ path }) }), url = ['orgs', 'evil', 'workspaces', 'evil', 'apps', 'evil', 'url'];
  assert.deepEqual(await (await ask()).json(), { on: false }); assert.equal((await ask(url)).status, 503); assert.equal((await ask(undefined, 'junk')).status, 401);
  Object.assign(process.env, { SARVAM_AGENT_KEY: 'agent-key', SARVAM_AGENT_ORG: 'o1', SARVAM_AGENT_WORKSPACE: 'w1', SARVAM_AGENT_APP: 'twig1' });
  assert.deepEqual(await (await ask()).json(), { on: true }); assert.deepEqual(await (await ask(url)).json(), { url: 'wss://apps.sarvam.ai/x', reference_id: 'ref' }); assert.equal((await ask(['orgs'])).status, 404);
  for (const k of ['KEY', 'ORG', 'WORKSPACE', 'APP']) delete process.env[`SARVAM_AGENT_${k}`];
});
