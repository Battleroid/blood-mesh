// What a person does again and again, for the scripts that model whole things: looks at a face, picks it, types numbers, paints dots.
import { Person } from './drive.mjs'; import { mkdirSync, writeFileSync } from 'node:fs';
export const back = [0, 0, -1], front = [0, 0, 1], top = [0, 1, 0], under = [0, -1, 0], right = [1, 0, 0], left = [-1, 0, 0];
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** `out`: the folder for what is saved. `till`: stops after so many pictures. `side`: dots across the texture. */
export const hands = async (out, till = 99, side = 128) => {
  mkdirSync(out, { recursive: true }); const p = await Person.make(1600, 1000); p.rest(); let shots = 0, tris = [], said = '0';
  const end = () => { console.log(p.desk.fault?.stack ?? 'fine'); process.exit(); }, shoot = async (n) => { p.move(1000, 12); p.rest(); await p.shoot(`${out}${++shots}-${n}.png`); if (shots >= till) end(); };
  const ahead = () => { const m = p.port().m; return [m[3], m[7], m[11]]; };
  /** Turns the view until a side that looks toward `n` shows. */
  const see = (n) => { for (let i = 0; i < 40 && dot(ahead(), n) > -0.45; i++) { const q = p.port(), up = Math.abs(n[1]) > 0.5; p.drag(q.x + 40, q.y + q.h - 60, q.x + 40 + (up ? 0 : 90), q.y + q.h - 60 + (up ? (n[1] > 0 ? 40 : -40) : 0), { button: 1, steps: 3 }); } };
  /** Straight at a side: 1 front, 2 back, 3 right, 4 left, 5 top, 6 bottom. */
  const face = (k) => { p.key(String(k), 1); p.rest(); p.key('h'); p.rest(); };
  const pick = (at, n, mods = 0) => { see(n); p.key('h'); p.rest(); p.key('v'); p.click(...p.spot(...at), mods); p.rest(); };
  const set = (o) => { for (const k in o) p.put(k, o[k]); }, add = (shape, size, at) => { p.press(shape); p.rest(); set(size); set(at); p.rest(); };
  const list = (n, mods = 0) => { const t = p.reach(n, -1); p.click(t.x + 6, t.y + t.h / 2, mods); p.rest(); };
  const name = (was, is) => { const t = p.reach(was, -1); p.twice(t.x + 10, t.y + t.h / 2); p.key('a', 2); p.type(is); p.key('enter'); p.rest(); };
  const title = (is) => { const t = p.find('Name'); p.click(t.x + 100, t.y + t.h / 2); p.key('a', 2); p.type(is); p.key('enter'); p.rest(); };
  const hex = (h) => { const t = p.reach('Hex', 0); p.click(t.x + 90, t.y + t.h / 2); p.key('a', 2); p.type(h); p.key('enter'); p.rest(); };
  const color = (h) => { const t = p.reach('Color', -1); p.click(p.w - 40, t.y + t.h / 2); p.rest(); const q = p.find('Hex', -1); p.click(q.x + 90, q.y + q.h / 2); p.key('a', 2); p.type(h); p.key('enter'); p.key('esc'); p.rest(); };
  /** A layer of a plain material, on all objects or on those named. */
  const material = (m, on, h) => { p.reach('Material', -1); p.press('Material', -1); p.press(m, -1); p.rest(); color(h); try { p.reach('Noise', -1); } catch { p.press('Pattern', -1); } p.press('Noise', -1); p.press('Plain', -1); p.rest(); if (on.length) { p.press('Mask'); for (const o of on) { p.press('Objects', -1); p.press(o, -1); } p.press('Mask'); } p.rest(); };
  /** A new empty layer to paint on: the button beside "Material". */
  const layer = () => { const m = p.reach('Material', -1), t = p.texts().find((o) => o.text === 'Paint' && Math.abs(o.y - m.y) < 3); p.click(t.x + t.w / 2, t.y + t.h / 2); p.rest(); };
  const save = (key, file) => { p.key(key, 2); p.frame(); p.frame(); writeFileSync(out + file, p.files.at(-1).bytes); };
  /** Reads where the model is on its texture off the exported file. */
  const learn = () => {
    p.key('e', 2); p.rest(); const glb = p.files.at(-1).bytes, view = new DataView(glb.buffer, glb.byteOffset), n = view.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + n))); tris = [];
    const list_of = (i, wide) => { const a = doc.accessors[i], b = doc.bufferViews[a.bufferView], at = 28 + n + (b.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: a.count * wide }, (_, k) => a.componentType === 5126 ? view.getFloat32(at + k * 4, true) : a.componentType === 5123 ? view.getUint16(at + k * 2, true) : view.getUint32(at + k * 4, true)); };
    const walk = (i, up) => { const o = doc.nodes[i], t = (o.translation ?? [0, 0, 0]).map((v, k) => v + up[k]); if (o.mesh !== undefined) { const m = doc.meshes[o.mesh].primitives[0], P = list_of(m.attributes.POSITION, 3), U = list_of(m.attributes.TEXCOORD_0, 2), I = list_of(m.indices, 1); for (let k = 0; k < I.length; k += 3) tris.push([0, 1, 2].map((c) => ({ p: [0, 1, 2].map((d) => P[I[k + c] * 3 + d] + t[d]), u: [U[I[k + c] * 2] * side, U[I[k + c] * 2 + 1] * side] }))); } (o.children ?? []).forEach((c) => walk(c, t)); }; doc.scenes[0].nodes.forEach((i) => walk(i, [0, 0, 0]));
  };
  /** The dot of the texture that a point of the model has. */
  const dot_at = (q, slack = .01) => { let best = null, far = 1e9; for (const [a, b, c] of tris) { const e = sub(b.p, a.p), g = sub(c.p, a.p), n = cross(e, g), l = dot(n, n); if (l < 1e-14) continue; const w = sub(q, a.p), v = dot(cross(w, g), n) / l, u = dot(cross(e, w), n) / l, d = Math.abs(dot(w, n)) / Math.sqrt(l); if (v < -.001 || u < -.001 || u + v > 1.001 || d > far) continue; far = d; best = [0, 1].map((k) => a.u[k] + (b.u[k] - a.u[k]) * v + (c.u[k] - a.u[k]) * u); } if (far > slack) throw new Error(`nothing at ${q}`); return best; };
  const F = (x, y, z, slack) => dot_at([x, y, z], slack).map(Math.floor);
  /** Where a dot is on the screen in Texture mode. */
  const on = (x, y) => { const L = 72, R = p.port().x - 1, z = Math.min(R - L, p.h - 44) * .92 / side; return [(L + R) / 2 + (x + .5 - side / 2) * z, (44 + p.h) / 2 + (y + .5 - side / 2) * z]; };
  const pens = () => { p.key('r'); p.rest(); const t = p.reach('Filled'); p.click(p.w - 30, t.y + t.h / 2); p.rest(); };
  const rect = (x0, y0, x1, y1, h) => { hex(h); p.key('r'); p.drag(...on(x0, y0), ...on(x1, y1), { steps: 2 }); p.rest(); }, dots = (all, h) => { hex(h); p.key('b'); for (const q of all) p.click(...on(...q)); p.rest(); };
  const words = (s, x, y, h, turn = 0) => { hex(h); p.key('t'); p.rest(); if (String(turn) !== said) { said = String(turn); p.press(said, -1); } const t = p.find('Text', -1); p.click(p.w - 150, t.y + t.h / 2 + 30); p.key('a', 2); p.type(s); p.key('enter'); p.rest(); p.click(...on(x, y)); p.rest(); };
  return { p, end, shoot, see, face, pick, set, add, list, name, title, hex, color, material, layer, save, learn, dot_at, F, on, pens, rect, dots, words };
};
