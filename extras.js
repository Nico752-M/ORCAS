/* Semana por grupos, pagos del día, abonos y avisos de vencimiento.
   Se carga después del script principal de index.html y reemplaza algunas funciones. */

/* ---------- cálculos ---------- */
const masMes = d => { const x = new Date(d + 'T12:00'), n = x.getDate(); x.setMonth(x.getMonth() + 1); if (x.getDate() !== n) x.setDate(0); return ymd(x); };
const sumaDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x); };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const tarifaDe = nid => ((S.config.tarifas || {})[(S.nads[nid] || {}).grupo]) || cfg().mes || 0;

// Cada mensualidad es un "ciclo": desde una fecha hasta el mismo día del mes siguiente.
// Los abonos se suman al mismo ciclo hasta completar la tarifa del grupo.
function pagos() {
  const ent = {}, mes = {}, ciclos = {};
  for (const [id, m] of Object.entries(S.movs)) {
    if (!m.pago || !m.nadadores) continue;
    if (m.pago === 'mes') {
      const d = m.desde || (m.mes + '-01'), n = m.nadadores.length;
      m.nadadores.forEach(nid => {
        const c = (ciclos[nid] = ciclos[nid] || {});
        const x = c[d] = c[d] || { desde: d, hasta: masMes(d), pagado: 0, movs: [] };
        x.pagado += m.monto / n; x.movs.push(id);
      });
    } else {
      const k = m.diaClase || m.fecha; ent[k] = ent[k] || {};
      m.nadadores.forEach(n => (ent[k][n] = ent[k][n] || []).push(id));
    }
  }
  for (const nid in ciclos) for (const x of Object.values(ciclos[nid])) {
    x.fee = tarifaDe(nid); x.ok = !x.fee || x.pagado >= x.fee;
    if (x.ok) for (const k of [x.desde.slice(0, 7), x.hasta.slice(0, 7)]) { mes[k] = mes[k] || {}; mes[k][nid] = x.movs; }
  }
  return { ent, mes, ciclos };
}
// '' = debe · 'ent' = pagó la clase · 'mes' = mensualidad completa · 'abono' = mensualidad incompleta
function estado(P, nid, f) {
  const cs = Object.values((P.ciclos || {})[nid] || {}).filter(x => f >= x.desde && f < x.hasta);
  if (cs.some(x => x.ok)) return 'mes';
  if (P.ent[f] && P.ent[f][nid]) return 'ent';
  return cs.length ? 'abono' : '';
}
function falta(nid, f) {
  const x = Object.values(pagos().ciclos[nid] || {}).find(x => !x.ok && f >= x.desde && f < x.hasta);
  return x ? Math.max(0, Math.round(x.fee - x.pagado)) : tarifaDe(nid);
}
/*DOM*/
/* ---------- cobro: abonos y renovación ---------- */
const g0 = window.guardar;
window.guardar = function (col, id, o) {
  if (col === 'movs' && o.pago === 'mes' && !o.desde) {
    const f = o.fecha; let d = o.mes === f.slice(0, 7) ? f : o.mes + '-01';
    if (o.nadadores.length === 1) {
      const cs = Object.values(pagos().ciclos[o.nadadores[0]] || {});
      const ab = cs.find(x => !x.ok && f >= x.desde && f < x.hasta);                       // sigue el mismo ciclo
      const rn = cs.find(x => x.ok && f < x.hasta && f >= sumaDias(x.hasta, -10));         // renovó un poco antes
      d = ab ? ab.desde : rn ? rn.hasta : d;
    }
    o = { ...o, desde: d };
  }
  return g0(col, id, o);
};
const c0 = window.cobroUI;
window.cobroUI = function (ct) {   // al cobrar mensualidad sugiere lo que falta
  c0(ct);
  if (ct && cQue === 'mes' && cobroIds.length === 1) { const f = falta(cobroIds[0], hoy()); if (f) { $('#cValor').value = fmt(f); c0(); } }
};

/* ---------- pantalla de asistencia ---------- */
const ORD = ['Federados', 'No federados', 'Master', 'Pequeños 2 días', 'Pequeños 3 días'];
const ordenG = gs => gs.sort((a, b) => { const x = ORD.indexOf(a), y = ORD.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b, 'es'); });
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

const A = $('#v-asis');
const avBox = mk('div', 'aviso'); avBox.id = 'avisos'; avBox.style.display = 'none'; A.prepend(avBox);
const wkBox = mk('div'); wkBox.id = 'semana'; $('#asisTit').parentElement.before(wkBox);
const pdBox = mk('div', 'card'); pdBox.id = 'pagosDia'; pdBox.style.marginTop = '12px'; $('#aLista').closest('.card').after(pdBox);

