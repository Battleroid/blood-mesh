// Builds the program: node make.mjs. Puts web/mesh.wasm in place, which the page loads.
import { execFileSync } from 'node:child_process'; import { mkdirSync, copyFileSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url))); mkdirSync('build', { recursive: true });
execFileSync('blood', ['build', 'mesh', '--release', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--wasm-stack-size', '8388608', '-o', 'build/mesh.wasm'], { stdio: 'inherit' });
copyFileSync('build/mesh.wasm', 'web/mesh.wasm'); console.log('web/mesh.wasm', Math.round(statSync('web/mesh.wasm').size / 1024), 'KB');
