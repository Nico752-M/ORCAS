/* Todo el dinero se maneja desde Caja.
   - "Entró plata" pregunta primero qué entró (mensualidad, clase, rifas, lo que ella agregue).
   - Cada bolsa dice qué tipos de dinero recibe, y el dinero cae solo en la bolsa correcta.
   - Asistencia queda solo para marcar quién vino y ver quién debe.
   Se carga DESPUÉS de extras.js. */

/* ---------- tipos de dinero ---------- */
const CAT_FIJAS = [['mensualidad', 'Mensualidades'], ['clase', 'Clases del día']];
const catsExtra = () => (S.config.categorias || {}).lista || [];
const todasCats = () => [...CAT_FIJAS, ...catsExtra().map(n => [n, n])];
const nomCat = k => (todasCats().find(([x]) => x === k) || [k, k])[1];
const acepta = (b, c) => !(b.usos && b.usos.length) || b.usos.includes(c);   // sin marcar = recibe de todo
const bolsasPara = c => { if (!c) return activasB(); const l = activasB().filter(([, b]) => acepta(b, c)); return l.length ? l : activasB(); };
function llenarBolsas(sel, c, conSaldo) {
  const cur = sel.value, s = saldos(); sel.innerHTML = '';
  bolsasPara(c).forEach(([id, b]) => sel.add(new Option(b.nombre + (conSaldo ? '  (' + fmt(s[id] || 0) + ')' : ''), id)));
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
}
function agregarTipo(v) {   // devuelve la clave del tipo (crea uno nuevo si hace falta)
  v = v.trim(); if (!v) return '';
  const ya = todasCats().find(([k, n]) => k.toLowerCase() === v.toLowerCase() || n.toLowerCase() === v.toLowerCase());
  if (ya) return ya[0];
  guardar('config', 'categorias', { lista: [...catsExtra(), v] }); return v;
}

/* ---------- Caja: "Tarifas" junto a las bolsas ---------- */
const bbtn = $('#btnBolsas'), tbtn = $('#btnTarifas'), wB = mk('div');
wB.style.cssText = 'display:flex;gap:16px'; bbtn.replaceWith(wB); wB.append(tbtn, bbtn);
$('#tBolsa').closest('label').style.display = 'none';   // la bolsa ya se define en cada bolsa

