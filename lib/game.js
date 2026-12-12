// Spiellogik fuer Vercel. Der gesamte Spielstand liegt in Upstash Redis,
// weil Vercel Funktionen zwischen zwei Aufrufen nichts im Speicher behalten.
const { Redis } = require('@upstash/redis');
const QUESTIONS = require('../questions');

// Kein Countdown: die Frage bleibt offen, bis der Moderator sie beendet.
// Punkte: richtig = 500 bis 1000, je schneller desto mehr (Bonus sinkt ueber SPEED_SECONDS auf 0)
const MAX_POINTS = 1000;
const SPEED_SECONDS = Number(process.env.SPEED_SECONDS || 30);
const STATE = 'quiz:state';

let client = null;
function redis() {
  if (client) return client;
  if (global.__QUIZ_REDIS__) return (client = global.__QUIZ_REDIS__); // lokaler Test
  // Vercel kann den Namen eine Vorsilbe geben (z. B. STORAGE_KV_REST_API_URL), daher nach der Endung suchen
  const env = process.env;
  const find = (end) => env[end] || env[Object.keys(env).find((k) => k.endsWith(end) && !k.includes('READ_ONLY')) || ''];
  const url = find('UPSTASH_REDIS_REST_URL') || find('KV_REST_API_URL');
  const token = find('UPSTASH_REDIS_REST_TOKEN') || find('KV_REST_API_TOKEN');
  if (!url || !token) throw new Error('Keine Datenbank verbunden. In Vercel unter Storage Upstash Redis hinzufügen und neu deployen.');
  client = new Redis({ url, token, automaticDeserialization: false });
  return client;
}

const rid = () => Math.random().toString(36).slice(2, 10);
const P = (s) => `quiz:${s.gid}:players`;
const A = (s, i) => `quiz:${s.gid}:a${i}`;
const LOCK = (s, i) => `quiz:${s.gid}:lock${i}`;
const parse = (x) => (typeof x === 'string' ? JSON.parse(x) : x);
// Upstash liefert HGETALL (ohne automatische Umwandlung) als Liste [Feld, Wert, Feld, Wert, ...]
function toObj(x) {
  if (!x) return {};
  if (!Array.isArray(x)) return x;
  const o = {};
  for (let i = 0; i + 1 < x.length; i += 2) o[x[i]] = x[i + 1];
  return o;
}

async function load() {
  const raw = await redis().get(STATE);
  if (raw) return parse(raw);
  // Erster Aufruf ueberhaupt: Startzustand anlegen (nur einmal, auch bei gleichzeitigen Aufrufen)
  const init = { v: 1, gid: rid(), phase: 'lobby', index: -1 };
  await redis().set(STATE, JSON.stringify(init), { nx: true });
  return parse(await redis().get(STATE));
}
async function save(s) {
  s.v = (s.v || 0) + 1;
  await redis().set(STATE, JSON.stringify(s));
  return s;
}

async function reveal(s) {
  const r = redis();
  // Nur ein Aufruf darf aufloesen, auch wenn mehrere gleichzeitig kommen
  const got = await r.set(LOCK(s, s.index), '1', { nx: true, ex: 15 });
  if (!got) return load();
  try {
    return await computeReveal(s);
  } catch (e) {
    await r.del(LOCK(s, s.index)); // Sperre freigeben, damit ein neuer Versuch moeglich ist
    throw e;
  }
}

async function computeReveal(s) {
  const r = redis();
  const q = QUESTIONS[s.index];
  const [players, ...ans] = await Promise.all([r.hgetall(P(s)), ...Array.from({ length: s.index + 1 }, (_, i) => r.hgetall(A(s, i)))]);
  const pl = toObj(players);
  const answers = ans.map((a) => {
    const o = {};
    for (const [t, v] of Object.entries(toObj(a))) o[t] = parse(v);
    return o;
  });
  const cur = answers[s.index];
  const counts = new Array(q.answers.length).fill(0);
  for (const a of Object.values(cur)) counts[a.choice]++;

  const rows = Object.entries(pl).map(([t, v]) => {
    const p = parse(v);
    let score = 0;
    for (const a of answers) if (a[t]) score += a[t].points;
    const c = cur[t];
    return { t, name: p.name, score, gained: c ? c.points : 0, result: c ? { correct: c.correct, points: c.points } : null };
  });
  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const prev = s.prevRanks || {};
  rows.forEach((row, k) => { row.rank = k + 1; row.move = prev[row.t] ? prev[row.t] - row.rank : 0; });

  Object.assign(s, {
    phase: 'reveal',
    correct: q.correct,
    info: q.info || '',
    counts,
    of: rows.length,
    board: Object.fromEntries(rows.map((x) => [x.t, { score: x.score, rank: x.rank, move: x.move, result: x.result }])),
    top: rows.slice(0, 5).map((x) => ({ name: x.name, score: x.score, gained: x.gained, move: x.move })),
  });
  return save(s);
}

function readQuestion(s, i) {
  const prevRanks = {};
  if (i > 0 && s.board) for (const [t, b] of Object.entries(s.board)) prevRanks[t] = b.rank;
  const q = QUESTIONS[i];
  return save({ v: s.v, gid: s.gid, phase: 'read', index: i, prevRanks, question: q.question, answers: q.answers, board: s.board, of: s.of });
}

// Reihenfolge aller Spielschritte. Damit wird jeder Schritt genau einmal ausgefuehrt,
// auch bei doppeltem Tastendruck oder wenn eine Anfrage doppelt ankommt.
const RANK = { read: 1, question: 2, reveal: 3, scores: 4 };
function ord(phase, index) {
  if (phase === 'lobby') return -1;
  if (phase === 'final') return 100000;
  return index * 10 + RANK[phase];
}

