// The browser page: canvas, files, and the copy that is kept in case the page closes.
import { Desk } from './desk.js';
import { CURSORS, listen } from './ui.js';

const canvas = document.querySelector('canvas'), note = document.querySelector('#note');
const say = (text) => { note.textContent = text; note.hidden = false; canvas.hidden = true; };
const PROJECT = 1, PICTURE = 3, ANYTHING = 7, RESTORE = 8, HABITS = 9, SHELF = 10, COUNT = 11, LOOSE = 13, KEPT = 14, CHECK = 15, MANY = [3, 5, LOOSE];

// ---------- The kept copy ----------
let base = null;
const open = () => base ??= new Promise((ok, no) => { const o = indexedDB.open('blood-mesh', 1); o.onupgradeneeded = () => o.result.createObjectStore('kept'); o.onerror = () => no(o.error); o.onsuccess = () => ok(o.result); });
const store = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('kept', mode), r = f(t.objectStore('kept')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const keep = (bytes, what = 'project') => store('readwrite', (s) => s.put(bytes, what)).catch((e) => console.warn('not kept', e)), kept = (what = 'project') => store('readonly', (s) => s.get(what)).catch(() => null);
/** Loose pictures are kept one by one, as `loose` and their number. */
const LOOSE_KEY = IDBKeyRange.bound('loose 0', 'loose :');
const forget = (stay) => store('readwrite', (s) => { s.getAllKeys(LOOSE_KEY).onsuccess = (e) => { for (const k of e.target.result) if (!stay.has(k.slice(6))) s.delete(k); }; }).catch((e) => console.warn('not forgotten', e));

// ---------- Files ----------
const give = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
let handle = null;
/** Saves a project. Where the browser can write to a file directly, saving again goes to the same one. */
async function save(name, bytes, again) {
  if (!window.showSaveFilePicker) return give(new Blob([bytes]), name);
  try {
    if (!again || !handle) handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'blood-mesh project', accept: { 'application/octet-stream': ['.bmesh'] } }] });
    const w = await handle.createWritable(); await w.write(bytes); await w.close();
  } catch (e) { if (e.name !== 'AbortError') give(new Blob([bytes]), name); }
}
async function picture(desk, name) {
  const v = desk.gpu.views[0], row = Math.ceil(v.w * 4 / 256) * 256, buf = desk.device.createBuffer({ size: row * v.h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = desk.device.createCommandEncoder();
  e.copyTextureToBuffer({ texture: v.tex }, { buffer: buf, bytesPerRow: row }, [v.w, v.h]); desk.device.queue.submit([e.finish()]); await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buf.getMappedRange()), px = new Uint8ClampedArray(v.w * v.h * 4); for (let y = 0; y < v.h; y++) px.set(src.subarray(y * row, y * row + v.w * 4), y * v.w * 4); buf.destroy();
  const c = new OffscreenCanvas(v.w, v.h); c.getContext('2d').putImageData(new ImageData(px, v.w, v.h), 0, 0); give(await c.convertToBlob(), name);
}

// ---------- Start ----------
async function start() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) return say('blood-mesh needs WebGPU. It works in current versions of Chrome, Edge and Safari, and in Firefox where WebGPU is on.');
  const device = await adapter.requestDevice(), format = navigator.gpu.getPreferredCanvasFormat(), screen = canvas.getContext('webgpu'); screen.configure({ device, format });
  const desk = await Desk.make(device, async (n) => { const r = await fetch(new URL(n, import.meta.url)); if (!r.ok) throw new Error(`${n} is missing`); return new Uint8Array(await r.arrayBuffer()); }, format);
  if (desk.gpu.faults.length) throw new Error(desk.gpu.faults[0]);
  device.lost.then((i) => { if (i.reason !== 'destroyed') location.reload(); });

  let asked = false; const wake = () => { if (!asked) { asked = true; requestAnimationFrame(frame); } };
  /** Hands over files one after the other, so that a frame can show in between. */
  const read = async (about, files) => {
    const all = [...files]; if (all.length > 1) desk.file(COUNT, String(all.length), new Uint8Array());
    for (const f of all) { const b = await f.arrayBuffer().catch(() => new ArrayBuffer(0)); await desk.open(about, f.name, new Uint8Array(b)); wake(); if (all.length > 1) await new Promise((ok) => setTimeout(ok)); }
  };
  desk.errand = (kind, about, name, bytes) => {
    if (kind === 1 && about !== PROJECT) { give(new Blob([bytes]), name); if (about === CHECK) desk.check(bytes).then(wake); }
    else if (kind === 1 || kind === 4) save(name, bytes, kind === 4);
    else if (kind === 2) { const i = document.createElement('input'); i.type = 'file'; i.accept = name; i.multiple = MANY.includes(about); i.onchange = () => { if (i.files.length) { if (about === PROJECT) handle = null; read(about, i.files); } }; i.click(); }
    else if (kind === 3) keep(bytes);
    else if (kind === 5) picture(desk, name);
    else if (kind === 7) keep(bytes, 'palettes');
    else if (kind === 8) keep(bytes, `loose ${name}`);
    else if (kind === 9) forget(new Set(name.split(',')));
    else if (kind === 6) try { localStorage.setItem('blood-mesh window', new TextDecoder().decode(bytes)); } catch { /* a browser that keeps nothing */ }
  };
  desk.copy = (text) => navigator.clipboard?.writeText(text);
  function frame(now) {
    asked = false; const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const W = Math.round(w * dpr), H = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const more = desk.frame(w, h, dpr, now, screen.getCurrentTexture().createView()); canvas.style.cursor = CURSORS[desk.info.cursor] ?? 'default'; if (more) wake();
  }
  const habits = (() => { try { return localStorage.getItem('blood-mesh window'); } catch { return null; } })(); if (habits) desk.file(HABITS, 'window', new TextEncoder().encode(habits));
  const shelf = await kept('palettes'); if (shelf?.length) { desk.shelf = shelf; desk.file(SHELF, 'palettes', shelf); }
  const old = await kept(); if (old?.length) { for (const k of await store('readonly', (s) => s.getAllKeys(LOOSE_KEY)).catch(() => [])) { const b = await kept(k); if (b) { desk.loose.set(k.slice(6), b); desk.file(KEPT, k.slice(6), b); } } desk.kept = old; desk.file(RESTORE, 'project.bmesh', old); }
  listen(canvas, (...e) => desk.event(...e), wake); new ResizeObserver(wake).observe(canvas);
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); read(ANYTHING, e.dataTransfer.files); });
  addEventListener('paste', (e) => { read(PICTURE, [...e.clipboardData?.files ?? []].filter((f) => f.type.startsWith('image/'))); });
  canvas.focus(); wake(); window.desk = desk;
}
start().catch((e) => { console.error(e); say(`blood-mesh could not start: ${e.message}`); });