/* ---------- Caja: ¿qué entró? ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgQue"><div class="dlg"><h3>¿Qué entró?</h3><div id="qList" style="display:grid;gap:8px"></div>' +
  '<div class="bl" style="margin-top:14px"><input type="text" id="qNew" placeholder="Otro tipo nuevo (rifas, comida…)"><button type="button" class="b b0" id="qAdd">Agregar</button></div>' +
  '<div class="btns"><button type="button" class="b b0" id="qCan">Cancelar</button></div></div></dialog>');

let catActual = '';
const btnIn = document.querySelector('[data-new="ingreso"]'), hIn = btnIn.onclick;
btnIn.onclick = () => { pintarQue(); $('#qNew').value = ''; $('#dlgQue').showModal(); };
document.querySelectorAll('[data-new]').forEach(b => {
  if (b === btnIn) return;
  const h = b.onclick; b.onclick = e => { catActual = ''; h.call(b, e); };
});
$('#dlgMov').addEventListener('close', () => setTimeout(() => { catActual = ''; }, 0));
$('#qCan').onclick = () => $('#dlgQue').close();

function pintarQue() {
  const L = $('#qList'); L.innerHTML = '';
  todasCats().forEach(([k, n], i) => {
    const b = mk('button', 'b ' + (i < 2 ? 'b1' : 'b0'), (i < 2 ? '🏊 ' : '') + n); b.type = 'button';
    b.style.cssText = 'width:100%;padding:14px'; b.onclick = () => entradaCat(k); L.append(b);
  });
  const o = mk('button', 'b b0', 'Otro'); o.type = 'button'; o.style.cssText = 'width:100%;padding:14px'; o.onclick = () => entradaCat(''); L.append(o);
}
function nuevoTipo() { const k = agregarTipo($('#qNew').value); if (k) entradaCat(k); }
$('#qAdd').onclick = nuevoTipo;
$('#qNew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nuevoTipo(); } });

function entradaCat(c) {
  $('#dlgQue').close();
  if (c === 'mensualidad' || c === 'clase') return abrirPick(c);
  catActual = c; hIn.call(btnIn);                 // abre la ventana normal de "Entró plata"
  if (c) {
    $('#movTit').textContent = 'Entró: ' + nomCat(c); $('#mConc').value = nomCat(c);
    llenarBolsas($('#mBolsa'), c, true);
  }
}
const gCat = window.guardar;
window.guardar = function (col, id, o) {
  if (col === 'movs' && o.tipo === 'ingreso' && !o.pago && catActual) o = { ...o, cat: catActual };
  return gCat(col, id, o);
};

/* ---------- Caja: pago de nadadores (mensualidad o clase) ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgPick"><div class="dlg"><h3 id="pkTit"></h3><input type="search" id="pkBus" class="ib" placeholder="Buscar nadador…" style="width:100%;margin-bottom:8px">' +
  '<div id="pkLista" style="max-height:42vh;overflow:auto"></div>' +
  '<label class="f" id="pkDiaW" style="margin-top:10px"><span>Día de la clase</span><input type="date" id="pkDia"></label>' +
  '<div class="btns"><button type="button" class="b b0" id="pkCancel">Cancelar</button><button type="button" class="b b1" id="pkOk">Continuar</button></div></div></dialog>');
const dp = $('#dlgPick'); let pk = new Set(), pkQue = 'clase';
$('#pkCancel').onclick = () => dp.close();
$('#pkBus').addEventListener('input', pintarPick); $('#pkDia').addEventListener('input', pintarPick);
function abrirPick(q) {
  pkQue = q; pk = new Set(); $('#pkBus').value = ''; $('#pkDia').value = hoy();
  $('#pkTit').textContent = (q === 'mensualidad' ? 'Mensualidad' : 'Clase del día') + ': ¿quién paga?';
  $('#pkDiaW').style.display = q === 'clase' ? '' : 'none';
  pintarPick(); dp.showModal();
}
function pintarPick() {
  const L = $('#pkLista'), top = L.scrollTop, P = pagos(), bus = $('#pkBus').value.trim().toLowerCase(), f = pkQue === 'clase' ? ($('#pkDia').value || hoy()) : hoy();
  L.innerHTML = '';
  const por = {}; nadsOrden().filter(([, n]) => !bus || n.nombre.toLowerCase().includes(bus)).forEach(([id, n]) => (por[n.grupo || 'Sin grupo'] = por[n.grupo || 'Sin grupo'] || []).push([id, n]));
  for (const g of ordenG(Object.keys(por))) {
    L.append(mk('div', 'ghead', g));
    por[g].forEach(([id, n]) => {
      const on = pk.has(id), r = mk('div', 'nrow'), ck = mk('button', 'chk selm' + (on ? ' on' : ''), on ? '✓' : ''); ck.type = 'button';
      const mid = mk('div', 'mid'); mid.append(mk('div', 't', n.nombre));
      const st = estado(P, id, f);
      const tx = st === 'mes' ? '✓ Mensualidad' : (pkQue === 'clase' && st === 'ent') ? '✓ Ya pagó' : st === 'abono' ? 'Falta ' + fmt(falta(id, f)) : '';
      const tg = () => { on ? pk.delete(id) : pk.add(id); pintarPick(); };
      ck.onclick = tg; mid.onclick = tg; r.append(ck, mid);
      if (tx) r.append(mk('span', 'est ' + (st === 'abono' ? 'no' : 'ok'), tx));
      L.append(r);
    });
  }
  if (!L.children.length) L.append(mk('div', 'mute', 'No hay nadadores.'));
  L.scrollTop = top; const ok = $('#pkOk'); ok.textContent = 'Continuar (' + pk.size + ')'; ok.disabled = !pk.size;
}
$('#pkOk').onclick = () => {
  if (!pk.size) return;
  diaA = pkQue === 'clase' ? ($('#pkDia').value || hoy()) : hoy(); dp.close();
  if (!activasB().length) { abrirBolsas(); $('#bErr').textContent = 'Primero crea una bolsa donde entre el dinero.'; return; }
  abrirPago([...pk], pkQue === 'mensualidad' ? 'mes' : 'entrada');
};

/* ---------- Caja: registrar pagos, cada nadador con su valor y su tipo ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgPago"><form class="dlg" id="formPago"><h3>Registrar pago</h3>' +
  '<div id="pgFilas"></div>' +
  '<label class="f" id="pgMesW" style="margin-top:10px"><span>Mes que paga la mensualidad</span><input type="month" id="pgMes"></label>' +
  '<label class="f" id="pgBolsaW"><span>¿A qué bolsa entra?</span><select id="pgBolsa"></select></label>' +
  '<div id="pgTotal" style="font-weight:700;font-size:1.1rem;margin:10px 0 8px"></div>' +
  '<div class="err" id="pgErr"></div>' +
  '<div class="btns"><button type="button" class="b b0" id="pgCan">Cancelar</button><button class="b b1" id="pgOk">Guardar pago</button></div></form></dialog>');
let pgFilas = [];
const catDe = q => q === 'mes' ? 'mensualidad' : 'clase';
const bolsaMarcada = q => { const m = activasB().find(([, b]) => (b.usos || []).includes(catDe(q))); return m ? m[0] : ''; };
const sugerido = (id, q) => q === 'mes' ? falta(id, hoy()) : (cfg().ent || 0);
const fmtIn = i => { const d = i.value.replace(/\D/g, ''); i.value = d ? '$ ' + Number(d).toLocaleString('es-CO') : ''; };
$('#pgCan').onclick = () => $('#dlgPago').close();

function poner(f) {
  f.tg.textContent = (f.q === 'mes' ? 'Mensualidad' : 'Clase') + ' ⇄';
  f.base = sugerido(f.id, f.q);
  f.bt.textContent = f.base ? (f.q === 'mes' ? 'Mensualidad: ' : 'Clase: ') + fmt(f.base) : 'Sin tarifa: ponla en "Tarifas"';
}
function abrirPago(ids, q) {
  pgFilas = ids.map(id => ({ id, q }));
  $('#pgMes').value = hoy().slice(0, 7); $('#pgErr').textContent = '';
  const sb = $('#pgBolsa'); llenarBolsas(sb, '', false); if (cfg().bolsa && [...sb.options].some(o => o.value === cfg().bolsa)) sb.value = cfg().bolsa;
  const L = $('#pgFilas'); L.innerHTML = '';
  pgFilas.forEach(f => {
    const w = mk('div'); w.style.cssText = 'padding:8px 0;border-top:1px solid var(--line)';
    const h = mk('div', 'rowh'); h.append(mk('b', '', nomN(f.id)));
    f.tg = mk('button', 'pill on'); f.tg.type = 'button'; h.append(f.tg);
    f.bt = mk('div', 'mute sm'); f.bt.style.margin = '4px 0 6px';
    const d = mk('div'); d.style.cssText = 'display:flex;gap:8px;align-items:center';
    f.inp = mk('input', 'ib'); f.inp.setAttribute('inputmode', 'numeric'); f.inp.setAttribute('autocomplete', 'off'); f.inp.placeholder = '¿Cuánto pagó? $ 0';
    f.inp.style.cssText = 'flex:1;min-width:0;font-size:1.2rem;font-weight:650';
    const ok = mk('button', 'pill', 'Completo'); ok.type = 'button'; ok.onclick = () => { if (f.base) { f.inp.value = fmt(f.base); pgUI(); } };
    f.vu = mk('div'); f.vu.style.cssText = 'font-weight:700;margin-top:4px;min-height:1.3em';
    f.tg.onclick = () => { f.q = f.q === 'mes' ? 'entrada' : 'mes'; poner(f); pgUI(); };
    f.inp.addEventListener('input', () => { fmtIn(f.inp); pgUI(); });
    d.append(f.inp, ok); w.append(h, f.bt, d, f.vu); L.append(w); poner(f);
  });
  pgUI(); $('#dlgPago').showModal();
}
function pgUI() {
  let tot = 0;
  pgFilas.forEach(f => {   // lo que entra a la bolsa es el valor base; lo que sobra es devuelta; lo que falta, deuda
    const p = num(f.inp.value), b = f.base;
    f.m = !p ? 0 : (b ? Math.min(p, b) : p); tot += f.m;
    if (!p || !b) { f.vu.textContent = ''; return; }
    if (p < b) { f.vu.textContent = 'Debe ' + fmt(b - p); f.vu.style.color = 'var(--out)'; }
    else if (p > b) { f.vu.textContent = 'Devuelta ' + fmt(p - b); f.vu.style.color = 'var(--in)'; }
    else { f.vu.textContent = 'Completo ✓'; f.vu.style.color = 'var(--in)'; }
  });
  $('#pgMesW').style.display = pgFilas.some(f => f.q === 'mes') ? '' : 'none';
  $('#pgBolsaW').style.display = pgFilas.some(f => !bolsaMarcada(f.q)) ? '' : 'none';
  $('#pgTotal').textContent = 'Total que entra: ' + fmt(tot);
  $('#pgOk').textContent = tot ? 'Guardar pago · ' + fmt(tot) : 'Guardar pago';
}
$('#formPago').addEventListener('submit', e => {
  e.preventDefault();
  pgUI(); const hay = pgFilas.filter(f => f.m > 0);
  if (!hay.length) return $('#pgErr').textContent = 'Escribe cuánto pagó al menos uno.';
  if (hay.some(f => f.q === 'mes') && !$('#pgMes').value) return $('#pgErr').textContent = 'Elige el mes.';
  const ids = [], t0 = Date.now();
  hay.forEach((f, i) => {
    const id = uid(); ids.push(id);
    const base = { tipo: 'ingreso', bolsa: bolsaMarcada(f.q) || $('#pgBolsa').value, fecha: hoy(), pago: f.q, ts: t0 + i, monto: f.m, modo: 'individual', nadadores: [f.id] };
    if (f.q === 'mes') base.mes = $('#pgMes').value; else base.diaClase = diaA;
    base.concepto = (f.q === 'mes' ? 'Mensualidad ' + mesTxt(base.mes) : 'Clase ' + fCorta(diaA)) + ' · ' + nomN(f.id);
    guardar('movs', id, base);
  });
  const vino = hay.filter(f => f.q === 'entrada').map(f => f.id);   // quien paga la clase, vino ese día
  if (vino.length) { const p = { ...presentes(diaA) }; let c = false; vino.forEach(id => { if (!p[id]) { p[id] = true; c = true; } }); if (c) guardar('asis', diaA, { p }); }
  $('#dlgPago').close(); toast('✓ Pago guardado', () => ids.forEach(i => borrar('movs', i)));
});

/* ---------- Caja: entregar plata a la contadora (las bolsas vuelven a 0) ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgEnt"><form class="dlg" id="formEnt"><h3>Entrega a la contadora</h3>' +
  '<p class="mute sm" style="margin-top:0">Marca las bolsas que entregas y cuánto. Sale de cada bolsa y queda en el Historial.</p><div id="enResumen" style="font-weight:600;margin-bottom:8px"></div>' +
  '<div id="enLista"></div><div class="rowh" style="margin:10px 0 12px"><b>Total a entregar</b><b class="money" id="enTotal"></b></div>' +
  '<div class="err" id="enErr"></div>' +
  '<div class="btns"><button type="button" class="b b0" id="enCan">Cancelar</button><button class="b b1">Entregar</button></div></form></dialog>');
const bEnt = mk('button', 'b b0', '📤 Entregar plata a la contadora');
bEnt.style.cssText = 'width:100%;margin-top:10px;padding:13px'; $('#bolsas').after(bEnt);
let enFilas = [];
$('#enCan').onclick = () => $('#dlgEnt').close();
const totalEnt = () => { $('#enTotal').textContent = fmt(enFilas.filter(f => f.on).reduce((s, f) => s + num(f.inp.value), 0)); };
bEnt.onclick = () => {
  const s = saldos(), L = $('#enLista'); L.innerHTML = ''; enFilas = []; $('#enErr').textContent = '';
  const con = ordenB().filter(([id, b]) => !b.archivada && (s[id] || 0) > 0);
  if (!con.length) return toast('No hay plata en las bolsas para entregar');
  const todos = Object.values(S.movs), lt = Math.max(0, ...todos.filter(m => m.entrega).map(m => m.ts || 0));
  const ult = todos.find(m => m.entrega && (m.ts || 0) === lt), entro = {}; let tin = 0, tout = 0;
  todos.filter(m => (m.ts || 0) > lt).forEach(m => {
    if (m.tipo === 'ingreso') { tin += m.monto; entro[m.bolsa] = (entro[m.bolsa] || 0) + m.monto; }
    else if (m.tipo === 'egreso' && !m.entrega) tout += m.monto;
  });
  $('#enResumen').textContent = (ult ? 'Desde la última entrega (' + fCorta(ult.fecha) + ')' : 'Hasta ahora') + ': entró ' + fmt(tin) + (tout ? ' · gastos ' + fmt(tout) : '');
  con.forEach(([id, b]) => {
    const r = mk('div', 'nrow'), ck = mk('button', 'chk selm on', '✓'); ck.type = 'button';
    const mid = mk('div', 'mid'); mid.append(mk('div', 't', b.nombre), mk('div', 'mute sm', 'Hay ' + fmt(s[id]) + (entro[id] ? ' · entró ' + fmt(entro[id]) : '')));
    const inp = mk('input', 'ib'); inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('autocomplete', 'off'); inp.value = fmt(s[id]); inp.style.cssText = 'width:130px;text-align:right';
    const f = { id, on: true, inp };
    ck.onclick = () => { f.on = !f.on; ck.classList.toggle('on', f.on); ck.textContent = f.on ? '✓' : ''; inp.disabled = !f.on; totalEnt(); };
    inp.addEventListener('input', () => { fmtIn(inp); totalEnt(); });
    r.append(ck, mid, inp); L.append(r); enFilas.push(f);
  });
  totalEnt(); $('#dlgEnt').showModal();
};
$('#formEnt').addEventListener('submit', e => {
  e.preventDefault();
  const sel = enFilas.filter(f => f.on), s = saldos();
  if (!sel.length) return $('#enErr').textContent = 'Marca al menos una bolsa.';
  for (const f of sel) {
    const v = num(f.inp.value);
    if (!v) return $('#enErr').textContent = 'Escribe cuánto entregas de "' + nomB(f.id) + '".';
    if (v > (s[f.id] || 0)) return $('#enErr').textContent = 'En "' + nomB(f.id) + '" solo hay ' + fmt(s[f.id] || 0) + '.';
  }
  const ids = [], t0 = Date.now(), fe = hoy();
  sel.forEach((f, i) => { const id = uid(); ids.push(id); guardar('movs', id, { tipo: 'egreso', bolsa: f.id, monto: num(f.inp.value), concepto: 'Entrega a la contadora', fecha: fe, ts: t0 + i, entrega: true }); });
  $('#dlgEnt').close(); toast('✓ Entrega registrada', () => ids.forEach(i => borrar('movs', i)));
});

/* ---------- Administrar bolsas: cada bolsa marca qué dinero recibe ---------- */
bbtn.textContent = 'Editar bolsas';
function renombrarTipo(viejo, nuevo) {
  nuevo = nuevo.trim(); if (!nuevo || nuevo === viejo) return;
  if (todasCats().some(([k]) => k.toLowerCase() === nuevo.toLowerCase() && k !== viejo)) return;
  guardar('config', 'categorias', { lista: catsExtra().map(n => n === viejo ? nuevo : n) });
  for (const [id, b] of Object.entries(S.bolsas)) if ((b.usos || []).includes(viejo)) guardar('bolsas', id, { ...b, usos: b.usos.map(u => u === viejo ? nuevo : u) });
  for (const [id, m] of Object.entries(S.movs)) if (m.cat === viejo) guardar('movs', id, { ...m, cat: nuevo });
}
function quitarTipo(k) {
  guardar('config', 'categorias', { lista: catsExtra().filter(n => n !== k) });
  for (const [id, b] of Object.entries(S.bolsas)) if ((b.usos || []).includes(k)) guardar('bolsas', id, { ...b, usos: b.usos.filter(u => u !== k) });
  pintarBolsasDlg();
}
const abiertas = new Set(); let tiposAbierto = false;
const resumenLink = t => { const x = mk('summary', 'sm', t); x.style.cssText = 'color:var(--pri);font-weight:600;padding:5px 0;cursor:pointer'; return x; };
function pintarBolsasDlg() {
  const L = $('#blList'); L.innerHTML = '';
  for (const [id, b] of ordenB()) {
    const w = mk('div'); w.style.cssText = 'border-bottom:1px solid var(--line);padding-bottom:4px;margin-bottom:8px';
    const r = mk('div', 'bl'); r.style.marginBottom = '0';
    const c = mk('input'); c.type = 'color'; c.value = b.color || '#888888'; c.onchange = () => guardar('bolsas', id, { ...b, color: c.value });
    const n = mk('input'); n.type = 'text'; n.value = b.nombre; n.onchange = () => { if (n.value.trim()) guardar('bolsas', id, { ...b, nombre: n.value.trim() }); };
    r.append(c, n);
    const d = document.createElement('details'); d.open = abiertas.has(id);
    d.addEventListener('toggle', () => { d.open ? abiertas.add(id) : abiertas.delete(id); });
    d.append(resumenLink('Recibe: ' + (b.usos && b.usos.length ? b.usos.map(nomCat).join(' · ') : 'de todo') + (b.archivada ? ' · archivada' : '')));
    const chips = mk('div'); chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px';
    todasCats().forEach(([k, nom]) => {
      const on = (b.usos || []).includes(k), p = mk('button', 'pill' + (on ? ' on' : ''), nom); p.type = 'button';
      p.onclick = () => { const u = new Set(b.usos || []); on ? u.delete(k) : u.add(k); guardar('bolsas', id, { ...b, usos: [...u] }); pintarBolsasDlg(); };
      chips.append(p);
    });
    const acc = mk('div'); acc.style.cssText = 'display:flex;gap:18px;margin-bottom:6px';
    const con = mk('button', 'lnk', 'Contar efectivo'); con.type = 'button'; con.onclick = () => abrirConteo(id);
    const arc = mk('button', 'lnk', b.archivada ? 'Activar' : 'Archivar'); arc.type = 'button';
    arc.onclick = () => {
      const sal = saldos()[id] || 0;
      if (!b.archivada && sal !== 0) { $('#bErr').textContent = '"' + b.nombre + '" todavía tiene ' + fmt(sal) + '. Pásalo a otra bolsa antes de archivarla.'; return; }
      guardar('bolsas', id, { ...b, archivada: !b.archivada }); pintarBolsasDlg();
    };
    acc.append(con, arc); d.append(chips, acc); w.append(r, d); L.append(w);
  }
  const T = document.createElement('details'); T.open = tiposAbierto; T.style.marginBottom = '12px';
  T.addEventListener('toggle', () => { tiposAbierto = T.open; });
  T.append(resumenLink('Tipos de dinero (rifas, profesores, comida…)'));
  catsExtra().forEach(nm => {
    const row = mk('div', 'bl'), i = mk('input'), x = mk('button', 'b b0', '✕'); i.type = 'text'; i.value = nm; x.type = 'button'; x.setAttribute('aria-label', 'Quitar ' + nm);
    i.onchange = () => { renombrarTipo(nm, i.value); pintarBolsasDlg(); };
    x.onclick = () => confirmar('¿Quitar "' + nm + '"?', 'Se quita de las bolsas. Los movimientos que ya hay no cambian.', () => quitarTipo(nm));
    row.append(i, x); T.append(row);
  });
  const ar = mk('div', 'bl'), ai = mk('input'), ab = mk('button', 'b b0', 'Agregar'); ai.type = 'text'; ai.placeholder = 'Nuevo tipo'; ab.type = 'button';
  const add = () => { if (agregarTipo(ai.value)) { tiposAbierto = true; pintarBolsasDlg(); } };
  ab.onclick = add; ai.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  ar.append(ai, ab); T.append(ar); L.append(T);
  $('#nbColor').value = COLORS[Object.keys(S.bolsas).length % COLORS.length];
}
const pistaBolsas = document.querySelector('#dlgBolsas p.mute.sm'); if (pistaBolsas) pistaBolsas.style.display = 'none';

