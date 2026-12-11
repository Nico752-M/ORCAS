/* Caja manda: pagos de nadadores en Caja, bolsas con "qué recibe", Asistencia solo de lectura.
   Se carga DESPUÉS de extras.js. */

/* ---------- categorías de dinero y bolsas ---------- */
const CAT_FIJAS = [['mensualidad', 'Mensualidades'], ['clase', 'Clases del día']];
const catsExtra = () => (S.config.categorias || {}).lista || [];
const todasCats = () => [...CAT_FIJAS, ...catsExtra().map(n => [n, n])];
const acepta = (b, c) => !(b.usos && b.usos.length) || b.usos.includes(c);   // sin marcar = recibe de todo
const bolsasPara = c => { if (!c) return activasB(); const l = activasB().filter(([, b]) => acepta(b, c)); return l.length ? l : activasB(); };
function llenarBolsas(sel, c, conSaldo) {
  const cur = sel.value, s = saldos(); sel.innerHTML = '';
  bolsasPara(c).forEach(([id, b]) => sel.add(new Option(b.nombre + (conSaldo ? '  (' + fmt(s[id] || 0) + ')' : ''), id)));
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
}

// Administrar bolsas: cada una marca qué dinero recibe
function pintarBolsasDlg() {
  const L = $('#blList'); L.innerHTML = ''; const s = saldos();
  for (const [id, b] of ordenB()) {
    const w = mk('div'); w.style.cssText = 'border-bottom:1px solid var(--line);padding-bottom:8px;margin-bottom:10px';
    const r = mk('div', 'bl');
    const c = mk('input'); c.type = 'color'; c.value = b.color || '#888888'; c.onchange = () => guardar('bolsas', id, { ...b, color: c.value });
    const n = mk('input'); n.type = 'text'; n.value = b.nombre; n.onchange = () => { if (n.value.trim()) guardar('bolsas', id, { ...b, nombre: n.value.trim() }); };
    const a = mk('button', 'b b0', b.archivada ? 'Activar' : 'Archivar');
    a.onclick = () => {
      if (!b.archivada && (s[id] || 0) !== 0) { $('#bErr').textContent = '"' + b.nombre + '" todavía tiene ' + fmt(s[id]) + '. Muévelo a otra bolsa antes de archivarla.'; return; }
      guardar('bolsas', id, { ...b, archivada: !b.archivada }); pintarBolsasDlg();
    };
    r.append(c, n, a);
    const chips = mk('div'); chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0';
    todasCats().forEach(([k, nom]) => {
      const on = (b.usos || []).includes(k), p = mk('button', 'pill' + (on ? ' on' : ''), nom); p.type = 'button';
      p.onclick = () => { const u = new Set(b.usos || []); on ? u.delete(k) : u.add(k); guardar('bolsas', id, { ...b, usos: [...u] }); pintarBolsasDlg(); };
      chips.append(p);
    });
    w.append(r, mk('div', 'sm mute', 'Aquí entra el dinero de:'), chips, mk('div', 'sm mute', (b.usos && b.usos.length) ? '' : 'Sin marcar: recibe de todo.'));
    L.append(w);
  }
  L.append(mk('div', 'sm mute', 'Tipos de dinero que entra (rifas, profesores, comida…):'));
  const cr = mk('div', 'bl'), ci = mk('input'), cb = mk('button', 'b b0', 'Agregar'); ci.type = 'text'; ci.placeholder = 'Nuevo tipo';
  cb.onclick = () => { const v = ci.value.trim(); if (!v || todasCats().some(([k]) => k.toLowerCase() === v.toLowerCase())) return; guardar('config', 'categorias', { lista: [...catsExtra(), v] }); pintarBolsasDlg(); };
  cr.append(ci, cb); L.append(cr);
  $('#nbColor').value = COLORS[Object.keys(S.bolsas).length % COLORS.length];
}

/* ---------- Caja: botones ---------- */
const acts = $('.acts'); acts.style.gridTemplateColumns = '1fr 1fr';
const bPay = mk('button', 'act a-pay'); bPay.innerHTML = '<b>🏊</b>Pago de nadador'; acts.prepend(bPay);
const bb = $('#btnBolsas'), bt = $('#btnTarifas'), wB = mk('div'); wB.style.cssText = 'display:flex;gap:16px';
bb.replaceWith(wB); wB.append(bt, bb);                           // "Tarifas" ahora vive junto a las bolsas

// Entró plata: "¿Qué es?" elige la bolsa que corresponde
$('#mBolsa').closest('label').insertAdjacentHTML('beforebegin', '<label class="f" id="mCatWrap"><span>¿Qué es?</span><select id="mCat"></select></label>');
const aplicaCat = () => { if ($('#mCatWrap').style.display !== 'none') llenarBolsas($('#mBolsa'), $('#mCat').value, true); };
document.querySelectorAll('[data-new]').forEach(b => {
  const h = b.onclick;
  b.onclick = e => {
    h.call(b, e); $('#mCatWrap').style.display = b.dataset.new === 'ingreso' ? '' : 'none';
    const c = $('#mCat'); c.innerHTML = ''; c.add(new Option('Otro', '')); catsExtra().forEach(n => c.add(new Option(n, n))); aplicaCat();
  };
});
$('#mCat').onchange = aplicaCat;
const g1 = window.guardar;
window.guardar = function (col, id, o) {
  if (col === 'movs' && o.tipo === 'ingreso' && !o.pago && $('#mCatWrap').style.display !== 'none' && $('#mCat').value) o = { ...o, cat: $('#mCat').value, concepto: o.concepto || $('#mCat').value };
  return g1(col, id, o);
};

