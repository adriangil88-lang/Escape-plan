// Oráculo independiente nº28: CARTAS Y FICHAS (reglamento 2022 pág. 19 «Usar…», pág. 23 tabla de notoriedad, pág. 24 «Descripción de losetas y cartas»).
// Parte A: tabla de las 33 cartas de Contacto transcrita A MANO de las imágenes de las cartas (coste, estrella, icono de paso, tipo de policía), fixers y equipo (págs. 24), y la tarifa de los 6 espacios de Activos (5,4,3,2,1,0 según la imagen de la pág. 19).
// Parte B: en partidas IA vs IA se envuelve X.applyExec; antes/después de CADA contacto, fixer, activo, equipo o miembro de banda se comparan dinero, cubos de notoriedad, heridas, discos, policías, avisos de evitar, posición y PM contra lo que dice el libro.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const C = K.C; const D = K.D; const X = require('../src/exec'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
// ---------- A. datos de las cartas (imágenes) ----------
// id: [coste, estrella(+1 notoriedad al usar), paso (T viaje / A evitar / B ambos), tipo de policía implicado]
const CARD = {
  bribeC: [2, 0, 'A', 'C'], bribeF: [2, 0, 'A', 'F'], bribeS: [2, 0, 'A', 'S'], sewer: [2, 0, 'T'], informer: [3, 0, 'T'], medevac: [0, 0, 'T'], medic: [2, 0, 'A'], jetski: [0, 0, 'T'],
  chopper: [3, 0, 'T'], fixer: [4, 0, 'T'], generalstore: [2, 0, 'T'], gang: [3, 0, 'B'], spy1: [2, 0, 'T'], snitchF: [1, 1, 'A', 'F'], snitchC: [1, 1, 'A', 'C'], snitchS: [1, 1, 'A', 'S'],
  spy2: [3, 1, 'T'], spy3: [3, 1, 'T'], rallyS: [1, 1, 'A', 'S'], rallyF: [1, 1, 'A', 'F'], rallyC: [1, 1, 'A', 'C'], stunt: [1, 1, 'A'], fighter: [2, 1, 'A', 'CS'], gang2: [2, 1, 'B'],
  chopper2: [2, 1, 'T'], boxer: [2, 1, 'A', 'FS'], fastcar: [3, 1, 'A'], ninja: [2, 1, 'A', 'FC'], fixer3: [3, 1, 'T'], sewer1: [1, 1, 'T'] };