// en cada bolsa de Caja se ve en pequeño qué dinero recibe
const rcaja = renderCaja;
window.renderCaja = function () {
  rcaja(); pintarCuadre();
  const lista = activasB();
  document.querySelectorAll('#bolsas .bolsa').forEach((el, i) => {
    const par = lista[i]; if (!par) return;
    const b = par[1];
    if (b.usos && b.usos.length) {
      const t = mk('div', 'sm mute', b.usos.map(nomCat).join(' · '));
      t.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; el.append(t);
    }
  });
};

/* ---------- Asistencia: solo marcar quién vino y ver quién debe ---------- */
$('#btnModoCobro').style.display = 'none';
$('#v-asis').querySelector('p.mute.sm').textContent = 'Toca el cuadro para marcar quién vino. Los cobros se hacen en Caja.';
const rasis = window.renderAsis;
window.renderAsis = function () {
  rasis();
  document.querySelectorAll('#aLista .est').forEach(e => { e.onclick = null; e.style.cursor = 'default'; if (e.classList.contains('na')) e.textContent = ''; });
};

/* ---------- Contar efectivo de una bolsa (arqueo) ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgCont"><form class="dlg" id="formCont"><h3 id="ctTit"></h3><div class="mute" id="ctApp"></div>' +
  '<label class="f" style="margin-top:10px"><span>¿Cuánto hay realmente?</span><input id="ctReal" class="big" inputmode="numeric" autocomplete="off" placeholder="$ 0"></label>' +
  '<div id="ctRes" style="font-size:1.3rem;font-weight:700;min-height:1.7em"></div>' +
  '<div class="btns"><button type="button" class="b b0" id="ctCan">Cerrar</button><button class="b b1" id="ctOk">Ajustar</button></div></form></dialog>');
let ctId = null, ctDif = 0;
$('#ctCan').onclick = () => $('#dlgCont').close();
$('#ctReal').addEventListener('input', () => { fmtIn($('#ctReal')); ctUI(); });
function abrirConteo(id) {
  ctId = id; $('#ctTit').textContent = 'Contar: ' + nomB(id); $('#ctApp').textContent = 'En la app hay ' + fmt(saldos()[id] || 0);
  $('#ctReal').value = ''; ctUI(); $('#dlgCont').showModal();
}
function ctUI() {
  const v = $('#ctReal').value, R = $('#ctRes'), ok = $('#ctOk');
  if (v === '') { R.textContent = ''; ok.style.display = 'none'; ctDif = 0; return; }
  ctDif = num(v) - (saldos()[ctId] || 0);
  if (!ctDif) { R.textContent = 'Cuadra ✓'; R.style.color = 'var(--in)'; ok.style.display = 'none'; }
  else { R.textContent = (ctDif > 0 ? 'Sobran ' : 'Faltan ') + fmt(Math.abs(ctDif)); R.style.color = ctDif > 0 ? 'var(--in)' : 'var(--out)'; ok.style.display = ''; }
}
$('#formCont').addEventListener('submit', e => {
  e.preventDefault(); if (!ctDif) return $('#dlgCont').close();
  const id = uid(), bolsa = ctId;
  guardar('movs', id, { tipo: ctDif > 0 ? 'ingreso' : 'egreso', bolsa, monto: Math.abs(ctDif), concepto: 'Ajuste por conteo', fecha: hoy(), ts: Date.now(), ajuste: true });
  $('#dlgCont').close(); if ($('#dlgBolsas').open) pintarBolsasDlg();
  toast('✓ Saldo ajustado', () => borrar('movs', id));
});

/* ---------- Historial: borrar con aviso y deshacer; tocar un movimiento para corregirlo ---------- */
const nuevasNeg = (antes, desp) => Object.keys(desp).filter(b => desp[b] < 0 && desp[b] < (antes[b] || 0) && S.bolsas[b] && !S.bolsas[b].archivada);
function borrarMov(id) {
  const m = S.movs[id]; if (!m) return;
  const antes = saldos(); delete S.movs[id]; const desp = saldos(); S.movs[id] = m;
  const neg = nuevasNeg(antes, desp);
  const aviso = neg.length ? ' Ojo: "' + nomB(neg[0]) + '" quedaría en ' + fmt(desp[neg[0]]) + ' porque esa plata ya se movió.' : (m.pago ? ' El nadador volverá a aparecer como pendiente.' : '');
  confirmar('¿Borrar este movimiento?', (m.concepto || 'Movimiento') + ' por ' + fmt(m.monto) + '.' + aviso, () => { borrar('movs', id); toast('Movimiento borrado', () => guardar('movs', id, m)); });
}
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgEd"><form class="dlg" id="formEd"><h3>Corregir movimiento</h3><div class="mute sm" id="edInfo" style="margin-bottom:10px"></div>' +
  '<label class="f"><span>Monto</span><input id="edMonto" class="big" inputmode="numeric" autocomplete="off"></label>' +
  '<label class="f"><span>Descripción</span><input id="edConc" autocomplete="off"></label>' +
  '<label class="f"><span>Fecha</span><input type="date" id="edFecha"></label>' +
  '<div class="err" id="edErr"></div>' +
  '<div class="btns"><button type="button" class="b b0" id="edCan">Cancelar</button><button class="b b1">Guardar</button></div></form></dialog>');
