// Serves the page on this computer: node serve.mjs [port]. Also passes on what Claude asks for to the page that is open, see mcp.mjs.
import { realpathSync } from 'node:fs'; import { createServer } from 'node:http'; import { randomUUID } from 'node:crypto'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { pack, unpack } from './web/claude.js';
const root = fileURLToPath(new URL('web/', import.meta.url)), types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.wgsl': 'text/plain', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const MOST = 1 << 29, HOLD = 20_000;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** What lies between Claude and the open pages. Each page asks for work, and holds on until there is some. */
export class Hub {
  pages = new Map(); jobs = new Map(); since = Date.now();
  /** A page asks what to do next. `words.id`: it brings the answer to what it did before. */
  page(words, rest, reply) {
    const p = this.pages.get(words.page) ?? { jobs: [] }; this.pages.set(words.page, p); p.reply?.(null); p.front = words.front; p.seen = Date.now();
    if (words.id) { const j = this.jobs.get(words.id); this.jobs.delete(words.id); p.busy = false; if (j) { clearTimeout(j.timer); let at = 0; const cut = (n) => rest.subarray(at, at += n); j.done({ how: words.how, text: words.text, changes: words.changes, files: (words.files ?? []).map(([name, n]) => ({ name, bytes: cut(n) })), picture: words.picture && { w: words.picture[0], h: words.picture[1], px: cut(words.picture[0] * words.picture[1] * 4) } }); } }
    const timer = setTimeout(() => p.reply?.(null), HOLD); p.reply = (job) => { clearTimeout(timer); p.reply = null; p.seen = Date.now(); reply(job); }; this.next(p);
    return () => { clearTimeout(timer); if (p.reply) { p.reply = null; p.seen = 0; } };
  }
  next(p) { if (p.reply && !p.busy && p.jobs.length) { p.busy = true; p.reply(p.jobs.shift()); } }
  /** The page that was in front last, out of those that are still there. */
  best() { let b = null; for (const [k, p] of this.pages) { if (!p.reply && !p.busy && Date.now() - p.seen > 4000) this.pages.delete(k); else if (!b || p.front > b.front) b = p; } return b; }
  /** Asks a page for something. Nothing if no page is open. */
  async ask(want, bytes = new Uint8Array(), wait = 4000) {
    // A page finds its server again within a few seconds.
    const end = Date.now() + Math.max(wait, 7000 - (Date.now() - this.since)); let p; while (!(p = this.best()) && Date.now() < end) await sleep(100); if (!p) return null;
    return new Promise((done) => {
      const id = randomUUID(); this.jobs.set(id, { done, timer: setTimeout(() => { this.jobs.delete(id); p.busy = false; p.jobs = p.jobs.filter((j) => j.id !== id); p.seen = 0; done({ how: '-', text: 'The page did not answer. It may have been closed, or it is stuck.', files: [] }); }, 300_000) });
      p.jobs.push({ id, want, bytes }); this.next(p);
    });
  }
}

const body = async (q) => { const all = []; let n = 0; for await (const c of q) { n += c.length; if (n > MOST) throw new Error('too much'); all.push(c); } const b = Buffer.concat(all); return new Uint8Array(b.buffer, b.byteOffset, b.length); };

/** Starts the server. Fails with the code EADDRINUSE if the port is taken. */
export function serve(port) {
  const hub = new Hub(), hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  const claude = async (path, q, r) => {
    const end = (code, b) => { r.writeHead(code, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); };
    // Other websites can't reach this: they come from another origin, or under another name.
    if (!hosts.includes(q.headers.host)) return end(403);
    const { origin } = q.headers, site = q.headers['sec-fetch-site'];
    if (path === '/claude/page') {
      if (q.method !== 'POST' || origin !== `http://${q.headers.host}` || (site && site !== 'same-origin')) return end(403);
      const [words, rest] = unpack(await body(q)), gone = hub.page(words, rest, (job) => job ? end(200, pack({ id: job.id, want: job.want }, job.bytes)) : end(204)); r.on('close', () => { if (!r.writableFinished) gone(); }); return;
    }
    // Only for programs on this computer. A browser always says where it comes from, and can't add this header.
    if (origin || site || q.headers['x-blood-mesh'] !== '1') return end(403);
    if (path === '/claude/hello') return end(200, JSON.stringify({ program: 'blood-mesh', claude: 1 }));
    if (path === '/claude/ask' && q.method === 'POST') { const [want, bytes] = unpack(await body(q)), a = await hub.ask(want, bytes); return end(200, a ? pack({ ...a, files: a.files.map((f) => [f.name, f.bytes.length]), picture: a.picture && [a.picture.w, a.picture.h] }, ...a.files.map((f) => f.bytes), ...a.picture ? [a.picture.px] : []) : pack({ none: true })); }
    end(404);
  };
  const server = createServer(async (q, r) => {
    try {
      const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replaceAll('\\', '/'); if (path.startsWith('/claude/')) return await claude(path, q, r);
      const file = join(root, path.endsWith('/') ? path + 'index.html' : path), b = await readFile(file); r.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(b);
    } catch { if (!r.headersSent) r.writeHead(404); r.end('Not found'); }
  });
  server.requestTimeout = 0; server.hub = hub;
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) { 
  const port = +(process.argv[2] ?? 8080);
  try { await serve(port); console.log(`http://localhost:${port}`); } catch (e) {
    // Claude may have started it already.
    if (e.code !== 'EADDRINUSE') throw e; const r = await fetch(`http://127.0.0.1:${port}/claude/hello`, { headers: { 'x-blood-mesh': '1' } }).catch(() => null);
    console.log(r?.ok ? `blood-mesh runs already: http://localhost:${port}` : `Another program uses port ${port}. Try: node serve.mjs ${port + 1}`); process.exitCode = r?.ok ? 0 : 1;
  }
}
