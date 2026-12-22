// Oráculo independiente nº23: ACTIVOS (pág. 19), DESCANSAR (pág. 9) y POLICÍAS MOVIDOS (pág. 18). Texto transcrito:
// «You have a total of 7 Asset tiles on your Player board. Your Extra Action Asset tile starts the game unlocked on the left side of your Player board (on the $5k Asset space).
//  3 of your Asset tiles start the game occupying three of your Item spaces, and the other 3 occupy three of your Contact card spaces. These 6 Asset tiles are locked when the game begins.»
// «When you unlock an Asset tile, choose any locked Asset tile and move it to the most expensive empty Unlocked Asset space. If you unlock an Asset tile, move all remaining Asset tiles to the right
//  to fill any gaps. When you unlock your final Asset tile, remove it from the game, as you only have space for 6 unlocked Asset tiles on your Player board; you may not replace an existing one.»
// «Use an Unlocked Asset tile: once unlocked, each of these tiles can be used once per game. 1. Pay the value indicated below the tile. 2. Gain the benefit. 3. Flip the tile.» Espacios impresos en el tablero: $5k,$4k,$3k,$2k,$1k,$0.
// Descansar (pág. 9): 1. Gira tu ficha de descanso a la luna (no si ya está en la luna). 2. Gira boca arriba los Contactos y el Equipo usados y la ficha de Primeros Auxilios. 3. Desbloquea UN Activo bloqueado
//  (si no hay espacio libre se descarta a la caja). «You can only Rest once per Day (at most 3 times during the entire game). You can still use Executive Actions.» Los Fixers son de un solo uso: no se giran.
// Pág. 18: «No more than one Police Officer of each type can be on the same tile.» «The Police Officer chosen can be moved from any tile to any other tile, regardless of distance.» «No Police Officers can ever be on the Hospital tile.»
// Pág. 24: Activos: evitar todos los policías de una loseta; mover un policía Federal/Condado/SWAT a otra loseta sin ese tipo; llave maestra; curar 1 herida (cubo rojo → verde); tomar un disco de Acción Extra.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const J = x => JSON.stringify(x);
const PRICE = [5, 4, 3, 2, 1, 0];                       // espacios de Activos desbloqueados, de izquierda a derecha (impresos en el tablero)
const priceOf = (P, i) => PRICE[i] > 0 && P.power === 'dasilva' ? PRICE[i] + 1 : PRICE[i]; // Da Silva: todo cuesta $1k más (salvo lo gratuito)
const ASSET_IDS = ['extra', 'moveF', 'moveC', 'moveS', 'avoid', 'masterkey', 'heal'];
const HOSP = Number(K.START.hospital);
// ---------- utilidades de filas (propias, no del motor) ----------
const isAsset = s => !!s && s.t === 'asset';
const freeIdx = (P, row) => { const lim = row === 'items' ? 5 : 5 - P.cuffs; const r = []; for (let i = 0; i < lim; i++) { const s = P[row][i]; if (!s || isAsset(s)) r.push(i); } return r; };
const lockedList = P => { const r = []; for (const row of ['items', 'contacts']) P[row].forEach((s, i) => { if (isAsset(s)) r.push({ row, i, id: s.id }); }); return r; };
const gone = {};          // tiles fuera de juego por jugador, contadas por el oráculo
const snapRows = P => ({ items: J(P.items), contacts: J(P.contacts), unl: J(P.unlocked), locked: lockedList(P), cuffs: P.cuffs });
// ---------- comprobación de UN desbloqueo ----------
function checkUnlock(P, pre, id, tag) {
  const t = lockedList(P); const ent = pre.locked.find(x => x.id === id);
  if (!ent) { V('DESBLOQUEO: sólo se desbloquea un Activo que está bloqueado', `${id} no estaba`); return; }
  if (t.some(x => x.id === id)) V('DESBLOQUEO: el Activo elegido sale de las filas', id);
  if (t.length !== pre.locked.length - 1) V('DESBLOQUEO: los demás Activos se conservan', `${pre.locked.length}->${t.length}`);
  const before = JSON.parse(pre.unl);
  if (before.length < 6) { C('desbloqueo-' + tag + '-cabe');
    if (P.unlocked.length !== before.length + 1 || P.unlocked[before.length].id !== id || P.unlocked[before.length].used) V('DESBLOQUEO: va al espacio libre más caro, boca arriba', J(P.unlocked));
    for (let k = 0; k < before.length; k++) if (J(P.unlocked[k]) !== J(before[k])) V('DESBLOQUEO: los ya desbloqueados no se mueven', k); }
  else { C('desbloqueo-' + tag + '-lleno'); gone[P.id] = (gone[P.id] || 0) + 1;
    if (J(P.unlocked) !== pre.unl) V('DESBLOQUEO: con los 6 espacios ocupados el Activo se retira del juego y no sustituye a ninguno', J(P.unlocked)); }
  // la otra fila no cambia; en la fila del Activo, los restantes quedan en los espacios libres más a la derecha en el mismo orden
  const other = ent.row === 'items' ? 'contacts' : 'items'; if (J(P[other]) !== pre[other]) V('DESBLOQUEO: la otra fila no cambia', ent.row);
  const rowPre = JSON.parse(pre[ent.row]); const freePre = (() => { const lim = ent.row === 'items' ? 5 : 5 - pre.cuffs; const r = []; for (let i = 0; i < lim; i++) if (!rowPre[i] || isAsset(rowPre[i])) r.push(i); return r; })();
  const rest = rowPre.filter((s, i) => isAsset(s) && !(i === ent.i)).map(s => s.id); const want = freePre.slice(freePre.length - rest.length);
  const gotIdx = []; P[ent.row].forEach((s, i) => { if (isAsset(s)) gotIdx.push(i); });
  if (J(gotIdx) !== J(want) || J(gotIdx.map(i => P[ent.row][i].id)) !== J(rest)) V('DESBLOQUEO: los Activos restantes se desplazan a la derecha para llenar los huecos', `${J(gotIdx.map(i => P[ent.row][i].id))}@${J(gotIdx)} vs ${J(rest)}@${J(want)}`);
  rowPre.forEach((s, i) => { if (s && !isAsset(s) && J(P[ent.row][i]) !== J(s)) V('DESBLOQUEO: Contactos, Equipo, Fixers y Esposas no se mueven', i); });
}
let ctxTag = 'otro';
const _ua = E.unlockAsset; E.unlockAsset = function (S, P, id) { const pre = snapRows(P); const r = _ua.call(this, S, P, id); C('unlockAsset'); checkUnlock(P, pre, id, ctxTag); const ok = r === (pre.unl && JSON.parse(pre.unl).length < 6); if (!ok) V('DESBLOQUEO: valor devuelto = «cabe en un espacio»', String(r)); return r; };
// Elegir Activo a desbloquear: opciones = ids distintos de los bloqueados
const _ca = E.DEC.choose_asset.options; E.DEC.choose_asset.options = function (S, p) { const P = S.players[p.player]; const got = _ca.call(this, S, p).map(o => o.id).sort(); const exp = [...new Set(lockedList(P).map(x => x.id))].sort(); C('elegir-activo'); if (J(got) !== J(exp)) V('ELEGIR ACTIVO: cualquier Activo bloqueado (y sólo ésos)', `${got} vs ${exp}`); if (exp.length < 2) V('ELEGIR ACTIVO: con 1 solo candidato no hay decisión', exp.length); return _ca.call(this, S, p); };
// ---------- DESCANSAR ----------
const rests = {};
const _ta = E.DEC.turn.apply; E.DEC.turn.apply = function (S, act, p) {
  if (act.a !== 'rest') return _ta.call(this, S, act, p);
  const P = S.players[p.player]; const pre = { snap: snapRows(P), money: P.money, noto: J(P.cb), wounds: J(P.wounds), pos: J(P.pos), fa: P.firstAid, moon: P.restMoon, c: P.contacts.map(c => c && c.t === 'contact' ? !!c.used : null), e: P.items.map(i => i && i.t === 'equip' ? !!i.used : null), f: P.items.map(i => i && i.t === 'fixer' ? !!i.used : null), q0: S.q.length };
  if (pre.moon) V('DESCANSAR: no se puede con la ficha en la luna', '');
  rests[P.id] = (rests[P.id] || 0) + 1; C('descanso'); if (rests[P.id] > 3) V('DESCANSAR: como máximo 3 veces en toda la partida (1 por día)', rests[P.id]);
  _ta.call(this, S, act, p);
  if (!P.restMoon) V('DESCANSAR 1: la ficha pasa a la luna', ''); if (P.firstAid) V('DESCANSAR 2: se gira la ficha de Primeros Auxilios', '');
  P.contacts.forEach((c, i) => { if (c && c.t === 'contact' && c.used) V('DESCANSAR 2: los Contactos usados vuelven a estar disponibles', i); });
  P.items.forEach((it, i) => { if (it && it.t === 'equip' && it.used) V('DESCANSAR 2: el Equipo usado vuelve a estar disponible', i); if (it && it.t === 'fixer' && pre.f[i] !== null && !!it.used !== pre.f[i] && P.power !== 'ladyt') V('DESCANSAR 2: los Fixers (un solo uso) no se giran', i); });
  if (P.money !== pre.money || J(P.cb) !== pre.noto || J(P.wounds) !== pre.wounds || J(P.pos) !== pre.pos) V('DESCANSAR: no cuesta dinero, ni cambia notoriedad, heridas o posición', '');
  const lk = pre.snap.locked.length; const unNow = P.unlocked.length;
  const dist = new Set(pre.snap.locked.map(x => x.id)).size;
  if (lk === 0) { C('descanso-sin-activos'); if (J(P.unlocked) !== pre.snap.unl) V('DESCANSAR 3: sin Activos bloqueados no desbloquea nada', ''); }
  else if (dist === 1) { C('descanso-activo-unico'); const q = S.q.slice(0, 2).find(x => x.s === 'unlockN'); if (!q || q.a.n !== 1 || q.a.pid !== P.id) V('DESCANSAR 3: el desbloqueo único es un paso anunciado (1)', J(S.q.slice(0, 2))); if (lockedList(P).length !== lk) V('DESCANSAR 3: el desbloqueo ocurre después del aviso', `${lk}->${lockedList(P).length}`); }
  else { C('descanso-elegir'); const q = S.q.slice(0, 2).find(x => x.s === 'unlockN'); if (!q || q.a.n !== 1 || q.a.pid !== P.id) V('DESCANSAR 3: con varios Activos distintos el jugador elige (1)', J(S.q.slice(0, 2))); if (lockedList(P).length !== lk) V('DESCANSAR 3: la elección es posterior (no desbloquea solo)', ''); }
};
const _cu = E.requestUnlockRef; // los desbloqueos de Descansar se etiquetan
const _tapp = E.DEC.turn.apply; E.DEC.turn.apply = function (S, act, p) { ctxTag = act.a === 'rest' ? 'descanso' : 'otro'; try { return _tapp.call(this, S, act, p); } finally { ctxTag = 'otro'; } };
// ---------- USO de Activos desbloqueados ----------
const _act = E.act; let curS = null;
E.act = function (S, action) {
  const P0 = S.pending && S.pending.player != null ? S.players[S.pending.player] : null;
  let pre = null;
  if (P0 && action && action.a === 'asset' && action.idx != null && ['turn', 'travel', 'avoid', 'turn_end'].includes(S.pending.kind)) { const u = P0.unlocked[action.idx]; pre = { id: P0.id, idx: action.idx, u: u && { ...u }, money: P0.money, red: P0.wounds.red, green: P0.wounds.green, discs: P0.discs, sup: S.discSupply, unl: J(P0.unlocked), off: J(S.officers), kind: S.pending.kind, day: S.day, part: S.part, pos0: J(P0.pos) }; }
  const r = _act.call(this, S, action);
  if (pre) { const P = S.players[pre.id]; C('uso-activo-' + (pre.u ? pre.u.id : '?')); const price = priceOf(P, pre.idx);
    if (!pre.u) V('USO: el espacio elegido tiene un Activo', pre.idx);
    else {
      if (pre.u.used) V('USO: cada Activo se usa una sola vez por partida', pre.u.id); if (pre.money < price) V('USO: hay que pagar el valor del espacio', `${pre.money} < ${price}`);
      const same = S.pending && S.pending.kind === pre.kind && S.pending.player === pre.id && S.day === pre.day && S.part === pre.part && P.pos === pre.pos0 || (S.pending && S.pending.kind === pre.kind && S.pending.player === pre.id && S.day === pre.day && S.part === pre.part && J(P.pos) === pre.pos0); if (same ? P.money !== pre.money - price : false) V('USO 1: se paga exactamente el valor del espacio (5,4,3,2,1,0)', `idx ${pre.idx} ${pre.money}->${P.money} precio ${price} acción ${J(action)} pendiente ${S.pending && S.pending.kind} poder ${P.power}`);
      if (!P.unlocked[pre.idx].used) V('USO 3: el Activo se gira', ''); P.unlocked.forEach((u, i) => { const pu = JSON.parse(pre.unl)[i]; if (same && i !== pre.idx && pu && (u.id !== pu.id || !!u.used !== !!pu.used)) V('USO: sólo se gira el Activo usado', `${i} ${J(u)} vs ${J(pu)} acción ${J(action)} pendiente ${S.pending && S.pending.kind}`); });
      if (pre.u.id === 'heal') { if (pre.red < 1) V('USO heal: sólo con una herida roja', ''); if (P.wounds.red !== pre.red - 1 || P.wounds.green !== pre.green + 1) V('USO heal: cubo rojo → verde', `${pre.red}/${pre.green}->${P.wounds.red}/${P.wounds.green}`); }
      if (pre.u.id === 'extra') { if (pre.sup < 1) V('USO extra: sin discos en la reserva no se puede tomar', ''); if (P.discs !== pre.discs + 1 || S.discSupply !== pre.sup - 1) V('USO extra: toma un disco de la reserva', ''); }
      if (/^move[FCS]$/.test(pre.u.id) && S.pending && S.pending.kind !== 'avoid') { /* el destino se elige después: sin cambio todavía */ }
    } }
  return r;
};
// opciones de Activos: exactitud (sólo lo comprobable sin los detalles internos de la reserva de dinero)
function checkAssetOptions(S) {
  const pd = S.pending; if (!pd || !['turn', 'travel', 'avoid', 'turn_end'].includes(pd.kind)) return; const P = S.players[pd.player]; if (!P || P.bot) return;
  let opts; try { opts = E.options(S); } catch (e) { return; } const as = opts.filter(o => o.a === 'asset'); C('chequeo-opciones-activos');
  for (const o of as) { const u = P.unlocked[o.idx]; if (!u) { V('OPCIONES ACTIVO: índice inexistente', J(o)); continue; } if (u.used) V('OPCIONES ACTIVO: nunca se ofrece uno ya usado', u.id);
    if (P.money < priceOf(P, o.idx)) V('OPCIONES ACTIVO: sólo si puedes pagar el valor', `${P.money} < ${priceOf(P, o.idx)}`); if (u.id === 'masterkey') V('OPCIONES ACTIVO: la llave maestra no es una acción', ''); if (u.id === 'avoid' && pd.kind !== 'avoid') V('OPCIONES ACTIVO: «evitar» sólo en el paso EVITAR', pd.kind);
    if (u.id === 'heal' && P.wounds.red < 1) V('OPCIONES ACTIVO: curar sólo con heridas rojas', ''); if (u.id === 'extra' && S.discSupply < 1) V('OPCIONES ACTIVO: disco sólo si queda en la reserva', ''); }
  if (S.turn && S.turn.escaping) return; // tras elegir ESCAPAR el motor reserva el coste de la Salida (compromiso ya adquirido)
  P.unlocked.forEach((u, i) => { if (u.used || P.money < priceOf(P, i)) return; const has = as.some(o => o.idx === i);
    if (u.id === 'heal' && P.wounds.red > 0 && !has) V('OPCIONES ACTIVO: curar disponible con herida roja y dinero', `idx ${i}`);
    if (u.id === 'extra' && S.discSupply > 0 && !has) V('OPCIONES ACTIVO: disco disponible con reserva y dinero', `idx ${i}`);
    if (/^move[FCS]$/.test(u.id)) { const t = u.id[4]; const exp = new Set(); for (const [cs, offs] of Object.entries(S.officers)) { if (!S.city[cs] || !offs.includes(t)) continue; for (const d of Object.keys(S.city)) { if (d === cs || Number(S.city[d].tile) === HOSP || (S.officers[d] || []).includes(t)) continue; exp.add(`${cs}>${d}`); } }
      const got = new Set(as.filter(o => o.idx === i).map(o => `${o.from}>${o.to}`)); if (J([...exp].sort()) !== J([...got].sort())) V('OPCIONES ACTIVO mover policía: de cualquier loseta a cualquier otra sin ese tipo y nunca al Hospital', `esperadas ${exp.size} vs ${got.size}`); else C('mover-policia-opciones-ok'); } });
}
// ---------- invariantes globales por paso ----------
function invariants(S) {
  for (const P of S.players) { if (P.bot) continue;
    const l = lockedList(P).length, un = P.unlocked.length, g = gone[P.id] || 0;
    if (un > 6) V('ACTIVOS: como máximo 6 desbloqueados', un);
    if (l + un + g > 7) V('ACTIVOS: nunca más de 7 en total', `${l}+${un}+${g}`);
    const ids = [...lockedList(P).map(x => x.id), ...P.unlocked.map(u => u.id)]; if (new Set(ids).size !== ids.length || ids.some(i => !ASSET_IDS.includes(i))) V('ACTIVOS: cada Activo es único y de los 7 existentes', J(ids));
    if (P.unlocked.length && P.unlocked[0].id !== 'extra') V('ACTIVOS: el de Acción Extra ocupa el espacio de $5k', P.unlocked[0].id);
    if (P.contacts.slice(5 - P.cuffs).some(s => !s || s.t !== 'cuffs') || P.contacts.slice(0, 5 - P.cuffs).some(s => s && s.t === 'cuffs')) V('ESPOSAS: ocupan los espacios de Contacto de la derecha', J(P.contacts.map(s => s && s.t)));
    if (P.items.some(s => s && s.t === 'cuffs')) V('ESPOSAS: nunca en la fila de Objetos', ''); }
  for (const [c, offs] of Object.entries(S.officers)) { if (new Set(offs).size !== offs.length) V('POLICÍAS: un solo policía de cada tipo por loseta', `${c}:${offs}`); if (S.city[c] && Number(S.city[c].tile) === HOSP && offs.length) V('POLICÍAS: ninguno en el Hospital', c); }
}
// ---------- estrés sintético de desbloqueos: filas aleatorias, esposas y los 6 desbloqueos seguidos ----------
function syntheticUnlocks(g) {
  const rnd = mkRng(g * 977 + 13);
  for (let rep = 0; rep < 6; rep++) {
    const S = E.SETUP.setup({ players: [{ name: 'A' }, { name: 'B' }], seed: g * 31 + rep, upgrade: {} }); const P = S.players[0];
    // filas aleatorias: quita los Activos y vuélvelos a poner en espacios libres al azar; añade Contactos/Equipo/Esposas
    P.cuffs = Math.floor(rnd() * 3); const ids = lockedList(P).map(x => x.id);
    P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null];
    for (let k = 0; k < P.cuffs; k++) P.contacts[4 - k] = { t: 'cuffs', card: { t: 'contact' } };
    const slots = []; for (let i = 0; i < 5; i++) slots.push(['items', i]); for (let i = 0; i < 5 - P.cuffs; i++) slots.push(['contacts', i]);
    slots.sort(() => rnd() - 0.5);
    const extra = Math.floor(rnd() * 3); let k = 0;
    for (const id of ids) { const [r, i] = slots[k++]; P[r][i] = { t: 'asset', id }; }
    for (let e = 0; e < extra && k < slots.length; e++) { const [r, i] = slots[k++]; P[r][i] = r === 'items' ? { t: 'equip', id: 'x' + e, used: false } : { t: 'contact', id: 'c' + e, used: false }; }
    const order = ids.slice().sort(() => rnd() - 0.5); C('sintetico-' + P.cuffs + '-esposas');
    for (const id of order) { E.unlockAsset(S, P, id); invariantsMini(P); }
    delete gone[P.id];
    if (P.unlocked.length !== 6 || lockedList(P).length) V('SINTÉTICO: tras desbloquear los 6, 6 espacios ocupados', P.unlocked.length);
    C('sintetico-' + ids.length);
    // un 7.º (inexistente) no se puede: ya no quedan bloqueados
  }
}
function invariantsMini(P) { if (P.unlocked.length > 6) V('SINTÉTICO: nunca más de 6', P.unlocked.length); }
// ---------- partidas ----------
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  for (const k in gone) delete gone[k]; for (const k in rests) delete rests[k];
  if (g % 3 === 0) syntheticUnlocks(g);
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 5113, upgrade: g % 3 === 0 ? { powers: true, missions: true } : g % 3 === 1 ? { missions: true } : {} });
  for (const P of S.players) { if (P.bot) continue; const l = lockedList(P); if (P.unlocked.length !== 1 || P.unlocked[0].id !== 'extra' || P.unlocked[0].used) V('PREPARACIÓN: el Activo de Acción Extra empieza desbloqueado en el espacio de $5k', J(P.unlocked));
    if (l.length !== 6 || l.filter(x => x.row === 'items').length !== 3 || l.filter(x => x.row === 'contacts').length !== 3) V('PREPARACIÓN: 3 Activos en espacios de Objetos y 3 en espacios de Contacto', J(l)); else C('prep-activos-ok'); }
  const rnd = mkRng(g * 7); const pol = new AI.Policy(W, { tau: 1.2, eps: 0.25, rng: mkRng(g * 3) }); E.advance(S);
  let n = 0;
  while (!S.over && n++ < 30000) {
    checkAssetOptions(S);
    let a; try { a = pol.decide(S); } catch (e) { V('EXCEPCIÓN-decide', e.message); break; }
    // estrés: descansar con mucha más frecuencia, y un Activo desbloqueado casi regalado
    if (S.pending && S.pending.kind === 'turn' && !S.players[S.pending.player].bot && rnd() < 0.3) { const o = E.options(S).find(x => x.a === 'rest'); if (o) { a = o; C('estres-descanso'); } }
    if (S.pending && S.pending.kind === 'turn' && !S.players[S.pending.player].bot && rnd() < 0.15) { const P = S.players[S.pending.player]; P.money += 6; C('estres-dinero'); }
    try { E.act(S, a); } catch (e) { V('EXCEPCIÓN', e.message); break; }
    invariants(S); C('paso-ok'); }
  games++; }
console.log('partidas', games); console.log('VIOLACIONES', J(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', J(cov));
