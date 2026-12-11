const { crear, igual } = require('./_auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const clave = req.body && req.body.clave;
  await new Promise(r => setTimeout(r, 600)); // frena intentos masivos
  if (!clave || !process.env.APP_PASSWORD || !igual(clave, process.env.APP_PASSWORD))
    return res.status(401).json({ error: 'clave' });
  res.setHeader('Set-Cookie', 'sesion=' + crear() + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=31536000');
  res.status(200).json({ ok: true });
};