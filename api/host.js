const game = require('../lib/game');
const HOST_KEY = process.env.HOST_KEY || 'weihnachten';
// Beamer Ansicht: GET liefert den Stand, POST schaltet weiter oder setzt zurueck
module.exports = async (req, res) => {
  if (req.headers['x-host-key'] !== HOST_KEY) return res.status(401).json({ error: 'Falsches Passwort' });
  try {
    if (req.method === 'POST') {
      const { action, phase, index } = req.body || {};
      if (action === 'goto') await game.goto(phase, index);
      else if (action === 'reset') await game.reset();
    }
    res.status(200).json(await game.hostView());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
