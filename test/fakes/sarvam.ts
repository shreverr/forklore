// Stands in for api.sarvam.ai in tests. Speech is a short real tone, translation prefixes each line, the solver gets one key "wrong".
import http from 'node:http';
const wav = (s = 1.2, hz = 16000) => { const n = s * hz | 0, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / hz * 440 * 6.283) * 1500, 44 + i * 2); return b; };
type Body = { input?: string; stream?: boolean; language_code?: string; response_format?: { json_schema: { name: string } }; messages?: { content: string }[] };
export const seen: { path: string; b: Body; raw: number }[] = [];
export const fakeSarvam = (port: number) => http.createServer(async (req, res) => {
  let raw = ''; for await (const c of req) raw += c.toString('latin1'); const path = req.url!, json = (o: object) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  let b: Body = {}; try { b = JSON.parse(Buffer.from(raw, 'latin1').toString()); } catch {} seen.push({ path, b, raw: raw.length });
  if (!req.headers['api-subscription-key']) { res.writeHead(403); return res.end('{}'); }
  if (path === '/text-to-speech') return json({ audios: [wav().toString('base64')] });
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
    const key: Record<string, string> = { 'What earns the extra?': 'A', 'Which bends?': 'A', 'Why does the curve bend?': 'B', 'What earns the extra in year two?': 'A', '100 at 10% for 2 years. Total?': '121', '200 at 10% for 2 years. Total?': '242', 'What is 3 + 3?': '6', 'Which helps more here?': 'A', 'Which should you fix first?': 'A', '500 at 20% for 2 years. What is the total?': '720' };
    const qs = JSON.parse(b.messages![1].content.match(/<passage>\n([\s\S]*?)\n<\/passage>/)![1]) as { id: string; question: string }[]; return json({ choices: [{ message: { content: JSON.stringify({ answers: qs.map(q => ({ id: q.id, working: '', answer: key[q.question] ?? '4' })) }) } }] });
  }
  res.writeHead(404); res.end('{}');
}).listen(port, '127.0.0.1');
if (import.meta.main) { fakeSarvam(4199); console.log('fake Sarvam on 4199'); }
