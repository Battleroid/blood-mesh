// Loads GLB files with three.js and measures them. Shared by the other scripts here.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

globalThis.self = globalThis
globalThis.ProgressEvent ??= class { constructor (t) { this.type = t } }
// Pictures are not decoded, only their size is read.
globalThis.createImageBitmap = async b => { const d = new DataView(await b.arrayBuffer()); return { width: d.getUint32(16), height: d.getUint32(20), close () {} } }

const home = process.argv[2]
const need = createRequire(home + '/x.js')
export const THREE = await import(pathToFileURL(need.resolve('three').replace('three.cjs', 'three.module.js')))
const { GLTFLoader } = await import(pathToFileURL(need.resolve('three/addons/loaders/GLTFLoader.js')))
export const load = f => new Promise((yes, no) => { const b = fs.readFileSync(f); new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', yes, no) })

/// Every triangle in the world: points, texture places, normals. Bones are applied.
export function triangles (scene) {
  const out = []
  scene.updateMatrixWorld(true)
  scene.traverse(m => {
    if (!m.isMesh) return
    const g = m.geometry; const a = g.attributes
    const ix = g.index ? [...g.index.array] : [...Array(a.position.count).keys()]
    const at = i => { const p = m.getVertexPosition(i, new THREE.Vector3()); return p.applyMatrix4(m.matrixWorld) }
    const flip = m.matrixWorld.determinant() < 0
    const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld)
    for (let i = 0; i + 2 < ix.length; i += 3) {
      const t = flip ? [ix[i], ix[i + 2], ix[i + 1]] : [ix[i], ix[i + 1], ix[i + 2]]
      out.push({ mesh: m, i: t, p: t.map(at), uv: a.uv ? t.map(k => [a.uv.getX(k), a.uv.getY(k)]) : null, n: a.normal ? t.map(k => new THREE.Vector3().fromBufferAttribute(a.normal, k).applyMatrix3(nm).normalize()) : null })
    }
  })
  return out
}
/// Numbers that are the same for the same shape, however it is cut into triangles.
export function measure (tris) {
  const m = { area: 0, volume: 0, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0, u: 0, v: 0, uvArea: 0, xu: 0, yv: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }
  for (const t of tris) {
    const [a, b, c] = t.p
    const n = b.clone().sub(a).cross(c.clone().sub(a)); const s = n.length() / 2
    m.area += s; m.volume += a.dot(n) / 6
    const q = a.clone().add(b).add(c).divideScalar(3)
    m.vx += n.x * q.x; m.vy += n.y * q.y; m.vz += n.z * q.z
    m.x += q.x * s; m.y += q.y * s; m.z += q.z * s
    for (const p of t.p) p.toArray().forEach((x, i) => { m.lo[i] = Math.min(m.lo[i], x); m.hi[i] = Math.max(m.hi[i], x) })
    if (!t.uv) continue
    const u = (t.uv[0][0] + t.uv[1][0] + t.uv[2][0]) / 3; const v = (t.uv[0][1] + t.uv[1][1] + t.uv[2][1]) / 3
    m.u += u * s; m.v += v * s
    m.uvArea += ((t.uv[1][0] - t.uv[0][0]) * (t.uv[2][1] - t.uv[0][1]) - (t.uv[2][0] - t.uv[0][0]) * (t.uv[1][1] - t.uv[0][1])) / 2
    // The mean of position times place over the triangle, not only of its middle.
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const w = s * (i === k ? 2 : 1) / 12; m.xu += w * t.p[i].x * t.uv[k][0]; m.yv += w * t.p[i].y * t.uv[k][1] }
  }
  return m
}
