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

function poner(f) { f.tg.textContent = (f.q === 'mes' ? 'Mensualidad' : 'Clase') + ' ⇄'; const v = sugerido(f.id, f.q); f.inp.value = v ? fmt(v) : ''; }
function abrirPago(ids, q) {
  pgFilas = ids.map(id => ({ id, q }));
  $('#pgMes').value = hoy().slice(0, 7); $('#pgErr').textContent = '';
  const sb = $('#pgBolsa'); llenarBolsas(sb, '', false); if (cfg().bolsa && [...sb.options].some(o => o.value === cfg().bolsa)) sb.value = cfg().bolsa;
  const L = $('#pgFilas'); L.innerHTML = '';
  pgFilas.forEach(f => {
    const w = mk('div'); w.style.cssText = 'padding:8px 0;border-top:1px solid var(--line)';
    const h = mk('div', 'rowh'); h.append(mk('b', '', nomN(f.id)));
    f.tg = mk('button', 'pill on'); f.tg.type = 'button'; h.append(f.tg);
    f.inp = mk('input', 'ib'); f.inp.setAttribute('inputmode', 'numeric'); f.inp.setAttribute('autocomplete', 'off'); f.inp.placeholder = '$ 0';
    f.inp.style.cssText = 'width:100%;margin-top:6px;font-size:1.2rem;font-weight:650';
    f.tg.onclick = () => { f.q = f.q === 'mes' ? 'entrada' : 'mes'; poner(f); pgUI(); };
    f.inp.addEventListener('input', () => { fmtIn(f.inp); pgUI(); });
    const d = mk('div'); d.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:6px';
    f.rec = mk('input', 'ib'); f.rec.setAttribute('inputmode', 'numeric'); f.rec.setAttribute('autocomplete', 'off'); f.rec.placeholder = 'Pagó con… (opcional)'; f.rec.style.cssText = 'flex:1;min-width:0';
    f.vu = mk('div'); f.vu.style.cssText = 'font-weight:700;white-space:nowrap';
    f.rec.addEventListener('input', () => { fmtIn(f.rec); pgUI(); }); d.append(f.rec, f.vu);
    w.append(h, f.inp, d); L.append(w); poner(f);
  });
  pgUI(); $('#dlgPago').showModal();
}
function pgUI() {
  const tot = pgFilas.reduce((s, f) => s + num(f.inp.value), 0);
  $('#pgMesW').style.display = pgFilas.some(f => f.q === 'mes') ? '' : 'none';
  $('#pgBolsaW').style.display = pgFilas.some(f => !bolsaMarcada(f.q)) ? '' : 'none';   // solo si alguna bolsa no está asignada
  $('#pgTotal').textContent = 'Total: ' + fmt(tot);
  pgFilas.forEach(f => {   // devuelta de cada nadador
    const v = num(f.inp.value), r = num(f.rec.value);
    if (!r || !v) { f.vu.textContent = ''; return; }
    if (r >= v) { f.vu.textContent = r === v ? 'Justo ✓' : 'Devuelta ' + fmt(r - v); f.vu.style.color = 'var(--in)'; }
    else { f.vu.textContent = 'Falta ' + fmt(v - r); f.vu.style.color = 'var(--out)'; }
  });
  $('#pgOk').textContent = tot ? 'Guardar pago · ' + fmt(tot) : 'Guardar pago';
}
$('#formPago').addEventListener('submit', e => {
  e.preventDefault();
  const hay = pgFilas.filter(f => num(f.inp.value) > 0);
  if (!hay.length) return $('#pgErr').textContent = 'Escribe cuánto pagó al menos uno.';
  if (hay.some(f => f.q === 'mes') && !$('#pgMes').value) return $('#pgErr').textContent = 'Elige el mes.';
  const ids = [], t0 = Date.now();
  hay.forEach((f, i) => {
    const id = uid(); ids.push(id);
    const base = { tipo: 'ingreso', bolsa: bolsaMarcada(f.q) || $('#pgBolsa').value, fecha: hoy(), pago: f.q, ts: t0 + i, monto: num(f.inp.value), modo: 'individual', nadadores: [f.id] };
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
function pintarBolsasDlg() {
  const L = $('#blList'); L.innerHTML = ''; const s = saldos();
  for (const [id, b] of ordenB()) {
    const w = mk('div'); w.style.cssText = 'border-bottom:1px solid var(--line);padding-bottom:6px;margin-bottom:12px';
    const r = mk('div', 'bl');
    const c = mk('input'); c.type = 'color'; c.value = b.color || '#888888'; c.onchange = () => guardar('bolsas', id, { ...b, color: c.value });
    const n = mk('input'); n.type = 'text'; n.value = b.nombre; n.onchange = () => { if (n.value.trim()) guardar('bolsas', id, { ...b, nombre: n.value.trim() }); };
    const a = mk('button', 'b b0', b.archivada ? 'Activar' : 'Archivar');
    a.onclick = () => {
      if (!b.archivada && (s[id] || 0) !== 0) { $('#bErr').textContent = '"' + b.nombre + '" todavía tiene ' + fmt(s[id]) + '. Pásalo a otra bolsa antes de archivarla.'; return; }
      guardar('bolsas', id, { ...b, archivada: !b.archivada }); pintarBolsasDlg();
    };
    r.append(c, n, a);
    const chips = mk('div'); chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 4px';
    todasCats().forEach(([k, nom]) => {
      const on = (b.usos || []).includes(k), p = mk('button', 'pill' + (on ? ' on' : ''), nom); p.type = 'button';
      p.onclick = () => { const u = new Set(b.usos || []); on ? u.delete(k) : u.add(k); guardar('bolsas', id, { ...b, usos: [...u] }); pintarBolsasDlg(); };
      chips.append(p);
    });
    w.append(r, mk('div', 'sm mute', 'Aquí entra el dinero de:'), chips);
    if (!(b.usos && b.usos.length)) w.append(mk('div', 'sm mute', 'Sin marcar: recibe de todo.'));
    L.append(w);
  }
  const T = mk('div'); T.style.marginBottom = '12px'; T.append(mk('div', 'sm mute', 'Tipos de dinero que entra (rifas, profesores, comida…):'));
  catsExtra().forEach(nm => {
    const row = mk('div', 'bl'), i = mk('input'), x = mk('button', 'b b0', '✕'); i.type = 'text'; i.value = nm; x.type = 'button'; x.setAttribute('aria-label', 'Quitar ' + nm);
    i.onchange = () => { renombrarTipo(nm, i.value); pintarBolsasDlg(); };
    x.onclick = () => confirmar('¿Quitar "' + nm + '"?', 'Se quita de las bolsas. Los movimientos que ya hay no cambian.', () => quitarTipo(nm));
    row.append(i, x); T.append(row);
  });
  const ar = mk('div', 'bl'), ai = mk('input'), ab = mk('button', 'b b0', 'Agregar'); ai.type = 'text'; ai.placeholder = 'Nuevo tipo'; ab.type = 'button';
  const add = () => { if (agregarTipo(ai.value)) pintarBolsasDlg(); };
  ab.onclick = add; ai.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  ar.append(ai, ab); T.append(ar); L.append(T);
  $('#nbColor').value = COLORS[Object.keys(S.bolsas).length % COLORS.length];
}

// en cada bolsa de Caja se ve en pequeño qué dinero recibe
const rcaja = renderCaja;
window.renderCaja = function () {
  rcaja();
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

pdBox.style.display = 'none';   // los pagos del día ya se ven en Caja e Historial

/* ---------- Ficha del nadador: solo los últimos pagos; el resto, en Historial ---------- */
let filtroNad = false;
const irA0 = irA;
window.irA = function (t) { if (filtroNad && t !== 'hist') { filtroNad = false; $('#fTxt').value = ''; $('#fTipo').value = ''; } return irA0(t); };
const abNad = abrirNad;
window.abrirNad = function (id) {
  abNad(id);
  const f = id && $('#nadPagos .f'); if (!f) return;
  [...f.querySelectorAll('.sm')].filter(x => x.style.paddingTop === '3px').slice(5).forEach(x => x.remove());
  const b = mk('button', 'lnk', 'Ver todos los pagos'); b.type = 'button';
  b.onclick = () => { $('#dlgNad').close(); filtroNad = true; filtroBolsa = ''; $('#fTipo').value = 'pagos'; $('#fDesde').value = ''; $('#fHasta').value = ''; $('#fTxt').value = S.nads[id].nombre; irA('hist'); };
  f.append(b);
};

renderCaja(); if (tab === 'asis') renderAsis();