const COPIES = { bribeC: 1, bribeF: 1, bribeS: 1, sewer: 1, informer: 3, medevac: 1, medic: 2, jetski: 1, chopper: 1, fixer: 1, generalstore: 1, gang: 1, spy1: 1, snitchF: 1, snitchC: 1, snitchS: 1, spy2: 1, spy3: 1, rallyS: 1, rallyF: 1, rallyC: 1, stunt: 1, fighter: 1, gang2: 1, chopper2: 1, boxer: 1, fastcar: 1, ninja: 1, fixer3: 1, sewer1: 1 };
const FIXER_COST = { firstaid: 1, telephone: 2, disguise: 2, helicopter: 1, idcard: 4, energydrink: 2, motorcycle: 2, safe: 3 };
const EQUIP = { vest: [2, 'F'], hat: [2, 'C'], helmet: [2, 'S'], gasmask: [3, 'SC'] };
{ const cnt = {}; for (const c of D.CONTACTS) cnt[c.id] = (cnt[c.id] || 0) + 1; Cv('cartas-datos');
  let tot = 0; for (const id of Object.keys(CARD)) { tot += COPIES[id]; const spec = CARD[id]; const c = D.CONTACTS.find(x => x.id === id); if (!c) { V('DATOS: falta la carta ' + id); continue; }
    if (c.cost !== spec[0]) V('DATOS: coste de ' + id, `${c.cost} vs ${spec[0]}`); if (!!c.star !== !!spec[1]) V('DATOS: estrella de ' + id, `${c.star} vs ${spec[1]}`); if (c.step !== spec[2]) V('DATOS: icono de paso de ' + id, `${c.step} vs ${spec[2]}`);
    const ty = (c.move || c.rm || (c.avoid && c.avoid.join('')) || ''); if (spec[3] !== undefined && [...ty].sort().join('') !== [...spec[3]].sort().join('')) V('DATOS: tipo de policía de ' + id, `${ty} vs ${spec[3]}`);
    if ((cnt[id] || 0) !== COPIES[id]) V('DATOS: nº de copias de ' + id, `${cnt[id]} vs ${COPIES[id]}`); }
  if (D.CONTACTS.length !== tot || tot !== 33) V('DATOS: 33 cartas de Contacto en total', `${D.CONTACTS.length} vs ${tot}`);
  for (const f of D.FIXERS) if (FIXER_COST[f.id] !== f.cost) V('DATOS: coste de fixer ' + f.id, `${f.cost} vs ${FIXER_COST[f.id]}`); if (D.FIXERS.length !== 8) V('DATOS: 8 losetas de Fixer');
  for (const id of Object.keys(EQUIP)) { const q = D.EQUIP[id]; if (!q || q.cost !== EQUIP[id][0] || [...q.avoid].sort().join('') !== [...EQUIP[id][1]].sort().join('')) V('DATOS: equipo ' + id, JSON.stringify(q)); }
  for (let i = 0; i < 6; i++) if (E.assetPrice({}, i) !== 5 - i) V('DATOS: tarifa del espacio de Activos nº' + (i + 1), `${E.assetPrice({}, i)} vs ${5 - i}`);
  if (D.ASSETS.length !== 7) V('DATOS: 7 losetas de Activo'); }
// ---------- B. efectos ----------
// INTERPRETACIÓN documentada (RULESAUDIT, 'verificado contra imágenes'): el helipuerto de la habilidad de Banda lleva el icono del Chopper (sin PM); el texto de la pág. 19 dice «spend 1 MP». Se acepta el criterio del motor y se cuenta como cobertura.
const HELIGANG = 0;
const cells = C.CELLS; const adjc = (a, b) => { const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); return (Math.abs(dx - 202) < 6 && Math.abs(dy - 117.5) < 8) || (dx < 6 && Math.abs(dy - 235) < 8); };
function cdist(S, a, b) { if (a === b) return 0; const seen = { [a]: 0 }; const q = [a]; while (q.length) { const c = q.shift(); for (const d of cells) { if (!S.city[d.id] || seen[d.id] !== undefined || !adjc(cells[c], d)) continue; seen[d.id] = seen[c] + 1; if (d.id === b) return seen[b]; q.push(d.id); } } return 99; }
const straight2 = (a, b) => { const A = cells[a], B = cells[b]; const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2; return cells.some(m => Math.abs(m.x - mx) < 8 && Math.abs(m.y - my) < 8 && adjc(m, A) && adjc(m, B)); };
// notoriedad: simulación independiente de ganar/perder un punto con los 4 cubos (pág. 8): ganar = un cubo de abajo a Rojo, si no hay abajo un cubo Azul vuelve abajo; perder al revés
function simNoto(cb, ops) { let b = cb.bottom, r = cb.red, u = cb.blue; for (const o of ops) { if (o > 0) { if (b > 0) { b--; r++; } else if (u > 0) { u--; b++; } } else { if (b > 0) { b--; u++; } else if (r > 0) { r--; b++; } } } return { bottom: b, red: r, blue: u }; }
const snap = (S, P) => { const T = S.turn; return { money: P.money, cb: Object.assign({}, P.cb), wounds: Object.assign({}, P.wounds), discs: P.discs, supply: S.discSupply, gangs: P.gangs, gm: P.gangMarkers, fa: !!P.firstAid, cuffs: P.cuffs,
  contacts: P.contacts.map(c => c && { t: c.t, id: c.id, used: !!c.used }), items: P.items.map(i => i && { t: i.t, id: i.id, used: !!i.used }), unl: P.unlocked.map(u => ({ id: u.id, used: !!u.used })), off: JSON.parse(JSON.stringify(S.officers)),
  av: T && T.av ? T.av.list.map(e => `${e.cell}:${e.t}`) : null, pos: T && T.pos, mp: T && T.mp, noMove: T && !!T.noMove, jet: T && !!T.jetski, q: S.q.length, gangAt: Object.assign({}, S.gangAt), ctl: Object.assign({}, S.gangCtl), cityCell: T && T.pos != null ? K.cellOfKey(T.pos) : null, cubes: P.cubes, supplyDisp: S.contactDisplay.length }; };
