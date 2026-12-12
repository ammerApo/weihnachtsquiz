const QRCode = require('qrcode');
// QR Code mit der Adresse dieser Seite
module.exports = async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const png = await QRCode.toBuffer(`${proto}://${host}/`, { width: 800, margin: 1 });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(png);
};
