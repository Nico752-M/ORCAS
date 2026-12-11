"use strict";

function _slicedToArray(arr, i) { return _arrayWithHoles(arr) || _iterableToArrayLimit(arr, i) || _nonIterableRest(); }

function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance"); }

function _iterableToArrayLimit(arr, i) { if (!(Symbol.iterator in Object(arr) || Object.prototype.toString.call(arr) === "[object Arguments]")) { return; } var _arr = []; var _n = true; var _d = false; var _e = undefined; try { for (var _i = arr[Symbol.iterator](), _s; !(_n = (_s = _i.next()).done); _n = true) { _arr.push(_s.value); if (i && _arr.length === i) break; } } catch (err) { _d = true; _e = err; } finally { try { if (!_n && _i["return"] != null) _i["return"](); } finally { if (_d) throw _e; } } return _arr; }

function _arrayWithHoles(arr) { if (Array.isArray(arr)) return arr; }

var crypto = require('crypto');

var firma = function firma(t) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(t).digest('hex');
};

var hash = function hash(s) {
  return crypto.createHash('sha256').update(String(s)).digest();
};

var igual = function igual(a, b) {
  return crypto.timingSafeEqual(hash(a), hash(b));
}; // La sesión dura 1 año: "vencimiento.firma"


exports.crear = function () {
  var exp = String(Date.now() + 365 * 864e5);
  return exp + '.' + firma(exp);
};

exports.valido = function (req) {
  var _String$split = String(req.cookies && req.cookies.sesion || '').split('.'),
      _String$split2 = _slicedToArray(_String$split, 2),
      exp = _String$split2[0],
      sig = _String$split2[1];

  return !!(exp && sig && igual(sig, firma(exp)) && Date.now() < Number(exp));
};

exports.igual = igual;