let edId = null;
$('#edCan').onclick = () => $('#dlgEd').close();
$('#edMonto').addEventListener('input', () => fmtIn($('#edMonto')));
function abrirEdit(id) {
  const m = S.movs[id]; if (!m) return; edId = id;
  $('#edInfo').textContent = m.tipo === 'traslado' ? nomB(m.bolsa) + ' → ' + nomB(m.destino) : nomB(m.bolsa) + ' · ' + ({ ingreso: 'Entrada', egreso: 'Salida' }[m.tipo]);
  $('#edMonto').value = fmt(m.monto); $('#edConc').value = m.concepto || ''; $('#edFecha').value = m.fecha;
  $('#edErr').textContent = ''; $('#edErr').dataset.warn = ''; $('#dlgEd').showModal();
}
$('#formEd').addEventListener('submit', e => {
  e.preventDefault();
  const id = edId, m = S.movs[id]; if (!m) return $('#dlgEd').close();
  const monto = num($('#edMonto').value); if (!monto) return $('#edErr').textContent = 'Escribe el monto.';
  const antes = saldos(); S.movs[id] = { ...m, monto }; const desp = saldos(); S.movs[id] = m;
  const neg = nuevasNeg(antes, desp);
  if (neg.length && $('#edErr').dataset.warn !== '1') { $('#edErr').dataset.warn = '1'; return $('#edErr').textContent = 'Ojo: "' + nomB(neg[0]) + '" quedaría en ' + fmt(desp[neg[0]]) + '. Toca Guardar otra vez si igual quieres.'; }
  guardar('movs', id, { ...m, monto, concepto: $('#edConc').value.trim(), fecha: $('#edFecha').value || m.fecha });
  $('#dlgEd').close(); toast('✓ Corregido', () => guardar('movs', id, m));
});
const rhist = renderHist;
window.renderHist = function () {
  rhist();
  const ids = filtrados().slice(0, limite).map(([id]) => id), filas = document.querySelectorAll('#lista .mov');
  filas.forEach((r, i) => {
    const id = ids[i]; if (!id) return;
    r.style.cursor = 'pointer'; r.onclick = () => abrirDet(id);
    const d = r.querySelector('.del'); if (d) d.onclick = ev => { ev.stopPropagation(); borrarMov(id); };
  });
};
$('#lista').closest('.card').after(Object.assign(mk('div', 'mute sm', 'Toca un movimiento para ver el detalle.'), { style: 'margin-top:8px' }));

