// Stands in for api.sarvam.ai in tests. Speech is a short real tone, translation prefixes each line, the solver gets one key "wrong".
import http from 'node:http';
const wav = (s = 1.2, hz = 16000) => { const n = s * hz | 0, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / hz * 440 * 6.283) * 1500, 44 + i * 2); return b; };
type Body = { input?: string; stream?: boolean; language_code?: string; response_format?: { json_schema: { name: string } }; messages?: { content: string }[] };
export const seen: { path: string; b: Body; raw: number }[] = [];
const voices = new Map<string, string>(), PAGE = 'https://example.com/growth';
/** A lesson as Sarvam's writer returns it: one source it was given, and one it made up. */
const draft = { title: 'How does money grow?', promise: 'You can compare two plans.', cast: [], can: ['Compare two plans.', 'Explain the bend.'], sources: [{ title: 'Growth', url: PAGE }, { title: 'Made up', url: 'https://example.com/invented' }], blocks: [...['You save some money.', 'It grows each year.'].map(text => ({ kind: 'text', text })), { kind: 'interactive', brief: 'A ball that must reach the bottom.', instead: 'A big step overshoots.' }, { kind: 'code', code: 'total = 100 * 1.1 ** 2', text: 'Two years of growth.' }, { kind: 'quiz', idea: 'Compounding', q: 'What earns the extra?', options: ['Growth', 'Prices', 'Luck'], right: 0, why: 'Growth earns growth.', alt: { q: 'Which bends?', options: ['Compound', 'Simple'], right: 0 } }, ...['That was compounding.', 'Now try your own numbers.'].map(text => ({ kind: 'text', text }))] };
export const fakeSarvam = (port: number) => http.createServer(async (req, res) => {
  let raw = ''; for await (const c of req) raw += c.toString('latin1'); const path = req.url!, json = (o: object) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  let b: Body = {}; try { b = JSON.parse(Buffer.from(raw, 'latin1').toString()); } catch {} seen.push({ path, b, raw: raw.length });
  if (req.headers['x-panja-origin'] === 'managed_agents' && req.headers.authorization === 'Bearer test') {
    if (path === '/v2/agents') return json(req.method === 'GET' ? { data: [] } : { id: 'a1' });
    if (path === '/v1/conversations') return json({ id: 'c1' });
    if (path === '/v1/responses') return json({ responseId: 'r1', status: 'in_progress' });
    if (path.endsWith('/r1/status')) return json({ status: 'completed' });
    if (path.endsWith('/r1')) return json({ structuredOutput: { facts: [{ claim: 'Growth earns growth.', url: PAGE, title: 'Growth' }, { claim: 'Never read.', url: 'https://example.com/never-read', title: 'No' }] }, output: [{ parts: [{ type: 'dynamic-tool', toolName: 'web_search', output: { results: [{ url: PAGE }] } }, { type: 'dynamic-tool', toolName: 'final_answer', output: { url: 'https://example.com/never-read' } }] }] });
    return json({});
  }
  if (path.includes('/apps/')) { res.writeHead(req.headers['x-api-key'] === 'agent-key' && path.startsWith('/orgs/o1/workspaces/w1/apps/twig1/url') ? 200 : 401, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ url: 'wss://apps.sarvam.ai/x', reference_id: 'ref', secret: 'no' })); }
  if (!req.headers['api-subscription-key']) { res.writeHead(403); return res.end('{}'); }
  if (path === '/text-to-speech') return json({ audios: [wav().toString('base64')] });
  if (path === '/voices/create') { const id = `svc-${voices.size + 1}`; voices.set(id, raw.match(/name="name"\r\n\r\n(.*)\r/)![1]); res.writeHead(201, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: { voice_id: id } })); }
  if (path.startsWith('/voices?')) { const q = new URLSearchParams(path.split('?')[1]).get('name')!; return json({ data: { voices: [{ id: 'svc-other', name: `${q}-other` }, ...[...voices].filter(v => v[1].includes(q)).map(([id, name]) => ({ id, name }))] } }); }
  if (path.startsWith('/voices/delete/')) { res.writeHead(voices.delete(path.split('/').pop()!) ? 204 : 404); return res.end(); }
  if (path === '/voices/clone') { const id = raw.match(/name="voice_id"\r\n\r\n(.*)\r/)![1]; if (!voices.has(id) || raw.match(/name="text"\r\n\r\n([^]*?)\r\n--/)![1].length > 3000) { res.writeHead(404); return res.end('{}'); } return json({ audio_b64: Buffer.from(`voice ${id};`).toString('base64') }); }
  if (path === '/translate') { if (b.input!.length > 1000) { res.writeHead(400); return res.end('{}'); } return json({ translated_text: b.input!.split('\n').map(l => `हिं ${l}`).join('\n') }); }
  if (path === '/speech-to-text') return json({ transcript: 'मुझे बचत के बारे में सीखना है', language_code: 'hi-IN' });
  if (path === '/v2/dictate' && (/name="vocabulary"\r\n\r\n\["/.test(raw) || raw.includes('{"topic"') || raw.includes('od-IN'))) { res.writeHead(400); return res.end('{}'); }   // as the real one does
  if (path === '/v2/dictate') return json({ transcript: 'um मुझे KV cache सीखना है', text: 'मुझे KV cache सीखना है', language_code: 'hi-IN', model: 'dictate-v1' });
  if (path === '/v2/systemone') {
    const qs = ((b as { questions?: Record<string, { type: string; criteria?: object; options?: unknown; levels?: unknown }> }).questions ?? {});
    if (Object.values(qs).some(q => 'options' in q || 'levels' in q || (q.type === 'choice' && (!q.criteria || Array.isArray(q.criteria))) || (q.type === 'score' && !Array.isArray(q.criteria)))) { res.writeHead(422); return res.end('{}'); }   // as the real one does
    const answers = Object.fromEntries(Object.entries(qs).map(([k, q]) => {
      if (q.type === 'noul') return [k, { noul: k === 'equivalent' ? 0.91 : k === 'needsFork' ? 0.78 : 0.85, probabilities: { yes: 0.91, no: 0.09 }, confidence: 0.91 }];
      if (q.type === 'choice') return [k, { choice: k === 'intent' ? 'prerequisite_gap' : Object.keys(q.criteria!)[0], probabilities: {}, confidence: 0.86 }];
      return [k, { score: 3.5, probabilities: {}, confidence: 0.72 }];
    }));
    return json({ model: 'sarvam-prism', answers });
  }
  if (path === '/doc-ai/v1/job/parse') return json({ job_id: 'j1', status: 'pending' });
  if (path.endsWith('/status')) return json({ status: 'completed' });
  if (path.endsWith('/results')) return json({ documents: [{ pages: [{ page_num: 2, blocks: [{ text: 'We find that low-rank updates are sufficient for adaptation. ' + 'More words follow here. '.repeat(12), reading_order: 1, layout_tag: 'paragraph' }] }, { page_num: 1, blocks: [{ text: 'Second block.', reading_order: 2, layout_tag: 'paragraph' }, { text: 'Low-rank adaptation of large models', reading_order: 1, layout_tag: 'section-title' }, { text: '1', reading_order: 3, layout_tag: 'page-number' }] }, { page_num: 3, blocks: [] }] }] });
  if (path === '/v2/chat/completions') {
    if (b.stream) { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const w of ['A quick ', 'answer <b>from</b> ', 'Sarvam.']) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`); await new Promise(r => setTimeout(r, 60)); } return res.end('data: [DONE]\n\n'); }
    if (b.response_format?.json_schema.name === 'translations') return json({ choices: [{ message: { content: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(b.messages![1].content) as Record<string, string>).map(([k, t]) => [k, t.includes('left in English') ? t : `हिं ${t}`]))) } }] });
    if (b.messages![1].content.includes('Write the lesson <notes>')) return json({ choices: [{ message: { content: JSON.stringify(draft) } }] });
    if (b.messages![1].content.startsWith('Make one interactive')) { res.writeHead(400); return res.end('{}'); }   // the test is about the text
    const key: Record<string, string> = { 'What earns the extra?': 'A', 'Which bends?': 'A', 'Why does the curve bend?': 'B', 'What earns the extra in year two?': 'A', '100 at 10% for 2 years. Total?': '121', '200 at 10% for 2 years. Total?': '242', 'What is 3 + 3?': '6', 'Which helps more here?': 'A', 'Which should you fix first?': 'A', '500 at 20% for 2 years. What is the total?': '720' };
    const qs = JSON.parse(b.messages![1].content.match(/<passage>\n([\s\S]*?)\n<\/passage>/)![1]) as { id: string; question: string }[]; return json({ choices: [{ message: { content: JSON.stringify({ answers: qs.map(q => ({ id: q.id, working: '', answer: key[q.question] ?? '4' })) }) } }] });
  }
  res.writeHead(404); res.end('{}');
}).listen(port, '127.0.0.1');
if (import.meta.main) { fakeSarvam(4199); console.log('fake Sarvam on 4199'); }
