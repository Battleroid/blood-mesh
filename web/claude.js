// Lets Claude work in this page: takes what it asks for from the server that the page came from, and sends back the answer. See serve.mjs.

/** A packet: how long the words are, the words as JSON, then the bytes of everything that belongs to them. */
export function pack(words, ...blobs) {
  const w = new TextEncoder().encode(JSON.stringify(words)), all = new Uint8Array(4 + w.length + blobs.reduce((n, b) => n + b.length, 0)); new DataView(all.buffer).setUint32(0, w.length, true); all.set(w, 4);
  let at = 4 + w.length; for (const b of blobs) { all.set(b, at); at += b.length; } return all;
}
export function unpack(all) { const n = new DataView(all.buffer, all.byteOffset).getUint32(0, true); return [JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + n))), all.subarray(4 + n)]; }

const rest = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** `wake`: asks for a frame. `step`: runs one without drawing, since a page that is hidden gets none. */
export async function claude(desk, wake, step) {
  const page = crypto.randomUUID(); let front = document.visibilityState === 'hidden' ? 0 : Date.now(), pause = 1000; addEventListener('focus', () => { front = Date.now(); });
  /** One thing after the other. What the person is in the middle of comes first. */
  async function answer(want, bytes) {
    for (let k = 0; ; k++) {
      let r; try { r = await desk.ask(want, bytes); } catch (e) { console.error(e); return { how: '-', text: String(e.message ?? e), files: [] }; }
      if (r.how !== '~' || k >= 60) { wake(); if (document.visibilityState === 'hidden') setTimeout(() => { if (document.visibilityState === 'hidden') step(); }, 1500); return r; } await rest(300);
    }
  }
  let send = null;
  for (;;) {
    try {
      // The server lets go after a while if nothing is asked for. An answer goes along with the next question.
      const r = await fetch('/claude/page', { method: 'POST', body: send ?? pack({ page, front }), headers: { 'Content-Type': 'application/octet-stream' } });
      // This page came from a server that knows nothing of Claude.
      if (r.status === 404 || r.status === 405 || r.status === 501) return; if (!r.ok) throw new Error(r.status);
      send = null; pause = 1000; if (r.status === 204) continue;
      const [{ id, want }, bytes] = unpack(new Uint8Array(await r.arrayBuffer())), a = await answer(want, bytes), p = a.picture;
      send = pack({ page, front, id, how: a.how, text: a.text, changes: a.changes, files: a.files.map((f) => [f.name, f.bytes.length]), picture: p && [p.w, p.h] }, ...a.files.map((f) => f.bytes), ...p ? [p.px] : []);
    } catch { await rest(pause); pause = Math.min(pause * 1.5, 5000); }
  }
}