/* ---------- Caja: cuadre desde la última entrega ---------- */
const cuadreBox = mk('div'); $('#diaSel').closest('.rowh').before(cuadreBox);
function pintarCuadre() {
  cuadreBox.innerHTML = ''; const todos = Object.values(S.movs); if (!todos.length) return;
  const lt = Math.max(0, ...todos.filter(m => m.entrega).map(m => m.ts || 0));
  const ult = lt ? todos.find(m => m.entrega && (m.ts || 0) === lt) : null;
  let base = 0, ent = 0, sal = 0;
  todos.forEach(m => {
    const v = m.tipo === 'ingreso' ? m.monto : m.tipo === 'egreso' ? -m.monto : 0;
    if ((m.ts || 0) <= lt) base += v; else if (m.tipo === 'ingreso') ent += m.monto; else if (m.tipo === 'egreso') sal += m.monto;
  });
  const real = Object.values(saldos()).reduce((a, b) => a + b, 0);
  const h = mk('div', 'rowh'); h.append(mk('h2', '', ult ? 'Desde la última entrega' : 'Cuadre de la caja'), mk('span', 'mute sm', ult ? fCorta(ult.fecha) : ''));
  const c = mk('div', 'card'), t = mk('table', 'bd'); t.style.marginTop = '0';
  const fila = (a, b, col, neg) => { const r = t.insertRow(), x = (r.insertCell().textContent = a, r.insertCell()); x.textContent = b; if (col) x.style.color = col; if (neg) r.style.fontWeight = '700'; };
  fila(ult ? 'Quedó al entregar' : 'Al empezar', fmt(base)); fila('+ Entró', fmt(ent), 'var(--in)'); fila('− Salió', fmt(sal), 'var(--out)'); fila('= Hay ahora', fmt(real), '', true);
  c.append(t); const ok = base + ent - sal === real;
  const v = mk('div', 'sm', ok ? 'Cuadra ✓' : 'No cuadra: revisa el Historial'); v.style.cssText = 'margin-top:8px;font-weight:700;color:var(' + (ok ? '--in' : '--out') + ')'; c.append(v);
  cuadreBox.append(h, c);
}

