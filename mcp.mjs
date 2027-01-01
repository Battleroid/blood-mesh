// Lets Claude work in blood-mesh: an MCP server that passes what Claude asks for to the page that is open.
//   claude mcp add --scope user blood-mesh -- node /path/to/blood-mesh/mcp.mjs
// It speaks over stdin and stdout, and needs nothing but Node. The page comes from the same server as with `node serve.mjs`. If that one runs already it is used, otherwise it is started here.
import { execFile, spawn } from 'node:child_process'; import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'; import { homedir, tmpdir } from 'node:os'; import { basename, dirname, extname, join, resolve } from 'node:path'; import { createInterface } from 'node:readline'; import { crc32, deflateSync } from 'node:zlib'; import { promisify } from 'node:util';
import { serve } from './serve.mjs'; import { pack, unpack } from './web/claude.js'; import { ABOUT, GUIDE, PROMPTS, TOOLS } from './claude.mjs';

const WIN = process.platform === 'win32', START = +(process.env.BLOOD_MESH_PORT ?? 8080), run = promisify(execFile);
/** Something Claude should be told, in words. */
class Sorry extends Error {}

// ---------- The page ----------

let port = START, own = null, looking = null, shown = false;
const link = () => `http://localhost:${port}`, call = (path, body) => fetch(`http://127.0.0.1:${port}${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-blood-mesh': '1' }, body, signal: body ? undefined : AbortSignal.timeout(3000) });
/** Makes sure that there is a server: this program's own, or one that runs already. */
async function ready() {
  if (own) return; return looking ??= (async () => {
    for (let p = START; p < START + 10; p++) {
      port = p; try { own = await serve(p); own.unref(); return; } catch (e) { if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e; }
      const r = await call('/claude/hello').catch(() => null); if (r?.ok && (await r.json().catch(() => ({}))).program === 'blood-mesh') return;
      const old = await call('/').then((x) => x.text()).catch(() => ''); if (old.includes('<title>blood-mesh')) throw new Sorry(`An older blood-mesh server is running at http://localhost:${p}. It has to be stopped, then this works.`);
    }
    throw new Sorry(`Ports ${START} to ${START + 9} are all taken by other programs. BLOOD_MESH_PORT sets another one.`);
  })().finally(() => { looking = null; });
}
async function ask(want, bytes) {
  for (let k = 0; ; k++) {
    await ready(); let a;
    if (own) a = await own.hub.ask(want, bytes);
    else try {
      const r = await call('/claude/ask', pack(want, bytes ?? new Uint8Array())); if (!r.ok) throw new Error(r.status); const [words, rest] = unpack(new Uint8Array(await r.arrayBuffer())); let at = 0; const cut = (n) => rest.subarray(at, at += n);
      a = words.none ? null : { ...words, files: words.files.map(([name, n]) => ({ name, bytes: cut(n) })), picture: words.picture && { w: words.picture[0], h: words.picture[1], px: cut(words.picture[0] * words.picture[1] * 4) } };
    } catch (e) { if (k) throw e; continue; }
    if (a) { if (a.how === '~') throw new Sorry('The person is in the middle of something in blood-mesh, such as a drag, a text field or an open window. Nothing was changed. Try again in a moment.'); if (a.how !== '+') throw new Sorry(a.text); return a; }
    if (shown || k || !open(link())) throw new Sorry(`blood-mesh isn't open. Ask the person to open ${link()} in their browser, then go on.`);
    shown = true; await new Promise((ok) => setTimeout(ok, 1500));
  }
}
/** Opens the page in the browser that the person uses. */
function open(url) { try { const [f, ...a] = WIN ? ['cmd', '/c', 'start', '', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url], c = spawn(f, a, { stdio: 'ignore', detached: true, windowsHide: true }); c.on('error', () => {}); c.unref(); return true; } catch { return false; } }

// ---------- Pictures ----------

const crc = crc32 ?? ((b) => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ -1) >>> 0; });
/** A PNG without see-through. Small pictures are made larger, dot by dot. */
export function png({ w, h, px }, least = 0) {
  const k = Math.max(1, Math.floor(least / Math.max(w, h))), W = w * k, H = h * k, rows = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { const to = y * (W * 3 + 1); if (y % k) { rows.copy(rows, to, to - W * 3 - 1, to); continue; } for (let x = 0; x < W; x++) { const i = ((y / k) * w + Math.floor(x / k)) * 4, o = to + 1 + x * 3; rows[o] = px[i]; rows[o + 1] = px[i + 1]; rows[o + 2] = px[i + 2]; } }
  const part = (name, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length); o.write(name, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(rows, { level: 6 })), part('IEND', Buffer.alloc(0))]);
}

// ---------- Files ----------

