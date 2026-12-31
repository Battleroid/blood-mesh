// What three.js makes of a written file: node look.mjs DIR_WITH_NODE_MODULES FILE...
// Checks the material, and that a normal map leans the way it should.
import { load, triangles, THREE } from './three.mjs'
let bad = 0
for (const f of process.argv.slice(3)) {
  const g = await load(f)
  const tris = triangles(g.scene)
  let worstT = 1; let worstN = 1; let left = 0; let right = 0; let flat = 0
  for (const t of tris) {
    const a = t.mesh.geometry.attributes
    const [p, q, r] = t.p
    const e1 = q.clone().sub(p); const e2 = r.clone().sub(p)
    const face = e1.clone().cross(e2).normalize()
    const [du1, dv1] = [t.uv[1][0] - t.uv[0][0], t.uv[1][1] - t.uv[0][1]]
    const [du2, dv2] = [t.uv[2][0] - t.uv[0][0], t.uv[2][1] - t.uv[0][1]]
    const det = du1 * dv2 - du2 * dv1
    if (Math.abs(det) < 1e-12) { flat++; continue }
    // Along the picture to the right, and up the picture (v runs down).
    const u = e1.clone().multiplyScalar(dv2).addScaledVector(e2, -dv1).divideScalar(det).normalize()
    const up = e2.clone().multiplyScalar(du1).addScaledVector(e1, -du2).divideScalar(-det).normalize()
    t.i.forEach((i, k) => {
      const n = t.n[k]
      const tan = new THREE.Vector3(a.tangent.getX(i), a.tangent.getY(i), a.tangent.getZ(i)).transformDirection(t.mesh.matrixWorld)
      // As three.js does it in its vertex shader.
      const bit = n.clone().cross(tan).multiplyScalar(a.tangent.getW(i)).normalize()
      worstN = Math.min(worstN, n.dot(face)); worstT = Math.min(worstT, tan.dot(u), bit.dot(up))
      if (a.tangent.getW(i) > 0) right++; else left++
    })
  }
  const m = tris[0]?.mesh.material
  const has = m ? ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'specularIntensityMap'].filter(k => m[k]) : []
  console.log(f.split('/').pop(), `${tris.length} triangles, ${flat} without a texture place; normal to face >= ${worstN.toFixed(3)}, tangents to texture >= ${worstT.toFixed(3)}, w +${right} -${left}`)
  if (m) console.log('   ', m.type, `color ${m.color.toArray()} rough ${m.roughness.toFixed(3)} metal ${m.metalness.toFixed(3)} spec ${m.specularIntensity} glow ${m.emissive.toArray()} x${m.emissiveIntensity} blend ${m.transparent} cut ${m.alphaTest} two-sided ${m.side === THREE.DoubleSide} normalScale ${m.normalScale.toArray()} filter ${m.map?.magFilter} maps ${has.join(' ')}`)
  if (worstT < 0.5 || worstN < 0.5) bad++
}
process.exit(bad ? 1 : 0)
