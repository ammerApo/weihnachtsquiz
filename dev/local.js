// Lokaler Testserver, der Vercel nachbildet. Ohne Upstash Zugangsdaten wird eine Attrappe im Speicher benutzt.
const path = require('path');
const express = require('express');
if (!process.env.UPSTASH_REDIS_REST_URL && !process.env.KV_REST_API_URL) {
  const MemoryRedis = require('./memory-redis');
  global.__QUIZ_REDIS__ = new MemoryRedis();
}
const app = express();
app.use(express.json());
for (const n of ['state', 'join', 'answer', 'host', 'qr']) app.all('/api/' + n, require('../api/' + n));
app.get('/host', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'host.html')));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('/dev/calls', (req, res) => res.json({ calls: global.__QUIZ_REDIS__ ? global.__QUIZ_REDIS__.calls : null }));
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Lokal: http://localhost:' + port + '  Beamer: /host'));