/* ---------- Historial: tarjeta con el detalle de un movimiento ---------- */
const labelTipo = m => m.tipo === 'ingreso' ? (m.pago === 'mes' ? 'Mensualidad' : m.pago ? 'Clase' : m.ajuste ? 'Ajuste' : 'Entrada')
  : m.tipo === 'egreso' ? (m.entrega ? 'Entrega contadora' : m.ajuste ? 'Ajuste' : 'Salida') : 'Traslado';
const TITULO = { Mensualidad: 'Pago de mensualidad', Clase: 'Pago de clase', Traslado: 'Pasó entre bolsas', 'Entrega contadora': 'Entrega a la contadora' };
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgDet"><div class="dlg"><div class="mute sm" id="dtTipo"></div><div class="money" id="dtMonto" style="font-size:1.8rem;margin:2px 0 10px"></div><div id="dtLista"></div>' +
  '<div class="btns" style="margin-top:14px"><button type="button" class="b b0" id="dtBor" style="margin-right:auto;color:var(--out)">Borrar</button>' +
  '<button type="button" class="b b0" id="dtEd">Corregir</button><button type="button" class="b b1" id="dtOk">Cerrar</button></div></div></dialog>');
let dtId = null;
$('#dtOk').onclick = () => $('#dlgDet').close();
$('#dtBor').onclick = () => { $('#dlgDet').close(); borrarMov(dtId); };
$('#dtEd').onclick = () => { $('#dlgDet').close(); abrirEdit(dtId); };
function abrirDet(id) {
  const m = S.movs[id]; if (!m) return; dtId = id;
  const lt = labelTipo(m); $('#dtTipo').textContent = TITULO[lt] || lt;
  const col = m.tipo === 'ingreso' ? 'var(--in)' : m.tipo === 'egreso' ? 'var(--out)' : 'var(--mv)';
  $('#dtMonto').textContent = (m.tipo === 'ingreso' ? '+' : m.tipo === 'egreso' ? '−' : '') + fmt(m.monto); $('#dtMonto').style.color = col;
  const R = [];
  R.push(m.tipo === 'traslado' ? ['Bolsas', nomB(m.bolsa) + ' → ' + nomB(m.destino)] : ['Bolsa', nomB(m.bolsa)]);
  if (m.nadadores && m.nadadores.length) R.push([m.nadadores.length > 1 ? 'Nadadores' : 'Nadador', m.nadadores.map(nomN).join(', ')]);
  if (m.pago === 'mes') R.push(['Paga', 'Mensualidad de ' + mesTxt(m.mes)]); else if (m.pago) R.push(['Paga', 'Clase del ' + fCorta(m.diaClase || m.fecha)]);
  if (m.modo === 'grupal' && m.nadadores) R.push(['Pago grupal', m.nadadores.length + ' nadadores · ' + fmt(m.monto / m.nadadores.length) + ' c/u']);
  if (m.cat) R.push(['Tipo de dinero', nomCat(m.cat)]);
  if (m.concepto && !m.pago) R.push(['Descripción', m.concepto]);
  R.push(['Fecha', cap1(fLarga(m.fecha))]);
  if (m.ts) R.push(['Registrado', new Date(m.ts).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })]);
  const L = $('#dtLista'); L.innerHTML = '';
  R.forEach(([k, v]) => { const r = mk('div'); r.style.cssText = 'display:grid;grid-template-columns:105px 1fr;gap:8px;padding:7px 0;border-top:1px solid var(--line)'; r.append(mk('span', 'mute sm', k), mk('span', '', v)); L.append(r); });
  $('#dlgDet').showModal();
}