/* ---------- Caja: pago de nadador ---------- */
document.body.insertAdjacentHTML('beforeend', '<dialog id="dlgPick"><div class="dlg"><h3>Pago de nadador</h3><input type="search" id="pkBus" class="ib" placeholder="Buscar nadador…" style="width:100%;margin-bottom:8px"><div id="pkLista" style="max-height:40vh;overflow:auto"></div><label class="f" style="margin-top:10px"><span>Día de la clase (si paga clase)</span><input type="date" id="pkDia"></label><div class="btns"><button type="button" class="b b0" id="pkCancel">Cancelar</button><button type="button" class="b b1" id="pkOk">Continuar</button></div></div></dialog>');
const dp = $('#dlgPick'); let pk = new Set();
$('#pkCancel').onclick = () => dp.close();
bPay.onclick = () => { pk = new Set(); $('#pkBus').value = ''; $('#pkDia').value = hoy(); pintarPick(); dp.showModal(); };
$('#pkBus').addEventListener('input', pintarPick);
function pintarPick() {
  const L = $('#pkLista'), top = L.scrollTop, P = pagos(), bus = $('#pkBus').value.trim().toLowerCase(); L.innerHTML = '';
  const por = {}; nadsOrden().filter(([, n]) => !bus || n.nombre.toLowerCase().includes(bus)).forEach(([id, n]) => (por[n.grupo || 'Sin grupo'] = por[n.grupo || 'Sin grupo'] || []).push([id, n]));
  for (const g of ordenG(Object.keys(por))) {
    L.append(mk('div', 'ghead', g));
    por[g].forEach(([id, n]) => {
      const on = pk.has(id), r = mk('div', 'nrow'), ck = mk('button', 'chk selm' + (on ? ' on' : ''), on ? '✓' : ''); ck.type = 'button';
      const mid = mk('div', 'mid'); mid.append(mk('div', 't', n.nombre));
      const st = estado(P, id, hoy()), tx = st === 'mes' ? '✓ Mensualidad' : st === 'ent' ? '✓ Pagó hoy' : st === 'abono' ? 'Falta ' + fmt(falta(id, hoy())) : '';
      const tg = () => { on ? pk.delete(id) : pk.add(id); pintarPick(); };
      ck.onclick = tg; mid.onclick = tg; r.append(ck, mid); if (tx) r.append(mk('span', 'est ' + (st === 'abono' ? 'no' : 'ok'), tx)); L.append(r);
    });
  }
  L.scrollTop = top; const ok = $('#pkOk'); ok.textContent = 'Continuar (' + pk.size + ')'; ok.disabled = !pk.size;
}
$('#pkOk').onclick = () => { if (!pk.size) return; diaA = $('#pkDia').value || hoy(); dp.close(); abrirCobro([...pk]); };
// en el cobro, la bolsa depende de lo que paga
const c1 = window.cobroUI;
window.cobroUI = function (ct) { c1(ct); if ($('#cBolsa').options.length) llenarBolsas($('#cBolsa'), cQue === 'mes' ? 'mensualidad' : 'clase', false); };

/* ---------- Caja: quién pagó ese día ---------- */
function pagosDia() {
  const f = $('#diaSel').value || hoy(), P = pagos(); pdBox.innerHTML = '';
  const L = Object.entries(S.movs).filter(([, m]) => m.pago && m.fecha === f).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
  const h = mk('div', 'rowh'); h.append(mk('b', '', 'Pagos de nadadores este día'), mk('span', 'money', fmt(L.reduce((s, [, m]) => s + m.monto, 0)))); pdBox.append(h);
  if (!L.length) return pdBox.append(mk('div', 'mute sm', 'Nadie pagó este día.'));
  L.forEach(([id, m]) => {
    let ab = ''; if (m.pago === 'mes') for (const n of m.nadadores) { const c = Object.values(P.ciclos[n] || {}).find(c => c.movs.includes(id)); if (c && !c.ok) ab = ' · abono, falta ' + fmt(Math.round(c.fee - c.pagado)); }
    const x = mk('div', 'sm', m.nadadores.map(nomN).join(', ') + ' — ' + (m.pago === 'mes' ? 'Mensualidad ' : 'Clase ') + fmt(m.monto) + ab); x.style.padding = '5px 0'; pdBox.append(x);
  });
}
$('#dTabla').closest('.card').after(pdBox); pdBox.style.marginTop = '12px';
const rc = renderCaja; window.renderCaja = function () { rc(); pagosDia(); };
$('#diaSel').addEventListener('input', pagosDia);

/* ---------- Asistencia: solo marcar y ver quién debe ---------- */
$('#btnModoCobro').style.display = 'none';
$('#v-asis').querySelector('p.mute.sm').textContent = 'Toca el cuadro para marcar quién vino. Los pagos se registran en Caja, con el botón "Pago de nadador".';
const rs = window.renderAsis;
window.renderAsis = function () { rs(); document.querySelectorAll('#aLista .est').forEach(e => { e.onclick = null; e.style.cursor = 'default'; if (e.classList.contains('na')) e.textContent = ''; }); };
renderCaja(); if (tab === 'asis') renderAsis();