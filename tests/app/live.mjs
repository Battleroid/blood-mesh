// Keeps the page open on a stand-in for the browser, so that Claude can be tried without one: node serve.mjs 8090, then node tests/app/live.mjs http://localhost:8090
import { stand, frames, log, note, run, wait } from './stand.mjs';
stand.site = process.argv[2] ?? 'http://localhost:8080'; await import('../../web/main.js'); for (let i = 0; i < 100 && !window.desk; i++) await wait(50); if (!window.desk) { console.log(note.textContent); process.exit(1); } console.log('open');
for (;;) { if (frames.length) run(); if (log.length) console.log(log.splice(0).join('\n')); await wait(30); }
