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
  diaA = pkQue === 'clase' ? ($('#pkDia').value || hoy()) : hoy(); dp.close(); abrirCobro([...pk]);
  if ($('#dlgCobro').open) { cQue = pkQue === 'mensualidad' ? 'mes' : 'entrada'; setSeg('cQue', cQue); cobroUI(true); }
};
$('#cQue').closest('.f').style.display = 'none';   // ya se eligió qué paga

// en el cobro, la plata cae sola en la bolsa que la recibe
const cui = window.cobroUI;
window.cobroUI = function (ch) {
  cui(ch); if (!ch) return;
  const c = cQue === 'mes' ? 'mensualidad' : 'clase';
  llenarBolsas($('#cBolsa'), c, false);
  const m = activasB().find(([, b]) => (b.usos || []).includes(c));
  if (m) $('#cBolsa').value = m[0];
  $('#cMas').open = !m && $('#cBolsa').options.length > 1;   // solo pregunta la bolsa si ninguna la recibe
};

/* ---------- Caja: tocar una bolsa para editarla ---------- */
document.body.insertAdjacentHTML('beforeend',
  '<dialog id="dlgBolsa"><form class="dlg" id="formBolsa"><h3>Bolsa</h3>' +
  '<label class="f"><span>Nombre</span><input id="eNom" autocomplete="off"></label>' +
  '<label class="f"><span>Color</span><input type="color" id="eCol" style="height:44px;padding:2px"></label>' +
  '<div class="f"><span>Aquí entra el dinero de:</span><div id="eChips" style="display:flex;flex-wrap:wrap;gap:6px"></div>' +
  '<div class="sm mute" id="eHint" style="margin-top:4px"></div>' +
  '<div class="bl" style="margin-top:8px"><input type="text" id="eNew" placeholder="Tipo nuevo (rifas, comida…)"><button type="button" class="b b0" id="eAdd">Agregar</button></div></div>' +
  '<button type="button" class="lnk" id="eHist">Ver movimientos de esta bolsa</button>' +
  '<div class="err" id="eErr"></div>' +
  '<div class="btns"><button type="button" class="b b0" id="eArch" style="margin-right:auto">Archivar</button>' +
  '<button type="button" class="b b0" id="eCan">Cancelar</button><button class="b b1">Guardar</button></div></form></dialog>');
let eId = null, eUsos = new Set();
function pintarChips() {
  const c = $('#eChips'); c.innerHTML = '';
  todasCats().forEach(([k, n]) => {
    const on = eUsos.has(k), p = mk('button', 'pill' + (on ? ' on' : ''), n); p.type = 'button';
    p.onclick = () => { on ? eUsos.delete(k) : eUsos.add(k); pintarChips(); }; c.append(p);
  });
  $('#eHint').textContent = eUsos.size ? '' : 'Sin marcar: recibe de todo.';
}
function abrirBolsa(id) {
  const b = S.bolsas[id]; if (!b) return;
  eId = id; eUsos = new Set(b.usos || []); $('#eNom').value = b.nombre; $('#eCol').value = b.color || '#888888';
  $('#eNew').value = ''; $('#eErr').textContent = ''; pintarChips(); $('#dlgBolsa').showModal();
}
const eAgregar = () => { const k = agregarTipo($('#eNew').value); if (k) { eUsos.add(k); $('#eNew').value = ''; pintarChips(); } };
$('#eAdd').onclick = eAgregar;
$('#eNew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); eAgregar(); } });
$('#eCan').onclick = () => $('#dlgBolsa').close();
$('#formBolsa').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#eNom').value.trim(); if (!n) return $('#eErr').textContent = 'Escribe un nombre.';
  guardar('bolsas', eId, { ...S.bolsas[eId], nombre: n, color: $('#eCol').value, usos: [...eUsos] });
  $('#dlgBolsa').close();
});
$('#eArch').onclick = () => {
  const s = saldos()[eId] || 0;
  if (s !== 0) return $('#eErr').textContent = 'Todavía tiene ' + fmt(s) + '. Pásalo a otra bolsa antes de archivarla.';
  guardar('bolsas', eId, { ...S.bolsas[eId], archivada: true }); $('#dlgBolsa').close();
};
$('#eHist').onclick = () => { filtroBolsa = eId; $('#fBolsa').value = eId; $('#dlgBolsa').close(); irA('hist'); };

const rcaja = renderCaja;
window.renderCaja = function () {
  rcaja();
  const lista = activasB();
  document.querySelectorAll('#bolsas .bolsa').forEach((el, i) => {
    const par = lista[i]; if (!par) return;
    const [id, b] = par; el.onclick = () => abrirBolsa(id);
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

renderCaja(); if (tab === 'asis') renderAsis();