const cntT = (off, t) => Object.values(off).reduce((n, a) => n + (a || []).filter(x => x === t).length, 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function moveCheck(S, A, B, type, tag) { // un policía del tipo indicado cambia de loseta; el resto igual
  for (const t of ['F', 'C', 'S']) if (cntT(A.off, t) !== cntT(B.off, t)) V(tag + ': el nº total de policías no cambia', t);
  const diffs = []; for (const k of new Set([...Object.keys(A.off), ...Object.keys(B.off)])) { const a = (A.off[k] || []).slice().sort().join(''), b = (B.off[k] || []).slice().sort().join(''); if (a !== b) diffs.push(k); }
  if (diffs.length !== 2) { V(tag + ': se mueve exactamente un policía entre 2 losetas', JSON.stringify(diffs)); return; }
  const [x, y] = diffs; const lost = (A.off[x] || []).length > (B.off[x] || []).length ? x : y, got = lost === x ? y : x;
  const before = (A.off[lost] || []).filter(t => t === type).length, after = (B.off[lost] || []).filter(t => t === type).length;
  if (before - after !== 1) V(tag + ': el policía movido es del tipo indicado ' + type, `${lost}→${got}`);
  if ((A.off[got] || []).includes(type)) V(tag + ': destino sin policía de ese tipo', `${got}`); if (got === String(S.hospitalCell)) V(tag + ': nunca policías en el Hospital'); }
const hosp = S => K.cellOfKey(S.hospitalKey);
function check(S, P, act, A, B) {
  const T = S.turn; const sup = A.supply; const power = P.power, mr = P.mission && P.mission.revealed; const pure = !power && !mr; const tag0 = act.a;
  const dMoney = B.money - A.money; const dn = (ops, tag) => { const e = simNoto(A.cb, ops); if (e.bottom !== B.cb.bottom || e.red !== B.cb.red || e.blue !== B.cb.blue) V('NOTORIEDAD: ' + tag, `${JSON.stringify(A.cb)} ${JSON.stringify(ops)} → ${JSON.stringify(B.cb)} esperado ${JSON.stringify(e)}`); };
  const heal = (tag) => { if (A.wounds.red > 0) { if (B.wounds.red !== A.wounds.red - 1 || B.wounds.green !== A.wounds.green + 1) V('CURAR: un cubo de heridas Rojo → Verde (' + tag + ')', `${JSON.stringify(A.wounds)}→${JSON.stringify(B.wounds)}`); } else if (!same(A.wounds, B.wounds)) V('CURAR: sin heridas rojas no cambia nada (' + tag + ')'); };
  const disc = tag => { if (!(sup > 0)) V('DISCO: opción ofrecida sin discos en la reserva (' + tag + ')'); else if (B.supply !== sup - 1 || B.discs !== A.discs + 1) V('DISCO: toma 1 disco de Acción Extra de la reserva (' + tag + ')', `${sup}→${B.supply} ${A.discs}→${B.discs}`); };
  const income = tag => { const inc = A.cubes; return inc; };
  const flipAll = (self) => { B.contacts.forEach((c, i) => { if (c && c.t === 'contact' && c.used && !(self && i === act.slot)) V('VOLTEAR: «Spy 2/Energy Drink» devuelve todos los Contactos boca arriba', c.id); }); B.items.forEach(i => { if (i && i.t === 'equip' && i.used) V('VOLTEAR: devuelve todo el Equipo boca arriba', i.id); }); };
  const avSingle = (types, tag) => { const a = A.av.slice(), b = B.av.slice(); if (b.length !== a.length - 1) { V('EVITAR: un policía menos en la lista (' + tag + ')', `${a.length}→${b.length}`); return; } const gone = a.filter(x => { const i = b.indexOf(x); if (i >= 0) { b.splice(i, 1); return false; } return true; }); const t = gone[0] && gone[0].split(':')[1]; if (types !== 'any' && t !== '*' && !types.includes(t)) V('EVITAR: solo policías de los tipos indicados (' + tag + ')', `${t} ∉ ${types}`); if (act.t !== undefined && gone[0] !== `${act.cell}:${act.t}`) V('EVITAR: se evita el policía elegido', `${gone[0]} vs ${act.cell}:${act.t}`); };
  const avTile = (types, tag) => { const cell = String(act.cell); const rest = A.av.filter(x => !(x.split(':')[0] === cell && !x.endsWith(':$') && (types === 'any' || x.endsWith(':*') || types.includes(x.split(':')[1])))); if (!same(rest.slice().sort(), B.av.slice().sort())) V('EVITAR (loseta): se evitan TODOS los policías de los tipos indicados de esa loseta (' + tag + ')', `${A.av}→${B.av}`); if (A.av.length === B.av.length) V('EVITAR (loseta): no hay efecto (' + tag + ')'); };
  const sewer = () => { const from = K.cellOfKey(A.pos), to = K.cellOfKey(B.pos); const d = cdist(S, from, to); if (d !== 2 || !straight2(from, to)) V('ALCANTARILLA: destino a 2 losetas en línea recta', `d=${d}`); const nf = K.nodeOf(S, A.pos), nt = K.nodeOf(S, B.pos); const cost = nf.ltype !== nt.ltype ? 1 : 0; if (A.mp - B.mp !== cost) V('ALCANTARILLA: 1 PM solo si cambia el tipo de terreno', `${nf.ltype}→${nt.ltype} PM ${A.mp}→${B.mp}`); };
  const heli = (mp, tag) => { const from = K.cellOfKey(A.pos), to = K.cellOfKey(B.pos); const d = cdist(S, from, to); if (!(d === 1 || d === 2)) V('HELICÓPTERO: destino a 1 o 2 losetas (' + tag + ')', `d=${d}`); if (A.mp - B.mp !== mp) V('HELICÓPTERO: coste en PM (' + tag + ')', `${A.mp - B.mp} vs ${mp}`); if (!K.HELIPAD.includes(Number(S.city[from].tile)) && !P.power && !mr) V('HELICÓPTERO: solo desde una loseta con Helipuerto (' + tag + ')', S.city[from].tile); };
  if (!A.av === !!T.av && T.av) {}
  // invariante: nunca policías en el Hospital
  { const hc = hosp(S); if ((B.off[hc] || []).length) V('POLICÍA: nunca en la loseta del Hospital', JSON.stringify(B.off[hc])); }
  if (act.a === 'contact') { const c = A.contacts[act.slot]; const spec = CARD[c.id]; Cv('contacto:' + c.id); if (!spec) { V('CONTACTO desconocido', c.id); return; } if (c.used) V('CONTACTO: solo se usa boca arriba', c.id);
    if (!act.free && !act.keep && pure) { const cost = spec[0] > 0 ? spec[0] : 0; const exp = -cost + (c.id === 'generalstore' ? income() : 0); if (dMoney !== exp) V('CONTACTO: pagar el coste de la carta' + (c.id === 'generalstore' ? ' y recibir ingresos' : ''), `${c.id} Δ${dMoney} esperado ${exp}`); }
    if (!act.keep && !B.contacts[act.slot].used) V('CONTACTO: la carta se gira boca abajo tras usarla', c.id);
    const ops = []; if (spec[1]) ops.push(1); if (c.id === 'informer') ops.push(-1); if ((c.id === 'gang' || c.id === 'gang2') && act.ab === 'noto') ops.push(-1); if (!(mr && P.mission.card === 'B2')) dn(ops, c.id);
    const id = c.id; if (['fixer', 'fixer3'].includes(id)) disc(id); if (id === 'medic') heal(id); if (id === 'spy2') flipAll(true); if (id === 'spy3' && !S.q.slice(0, S.q.length - A.q).some(s => s.s === 'unlockN' && s.a.n === 1) && S.q.length === A.q) V('SPY 3: desbloquea 1 Activo');
    if (['spy1'].includes(id) && !S.q.some(s => s.s === 'takeContact')) V('SPY 1: toma 1 Contacto');
    if (id === 'medevac') { if (B.pos !== S.hospitalKey || !B.noMove) V('MEDEVAC: va directo al Hospital y no puede moverse más este turno', B.pos); }
    if (id === 'jetski' && !B.jet) V('JET SKI: puede cruzar una masa de agua este turno');
    if (id === 'chopper' || id === 'chopper2') heli(0, id); if (id === 'sewer' || id === 'sewer1') sewer();
    if (/^(bribe|rally)/.test(id)) moveCheck(S, A, B, spec[3], id); if (/^snitch/.test(id)) { for (const t of ['F', 'C', 'S']) { const d = cntT(A.off, t) - cntT(B.off, t); if (d !== (t === spec[3] ? 1 : 0)) V('SNITCH: retira 1 policía del tipo indicado de la partida', `${t} ${d}`); } }
    if (id === 'stunt') avSingle('any', id); if (['fighter', 'boxer', 'ninja'].includes(id)) avTile(spec[3], id); if (id === 'fastcar') avTile('any', id);
    if (id === 'gang' || id === 'gang2') { if (B.gangs !== A.gangs) V('CARTA BANDA: no gasta un miembro de banda (usa su habilidad)'); gabil(); } return; }
  function gabil() { if (act.ab === 'noto') {} else if (act.ab === 'heli') heli(HELIGANG, 'banda'); else if (act.ab === 'avoid') avTile('any', 'banda'); else V('BANDA: habilidad desconocida', act.ab); }
  function gang() { if (B.gangs !== A.gangs - 1) V('BANDA: se devuelve 1 miembro de banda', `${A.gangs}→${B.gangs}`); const n = (A.gangAt[act.at] || 0) + 1; if ((B.gangAt[act.at] || 0) !== n) V('BANDA: el miembro va al espacio de Banda');
    if (n >= 2 && (B.ctl[act.at] !== undefined || B.gm !== A.gm + 1)) V('BANDA: con los 2 miembros devueltos se recupera el marcador de Control', `${B.gm} ${JSON.stringify(B.ctl)}`);
    if (act.ab === 'noto') dn([-1], 'banda: perder 1 notoriedad'); else gabil(); }
  if (act.a === 'gang') { Cv('banda'); gang(); if (B.money !== A.money) V('BANDA: no cuesta dinero'); return; }
  if (act.a === 'equip') { const it = A.items[act.slot]; Cv('equipo:' + it.id); const e = EQUIP[it.id]; if (it.used) V('EQUIPO: solo se usa boca arriba', it.id); if (B.money !== A.money && pure) V('EQUIPO: usarlo no cuesta (ya se pagó al comprarlo)', it.id); if (!B.items[act.slot].used) V('EQUIPO: se gira tras usarlo'); avSingle(e[1], it.id); return; }
  if (act.a === 'fixer') { const it = A.items[act.slot]; Cv('fixer:' + it.id); if (it.used) V('FIXER: una sola vez', it.id); if (!B.items[act.slot].used) V('FIXER: queda usado (no se voltea)', it.id); let exp = 0; if (it.id === 'safe') exp = income(); if (pure && dMoney !== exp) V('FIXER: usar un fixer no cuesta; Safe da ingresos', `${it.id} Δ${dMoney}`);
    switch (it.id) { case 'firstaid': heal('firstaid'); dn([], 'sin cambio'); break; case 'disguise': dn([-1], 'Disfraz: pierde 1'); break; case 'idcard': disc('idcard'); break; case 'energydrink': flipAll(false); break; case 'helicopter': heli(1, 'fixer'); break; case 'telephone': if (!S.q.some(s => s.s === 'takeContact')) V('TELÉFONO: toma 1 Contacto'); break; case 'motorcycle': gang0(); break; } return; function gang0() { if (B.gangs !== A.gangs) V('MOTO: no hace falta (ni gasta) un miembro de banda'); if (act.ab === 'noto') dn([-1], 'moto: perder 1'); else if (act.ab === 'heli') heli(HELIGANG, 'moto'); else if (act.ab === 'avoid') avTile('any', 'moto'); } }
  if (act.a === 'firstaid') { Cv('primeros-auxilios'); if (A.fa) V('PRIMEROS AUXILIOS: una vez hasta descansar'); if (!B.fa) V('PRIMEROS AUXILIOS: se gira la loseta'); heal('primeros auxilios'); if (pure && dMoney !== 0) V('PRIMEROS AUXILIOS: gratis'); return; }
  if (act.a === 'asset') { const u = A.unl[act.idx]; Cv('activo:' + u.id); if (u.used) V('ACTIVO: una vez por partida', u.id); if (!B.unl[act.idx].used) V('ACTIVO: se gira tras usarlo'); if (pure && dMoney !== -(5 - act.idx)) V('ACTIVO: paga el valor bajo la loseta (5,4,3,2,1,0)', `idx ${act.idx} Δ${dMoney}`);
    switch (u.id) { case 'extra': disc('extra'); break; case 'heal': heal('activo'); break; case 'avoid': avTile('any', 'activo'); break; case 'moveF': moveCheck(S, A, B, 'F', 'activo'); break; case 'moveC': moveCheck(S, A, B, 'C', 'activo'); break; case 'moveS': moveCheck(S, A, B, 'S', 'activo'); break; } return; }
}
const orig = X.applyExec;
X.applyExec = function (S, P, act) { const track = ['contact', 'fixer', 'asset', 'equip', 'gang', 'firstaid'].includes(act.a); let A = null; if (track) { try { A = snap(S, P); } catch (e) { A = null; } } const qBefore = S.q.length; const r = orig.apply(this, arguments);
  if (A && !P.bot) { try { const B = snap(S, P); check(S, P, act, A, B); } catch (e) { V('EXCEPCIÓN en el oráculo', e.message + ' ' + (e.stack.split('\n')[1] || '')); } } return r; };
// ---------- C. volteo dirigido (Spy 2 / Energy Drink / Descansar): se giran Equipo y Contactos, NO los Fixers ni los Activos ----------
{ const S = E.SETUP.setup({ players: [{ name: 'a' }, { name: 'b' }], seed: 5, upgrade: {} }); E.advance(S); const P = S.players[0]; Cv('volteo-dirigido');
  P.contacts = [{ t: 'contact', id: 'informer', used: true }, { t: 'contact', id: 'stunt', used: true }, { t: 'asset', id: 'avoid' }, null, null]; P.items = [{ t: 'equip', id: 'vest', used: true }, { t: 'equip', id: 'hat', used: true }, { t: 'fixer', id: 'safe', used: true }, null, null]; P.unlocked = [{ id: 'extra', used: true }];
  X.flipBack(P); if (P.contacts[0].used || P.contacts[1].used) V('VOLTEAR: los Contactos vuelven boca arriba'); if (P.items[0].used || P.items[1].used) V('VOLTEAR: el Equipo vuelve boca arriba'); if (!P.items[2].used) V('VOLTEAR: los Fixers son de un solo uso y NO se voltean'); if (!P.unlocked[0].used) V('VOLTEAR: los Activos usados no se voltean');
  P.contacts[0].used = true; P.items[0].used = true; P.firstAid = true; S.turn = null; }
// ---------- D. Desbloquear Activos (pág. 19): el elegido va al espacio libre MÁS CARO; los restantes se desplazan a la derecha sin huecos; el 6.º desbloqueado (último) se retira ----------
{ const S = E.SETUP.setup({ players: [{ name: 'a' }, { name: 'b' }], seed: 6, upgrade: {} }); E.advance(S); const P = S.players[0]; Cv('desbloqueo');
  const locked = () => E.lockedAssets(P).length; if (locked() !== 6) V('ACTIVOS: empiezan 6 bloqueados (3 en Objetos y 3 en Contactos)', String(locked())); if (P.unlocked.length !== 1 || P.unlocked[0].id !== 'extra') V('ACTIVOS: «Extra Action» empieza desbloqueada en el espacio de $5k', JSON.stringify(P.unlocked));
  const ids = E.lockedAssets(P).slice(); const price = i => 5 - i; let prev = 1;
  for (let k = 0; k < 6; k++) { const id = ids[k]; const before = locked(); const res = E.unlockAsset(S, P, id);
    if (k < 5) { if (!res || P.unlocked.length !== prev + 1 || P.unlocked[prev].id !== id) V('ACTIVOS: va al espacio libre más caro (' + (k + 1) + 'º desbloqueo)', JSON.stringify(P.unlocked.map(u => u.id))); if (E.assetPrice(P, prev) !== price(prev)) V('ACTIVOS: precio del espacio'); prev++; }
    else if (res || P.unlocked.length !== 6) V('ACTIVOS: el último desbloqueado se retira del juego (solo 6 espacios)', JSON.stringify(P.unlocked.length));
    if (locked() !== before - 1) V('ACTIVOS: al desbloquear uno se libera su espacio', `${before}→${locked()}`); }
  // compactación: tras liberar un espacio, los demás Activos de esa fila se desplazan a la derecha
  const S2 = E.SETUP.setup({ players: [{ name: 'a' }, { name: 'b' }], seed: 7, upgrade: {} }); E.advance(S2); const Q = S2.players[0]; const row = Q.items; const idx = row.map((x, i) => x && x.t === 'asset' ? i : -1).filter(i => i >= 0);
  if (idx.length) { const first = row[idx[0]].id; const nAssets = idx.length; E.unlockAsset(S2, Q, first); const after = Q.items.map((x, i) => x && x.t === 'asset' ? i : -1).filter(i => i >= 0); const should = after.length === nAssets - 1 && after.every((v, i) => i === 0 || v > after[i - 1]) && (after.length === 0 || after[after.length - 1] === Math.max(...idx));
    if (!should) V('ACTIVOS: los demás Activos se desplazan a la derecha para llenar el hueco', `${idx} → ${after}`); } }
let games = 0, steps = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 3 === 0 ? { missions: true, powers: true } : null;
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919, upgrade: up || {} });
  // da recursos para que las cartas se usen a menudo (no altera reglas: solo dinero/discos/cartas iniciales)
  const pol = new AI.Policy(W, { tau: 0.9, eps: 0.12, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let n = 0;
  try { E.advance(S); while (!S.over && n < 30000) { const a = pol.decide(S); E.act(S, a); n++; } } catch (e) { V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n; games++;
}
console.log('partidas', games, 'pasos', steps); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
