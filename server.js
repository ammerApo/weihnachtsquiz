const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const QUESTIONS = require('./questions');

const PORT = process.env.PORT || 3000;
const HOST_KEY = process.env.HOST_KEY || 'weihnachten';
const QUESTION_SECONDS = Number(process.env.QUESTION_SECONDS || 20);
const MAX_POINTS = 1000; // richtig = 500 bis 1000 Punkte, je nach Schnelligkeit

const app = express();
app.set('trust proxy', true);
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 20000 });

const joinUrl = (req) => `${req.protocol}://${req.get('host')}/`;
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'play.html')));
app.get('/host', (req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));
app.use('/img', express.static(path.join(__dirname, 'public', 'img'), { maxAge: '1h' }));
app.get('/health', (req, res) => res.send('ok'));
app.get('/join-url', (req, res) => res.json({ url: joinUrl(req) }));
app.get('/qr.png', async (req, res) => {
  const png = await QRCode.toBuffer(joinUrl(req), { width: 800, margin: 1 });
  res.type('png').send(png);
});

let phase = 'lobby'; // lobby | read | question | reveal | scores | final
let prevRanks = new Map(); // player -> Platz vor der aktuellen Frage
let index = -1;
let deadline = 0;
let timer = null;
const players = new Map(); // token -> { name, score, answers, socketId }

const current = () => QUESTIONS[index];
const isCorrect = (q, choice) => q.correct === 'all' || q.correct === choice;
const ranking = () => [...players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

function counts() {
  const c = new Array(current().answers.length).fill(0);
  let answered = 0;
  for (const p of players.values()) {
    const a = p.answers[index];
    if (a) { c[a.choice]++; answered++; }
  }
  return { c, answered };
}

function hostState() {
  const q = current();
  const s = { phase, index, total: QUESTIONS.length, playerCount: players.size };
  if (phase === 'lobby') s.names = [...players.values()].map((p) => p.name);
  if (q && (phase === 'read' || phase === 'question' || phase === 'reveal')) {
    const { c, answered } = counts();
    Object.assign(s, { question: q.question, answers: q.answers, answered, seconds: QUESTION_SECONDS,
      remaining: phase === 'read' ? QUESTION_SECONDS * 1000 : Math.max(0, deadline - Date.now()) });
    if (phase === 'reveal') Object.assign(s, { counts: c, correct: q.correct, info: q.info || '' });
  }
  if (phase === 'scores' || phase === 'final') {
    s.top = ranking().slice(0, 5).map((p, i) => {
      const a = p.answers[index];
      const before = prevRanks.get(p);
      return { name: p.name, score: p.score, gained: a ? a.points : 0, move: before ? before - (i + 1) : 0 };
    });
  }
  return s;
}

function playerState(p) {
  const q = current();
  const s = { phase, index, total: QUESTIONS.length, name: p.name };
  if (phase === 'read' && q) s.question = q.question;
  if (phase === 'question' && q) {
    const a = p.answers[index];
    Object.assign(s, { question: q.question, answers: q.answers, answered: !!a, choice: a ? a.choice : null,
      remaining: Math.max(0, deadline - Date.now()), seconds: QUESTION_SECONDS });
  }
  if (phase === 'reveal' || phase === 'scores' || phase === 'final') {
    const r = ranking();
    const before = prevRanks.get(p);
    Object.assign(s, { score: p.score, rank: r.indexOf(p) + 1, of: r.length, move: before ? before - (r.indexOf(p) + 1) : 0 });
  }
  if (phase === 'reveal' || phase === 'scores') {
    const a = p.answers[index];
    s.result = a ? { correct: a.correct, points: a.points } : null;
  }
  return s;
}

function broadcast() {
  io.to('host').emit('state', hostState());
  for (const p of players.values()) if (p.socketId) io.to(p.socketId).emit('state', playerState(p));
}

// Schritt 1: Frage erscheint, der Host liest vor, Antworten sind noch gesperrt
function readQuestion(i) {
  clearTimeout(timer);
  prevRanks = i === 0 ? new Map() : new Map(ranking().map((p, k) => [p, k + 1]));
  index = i;
  phase = 'read';
  broadcast();
}

// Schritt 2: Antworten freigeben, Countdown startet
function startQuestion() {
  clearTimeout(timer);
  phase = 'question';
  deadline = Date.now() + QUESTION_SECONDS * 1000;
  timer = setTimeout(reveal, QUESTION_SECONDS * 1000 + 500);
  broadcast();
}

function reveal() {
  if (phase !== 'question') return;
  clearTimeout(timer);
  phase = 'reveal';
  broadcast();
}

function next() {
  if (phase === 'lobby') readQuestion(0);
  else if (phase === 'read') startQuestion();
  else if (phase === 'question') reveal();
  else if (phase === 'reveal') {
    if (index + 1 < QUESTIONS.length) { phase = 'scores'; broadcast(); }
    else { phase = 'final'; broadcast(); }
  }
  else if (phase === 'scores') readQuestion(index + 1);
}

function reset() {
  clearTimeout(timer);
  phase = 'lobby';
  index = -1;
  players.clear();
  prevRanks = new Map();
  io.emit('reset');
  broadcast();
}

io.on('connection', (socket) => {
  socket.on('host:join', (key, cb) => {
    if (key !== HOST_KEY) return cb && cb({ ok: false });
    socket.data.host = true;
    socket.join('host');
    cb && cb({ ok: true });
    socket.emit('state', hostState());
  });
  socket.on('host:next', () => socket.data.host && next());
  socket.on('host:reset', () => socket.data.host && reset());

  socket.on('player:rejoin', (token, cb) => {
    const p = players.get(token);
    if (!p) return cb && cb({ ok: false });
    p.socketId = socket.id;
    socket.data.token = token;
    cb && cb({ ok: true });
    socket.emit('state', playerState(p));
  });

  socket.on('player:join', (data, cb) => {
    const name = String((data && data.name) || '').trim().slice(0, 20);
    const token = data && data.token;
    if (!name) return cb && cb({ ok: false, error: 'Bitte gib einen Namen ein.' });
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return cb && cb({ ok: false, error: 'Fehler, bitte Seite neu laden.' });
    let p = players.get(token);
    if (!p) { p = { name, score: 0, answers: {}, socketId: socket.id }; players.set(token, p); }
    else { p.name = name; p.socketId = socket.id; }
    socket.data.token = token;
    cb && cb({ ok: true });
    socket.emit('state', playerState(p));
    io.to('host').emit('state', hostState());
  });

  socket.on('player:answer', (choice) => {
    const p = players.get(socket.data.token);
    const q = current();
    if (!p || !q || phase !== 'question' || p.answers[index]) return;
    choice = Number(choice);
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.answers.length) return;
    const now = Date.now();
    if (now > deadline) return;
    const ok = isCorrect(q, choice);
    const frac = (deadline - now) / (QUESTION_SECONDS * 1000);
    const points = ok ? Math.round(MAX_POINTS / 2 + (MAX_POINTS / 2) * frac) : 0;
    p.answers[index] = { choice, correct: ok, points };
    p.score += points;
    socket.emit('state', playerState(p));
    if (counts().answered >= players.size) reveal();
    else io.to('host').emit('state', hostState());
  });
});

server.listen(PORT, () => console.log(`Quiz läuft auf Port ${PORT}`));
