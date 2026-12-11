/* Ajustes por conteo y mensualidades con fecha.
   - Si se registra, corrige o borra plata en una bolsa que tuvo un "Ajuste por conteo",
     pregunta si esa plata ya estaba en el conteo, para no contarla dos veces (dinero fantasma).
   - Los ajustes se ven aparte en el cuadre y en el cierre del día.
   - Al cobrar una mensualidad se elige desde qué día cubre (sirve para mensualidades atrasadas).
   Se carga DESPUÉS de cajas.js. */

const AJ_DIAS = 60;   // solo se miran los ajustes de los últimos 60 días
let ajSil = 0, ajCola = {}, ajPreg = [], ajAct = null, ajTimer = null;
const ajSigno = m => !m ? 0 : m.tipo === 'ingreso' ? m.monto : m.tipo === 'egreso' ? -m.monto : 0;
const ajCuenta = m => !!m && !m.ajuste && !m.entrega && m.tipo !== 'traslado';
const ajDM = d => new Date(d + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

/* ---------- anotar cuánto cambia cada bolsa ---------- */
function ajAnotar(b, d) {
  if (!b || !d || ajSil) return;
  ajCola[b] = (ajCola[b] || 0) + d;
  clearTimeout(ajTimer); ajTimer = setTimeout(ajRevisar, 0);
}
const ajG = window.guardar;
window.guardar = function (col, id, o) {
  if (col === 'movs' && o) {
    // mensualidad: usa el día elegido en cada fila del pago
    if (o.pago === 'mes' && !o.desde && $('#dlgPago').open && o.nadadores) {
      const f = pgFilas.find(x => x.q === 'mes' && x.id === o.nadadores[0]);
      if (f && f.desde) o = { ...o, desde: f.desde, mes: f.desde.slice(0, 7), concepto: 'Mensualidad ' + ajDM(f.desde) + ' al ' + ajDM(masMes(f.desde)) + ' · ' + nomN(f.id) };
    }
    const p = S.movs[id];
    if (ajCuenta(p)) ajAnotar(p.bolsa, -ajSigno(p));
    if (ajCuenta(o)) ajAnotar(o.bolsa, ajSigno(o));
  }
  return ajG(col, id, o);
};
const ajB = window.borrar;
window.borrar = function (col, id) {
  if (col === 'movs') { const p = S.movs[id]; if (ajCuenta(p)) ajAnotar(p.bolsa, -ajSigno(p)); }
  return ajB(col, id);
};
const ajT = window.toast;   // "Deshacer" no debe volver a preguntar
window.toast = function (msg, undo) {
  return ajT(msg, undo && (() => { ajSil++; try { undo(); } finally { ajSil--; } }));
};

/* ---------- preguntar si esa plata ya estaba contada ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgAj"><div class="dlg"><h3 id="ajTit"></h3><p id="ajTxt" style="margin-top:0"></p>' +
  '<div id="ajRes" class="mute sm" style="margin-bottom:12px"></div>' +
  '<div class="btns" style="flex-wrap:wrap"><button type="button" class="b b0" id="ajNo">No, es otra plata</button>' +
  '<button type="button" class="b b1" id="ajSi">Sí, ya estaba contada</button></div></div></dialog>');

function ajCand(b, d) {   // ajustes de esa bolsa que van en la misma dirección del cambio
  const lim = sumaDias(hoy(), -AJ_DIAS);
  return Object.entries(S.movs)
    .filter(([, m]) => m.ajuste && m.bolsa === b && m.fecha >= lim && Math.sign(ajSigno(m)) === Math.sign(d))
    .sort((x, y) => (y[1].ts || 0) - (x[1].ts || 0));
}
function ajRevisar() {
  const pend = Object.entries(ajCola).filter(([, d]) => d); ajCola = {};
  pend.forEach(([b, d]) => { if (ajCand(b, d).length) ajPreg.push([b, d]); });
  ajSiguiente();
}
function ajSiguiente() {
  const dl = $('#dlgAj'); if (dl.open || !ajPreg.length) return;
  const [b, d] = ajPreg.shift(), c = ajCand(b, d);
  if (!c.length) return ajSiguiente();
  const tot = c.reduce((s, [, m]) => s + m.monto, 0), usa = Math.min(Math.abs(d), tot);
  const ahora = saldos()[b] || 0, siSi = ahora - Math.sign(d) * usa;
  ajAct = { b, d, c, usa };
  if (d > 0) {
    $('#ajTit').textContent = '¿Esta plata ya estaba contada?';
    $('#ajTxt').textContent = 'El ' + ajDM(c[0][1].fecha) + ' contaste el efectivo de "' + nomB(b) + '" y sobraban ' + fmt(tot) +
      '. ¿Lo que acabas de registrar (' + fmt(d) + ') es esa misma plata, aunque sea una parte?';
  } else {
    $('#ajTit').textContent = '¿Esto explica lo que faltaba?';
    $('#ajTxt').textContent = 'El ' + ajDM(c[0][1].fecha) + ' contaste el efectivo de "' + nomB(b) + '" y faltaban ' + fmt(tot) +
      '. ¿Lo que acabas de corregir (' + fmt(-d) + ') es la razón de esa diferencia?';
  }
  $('#ajRes').textContent = 'Si dices Sí, la bolsa queda en ' + fmt(siSi) + '. Si dices No, queda en ' + fmt(ahora) + '.';
  dl.showModal();
}
$('#ajNo').onclick = () => $('#dlgAj').close();
$('#dlgAj').addEventListener('close', () => setTimeout(ajSiguiente, 0));
$('#ajSi').onclick = () => {
  const { c, usa } = ajAct; let rest = usa; const antes = [];
  ajSil++;
  try {
    for (const [id, m] of c) {
      if (!rest) break;
      const q = Math.min(rest, m.monto); rest -= q; antes.push([id, m]);
      if (q === m.monto) borrar('movs', id); else guardar('movs', id, { ...m, monto: m.monto - q });
    }
  } finally { ajSil--; }
  $('#dlgAj').close();
  toast('✓ Listo: esa plata no se cuenta dos veces', () => antes.forEach(([id, m]) => guardar('movs', id, m)));
};

/* ---------- cuadre: los ajustes en su propia línea ---------- */
window.pintarCuadre = function () {
  cuadreBox.innerHTML = ''; const todos = Object.values(S.movs); if (!todos.length) return;
  const lt = Math.max(0, ...todos.filter(m => m.entrega).map(m => m.ts || 0));
  const ult = lt ? todos.find(m => m.entrega && (m.ts || 0) === lt) : null;
  let base = 0, ent = 0, sal = 0, aj = 0;
  todos.forEach(m => {
    if ((m.ts || 0) <= lt) base += ajSigno(m);
    else if (m.ajuste) aj += ajSigno(m);
    else if (m.tipo === 'ingreso') ent += m.monto;
    else if (m.tipo === 'egreso') sal += m.monto;
  });
  const h = mk('div', 'rowh'); h.append(mk('h2', '', ult ? 'Desde la última entrega' : 'Cuadre de la caja'), mk('span', 'mute sm', ult ? fCorta(ult.fecha) : ''));
  const c = mk('div', 'card'), t = mk('table', 'bd'); t.style.marginTop = '0';
  const fila = (a, b, col, neg) => { const r = t.insertRow(); r.insertCell().textContent = a; const x = r.insertCell(); x.textContent = b; if (col) x.style.color = col; if (neg) r.style.fontWeight = '700'; };
  fila(ult ? 'Quedó al entregar' : 'Al empezar', fmt(base));
  fila('+ Entró', fmt(ent), 'var(--in)');
  fila('− Salió', fmt(sal), 'var(--out)');
  if (aj) fila('± Ajustes por conteo', (aj > 0 ? '+' : '') + fmt(aj), 'var(--mv)');
  fila('= Hay ahora', fmt(base + ent - sal + aj), '', true);
  c.append(t);
  const v = mk('div', 'mute sm', 'Para comprobar con el efectivo real, usa "Contar efectivo" en Editar bolsas.'); v.style.marginTop = '8px'; c.append(v);
  cuadreBox.append(h, c);
};

/* ---------- cierre del día: decir cuánto fue ajuste ---------- */
const ajDia = mk('div', 'mute sm'); ajDia.style.marginTop = '8px'; $('#dTabla').after(ajDia);
const ajRC = window.renderCaja;
window.renderCaja = function () {
  ajRC();
  const d = $('#diaSel').value || hoy(); let mas = 0, menos = 0;
  Object.values(S.movs).forEach(m => { if (m.ajuste && m.fecha === d) { if (m.tipo === 'ingreso') mas += m.monto; else menos += m.monto; } });
  ajDia.textContent = mas || menos ? 'Incluye ajustes por conteo: ' + [mas ? '+' + fmt(mas) : '', menos ? '−' + fmt(menos) : ''].filter(Boolean).join(' · ') : '';
};
$('#diaSel').addEventListener('input', () => window.renderCaja());

/* ---------- pago: elegir desde qué día cubre la mensualidad ---------- */
function ajSug(id) {   // primero lo que debe; si no, el siguiente ciclo; si hace mucho no viene, hoy
  const cs = Object.values(pagos().ciclos[id] || {}).sort((a, b) => a.desde.localeCompare(b.desde));
  const ab = cs.find(x => !x.ok); if (ab) return ab.desde;
  const u = cs[cs.length - 1]; if (u && diasEntre(u.hasta, hoy()) <= 45) return u.hasta;
  return hoy();
}
function ajInfo(f) {
  const P = pagos(), cy = Object.values(P.ciclos[f.id] || {}).find(x => x.desde === f.desde);
  let t = 'Cubre del ' + ajDM(f.desde) + ' al ' + ajDM(masMes(f.desde)), col = 'var(--mute)';
  if (cy && !cy.ok) t += ' · ya abonó ' + fmt(Math.round(cy.pagado));
  else if (estado(P, f.id, f.desde) === 'mes') { t = 'Ojo: ya tiene pagada una mensualidad que incluye el ' + ajDM(f.desde); col = 'var(--out)'; }
  f.dinfo.textContent = t; f.dinfo.style.color = col;
}
const ajPon = window.poner;
window.poner = function (f) {
  ajPon(f);
  if (!f.dw) {
    f.dw = mk('div'); f.dw.style.margin = '6px 0 4px';
    const l = mk('label', 'sm mute', 'Desde el día'); l.style.cssText = 'display:flex;align-items:center;gap:8px';
    f.din = mk('input', 'ib'); f.din.type = 'date'; f.din.style.cssText = 'flex:1;min-width:0';
    f.dinfo = mk('div', 'sm'); f.dinfo.style.marginTop = '3px';
    l.append(f.din); f.dw.append(l, f.dinfo); f.bt.before(f.dw);
    f.din.addEventListener('input', () => { if (f.din.value) { f.desde = f.din.value; window.poner(f); pgUI(); } });
  }
  if (f.q !== 'mes') { f.dw.style.display = 'none'; return; }
  f.dw.style.display = '';
  if (!f.desde) f.desde = ajSug(f.id);
  f.din.value = f.desde;
  const cy = Object.values(pagos().ciclos[f.id] || {}).find(x => x.desde === f.desde && !x.ok);
  f.base = falta(f.id, f.desde);
  f.bt.textContent = f.base ? (cy ? 'Le falta: ' : 'Mensualidad: ') + fmt(f.base) : 'Sin tarifa: ponla en "Tarifas"';
  ajInfo(f);
};
const ajPU = window.pgUI;
window.pgUI = function () { ajPU(); $('#pgMesW').style.display = 'none'; };   // el mes ya sale del día elegido

/* ---------- detalle del movimiento: mostrar el periodo exacto ---------- */
const ajDet = window.abrirDet;
window.abrirDet = function (id) {
  ajDet(id);
  const m = S.movs[id]; if (!m || m.pago !== 'mes' || !m.desde) return;
  [...$('#dtLista').children].forEach(r => { if (r.firstChild && r.firstChild.textContent === 'Paga') r.lastChild.textContent = 'Mensualidad del ' + ajDM(m.desde) + ' al ' + ajDM(masMes(m.desde)); });
};

renderCaja();