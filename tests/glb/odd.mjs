// Writes files that say things in unusual but legal ways, to try the reader with: node odd.mjs OUT_DIR
import fs from 'node:fs'
const dir = process.argv[2]
const F = 5126; const U8 = 5121; const I8 = 5120; const U16 = 5123; const I16 = 5122; const U32 = 5125
const size = { [F]: 4, [U8]: 1, [I8]: 1, [U16]: 2, [I16]: 2, [U32]: 4 }
const wide = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const put = (b, k, at, x) => ({ [F]: () => b.writeFloatLE(x, at), [U8]: () => b.writeUInt8(x, at), [I8]: () => b.writeInt8(x, at), [U16]: () => b.writeUInt16LE(x, at), [I16]: () => b.writeInt16LE(x, at), [U32]: () => b.writeUInt32LE(x, at) })[k]()

class File {
  constructor () { this.j = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] }; this.bin = [] ; this.n = 0 }
  view (b, more = {}) { this.j.bufferViews.push({ buffer: 0, byteOffset: this.n, byteLength: b.length, ...more }); const pad = Buffer.alloc((4 - b.length % 4) % 4); this.bin.push(b, pad); this.n += b.length + pad.length; return this.j.bufferViews.length - 1 }
  /// `rows`: lists of numbers. `step`: bytes between rows.
  list (rows, type, kind = F, { step, norm } = {}) {
    const w = wide[type]; const tight = w * size[kind]; const s = step ?? tight
    const b = Buffer.alloc(s * rows.length)
    rows.forEach((r, i) => [r].flat().forEach((x, k) => put(b, kind, i * s + k * size[kind], x)))
    const a = { bufferView: this.view(b, step ? { byteStride: step } : {}), componentType: kind, count: rows.length, type }
    if (norm) a.normalized = true
    if (type === 'VEC3' && kind === F) { a.min = [0, 1, 2].map(k => Math.fround(Math.min(...rows.map(r => r[k])))); a.max = [0, 1, 2].map(k => Math.fround(Math.max(...rows.map(r => r[k])))) }
    this.j.accessors.push(a)
    return this.j.accessors.length - 1
  }
  mesh (prims, node = {}) { this.j.meshes.push({ primitives: prims }); this.j.nodes.push({ name: 'part', mesh: this.j.meshes.length - 1, ...node }) }
  save (name) {
    this.j.buffers[0].byteLength = this.n
    const bin = Buffer.concat(this.bin)
    if (name.endsWith('.gltf')) { this.j.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64'); return fs.writeFileSync(`${dir}/${name}`, JSON.stringify(this.j, null, 1)) }
    let t = Buffer.from(JSON.stringify(this.j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)])
    const h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + bin.length, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16)
    const g = Buffer.alloc(8); g.writeUInt32LE(bin.length); g.write('BIN\0', 4)
    fs.writeFileSync(`${dir}/${name}`, Buffer.concat([h, t, g, bin]))
  }
}
// A lopsided box, every side with its own texture place.
const P = []; const N = []; const T = []; const I = []
;[[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, c], k) => [-1, 1].forEach(s => {
  const at = P.length
  for (const [x, y] of s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]) {
    const p = [0, 0, 0]; p[c] = s > 0 ? 1 : 0; p[a] = x; p[b] = y
    const n = [0, 0, 0]; n[c] = s
    P.push([p[0] * 1, p[1] * 2, p[2] * 3]); N.push(n); T.push([(k + x) / 4, (s > 0 ? 0.5 : 0) + y / 2])
  }
  I.push(at, at + 1, at + 2, at, at + 2, at + 3)
}))
const box = (f, { kind = U16, n = N } = {}) => ({ attributes: { POSITION: f.list(P, 'VEC3'), NORMAL: f.list(n, 'VEC3'), TEXCOORD_0: f.list(T, 'VEC2') }, indices: f.list(I, 'SCALAR', kind) })
const make = (name, how) => { const f = new File(); how(f); f.save(name) }

make('plain.glb', f => f.mesh([box(f)]))
make('inline.gltf', f => f.mesh([box(f)]))
make('small_index.glb', f => f.mesh([box(f, { kind: U8 })]))
make('large_index.glb', f => f.mesh([box(f, { kind: U32 })]))
make('no_index.glb', f => f.mesh([{ attributes: { POSITION: f.list(I.map(i => P[i]), 'VEC3'), NORMAL: f.list(I.map(i => N[i]), 'VEC3'), TEXCOORD_0: f.list(I.map(i => T[i]), 'VEC2') } }]))
make('interleaved.glb', f => {
  const b = Buffer.alloc(P.length * 32)
  P.forEach((p, i) => [...p, ...N[i], ...T[i]].forEach((x, k) => b.writeFloatLE(x, i * 32 + k * 4)))
  const v = f.view(b, { byteStride: 32 })
  const a = (byteOffset, type, more) => f.j.accessors.push({ bufferView: v, byteOffset, componentType: F, count: P.length, type, ...more }) - 1
  f.mesh([{ attributes: { POSITION: a(0, 'VEC3', { min: [0, 0, 0], max: [1, 2, 3] }), NORMAL: a(12, 'VEC3'), TEXCOORD_0: a(24, 'VEC2') }, indices: f.list(I, 'SCALAR', U16) }])
})
make('whole_numbers.glb', f => {
  f.j.extensionsUsed = f.j.extensionsRequired = ['KHR_mesh_quantization']
  f.mesh([{ attributes: { POSITION: f.list(P, 'VEC3', I16, { step: 8 }), NORMAL: f.list(N.map(n => n.map(x => x * 127)), 'VEC3', I8, { step: 4, norm: true }), TEXCOORD_0: f.list(T.map(t => t.map(x => Math.round(x * 65535))), 'VEC2', U16, { norm: true }) }, indices: f.list(I, 'SCALAR', U16) }])
  f.j.accessors[0].min = [0, 0, 0]; f.j.accessors[0].max = [1, 2, 3]
})
make('strip.glb', f => f.mesh([0, 4, 8, 12, 16, 20].map(k => ({ ...box(f), indices: f.list([k, k + 1, k + 3, k + 2], 'SCALAR', U16), mode: 5 }))))
make('fan.glb', f => f.mesh([0, 4, 8, 12, 16, 20].map(k => ({ ...box(f), indices: f.list([k, k + 1, k + 2, k + 3], 'SCALAR', U16), mode: 6 }))))
make('mirrored_node.glb', f => f.mesh([box(f)], { scale: [-1, 1, 1], translation: [3, 0, 0] }))
make('nested.glb', f => {
  f.mesh([box(f)], { rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2], scale: [2, 1, 0.5] })
  f.j.nodes.push({ name: 'up', children: [0, 2], matrix: [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1] }, { name: 'twin', mesh: 0, translation: [0, 0, 9], scale: [1, 1, -1] })
  f.j.scenes[0].nodes = [1]
})
make('no_scene.glb', f => { f.mesh([box(f)]); delete f.j.scene; delete f.j.scenes })
make('second_places.glb', f => {
  const p = box(f)
  p.attributes.TEXCOORD_1 = p.attributes.TEXCOORD_0; p.attributes.TEXCOORD_0 = f.list(T.map(() => [0.5, 0.5]), 'VEC2')
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  f.j.images = [{ bufferView: f.view(png), mimeType: 'image/png' }]; f.j.textures = [{ source: 0 }]
  f.j.materials = [{ pbrMetallicRoughness: { baseColorTexture: { index: 0, texCoord: 1 } } }]
  f.mesh([{ ...p, material: 0 }])
})
