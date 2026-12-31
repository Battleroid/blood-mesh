// Runs the Khronos validator over GLB files: node validate.mjs DIR_OF_NODE_MODULES FILE...
import fs from 'node:fs'
import { createRequire } from 'node:module'
const [home, ...files] = process.argv.slice(2)
const validator = createRequire(home + '/x.js')('gltf-validator')
let bad = 0
for (const f of files) {
  const r = await validator.validateBytes(new Uint8Array(fs.readFileSync(f)), { maxIssues: 1000 })
  const n = r.issues
  const said = new Map()
  for (const m of n.messages) said.set(m.code, (said.get(m.code) ?? 0) + 1)
  console.log(`${n.numErrors} errors, ${n.numWarnings} warnings, ${n.numInfos} infos, ${n.numHints} hints  ${f.split('/').pop()}  ${[...said].map(([k, c]) => `${k} x${c}`).join(', ')}`)
  for (const m of n.messages) if (m.severity < 2) { bad++; console.log('  ', m.pointer, m.message) }
}
process.exit(bad ? 1 : 0)