function semana() {
  wkBox.innerHTML = ''; const d0 = new Date(diaA + 'T12:00'); d0.setDate(d0.getDate() - (d0.getDay() + 6) % 7);
  for (let i = 0; i < 7; i++) {
    const f = ymd(d0); d0.setDate(d0.getDate() + 1); const k = Object.keys(presentes(f)).length;
    const b = mk('button', f === diaA ? 'sel' : '', 'LMMJVSD'[i] + ' ' + f.slice(8)); b.type = 'button'; b.append(mk('small', '', k || ''));
    b.onclick = () => { diaA = f; calMes = f.slice(0, 7); renderAsis(); }; wkBox.append(b);
  }
}
function fila(id, nn, P, pres) {
  const r = mk('div', 'nrow'), ck = mk('button'); ck.type = 'button'; ck.setAttribute('aria-label', nn.nombre);
  const on = modoCobro ? sel.has(id) : pres[id];
  ck.className = 'chk' + (modoCobro ? ' selm' : '') + (on ? ' on' : ''); ck.textContent = on ? '✓' : '';
  const mid = mk('div', 'mid'); mid.append(mk('div', 't', nn.nombre));
  const e = mk('button'); e.type = 'button'; const st = estado(P, id, diaA), cobrar = ev => { ev.stopPropagation(); abrirCobro([id]); };
  if (st === 'mes') { e.className = 'est ok'; e.textContent = '✓ Mensualidad'; }
  else if (st === 'ent') { e.className = 'est ok'; e.textContent = '✓ Pagó'; }
  else if (st === 'abono') { e.className = 'est no'; e.textContent = 'Falta ' + fmt(falta(id, diaA)); e.onclick = cobrar; }
  else if (pres[id]) { e.className = 'est no'; e.textContent = 'Debe'; e.onclick = cobrar; }
  else { e.className = 'est na'; e.textContent = 'Cobrar'; e.onclick = cobrar; }
  const tg = () => { if (modoCobro) { sel.has(id) ? sel.delete(id) : sel.add(id); actualizarBar(); renderAsis(); } else marcar(id); };
  ck.onclick = tg; mid.onclick = tg; r.append(ck, mid, e); return r;
}
function listaGrupos() {   // reemplaza la lista plana por secciones por grupo
  const L = $('#aLista'), P = pagos(), pres = presentes(diaA), bus = $('#aBus').value.trim().toLowerCase();
  let deb = 0; for (const [id] of nadsOrden()) if (pres[id]) { const s = estado(P, id, diaA); if (!s || s === 'abono') deb++; }
  $('#cDeben').textContent = '(' + deb + ')';
  const todos = nadsOrden().filter(([, n]) => !bus || n.nombre.toLowerCase().includes(bus) || (n.grupo || '').toLowerCase().includes(bus));
  const por = {}; todos.forEach(([id, n]) => (por[n.grupo || 'Sin grupo'] = por[n.grupo || 'Sin grupo'] || []).push([id, n]));
  L.innerHTML = '';
  for (const g of ordenG(Object.keys(por))) {
    const v = por[g].filter(([id]) => aFiltro === 'todos' || (aFiltro === 'pres' && pres[id]) || (aFiltro === 'deben' && pres[id] && ['', 'abono'].includes(estado(P, id, diaA))));
    if (!v.length) continue;
    L.append(mk('div', 'ghead', g + ' · ' + por[g].filter(([id]) => pres[id]).length + ' de ' + por[g].length + ' vinieron'));
    v.forEach(([id, nn]) => L.append(fila(id, nn, P, pres)));
  }
  if (!L.children.length) L.append(mk('div', 'mute', 'Nadie en esta lista.'));
}
function pagosDia() {
  const P = pagos(); pdBox.innerHTML = '';
  const L = Object.entries(S.movs).filter(([, m]) => m.pago && m.fecha === diaA).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
  const h = mk('div', 'rowh'); h.append(mk('b', '', 'Pagos de este día'), mk('span', 'money', fmt(L.reduce((s, [, m]) => s + m.monto, 0)))); pdBox.append(h);
  if (!L.length) return pdBox.append(mk('div', 'mute sm', 'Nadie ha pagado este día.'));
  L.forEach(([id, m]) => {
    let ab = ''; if (m.pago === 'mes') for (const n of m.nadadores) { const c = Object.values(P.ciclos[n] || {}).find(c => c.movs.includes(id)); if (c && !c.ok) ab = ' · abono, falta ' + fmt(Math.round(c.fee - c.pagado)); }
    const x = mk('div', 'sm', m.nadadores.map(nomN).join(', ') + ' — ' + (m.pago === 'mes' ? 'Mensualidad ' : 'Clase ') + fmt(m.monto) + ab); x.style.padding = '5px 0'; pdBox.append(x);
  });
}
function avisos() {
  const P = pagos(), h = hoy(), v = [], a = [];
  for (const [id] of nadsOrden()) {
    const cs = Object.values(P.ciclos[id] || {}); if (!cs.length) continue;
    const u = cs.reduce((m, x) => x.hasta > m.hasta ? x : m), d = diasEntre(h, u.hasta);
    if (u.ok && d <= 3 && d >= -15) v.push([d, nomN(id), u.hasta]);
    cs.filter(x => !x.ok && h >= x.desde).forEach(x => a.push(nomN(id) + ' — falta ' + fmt(Math.round(x.fee - x.pagado))));
  }
  avBox.innerHTML = ''; avBox.style.display = v.length || a.length ? 'block' : 'none';
  const add = (t, arr) => { if (!arr.length) return; avBox.append(mk('b', '', t)); arr.forEach(x => avBox.append(mk('div', /hace/.test(x) ? 'rojo' : '', x))); };
  add('⏰ Mensualidades por renovar', v.sort((x, y) => x[0] - y[0]).map(([d, n, f]) => n + ' — ' + (d < 0 ? 'debía pagar hace ' + (-d) + (d === -1 ? ' día' : ' días') : d === 0 ? 'le toca pagar hoy' : d === 1 ? 'le toca pagar mañana' : 'le toca pagar en ' + d + ' días') + ' (' + fCorta(f) + ')'));
  add('💵 Abonos pendientes', a);
}
const r0 = renderAsis;
window.renderAsis = function () { r0(); semana(); listaGrupos(); pagosDia(); avisos(); };
if (tab === 'asis') renderAsis();