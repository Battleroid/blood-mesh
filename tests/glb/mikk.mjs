// Compares our tangents with MikkTSpace, which glTF asks for: node mikk.mjs DIR_WITH_NODE_MODULES FILE...
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { load } from './three.mjs'
const need = createRequire(process.argv[2] + '/x.js')
const url = f => pathToFileURL(need.resolve(f))
const Mikk = await import(url('three/addons/libs/mikktspace.module.js'))
const { computeMikkTSpaceTangents } = await import(url('three/addons/utils/BufferGeometryUtils.js'))
await Mikk.ready
let bad = 0
for (const f of process.argv.slice(3)) {
  let worst = 1; let signs = 0; let n = 0; let far = 0; let blank = 0
  ;(await load(f)).scene.traverse(m => {
    if (!m.isMesh) return
    const ours = m.geometry.toNonIndexed().attributes.tangent
    const theirs = computeMikkTSpaceTangents(m.geometry.toNonIndexed(), Mikk).attributes.tangent
    const uv = m.geometry.toNonIndexed().attributes.uv
    for (let i = 0; i < ours.count; i++) {
      // Without a place on the texture any direction will do.
      const k = i - i % 3
      if (Math.abs((uv.getX(k + 1) - uv.getX(k)) * (uv.getY(k + 2) - uv.getY(k)) - (uv.getX(k + 2) - uv.getX(k)) * (uv.getY(k + 1) - uv.getY(k))) < 1e-9) { blank++; continue }
      const same = ours.getX(i) * theirs.getX(i) + ours.getY(i) * theirs.getY(i) + ours.getZ(i) * theirs.getZ(i)
      worst = Math.min(worst, same)
      if (same < 0.95) far++
      if (ours.getW(i) !== theirs.getW(i)) signs++
      n++
    }
  })
  console.log(`${f.split('/').pop()} ${n} corners, ${blank} without a place, tangents agree >= ${worst.toFixed(4)}, ${far} below 0.95, ${signs} with the other sign`)
  if (far > n / 100 || signs) bad++
}
process.exit(bad ? 1 : 0)