const at = (path) => resolve(String(path).replace(/^~(?=$|[\\/])/, homedir()));
async function read(path) { const f = at(path); try { return new Uint8Array(await readFile(f)); } catch (e) { throw new Sorry(e.code === 'ENOENT' ? `There is no file ${f}.` : e.code === 'EISDIR' ? `${f} is a folder.` : `${f} can't be read.`); } }
async function write(path, bytes, over) {
  try { await writeFile(path, bytes, { flag: over ? 'w' : 'wx' }); } catch (e) { throw new Sorry(e.code === 'EEXIST' ? `${path} is there already. Use another name, or ask the person whether it can be replaced and say "overwrite": true.` : e.code === 'ENOENT' ? `There is no folder ${dirname(path)}.` : `${path} can't be written.`); }
  return path;
}
const MAKERS = {
  '.pipe': { name: 'Bob', run: 'bob', how: WIN ? 'https://github.com/Bndrwe/bob has the installer for Windows, tools/install.ps1' : 'https://github.com/Bndrwe/bob has the installer, tools/install.sh' },
  '.sculta': { name: 'Sculta', run: 'sculta', how: 'https://github.com/wrong-nebula/sculta says how' },
};
MAKERS['.forma'] = MAKERS['.sculta'];
/** Where a program is, as the shell would find it, and where its installer puts it. */
async function find(name) {
  const dirs = [...(process.env.PATH ?? '').split(WIN ? ';' : ':').filter(Boolean), join(homedir(), '.local', 'bin'), join(homedir(), `.${name}`, 'bin')];
  for (const d of dirs) for (const end of WIN ? ['.exe', '.cmd'] : ['']) { const f = join(d, name + end); if (await access(f).then(() => true, () => false)) return f; } return null;
}
/** Runs a script for Bob or Sculta, and gives the model that comes out. */
async function build(path) {
  const m = MAKERS[extname(path).toLowerCase()], file = at(path); await read(path); const exe = await find(m.run);
  if (!exe) throw new Sorry(`${m.name} isn't installed on this computer, so ${basename(file)} can't be built. Ask the person whether they want it: ${m.how}. Without it, build the model here with the "model" tool, or bring in a GLB.`);
  const dir = await mkdtemp(join(tmpdir(), 'blood-mesh-')), out = join(dir, 'model.glb'), args = ['eval', '--scene', '--out', out, file];
  try {
    // A .cmd only runs in a shell, so the names are put in quotes, and ones that would end a quote are refused.
    if (exe.endsWith('.cmd')) { if (/["%!^&|<>\r\n]/.test(file + exe + out)) throw new Sorry(`${file} has a character in its name that Windows can't pass on.`); await run(`"${exe}"`, args.map((a) => `"${a}"`), { shell: true, timeout: 110_000, maxBuffer: 1 << 24, cwd: dirname(file), windowsHide: true }); }
    else await run(exe, args, { timeout: 110_000, maxBuffer: 1 << 24, cwd: dirname(file), windowsHide: true });
    return new Uint8Array(await readFile(out));
  } catch (e) { if (e instanceof Sorry) throw e; throw new Sorry(`${m.name} says: ${String(e.stderr || e.stdout || e.message).trim().slice(0, 3000)}`); } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

// ---------- What each tool does ----------

const say = (a) => [{ type: 'text', text: a.text || 'Done.' }];
const see = (p, least) => ({ type: 'image', data: png(p, least).toString('base64'), mimeType: 'image/png' });
const DO = {
  async look({ names, guide, ...v }) { if (guide) return [{ type: 'text', text: GUIDE }]; return say(await ask(names ? { do: 'names' } : { do: 'look', ...v })); },
  async picture(v) { const a = await ask({ do: 'picture', ...v }); return [see(a.picture, v.flat ? 640 : 0), ...a.text ? say(a) : []]; },
  async model({ steps, picture }) { return after(await ask({ do: 'model', steps }), picture); },
  async texture({ steps, picture }) {
    // The bytes of all files go along in one piece.
    const all = []; let n = 0; if (Array.isArray(steps)) steps = await Promise.all(steps.map(async (s) => s?.do === 'picture' && typeof s.file === 'string' ? { ...s, got: await read(s.file) } : s)).then((l) => l.map((s) => { if (!s?.got) return s; const { got, ...k } = s; all.push(got); n += got.length; return { ...k, file: basename(at(k.file)), bytes: [n - got.length, n] }; }));
    return after(await ask({ do: 'texture', steps }, Buffer.concat(all)), picture);
  },
  async import_model({ path, picture }) {
    const end = extname(path ?? '').toLowerCase(), made = MAKERS[end]; if (!made && !['.glb', '.gltf', '.obj', '.fbx'].includes(end)) throw new Sorry('"path" has to be a .glb, .gltf, .obj or .fbx file, or a script for Bob (.pipe) or Sculta (.sculta).');
    const bytes = made ? await build(path) : await read(path); return after(await ask({ do: 'import', name: basename(at(path)).slice(0, -end.length) + (made ? '.glb' : end) }, bytes), picture);
  },
  async show(v) { return say(await ask({ do: 'show', ...v })); },
  async undo(v) { return say(await ask({ do: 'undo', ...v })); },
  async file({ action, path, kind, name, overwrite, lose }) {
    if (action === 'name') return say(await ask({ do: 'title', name }));
    if (action === 'new') return say(await ask({ do: 'new', lose }));
    if (action === 'open') { if (extname(path ?? '') !== '.bmesh') throw new Sorry('"path" has to be a .bmesh project.'); return say(await ask({ do: 'open', name: basename(at(path)), lose }, await read(path))); }
    if (action !== 'save' && action !== 'export') throw new Sorry('"action" has to be save, export, open, new or name.');
    const a = await ask(action === 'save' ? { do: 'save' } : { do: 'export', kind: kind ?? 'glb' }), [f] = a.files, end = extname(f.name), to = at(path ?? f.name); if (extname(to).toLowerCase() !== end) throw new Sorry(`"path" has to end in ${end}.`);
    await write(to, f.bytes, overwrite); if (action === 'save') await ask({ do: 'saved', changes: a.changes });
    return [{ type: 'text', text: `${action === 'save' ? 'Saved' : 'Exported'} to ${to}, ${Math.max(1, Math.round(f.bytes.length / 1024))} KB.${a.text ? `\n${a.text}` : ''}` }];
  },
};
/** The answer, and a picture with it if one was asked for. */
async function after(a, want) { if (!want) return say(a); const p = await ask({ do: 'picture', ...want === true ? {} : want }).catch((e) => ({ why: e.message })); return p.picture ? [...say(a), see(p.picture, want.flat ? 640 : 0)] : [...say(a), { type: 'text', text: `No picture: ${p.why}` }]; }

// ---------- MCP ----------

const NOW = ['2026-07-28'], OLD = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], KEY = 'io.modelcontextprotocol/';
const ME = { name: 'blood-mesh', title: 'blood-mesh', version: '1.0.0' }, CAN = { tools: {}, prompts: {} }, KEEP = { ttlMs: 3_600_000, cacheScope: 'public' };
const fault = (code, message, data) => Object.assign(new Error(message), { code, data });
/** Answers one request. The newest clients say who they are every time, older ones once at the start. */
async function answer(method, params = {}) {
  const v = params._meta?.[`${KEY}protocolVersion`]; if (v !== undefined && !NOW.includes(v)) throw fault(-32022, `Unsupported protocol version: ${v}`, { supported: NOW, requested: v });
  switch (method) {
    case 'initialize': return { protocolVersion: OLD.includes(params.protocolVersion) ? params.protocolVersion : OLD[0], capabilities: CAN, serverInfo: ME, instructions: ABOUT };
    case 'server/discover': return { supportedVersions: NOW, capabilities: CAN, instructions: ABOUT, ...KEEP, _meta: { [`${KEY}serverInfo`]: ME } };
    case 'ping': return {};
    case 'tools/list': return { tools: TOOLS, ...KEEP };
    case 'prompts/list': return { prompts: PROMPTS, ...KEEP };
    case 'prompts/get': { if (params.name !== 'make') throw fault(-32602, `There is no prompt ${params.name}.`); const what = String(params.arguments?.what ?? '').trim(); if (!what) throw fault(-32602, '"what" is missing.'); return { description: PROMPTS[0].description, messages: [{ role: 'user', content: { type: 'text', text: `Make this in blood-mesh, together with me: ${what}\n\n${GUIDE}` } }] }; }
    case 'tools/call': {
      const f = Object.hasOwn(DO, params.name) && DO[params.name]; if (!f) throw fault(-32602, `There is no tool ${params.name}.`);
      try { return { content: await f(params.arguments ?? {}) }; } catch (e) { if (!(e instanceof Sorry)) console.error(e); return { content: [{ type: 'text', text: e instanceof Sorry ? e.message : `Something went wrong: ${e.message}` }], isError: true }; }
    }
    default: throw fault(-32601, `${method} isn't known here.`);
  }
}
const off = new Set(), send = (m) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
async function take(line) {
  if (!line.trim()) return; let m; try { m = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'That is no JSON.' } }); }
  if (typeof m?.method !== 'string') { if (m?.id !== undefined && !('result' in m) && !('error' in m)) send({ id: m.id, error: { code: -32600, message: 'That is no request.' } }); return; }
  if (m.id === undefined) { if (m.method === 'notifications/cancelled') off.add(m.params?.requestId); return; }
  let r; try { r = { result: { resultType: 'complete', ...await answer(m.method, m.params) } }; } catch (e) { r = { error: { code: e.code ?? -32603, message: e.message, ...(e.data && { data: e.data }) } }; }
  if (!off.delete(m.id)) send({ id: m.id, ...r });
}
console.log = console.error; process.stdout.on('error', () => process.exit());
createInterface({ input: process.stdin }).on('line', take).on('close', () => process.exit());
// The page finds the server before anything is asked for, also after another program that had it has ended.
const keep = () => ready().catch(() => {}); keep(); setInterval(async () => { if (!own && !(await call('/claude/hello').catch(() => null))?.ok) keep(); }, 4000);
