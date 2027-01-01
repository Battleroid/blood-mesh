// Stands in for the browser, so that web/main.js, the page itself, runs in Node. `stand.site`: the server that it thinks it came from.
import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const root = new URL('../../', import.meta.url).pathname, { create, globals } = await import(createRequire((process.env.TOOLS ?? root) + '/').resolve('webgpu')); Object.assign(globalThis, globals);
const stand = { site: '', device: () => device }, real = globalThis.fetch;
const events = {}, on = (t) => (n, f) => { (events[`${t} ${n}`] ??= []).push(f); }, fire = (t, n, e = {}) => { for (const f of events[`${t} ${n}`] ?? []) f({ preventDefault() {}, getModifierState: () => false, ...e }); }, kept = new Map(), saved = [], asked = [], log = [];
const gpu = create([]); let device = null, target = null, format = null; const later = (f) => queueMicrotask(f), check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
const canvas = { width: 0, height: 0, clientWidth: 1280, clientHeight: 800, style: {}, hidden: false, addEventListener: on('canvas'), getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {}, focus() {}, getContext: () => ({ configure(c) { device = c.device; format = c.format; device.addEventListener('uncapturederror', (e) => log.push(e.error.message)); }, getCurrentTexture() { target?.destroy(); return target = device.createTexture({ size: [canvas.width, canvas.height], format, usage: 17 }); } }) }, note = { hidden: true, textContent: '' };
Object.defineProperty(globalThis, 'navigator', { value: { gpu: { requestAdapter: (o) => gpu.requestAdapter(o), getPreferredCanvasFormat: () => 'bgra8unorm' } }, configurable: true });
globalThis.document = { querySelector: (q) => q === 'canvas' ? canvas : note, createElement: (t) => t === 'a' ? { click() { saved.push(this.download); } } : { click() { asked.push(this); } } }; globalThis.window = globalThis; globalThis.addEventListener = on('window'); globalThis.devicePixelRatio = 1.5;
const frames = []; globalThis.requestAnimationFrame = (f) => frames.push(f); globalThis.ResizeObserver = class { constructor(f) { this.f = f; } observe() { this.f(); } };
globalThis.IDBKeyRange = { bound: (a, b) => ({ a, b }) };
globalThis.indexedDB = { open() { const o = { result: { createObjectStore() {}, close() {}, transaction() { const t = { objectStore: () => { const give = (result) => { const r = { result }; later(() => { r.onsuccess?.({ target: r }); t.oncomplete?.(); }); return r; }; return { put(v, k) { kept.set(k, v); return give(); }, get: (k) => give(kept.get(k)), delete(k) { kept.delete(k); }, getAllKeys: ({ a, b }) => give([...kept.keys()].filter((k) => k >= a && k <= b).sort()) }; } }; return t; } } }; later(() => o.onsuccess()); return o; } };
const local = new Map(); globalThis.localStorage = { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) };
globalThis.fetch = async (u, o) => {
  if (String(u).startsWith('/')) { if (!stand.site) throw new Error('no server'); return real(stand.site + u, { ...o, headers: { ...o?.headers, Origin: stand.site } }); }
  const b = readFileSync(new URL(u)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
let now = 1000; const run = (n = 1) => { for (let i = 0; i < n && frames.length; i++) { const f = frames.shift(); now += 16; f(now); } }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
export { stand, fire, kept, saved, asked, log, canvas, note, frames, local, run, wait, check, root };
