const game = require('../lib/game');
// Handy fragt jede Sekunde den aktuellen Stand ab
module.exports = async (req, res) => {
  try {
    res.status(200).json(await game.playerView(String(req.query.token || ''), req.query.a === '1'));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
