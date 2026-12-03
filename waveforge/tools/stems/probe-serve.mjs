// tools/stems/probe-serve.mjs — study only: serves quest-probe.html with COOP / COEP (cross-origin isolation →
// SharedArrayBuffer → WASM threads) on all interfaces. Usage: node tools/stems/probe-serve.mjs [port]
// then open http://<this-pc-ip>:8787/ on the Quest (same Wi-Fi). Note: an http:// LAN address is not a secure
// context, so WebGPU / threads may be withheld there; for the real numbers use an https tunnel or GitHub Pages + sw trick.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const page = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'quest-probe.html'));
const port = Number(process.argv[2] || 8787);
createServer((req, res) => {
  res.writeHead(req.url.split('?')[0] === '/' ? 200 : 404, {
    'Content-Type': 'text/html; charset=utf-8', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless',
  });
  res.end(req.url.split('?')[0] === '/' ? page : 'not found');
}).listen(port, () => console.log(`stems probe on http://0.0.0.0:${port}/`));
