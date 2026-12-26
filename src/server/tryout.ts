// Opens a generated interactive in a real browser, shut in the same way a learner's page shuts it in, and has it play itself.
import 'server-only';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { interactivePage, type Made } from '@/lib/interactive';
import { Oops } from './ai';

const chrome = () => process.env.CHROME_BIN || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/chromium');
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'";
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const outer = (html: string) => `<!doctype html><meta charset="utf-8"><iframe id="f" sandbox="allow-scripts" width="390" height="900" srcdoc="${attr(html)}"></iframe>
<script>const bad = [], tell = more => fetch('/', { method: 'POST', body: JSON.stringify([...bad, ...more]) });
onmessage = e => { if (e.data?.type === 'error') { bad.push('it crashed: ' + e.data.message); setTimeout(tell, 2000, []); } if (e.data?.type === 'tested') tell(e.data.problems); };
f.onload = () => f.contentWindow.postMessage('forklore-test', '*');</script>`;

/** What is wrong with it, in words Claude can act on. An empty list means a learner can have it. */
export async function tryOut(made: Made): Promise<string[]> {
  const profile = await mkdtemp(join(tmpdir(), 'forklore-try-')), page = outer(interactivePage(made));
  let report = (_: string[]) => {}, fail = (_: Error) => {};
  const told = new Promise<string[]>((ok, no) => { report = ok; fail = no; });
  // The page is served from, and reports to, an address that exists only for this one test.
  const server = createServer((req, res) => {
    if (req.method !== 'POST') return void res.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': CSP }).end(req.url === '/' ? page : '');
    let body = ''; req.on('data', d => { body += d; }).on('end', () => { res.end(); report((JSON.parse(body) as string[]).slice(0, 12)); });
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const flags = [
    '--headless=new',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    ...(process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
  ];
  const browser = spawn(/* turbopackIgnore: true */ chrome(), [...flags, `http://127.0.0.1:${(server.address() as AddressInfo).port}/`], { stdio: 'ignore' });
  const closed = new Promise<void>(r => browser.on('close', () => r()));
  browser.on('error', () => fail(new Oops(503, 'Chrome is needed on the server to check interactives. Install it, or set CHROME_BIN.')));
  browser.on('close', () => fail(new Oops(502, 'The browser that checks interactives closed too early.')));
  const late = setTimeout(() => report(['it never finished its own test: the code waits for something that never comes, or loops without end']), 20000);
  try { return await told; } finally {
    clearTimeout(late); server.close(); server.closeAllConnections();
    if (browser.pid) { browser.kill('SIGKILL'); await closed; }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
