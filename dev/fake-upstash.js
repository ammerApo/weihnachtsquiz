// Nachbau der Upstash REST Schnittstelle fuer Tests mit dem echten @upstash/redis Client.
// Antworten im selben Format wie Upstash (inkl. Base64 Kodierung und Pipeline).
const http = require('http');
const kv = new Map(), h = new Map(), exp = new Map();
let calls = 0;
const alive = (k) => { if (exp.has(k) && exp.get(k) < Date.now()) { kv.delete(k); exp.delete(k); } return kv.has(k); };
const hm = (k) => { if (!h.has(k)) h.set(k, new Map()); return h.get(k); };
function run(cmd) {
  calls++;
  const [c, ...a] = cmd; const name = String(c).toLowerCase();
  switch (name) {
    case 'get': return alive(a[0]) ? kv.get(a[0]) : null;
    case 'set': {
      const opts = a.slice(2).map((x) => String(x).toLowerCase());
      if (opts.includes('nx') && alive(a[0])) return null;
      kv.set(a[0], String(a[1]));
      const ei = opts.indexOf('ex'); if (ei >= 0) exp.set(a[0], Date.now() + Number(a[2 + ei + 1]) * 1000); else exp.delete(a[0]);
      return 'OK';
    }
    case 'del': { let n = 0; for (const k of a) { if (kv.delete(k)) n++; if (h.delete(k)) n++; } return n; }
    case 'hset': { const m = hm(a[0]); let n = 0; for (let i = 1; i < a.length; i += 2) { if (!m.has(a[i])) n++; m.set(a[i], String(a[i + 1])); } return n; }
    case 'hsetnx': { const m = hm(a[0]); if (m.has(a[1])) return 0; m.set(a[1], String(a[2])); return 1; }
    case 'hget': { const m = h.get(a[0]); return m && m.has(a[1]) ? m.get(a[1]) : null; }
    case 'hgetall': { const m = h.get(a[0]); return m ? [...m.entries()].flat() : []; }
    case 'hlen': { const m = h.get(a[0]); return m ? m.size : 0; }
    case 'hvals': { const m = h.get(a[0]); return m ? [...m.values()] : []; }
    case 'ping': return 'PONG';
    default: throw new Error('ERR unknown command ' + name);
  }
}
const enc = (x) => (typeof x === 'string' ? Buffer.from(x).toString('base64') : Array.isArray(x) ? x.map(enc) : x);
http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const b64 = String(req.headers['upstash-encoding'] || '').toLowerCase() === 'base64';
    const wrap = (cmd) => { try { const r = run(cmd); return { result: b64 ? enc(r) : r }; } catch (e) { return { error: e.message }; } };
    if (req.url === '/dev/calls') { res.end(JSON.stringify({ calls })); return; }
    let parsed; try { parsed = JSON.parse(body); } catch { parsed = null; }
    let out;
    if (req.url.startsWith('/pipeline') || req.url.startsWith('/multi-exec')) out = parsed.map(wrap);
    else out = wrap(parsed);
    setTimeout(() => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(out)); }, 5 + Math.random() * 40);
  });
}).listen(process.env.FAKE_PORT || 3300, () => console.log('Fake Upstash auf ' + (process.env.FAKE_PORT || 3300)));
