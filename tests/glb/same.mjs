// Is the second file of every pair the same shape as the first? node same.mjs DIR_WITH_NODE_MODULES A B [A B ...]
import { load, triangles, measure } from './three.mjs'
const files = process.argv.slice(3)
let bad = 0; let worst = 0
for (let i = 0; i < files.length; i += 2) {
  const [a, b] = [measure(triangles((await load(files[i])).scene)), measure(triangles((await load(files[i + 1])).scene))]
  const size = Math.max(...a.hi.map((x, k) => x - a.lo[k]))
  const far = Math.max(1, ...a.hi.map(Math.abs), ...a.lo.map(Math.abs))
  const off = []
  for (const k in a) {
    const [x, y] = [[a[k]].flat(), [b[k]].flat()]
    // Against the largest value the number could have, a sum of canceling parts can be near zero.
    const scale = Array.isArray(a[k]) ? size : k === 'uvArea' ? 1 : /^v[xyz]|volume/.test(k) ? a.area * far : a.area * (k === 'area' ? 1 : far)
    x.forEach((v, j) => { const e = Math.abs(v - y[j]) / scale; worst = Math.max(worst, e); if (!(e < 1e-4)) off.push(`${k} ${v} ${y[j]}`) })
  }
  if (off.length) { bad++; console.log(`pair ${i / 2 + 1} differs: ${off.join('; ')}`) }
}
console.log(`${files.length / 2} pairs, ${bad} differ, largest difference ${worst.toExponential(1)}`)
process.exit(bad ? 1 : 0)
