"use strict";

var _require = require('./_auth'),
    crear = _require.crear,
    igual = _require.igual;

module.exports = function _callee(req, res) {
  var clave;
  return regeneratorRuntime.async(function _callee$(_context) {
    while (1) {
      switch (_context.prev = _context.next) {
        case 0:
          if (!(req.method !== 'POST')) {
            _context.next = 2;
            break;
          }

          return _context.abrupt("return", res.status(405).end());

        case 2:
          clave = req.body && req.body.clave;
          _context.next = 5;
          return regeneratorRuntime.awrap(new Promise(function (r) {
            return setTimeout(r, 600);
          }));

        case 5:
          if (!(!clave || !process.env.APP_PASSWORD || !igual(clave, process.env.APP_PASSWORD))) {
            _context.next = 7;
            break;
          }

          return _context.abrupt("return", res.status(401).json({
            error: 'clave'
          }));

        case 7:
          res.setHeader('Set-Cookie', 'sesion=' + crear() + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=31536000');
          res.status(200).json({
            ok: true
          });

        case 9:
        case "end":
          return _context.stop();
      }
    }
  });
};