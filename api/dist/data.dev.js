"use strict";

function _templateObject4() {
  var data = _taggedTemplateLiteral(["insert into docs (col, id, data) values (", ", ", ", ", "::jsonb)\n                on conflict (col, id) do update set data = excluded.data"]);

  _templateObject4 = function _templateObject4() {
    return data;
  };

  return data;
}

function _typeof(obj) { if (typeof Symbol === "function" && typeof Symbol.iterator === "symbol") { _typeof = function _typeof(obj) { return typeof obj; }; } else { _typeof = function _typeof(obj) { return obj && typeof Symbol === "function" && obj.constructor === Symbol && obj !== Symbol.prototype ? "symbol" : typeof obj; }; } return _typeof(obj); }

function _templateObject3() {
  var data = _taggedTemplateLiteral(["delete from docs where col = ", " and id = ", ""]);

  _templateObject3 = function _templateObject3() {
    return data;
  };

  return data;
}

function _templateObject2() {
  var data = _taggedTemplateLiteral(["select col, id, data from docs"]);

  _templateObject2 = function _templateObject2() {
    return data;
  };

  return data;
}

function _templateObject() {
  var data = _taggedTemplateLiteral(["create table if not exists docs(\n  col text not null, id text not null, data jsonb not null, primary key (col, id))"]);

  _templateObject = function _templateObject() {
    return data;
  };

  return data;
}

function _taggedTemplateLiteral(strings, raw) { if (!raw) { raw = strings.slice(0); } return Object.freeze(Object.defineProperties(strings, { raw: { value: Object.freeze(raw) } })); }

var _require = require('@neondatabase/serverless'),
    neon = _require.neon;

var _require2 = require('./_auth'),
    valido = _require2.valido;

var sql = neon(process.env.DATABASE_URL);
var COLS = ['bolsas', 'movs', 'nads', 'asis', 'config'];
var listo; // crea la tabla sola la primera vez

var init = function init() {
  return listo || (listo = sql(_templateObject()));
};

module.exports = function _callee(req, res) {
  var o, _ref, col, id, data;

  return regeneratorRuntime.async(function _callee$(_context) {
    while (1) {
      switch (_context.prev = _context.next) {
        case 0:
          if (valido(req)) {
            _context.next = 2;
            break;
          }

          return _context.abrupt("return", res.status(401).json({
            error: 'sesion'
          }));

        case 2:
          _context.prev = 2;
          _context.next = 5;
          return regeneratorRuntime.awrap(init());

        case 5:
          if (!(req.method === 'GET')) {
            _context.next = 14;
            break;
          }

          o = {};
          COLS.forEach(function (c) {
            return o[c] = {};
          });
          _context.next = 10;
          return regeneratorRuntime.awrap(sql(_templateObject2()));

        case 10:
          _context.t0 = function (r) {
            if (o[r.col]) o[r.col][r.id] = r.data;
          };

          _context.sent.forEach(_context.t0);

          res.setHeader('Cache-Control', 'no-store');
          return _context.abrupt("return", res.status(200).json(o));

        case 14:
          if (!(req.method === 'PUT')) {
            _context.next = 27;
            break;
          }

          _ref = req.body || {}, col = _ref.col, id = _ref.id, data = _ref.data;

          if (!(!COLS.includes(col) || typeof id !== 'string' || !id || id.length > 100)) {
            _context.next = 18;
            break;
          }

          return _context.abrupt("return", res.status(400).json({
            error: 'datos'
          }));

        case 18:
          if (!(data === null)) {
            _context.next = 22;
            break;
          }

          _context.next = 21;
          return regeneratorRuntime.awrap(sql(_templateObject3(), col, id));

        case 21:
          return _context.abrupt("return", res.status(200).json({
            ok: true
          }));

        case 22:
          if (!(_typeof(data) !== 'object')) {
            _context.next = 24;
            break;
          }

          return _context.abrupt("return", res.status(400).json({
            error: 'datos'
          }));

        case 24:
          _context.next = 26;
          return regeneratorRuntime.awrap(sql(_templateObject4(), col, id, JSON.stringify(data)));

        case 26:
          return _context.abrupt("return", res.status(200).json({
            ok: true
          }));

        case 27:
          res.status(405).end();
          _context.next = 34;
          break;

        case 30:
          _context.prev = 30;
          _context.t1 = _context["catch"](2);
          listo = null;
          res.status(500).json({
            error: 'bd'
          });

        case 34:
        case "end":
          return _context.stop();
      }
    }
  }, null, null, [[2, 30]]);
};