/* ---------- Historial: descargar Excel con los filtros elegidos ---------- */
const cargarExcelJS = () => window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s);
});
function datosExcel() {
  return filtrados().slice().reverse().map(([, m]) => ({
    m, fecha: new Date(m.fecha + 'T12:00'), tipo: labelTipo(m), concepto: m.concepto || '',
    bolsa: m.tipo === 'traslado' ? nomB(m.bolsa) + ' → ' + nomB(m.destino) : nomB(m.bolsa),
    ent: m.tipo === 'ingreso' ? m.monto : null, sal: m.tipo === 'egreso' ? m.monto : null, mov: m.tipo === 'traslado' ? m.monto : null
  }));
}
function resumenExcel(L) {
  const r = {}, g = id => r[id] = r[id] || { ent: 0, sal: 0, entr: 0, pas: 0 }, sd = saldos();
  L.forEach(({ m }) => {
    if (m.tipo === 'ingreso') g(m.bolsa).ent += m.monto;
    else if (m.tipo === 'egreso') { if (m.entrega) g(m.bolsa).entr += m.monto; else g(m.bolsa).sal += m.monto; }
    else { g(m.bolsa).pas -= m.monto; g(m.destino).pas += m.monto; }
  });
  return ordenB().filter(([id, b]) => !b.archivada || r[id]).map(([id, b]) => { const x = r[id] || { ent: 0, sal: 0, entr: 0, pas: 0 }; return [b.nombre, x.ent, x.sal, x.entr, x.pas, sd[id] || 0]; });
}
async function construirXlsx(EJ, L, res, filtros) {
  const MON = '"$"#,##0;[Red]-"$"#,##0', wb = new EJ.Workbook(); wb.creator = 'Caja del Club'; wb.created = new Date();
  const cab = row => row.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF177BB5' } }; c.alignment = { vertical: 'middle', horizontal: 'center' }; });
  const tot = row => row.eachCell({ includeEmpty: true }, c => { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2F2FB' } }; c.border = { top: { style: 'thin' } }; });
  const ws = wb.addWorksheet('Movimientos', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [{ header: 'Fecha', width: 13 }, { header: 'Tipo', width: 18 }, { header: 'Bolsa', width: 26 }, { header: 'Concepto', width: 52 }, { header: 'Entró', width: 15 }, { header: 'Salió', width: 15 }, { header: 'Pasó entre bolsas', width: 19 }];
  cab(ws.getRow(1)); ws.getRow(1).height = 22;
  let se = 0, ss = 0;
  L.forEach(x => {
    const r = ws.addRow([x.fecha, x.tipo, x.bolsa, x.concepto, x.ent, x.sal, x.mov]);
    r.getCell(1).numFmt = 'dd/mm/yyyy'; r.getCell(1).alignment = { horizontal: 'center' }; [5, 6, 7].forEach(i => r.getCell(i).numFmt = MON);
    se += x.ent || 0; ss += x.sal || 0;
  });
  const n = L.length + 1;
  const t = ws.addRow(['', '', '', 'TOTAL', { formula: 'SUM(E2:E' + n + ')', result: se }, { formula: 'SUM(F2:F' + n + ')', result: ss }, null]);
  [5, 6].forEach(i => t.getCell(i).numFmt = MON); tot(t);
  ws.autoFilter = { from: 'A1', to: 'G' + n };
  const w2 = wb.addWorksheet('Resumen por bolsa', { views: [{ state: 'frozen', ySplit: 1 }] });
  w2.columns = [{ header: 'Bolsa', width: 26 }, { header: 'Entró', width: 16 }, { header: 'Salió', width: 16 }, { header: 'Entregado a la contadora', width: 24 }, { header: 'Pasó entre bolsas (±)', width: 22 }, { header: 'Saldo actual', width: 16 }];
  cab(w2.getRow(1)); w2.getRow(1).height = 22;
  res.forEach(a => { const r = w2.addRow(a); for (let i = 2; i <= 6; i++) r.getCell(i).numFmt = MON; });
  const m2 = res.length + 1, sum = i => res.reduce((s, a) => s + a[i], 0);
  const t2 = w2.addRow(['TOTAL', ...[1, 2, 3, 4, 5].map((i) => ({ formula: 'SUM(' + 'BCDEF'[i - 1] + '2:' + 'BCDEF'[i - 1] + m2 + ')', result: sum(i) }))]);
  for (let i = 2; i <= 6; i++) t2.getCell(i).numFmt = MON; tot(t2);
  w2.addRow([]); w2.addRow(['Filtros usados:']).font = { bold: true };
  filtros.forEach(([k, v]) => w2.addRow([k, v]));
  w2.addRow(['Generado', new Date().toLocaleString('es-CO')]);
  return wb.xlsx.writeBuffer();
}
function bajar(blob, nombre) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function descargarExcel() {
  const btn = $('#btnCsv'), L = datosExcel();
  if (!L.length) return toast('No hay movimientos con esos filtros');
  const sel = i => { const o = $(i).selectedOptions[0]; return o ? o.textContent : ''; };
  const filtros = [['Bolsa', sel('#fBolsa')], ['Tipo', sel('#fTipo')], ['Desde', $('#fDesde').value ? fCorta($('#fDesde').value) : '—'], ['Hasta', $('#fHasta').value ? fCorta($('#fHasta').value) : '—'], ['Texto', $('#fTxt').value || '—']];
  btn.textContent = 'Preparando…'; const nombre = 'Caja_del_Club_' + hoy();
  try {
    await cargarExcelJS();
    const buf = await construirXlsx(window.ExcelJS, L, resumenExcel(L), filtros);
    bajar(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombre + '.xlsx');
    toast('✓ Excel descargado');
  } catch (e) {   // sin internet para cargar la librería: baja un CSV que Excel también abre
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', fd = d => d.toLocaleDateString('es-CO');
    const rows = [['Fecha', 'Tipo', 'Bolsa', 'Concepto', 'Entró', 'Salió', 'Pasó entre bolsas'], ...L.map(x => [fd(x.fecha), x.tipo, x.bolsa, x.concepto, x.ent, x.sal, x.mov])];
    bajar(new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), nombre + '.csv');
    toast('No se pudo crear el Excel; se descargó en formato CSV (también abre en Excel)');
  }
  btn.textContent = 'Descargar Excel';
}
$('#btnCsv').textContent = 'Descargar Excel'; $('#btnCsv').onclick = descargarExcel;

pdBox.style.display = 'none';   // los pagos del día ya se ven en Caja e Historial

/* ---------- Ficha del nadador: solo los últimos pagos; el resto, en Historial ---------- */
let filtroNad = false;
const irA0 = irA;
window.irA = function (t) { if (filtroNad && t !== 'hist') { filtroNad = false; $('#fTxt').value = ''; $('#fTipo').value = ''; $('#fDesde').value = ''; $('#fHasta').value = ''; } return irA0(t); };
const abNad = abrirNad;
window.abrirNad = function (id) {
  abNad(id);
  const f = id && $('#nadPagos .f'); if (!f) return;
  [...f.querySelectorAll('.sm')].filter(x => x.style.paddingTop === '3px').slice(5).forEach(x => x.remove());
  const b = mk('button', 'lnk', 'Ver todos los pagos'); b.type = 'button';
  b.onclick = () => { $('#dlgNad').close(); filtroNad = true; filtroBolsa = ''; $('#fTipo').value = 'pagos'; $('#fDesde').value = ''; $('#fHasta').value = ''; $('#fTxt').value = S.nads[id].nombre; irA('hist'); };
  f.append(b);
};

/* ---------- Caja: ver qué se movió en el día elegido ---------- */
const bDia = mk('button', 'lnk', 'Ver los movimientos de este día'); bDia.type = 'button';
bDia.onclick = () => { const f = $('#diaSel').value || hoy(); filtroNad = true; filtroBolsa = ''; $('#fTipo').value = ''; $('#fTxt').value = ''; $('#fDesde').value = f; $('#fHasta').value = f; irA('hist'); };
$('#dTabla').after(bDia);

renderCaja(); if (tab === 'asis') renderAsis();