const game = require('../lib/game');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const { token, name } = req.body || {};
    res.status(200).json(await game.join(token, name));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
