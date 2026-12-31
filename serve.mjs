// Serves the page on this computer: node serve.mjs [port]
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('web/', import.meta.url)), port = +(process.argv[2] ?? 8080), types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.wgsl': 'text/plain', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
createServer(async (q, r) => {
  try { const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), file = join(root, path.endsWith('/') ? path + 'index.html' : path), body = await readFile(file); r.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(body); }
  catch { r.writeHead(404); r.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
