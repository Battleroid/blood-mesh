// Builds the program: node make.mjs. Puts web/mesh.wasm in place, which the page loads. `node make.mjs formats` builds web/formats.wasm instead.
import { execFileSync } from 'node:child_process'; import { mkdirSync, copyFileSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url))); mkdirSync('build', { recursive: true });
const name = process.argv[2] === 'formats' ? 'formats' : 'mesh', to = `build/${name}.wasm`;
execFileSync('blood', ['build', '.', '--release', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--wasm-stack-size', '8388608', '-o', `../${to}`], { stdio: 'inherit', cwd: name });
copyFileSync(to, `web/${name}.wasm`); console.log(`web/${name}.wasm`, Math.round(statSync(to).size / 1024), 'KB');
