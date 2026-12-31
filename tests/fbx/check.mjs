// Reads the samples with three.js, to see that they are sound files and mean the same as the GLB of the same scene.
// node check.mjs FOLDER_WITH_NODE_MODULES [FOLDER_WITH_SAMPLES]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { load, triangles, measure, THREE } from '../glb/three.mjs'
// Pictures are not looked at.
globalThis.document ??= { createElementNS: () => ({ addEventListener () {}, removeEventListener () {}, style: {} }) }
globalThis.window ??= globalThis
const need = createRequire(process.argv[2] + '/x.js')
const { FBXLoader } = await import(pathToFileURL(need.resolve('three/addons/loaders/FBXLoader.js')))
const home = process.argv[3] ?? path.dirname(fileURLToPath(import.meta.url))
const glbs = fs.readdirSync(home).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4))
let bad = 0
for (const f of fs.readdirSync(home).filter(f => f.endsWith('.fbx'))) {
  const scene = glbs.filter(g => f.startsWith(g)).sort((a, b) => b.length - a.length)[0]
  // It reads nothing older than 7000, and gets pivots wrong where Blender's reader gets them right.
  if (!scene || /old|6100|pivots/.test(f)) continue
  try {
    const b = fs.readFileSync(path.join(home, f))
    const root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')
    // It leaves the unit to the caller.
    root.scale.multiplyScalar(0.01 * (root.userData.unitScaleFactor ?? 1))
    const [x, y] = [measure(triangles(root)), measure(triangles((await load(path.join(home, scene + '.glb'))).scene))]
    const off = ['area', 'volume', 'lo', 'hi'].filter(k => [x[k]].flat().some((v, i) => Math.abs(Math.abs(v) - Math.abs([y[k]].flat()[i])) > 1e-3 * (1 + y.area)))
    if (off.length) { bad++; console.log(`${f}: ${off.map(k => `${k} ${x[k]}, not ${y[k]}`).join('; ')}`) } else console.log(`${f}: the same`)
  } catch (e) { bad++; console.log(`${f}: ${e.message}`) }
}
process.exit(bad ? 1 : 0)
