// Einfache Redis Attrappe im Speicher, nur fuer lokale Tests
class MemoryRedis {
  // Fuer Haertetests: LAT = Verzoegerung in ms, STALE = Anteil veralteter Lesezugriffe (wie bei Lese Replikaten)
  constructor() { this.kv = new Map(); this.old = new Map(); this.h = new Map(); this.calls = 0; this.lat = Number(process.env.LAT || 6); this.stale = Number(process.env.STALE || 0); }
  async tick() { this.calls++; await new Promise((r) => setTimeout(r, 2 + Math.random() * this.lat)); }
  async get(k) { await this.tick(); if (this.old.has(k) && Math.random() < this.stale) return this.old.get(k); return this.kv.has(k) ? this.kv.get(k) : null; }
  async set(k, v, o = {}) { await this.tick(); if (o.nx && this.kv.has(k)) return null; if (this.kv.has(k)) this.old.set(k, this.kv.get(k)); this.kv.set(k, v); return 'OK'; }
  async del(...ks) { await this.tick(); let n = 0; for (const k of ks) { if (this.kv.delete(k)) n++; if (this.h.delete(k)) n++; } return n; }
  hm(k) { if (!this.h.has(k)) this.h.set(k, new Map()); return this.h.get(k); }
  async hset(k, obj) { await this.tick(); const m = this.hm(k); for (const [f, v] of Object.entries(obj)) m.set(f, v); return 1; }
  async hsetnx(k, f, v) { await this.tick(); const m = this.hm(k); if (m.has(f)) return 0; m.set(f, v); return 1; }
  async hget(k, f) { await this.tick(); const m = this.h.get(k); return m && m.has(f) ? m.get(f) : null; }
  // Wie der echte Upstash Client mit automaticDeserialization: false: flache Liste [Feld, Wert, ...]
  async hgetall(k) { await this.tick(); const m = this.h.get(k); return m && m.size ? [...m.entries()].flat() : []; }
  async hlen(k) { await this.tick(); const m = this.h.get(k); return m ? m.size : 0; }
  async hvals(k) { await this.tick(); const m = this.h.get(k); return m ? [...m.values()] : []; }
}
module.exports = MemoryRedis;
