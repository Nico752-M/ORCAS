const crypto = require('crypto');
const firma = t => crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(t).digest('hex');
const hash = s => crypto.createHash('sha256').update(String(s)).digest();
const igual = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

// La sesión dura 1 año: "vencimiento.firma"
exports.crear = () => { const exp = String(Date.now() + 365 * 864e5); return exp + '.' + firma(exp); };
exports.valido = req => {
  const [exp, sig] = String((req.cookies && req.cookies.sesion) || '').split('.');
  return !!(exp && sig && igual(sig, firma(exp)) && Date.now() < Number(exp));
};
exports.igual = igual;