// Der Moderator sagt, wohin es gehen soll (z. B. "Frage 3 aufloesen").
// Ist das Spiel schon dort oder weiter, passiert nichts.
async function goto(phase, index) {
  const s = await load();
  index = Number(index);
  if (!(phase in RANK) && phase !== 'final') throw new Error('Unbekannter Schritt');
  if (phase !== 'final' && !(index >= 0 && index < QUESTIONS.length)) throw new Error('Unbekannte Frage');
  if (ord(phase, index) <= ord(s.phase, s.index)) return s;
  switch (phase) {
    case 'read': return readQuestion(s, index);
    case 'question': {
      if (s.index !== index) { const q = QUESTIONS[index]; Object.assign(s, { index, question: q.question, answers: q.answers }); }
      s.phase = 'question'; s.openedAt = Date.now();
      return save(s);
    }
    case 'reveal': {
      if (s.index !== index) { const q = QUESTIONS[index]; Object.assign(s, { index, question: q.question, answers: q.answers, openedAt: s.openedAt || Date.now() }); }
      return reveal(s);
    }
    default: // scores oder final
      s.phase = phase;
      return save(s);
  }
}

async function reset() {
  const s = await load();
  const r = redis();
  const keys = [P(s), ...QUESTIONS.flatMap((_, i) => [A(s, i), LOCK(s, i)])];
  await r.del(...keys);
  return save({ v: s.v, gid: rid(), phase: 'lobby', index: -1 });
}

async function join(token, name) {
  name = String(name || '').trim().slice(0, 20);
  if (!name) throw new Error('Bitte gib einen Namen ein.');
  if (typeof token !== 'string' || token.length < 8 || token.length > 64) throw new Error('Fehler, bitte Seite neu laden.');
  const s = await load();
  await redis().hset(P(s), { [token]: JSON.stringify({ name }) });
  return { gid: s.gid };
}

async function answer(token, choice) {
  const r = redis();
  let s = await load();
  const q = QUESTIONS[s.index];
  if (s.phase !== 'question' || !q) throw new Error('Gerade keine Frage offen.');
  const now = Date.now();
  choice = Number(choice);
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.answers.length) throw new Error('Ungültige Antwort.');
  if (!(await r.hget(P(s), token))) throw new Error('Bitte neu anmelden.');
  const ok = q.correct === 'all' || q.correct === choice;
  const frac = Math.max(0, 1 - (now - s.openedAt) / (SPEED_SECONDS * 1000));
  const points = ok ? Math.round(MAX_POINTS / 2 + (MAX_POINTS / 2) * frac) : 0;
  await r.hsetnx(A(s, s.index), token, JSON.stringify({ choice, correct: ok, points }));
  const [n, m] = await Promise.all([r.hlen(A(s, s.index)), r.hlen(P(s))]);
  if (n >= m) await reveal(s); // alle haben geantwortet
  return { ok: true };
}

// Kurzzeit Zwischenspeicher: viele Handys fragen fast gleichzeitig, eine Datenbankabfrage reicht fuer alle
let cache = null, cacheAt = 0;
async function loadCached() {
  if (cache && Date.now() - cacheAt < 700) return cache;
  cache = await load(); cacheAt = Date.now();
  return cache;
}

// Was ein Handy sehen darf
async function playerView(token, knowsAnswer) {
  const s = await loadCached();
  const v = { v: s.v, gid: s.gid, ord: ord(s.phase, s.index), phase: s.phase, index: s.index, total: QUESTIONS.length, now: Date.now() };
  if (s.phase === 'read') v.question = s.question;
  if (s.phase === 'question') {
    const mine = token && !knowsAnswer ? await redis().hget(A(s, s.index), token) : null;
    const a = mine ? parse(mine) : null;
    Object.assign(v, { question: s.question, answers: s.answers, answered: !!a, choice: a ? a.choice : null });
  }
  if (['reveal', 'scores', 'final'].includes(s.phase)) {
    const b = (s.board || {})[token];
    Object.assign(v, { of: s.of, score: b ? b.score : 0, rank: b ? b.rank : s.of + 1, move: b ? b.move : 0, result: b ? b.result : null, known: !!b });
  }
  return v;
}

// Was der Beamer sieht
async function hostView() {
  const r = redis();
  const s = await load();
  const v = { v: s.v, gid: s.gid, ord: ord(s.phase, s.index), phase: s.phase, index: s.index, total: QUESTIONS.length, now: Date.now() };
  const jobs = [r.hlen(P(s))];
  if (['question', 'reveal'].includes(s.phase)) jobs.push(r.hlen(A(s, s.index)));
  if (s.phase === 'lobby') jobs.push(r.hvals(P(s)));
  const [pc, x] = await Promise.all(jobs);
  v.playerCount = pc || 0;
  if (s.phase === 'lobby') v.names = (x || []).map((p) => parse(p).name);
  if (['read', 'question', 'reveal'].includes(s.phase)) {
    Object.assign(v, { question: s.question || QUESTIONS[s.index].question, answers: s.answers || QUESTIONS[s.index].answers, answered: s.phase === 'read' ? 0 : x || 0 });
  }
  if (s.phase === 'reveal') Object.assign(v, { counts: s.counts, correct: s.correct, info: s.info });
  if (s.phase === 'scores' || s.phase === 'final') v.top = s.top || [];
  return v;
}

module.exports = { goto, reset, join, answer, playerView, hostView };
