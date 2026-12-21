// Oráculo independiente nº33 (auditoría nº14, 2ª parte): lo que la PRUEBA DE MUTACIÓN dejó sin vigilar.
// Escenarios construidos a mano; la geometría esperada se recalcula aquí (BFS propio sobre las losetas colocadas), sin reutilizar la lógica del motor.
//  · Helicóptero (Fixer, pág. 24): «When on a tile with a Helipad, spend 1 MP to move to any Location or Land space on a City tile 1 or 2 tiles away».
//  · Chopper (Contacto, pág. 24): «from a tile with a Heliport to a Location or Land space 1 or 2 tiles away» (sin coste de PM).
//  · Helipuertos (pág. 19): tiles 131, 141, 143, 145, 147. · Alcantarilla (pág. 24): 2 losetas en línea recta, 1 PM sólo si cambia el tipo de terreno; el agua exige cuerpo navegable.
//  · Colocación de losetas (pág. 7): adyacente a ≥ 2 losetas y con un terreno conectado (si no hay jugada legal el motor relaja: caso no previsto por el reglamento).
//  · Desbloqueo (págs. 6/19): un único activo bloqueado se desbloquea solo; con varios se elige; «Unlock N» encadena.
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec'); const PH = require('../src/phases');
let ok = 0, bad = 0; const fails = [];
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const HELI = [131, 141, 143, 145, 147]; const NOHELI = '133';
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: false }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
function dist(S, a, b) { if (a === b) return 0; const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (const y of C.CELLS[x].nb) if (y >= 0 && S.city[y] && d[y] === undefined) { d[y] = d[x] + 1; if (y === b) return d[y]; q.push(y); } } return 99; }
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const savedViab = X.viab;
for (const seed of [3, 11, 27, 40]) {
  const S = mk(seed); const rng = lcg(seed * 7 + 1); grow(S, 9, rng); const P = S.players[0]; const g = K.G(S);
  S.turn = S.turn || {}; const Tn = S.turn; Tn.reserve = 0; P.money = 99; X.viab = undefined;
  const landLoc = (n) => n.kind === 'land' || n.kind === 'loc';
  // ---- Helicóptero (Fixer): 1 PM, helipuerto, no inmóvil, sólo en el VIAJE ----
  const helCells = Object.keys(S.city).filter(c => HELI.includes(Number(S.city[c].tile))); const plain = Object.keys(S.city).filter(c => !HELI.includes(Number(S.city[c].tile)));
  P.items[0] = { t: 'fixer', id: 'helicopter', used: false };
  const heli = (cell, mp, noMove, stage) => { const n = g.nodes.find(x => String(x.cell) === String(cell)); Tn.pos = n.key; Tn.start = n.key; Tn.mp = mp; Tn.noMove = noMove; Tn.path = [n.key]; Tn.left = {}; return X.execOptions(S, P, stage).filter(o => o.a === 'fixer' && o.slot === 0).map(o => o.to).sort((a, b) => a - b); };
  for (const hc of helCells) { const exp = g.nodes.filter(n => landLoc(n) && dist(S, Number(hc), n.cell) >= 1 && dist(S, Number(hc), n.cell) <= 2).map(n => n.id).sort((a, b) => a - b);
    T(`heli destinos desde ${S.city[hc].tile}`, heli(hc, 2, false, 'travel'), exp); T('heli con exactamente 1 PM', heli(hc, 1, false, 'travel'), exp); T('heli sin PM', heli(hc, 0, false, 'travel'), []);
    T('heli inmóvil', heli(hc, 2, true, 'travel'), []); T('heli en EVITAR', heli(hc, 2, false, 'avoid'), []); }
  for (const pc of plain) T(`heli sin helipuerto (${S.city[pc].tile})`, heli(pc, 2, false, 'travel'), []);
  P.items[0] = null;
  // ---- Chopper (Contacto): helipuerto, sin coste de PM ----
  const chop = [...S.contactDeck, ...S.contactDisplay].find(c => c.id === 'chopper') || { id: 'chopper', cost: 3, step: 'T' }; P.contacts[0] = { ...chop, t: 'contact', used: false };
  const ch = (cell, mp, noMove, stage) => { const n = g.nodes.find(x => String(x.cell) === String(cell)); Tn.pos = n.key; Tn.start = n.key; Tn.mp = mp; Tn.noMove = noMove; return X.execOptions(S, P, stage).filter(o => o.a === 'contact' && o.slot === 0 && !o.free && !o.keep).map(o => o.to).sort((a, b) => a - b); };
  for (const hc of helCells) { const exp = g.nodes.filter(n => landLoc(n) && dist(S, Number(hc), n.cell) >= 1 && dist(S, Number(hc), n.cell) <= 2).map(n => n.id).sort((a, b) => a - b); T('chopper con 0 PM (no cuesta PM)', ch(hc, 0, false, 'travel'), exp); T('chopper inmóvil', ch(hc, 2, true, 'travel'), []); T('chopper en EVITAR', ch(hc, 2, false, 'avoid'), []); }
  for (const pc of plain) T('chopper sin helipuerto', ch(pc, 2, false, 'travel'), []);
  P.contacts[0] = null;
  // ---- Alcantarilla ----
  Tn.jetskiBody = undefined; P.contacts[0] = { id: 'sewer', cost: 0, step: 'T', t: 'contact', used: false };
  for (const n0 of g.nodes.filter(n => n.kind === 'land')) { if (n0.ltype === 3) continue; Tn.pos = n0.key; Tn.start = n0.key; Tn.noMove = false;
    for (const mp of [0, 1, 3]) { Tn.mp = mp; const exp = []; const c = C.CELLS[n0.cell];
      for (let k = 0; k < 6; k++) { const mid = c.nb[k]; if (mid < 0 || !S.city[mid]) continue; const far = C.CELLS[mid].nb[k]; if (far < 0 || !S.city[far]) continue;
        for (const m of g.nodes) { if (m.cell !== far || m.kind !== 'land') continue; if (m.ltype === 3 && !C.passable(g, m.id, undefined)) continue; if (m.ltype !== n0.ltype && mp < 1) continue; exp.push(m.id); } }
      const got = X.sewerOpts(S, P).map(o => o.to); T(`alcantarilla desde ${n0.id} PM ${mp}`, got.slice().sort((a, b) => a - b), exp.sort((a, b) => a - b)); } }
  // aplicar: 1 PM sólo si cambia el tipo de terreno
  for (const n0 of g.nodes.filter(n => n.kind === 'land' && n.ltype !== 3)) { Tn.pos = n0.key; Tn.mp = 3; const o = X.sewerOpts(S, P)[0]; if (!o) continue;
    const to = g.nodes[o.to]; const T2 = JSON.parse(JSON.stringify({ mp: Tn.mp })); Tn.path = [n0.key]; Tn.left = {}; const mp0 = Tn.mp;
    X.applyExec(S, P, { a: 'contact', slot: 0, to: o.to }); T(`alcantarilla PM gastados ${n0.ltype}->${to.ltype}`, mp0 - Tn.mp, to.ltype !== n0.ltype ? 1 : 0); T('alcantarilla mueve', Tn.pos, to.key); P.contacts[0] = { id: 'sewer', cost: 0, step: 'T', t: 'contact', used: false }; break; }
  P.contacts[0] = null;
  X.viab = savedViab;
}
// ---- Colocación de losetas ----
for (const seed of [4, 15, 29]) {
  const S = mk(seed); grow(S, 7, lcg(seed)); const disp = ['A', 'B', 'C', 'D'].filter(l => S.display[l]);
  const adjN = (c, k) => C.CELLS[c].nb.filter(n => n >= 0 && S.city[n]).length;
  const empt = C.CELLS.filter(c => !S.city[c.id]); const c2 = empt.filter(c => adjN(c.id) >= 2).length, c1 = empt.filter(c => adjN(c.id) >= 1).length;
  const p0 = PH.placements(S, 0), p1 = PH.placements(S, 1), p2 = PH.placements(S, 2);
  T('colocar sin relajar: todo ≥2 adyacentes, celda libre', p0.every(p => !S.city[p.cell] && adjN(p.cell) >= 2 && disp.includes(p.stack)), true);
  T('colocar sin relajar: terreno conectado', p0.every(p => PH.landMatch(S, p.cell, S.display[p.stack].tile, p.rot)), true);
  T('relajo 1 = todas las rotaciones con ≥2 adyacentes', p1.length, disp.length * c2 * 6); T('relajo 2 = todas con ≥1 adyacente', p2.length, disp.length * c1 * 6);
  T('sin relajar ⊆ relajo 1', p0.every(p => p1.some(q => q.stack === p.stack && q.cell === p.cell && q.rot === p.rot)), true);
  // sólo una loseta en la ciudad → nadie tiene 2 vecinas: el motor relaja a ≥1 (el reglamento no prevé esto)
  const S1 = mk(seed); const only = Object.keys(S1.city)[0]; for (const k of Object.keys(S1.city)) if (k !== only) delete S1.city[k]; K.rebuildGraph(S1);
  T('1 loseta: sin jugada normal', [PH.placements(S1, 0).length, PH.placements(S1, 1).length], [0, 0]);
  const fb = E.DEC.place_tile.options(S1); const nb1 = C.CELLS[Number(only)].nb.filter(n => n >= 0).length;
  T('1 loseta: relajo a ≥1 vecina', fb.length, ['A', 'B', 'C', 'D'].filter(l => S1.display[l]).length * nb1 * 6);
  T('opciones normales si existen', E.DEC.place_tile.options(S).length, p0.length ? p0.length : (p1.length ? p1.length : p2.length));
}
// ---- Desbloqueo de activos ----
for (const seed of [2, 8]) {
  const base = () => { const S = mk(seed); const P = S.players[0]; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.unlocked = []; S.pending = null; S.q.length = 0; return [S, P]; };
  { const [S, P] = base(); PH.requestUnlock(S, 0, 1); T('0 bloqueados: nada', [S.pending, S.q.length, P.unlocked.length], [null, 0, 0]); }
  { const [S, P] = base(); P.items[4] = { t: 'asset', id: 'moveS' }; PH.requestUnlock(S, 0, 1); T('1 bloqueado: se desbloquea solo', [E.lockedAssets(P).length, P.unlocked.map(u => u.id), S.q.length], [0, ['moveS'], 0]); }
  { const [S, P] = base(); P.items[4] = { t: 'asset', id: 'moveS' }; PH.requestUnlock(S, 0, 2); T('1 bloqueado y N=2: sólo uno, sin preguntar', [E.lockedAssets(P).length, P.unlocked.length, S.q.length], [0, 1, 0]); }
  { const [S, P] = base(); P.items[4] = { t: 'asset', id: 'moveS' }; P.contacts[4] = { t: 'asset', id: 'heal' }; PH.requestUnlock(S, 0, 1); T('2 bloqueados: se pregunta', [S.q.length, S.q[0] && S.q[0].s], [1, 'askUnlock']);
    E.advance(S); T('pregunta: tipo y jugador', [S.pending.kind, S.pending.player], ['choose_asset', 0]); T('pregunta: opciones', E.options(S).map(o => o.id).sort(), ['heal', 'moveS']); }
  { const [S, P] = base(); P.items[3] = { t: 'asset', id: 'moveS' }; P.items[4] = { t: 'asset', id: 'moveS' }; P.contacts[4] = { t: 'asset', id: 'heal' }; PH.requestUnlock(S, 0, 1); E.advance(S); T('ids repetidos: 1 opción por id', E.options(S).map(o => o.id).sort(), ['heal', 'moveS']); }
  { const [S, P] = base(); P.items[4] = { t: 'asset', id: 'moveS' }; P.contacts[3] = { t: 'asset', id: 'heal' }; P.contacts[4] = { t: 'asset', id: 'avoid' }; PH.requestUnlock(S, 0, 2); E.advance(S);
    E.act(S, E.options(S).find(o => o.id === 'heal')); E.advance(S); T('N=2: tras el 1º se pregunta otra vez (2 quedan)', [S.pending && S.pending.kind, S.pending && S.pending.n, P.unlocked.length], ['choose_asset', 1, 1]);
    E.act(S, E.options(S)[0]); E.advance(S); T('N=2: 2 desbloqueados, 1 sigue bloqueado', [P.unlocked.length, E.lockedAssets(P).length], [2, 1]); }
  { const [S, P] = base(); P.items[4] = { t: 'asset', id: 'moveS' }; P.contacts[3] = { t: 'asset', id: 'heal' }; PH.requestUnlock(S, 0, 2); E.advance(S); E.act(S, E.options(S)[0]); E.advance(S);
    T('N=2 con 2 bloqueados: el último se desbloquea solo', [P.unlocked.length, E.lockedAssets(P).length, S.pending], [2, 0, null]); }
}

// ---- Evitar: Scar, misión B2/R2/K (mab3), escudos; Fixers de disco; Disguise; moverFor ----
{
  const S = mk(6); const rng = lcg(6); grow(S, 8, rng); const P = S.players[0]; const Tn = S.turn = S.turn || {}; const g = K.G(S); X.viab = undefined;
  const cells = Object.keys(S.city).map(Number);
  Tn.av = { list: [{ cell: cells[0], t: 'C', id: 1 }, { cell: cells[1], t: 'F', id: 2 }, { cell: cells[2], t: 'S', id: 3 }, { cell: cells[3], t: '$', id: 4 }, { cell: cells[4], t: 'F', id: 5 }] };
  Tn.reserve = 0; Tn.noMove = false; const n0 = g.nodes.find(n => n.cell === cells[0]); Tn.pos = n0.key; Tn.start = n0.key; Tn.mp = 2;
  const cnt = (stage, a) => X.execOptions(S, P, stage).filter(o => o.a === a);
  // Scar: $2k + 1 Bidón → evita 1 Policía de cualquier tipo (no el '$')
  P.power = 'scar'; P.mission = null;
  for (const [gas, money, exp] of [[0, 99, 0], [1, 1, 0], [1, 2, 4], [2, 99, 4]]) { P.gas = gas; P.money = money; T(`scar gas ${gas} $${money}`, cnt('avoid', 'scar').length, exp); }
  T('scar sólo en EVITAR', cnt('travel', 'scar').length, 0); P.power = null; P.gas = 0; P.money = 99;
  // mab3 (3ª habilidad de misión: evita 1 Policía del tipo indicado)
  for (const [card, typ] of [['B1', ['C']], ['R2', ['F', 'F']], ['K1', ['S']]]) { P.mission = { card, revealed: true, ab: 3, used: false }; T(`mab3 ${card}`, cnt('avoid', 'mab3').map(o => o.t), typ);
    P.mission.used = true; T(`mab3 ${card} usada`, cnt('avoid', 'mab3').length, 0); P.mission = { card, revealed: true, ab: 2, used: false }; T(`mab3 ${card} con otra habilidad`, cnt('avoid', 'mab3').length, 0); P.mission = { card, revealed: false, ab: 3, used: false }; T(`mab3 ${card} sin revelar`, cnt('avoid', 'mab3').length, 0); }
  // B2.1: activos desbloqueados con escudo evitan 1 Policía de cualquier tipo
  const shieldAsset = require('../src/defs').ASSET_ITEM_SLOTS[0];
  for (const [card, ab, sh, exp] of [['B2', 1, false, 4], ['B2', 1, true, 0], ['B2', 2, false, 0], ['B1', 1, false, 0]]) { P.mission = { card, revealed: true, ab, used: false }; P.unlocked = [{ id: shieldAsset, used: false, shUsed: sh }]; T(`escudo ${card}.${ab} shUsed=${sh}`, cnt('avoid', 'shield').length, exp); }
  P.unlocked = [{ id: 'extra', used: false }]; P.mission = { card: 'B2', revealed: true, ab: 1, used: false }; T('escudo sin activo con escudo', cnt('avoid', 'shield').length, 0);
  // R2.2: Helipuerto como helicóptero (1 vez al día, 1 PM)
  const hc = cells.find(c => HELI.includes(Number(S.city[c].tile))); const nh = g.nodes.find(n => n.cell === hc); Tn.pos = nh.key; Tn.start = nh.key;
  const exp2 = g.nodes.filter(n => (n.kind === 'land' || n.kind === 'loc') && dist(S, hc, n.cell) >= 1 && dist(S, hc, n.cell) <= 2).map(n => n.id).sort((a, b) => a - b);
  const mh = () => cnt('travel', 'mab2heli').map(o => o.to).sort((a, b) => a - b);
  P.mission = { card: 'R2', revealed: true, ab: 2, used: false }; Tn.mp = 1; T('R2.2 con 1 PM', mh(), exp2); Tn.mp = 0; T('R2.2 sin PM', mh(), []); Tn.mp = 2; Tn.noMove = true; T('R2.2 inmóvil', mh(), []); Tn.noMove = false;
  P.mission.used = true; T('R2.2 ya usada', mh(), []); P.mission = { card: 'R2', revealed: true, ab: 1, used: false }; T('R2.2 con otra habilidad', mh(), []); P.mission = null;
  // Fixers: ID Card / Disguise / Chivato
  const fx = (id, st) => X.execOptions(S, P, st).filter(o => o.a === 'fixer' && o.slot === 1).length; P.items[1] = { t: 'fixer', id: 'idcard', used: false };
  for (const [d, exp] of [[0, 0], [1, 1], [5, 1]]) { S.discSupply = d; T(`ID Card reserva ${d}`, fx('idcard', 'main'), exp); }
  P.items[1] = { t: 'fixer', id: 'disguise', used: false };
  for (const [bt, rd, exp] of [[0, 0, 0], [1, 0, 1], [0, 1, 1], [3, 3, 1]]) { P.cb = { bottom: bt, red: rd, blue: 9 - bt - rd }; T(`Disguise cubos ${bt}/${rd}`, fx('disguise', 'avoid'), exp); }
  P.items[1] = null; P.cb = { bottom: 4, red: 0, blue: 0 };
  const fxc = [...S.contactDeck, ...S.contactDisplay].find(c => c.id === 'fixer'); P.contacts[0] = { ...(fxc || { id: 'fixer', cost: 4, step: 'T' }), t: 'contact', used: false }; P.money = 99;
  for (const [d, exp] of [[0, 0], [1, 1]]) { S.discSupply = d; T(`Fixer-contacto reserva ${d}`, cnt('travel', 'contact').filter(o => !o.free && !o.keep).length, exp); } P.contacts[0] = null;
  X.viab = savedViab;
  // quién mueve a la Policía cuando cruza un bot
  const S3 = E.SETUP.setup({ players: [{ name: 'h1', human: true }, { name: 'h2', human: true }, { name: 'b', human: false }], seed: 9, upgrade: {} }); const [h1, h2, bt] = S3.players; bt.bot = 'sandra';
  T('mueve el humano que no cruza', PH.moverFor(S3, bt, h1.id), h2.id); T('humano cruzando: mueve él mismo', PH.moverFor(S3, h1, h2.id), h1.id);
  h2.escaped = true; T('el humano huido no mueve', PH.moverFor(S3, bt, h1.id), h1.id); h2.escaped = false; h2.arrested = true; T('el humano arrestado no mueve', PH.moverFor(S3, bt, h1.id), h1.id);
  h2.arrested = false; T('ninguno distinto del que cruza: él', PH.moverFor(S3, bt, h2.id), h1.id);
}

// ---- Claws (robar 1 o 2 losetas más a $2k cada una), misión R2, final de turno ----
{
  const PW = require('../src/powers');
  for (const [len, base, money, exp] of [[6, 1, 0, 0], [6, 1, 1, 0], [6, 1, 2, 1], [6, 1, 3, 1], [6, 1, 4, 2], [6, 1, 99, 2], [2, 1, 99, 1], [1, 1, 99, 0], [3, 2, 99, 1], [4, 2, 99, 2], [4, 2, 3, 1]]) {
    const S = mk(5); const P = S.players[0]; P.power = 'claws'; P.money = money; const id = Object.keys(S.lockers)[0]; S.lockers[id] = Array.from({ length: len }, (_, i) => ({ val: i + 1 })); S.pending = null;
    try { PW.drawWithClaws(S, P, 'locker', id, base); } catch (e) { }
    T(`claws pila ${len} base ${base} $${money}k`, S.pending && S.pending.kind === 'claws' ? S.pending.max : 0, exp); }
  { const S = mk(5); const P = S.players[0]; P.power = null; P.money = 99; const id = Object.keys(S.lockers)[0]; S.lockers[id] = [1, 2, 3, 4].map(v => ({ val: v })); S.pending = null; try { PW.drawWithClaws(S, P, 'locker', id, 1); } catch (e) { } T('sin Claws no se ofrece', !!(S.pending && S.pending.kind === 'claws'), false); }
  // misión R2 (mod): 2 Bandas controladas ó 3 cartas sin contar Sobornos ni Chivatos
  const S = mk(5); const P = S.players[0]; P.cuffs = 0; const cd = (id, star) => ({ t: 'contact', id, star: !!star, used: false });
  const R2 = (gangs, cards) => { P.mission = { card: 'R2', revealed: false, used: false }; S.gangCtl = {}; for (let i = 0; i < gangs; i++) S.gangCtl['k' + i] = P.id; S.gangCtl.otro = P.id + 1; P.contacts = [null, null, null, null, null]; cards.forEach((c, i) => P.contacts[i] = cd(c)); return PW.missionDone(S, P); };
  T('R2: 1 banda', R2(1, []), false); T('R2: 2 bandas', R2(2, []), true); T('R2: 3 bandas', R2(3, []), true); T('R2: bandas de otro no cuentan', R2(0, []), false);
  T('R2: 2 cartas', R2(0, ['medic', 'jetski']), false); T('R2: 3 cartas', R2(0, ['medic', 'jetski', 'chopper']), true); T('R2: 4 cartas', R2(0, ['medic', 'jetski', 'chopper', 'fixer']), true);
  T('R2: sobornos/chivatos no cuentan', R2(0, ['medic', 'jetski', 'bribeC', 'snitchF']), false); T('R2: 3 + soborno', R2(0, ['medic', 'jetski', 'chopper', 'bribeC']), true);
  P.cuffs = 2; T('R2: esposas bloquean casillas', R2(0, ['medic', 'jetski', 'chopper']), true); P.contacts = [null, null, null, cd('medic'), cd('jetski')]; P.mission = { card: 'R2', revealed: false }; S.gangCtl = {}; T('R2: cartas en casillas esposadas no cuentan', PW.missionDone(S, P), false); P.cuffs = 0;
  P.mission = { card: 'R2', revealed: true, used: false }; S.gangCtl = { a: P.id, b: P.id }; T('misión ya revelada no se vuelve a cumplir', PW.missionDone(S, P), false);
  T('mabAny: habilidad n de misión revelada', [PW.mabAny({ mission: { card: 'R2', revealed: true, ab: 2 } }, 2), PW.mabAny({ mission: { card: 'R2', revealed: false, ab: 2 } }, 2), PW.mabAny({ mission: null }, 2), PW.mabAny({ mission: { card: 'R2', revealed: true, ab: 1 } }, 2)], [true, false, false, false]);
}

// ---- Tras EVITAR: se visita el local salvo Metro/Helipuerto; fin de turno con acciones opcionales sólo para humanos ----
{
  const S = mk(12); { let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); } const P = S.players[S.pending.player]; const Tn = S.turn; Tn.pid = P.id; Tn.av = { list: [] };
  const keys = {}; for (const k of Object.keys(S.shAt || {})) keys.sh = k; const g = K.G(S);
  const kinds = {}; for (const n of g.nodes) if (n.kind === 'loc') { const d = K.locDesc(S, n.key); if (d && !kinds[d.kind]) kinds[d.kind] = n.key; }
  for (const [kind, key] of Object.entries(kinds)) { Tn.pos = key; S.q.length = 0; S.pending = null; E.STEP.afterAvoid.run(S); const first = S.q[0] && S.q[0].s;
    T(`tras evitar en ${kind}: ${kind === 'subway' || kind === 'heliport' ? 'fin de turno' : 'visita'}`, first, kind === 'subway' || kind === 'heliport' ? 'turnEnd' : 'visit'); }
  // fin de turno: opciones opcionales de la fase final (primeros auxilios con Heridas rojas y dinero)
  for (const human of [true, false]) { P.human = human; P.items = [{ t: 'fixer', id: 'firstaid', used: false }, null, null, null, null]; P.money = 99; P.wounds = { red: 1, green: 2 }; P.cb = P.cb || { bottom: 4, red: 0, blue: 0 };
    S.q.length = 0; S.pending = null; E.STEP.turnEnd.run(S, { pid: P.id }); const has = X.execOptions(S, P, 'end').length > 0;
    T(`fin de turno humano=${human}: hay acciones opcionales`, has, true); T(`fin de turno humano=${human}: se ofrece sólo al humano`, !!(S.pending && S.pending.kind === 'turn_end'), human); }
}

// ---- Notoriedad con la misión B2.2, descripción de ubicaciones, agua, final de Costa ----
{
  const S = mk(14); const P = S.players[0]; const g = K.G(S); const cbOf = () => JSON.stringify(P.cb);
  const reset = (rev, used, ab) => { P.cb = { bottom: 2, red: 0, blue: 7 }; P.mission = { card: 'B2', revealed: rev, ab: ab == null ? 2 : ab, used }; };
  reset(true, false); K.gainNoto(P, 1); T('B2.2 ignora 1 de notoriedad', [cbOf(), P.mission.used], [JSON.stringify({ bottom: 2, red: 0, blue: 7 }), true]);
  reset(true, false); K.gainNoto(P, 0); T('B2.2 con n=0 no se gasta', [cbOf(), P.mission.used], [JSON.stringify({ bottom: 2, red: 0, blue: 7 }), false]);
  reset(true, false); K.gainNoto(P, 2); T('B2.2 con n=2 ignora sólo 1', [cbOf(), P.mission.used], [JSON.stringify({ bottom: 1, red: 1, blue: 7 }), true]);
  reset(true, true); K.gainNoto(P, 1); T('B2.2 ya usada: se gana', cbOf(), JSON.stringify({ bottom: 1, red: 1, blue: 7 }));
  reset(false, false); K.gainNoto(P, 1); T('B2.2 sin revelar: se gana', cbOf(), JSON.stringify({ bottom: 1, red: 1, blue: 7 }));
  reset(true, false, 1); K.gainNoto(P, 1); T('B2.1 no ignora', cbOf(), JSON.stringify({ bottom: 1, red: 1, blue: 7 })); P.mission = null;
  const loc = g.nodes.find(n => n.kind === 'loc'), land = g.nodes.find(n => n.kind === 'land');
  T('locDesc de un Terreno es null', K.locDesc(S, land.key), null); T('locDesc de una Ubicación', K.locDesc(S, loc.key) && K.locDesc(S, loc.key).cell, loc.cell); T('locDesc inexistente', K.locDesc(S, '999:l9'), null);
  // agua: sólo es transitable si es un cuerpo con Ferry o el del Jet Ski elegido; el resto de terrenos siempre
  for (const n of g.nodes.filter(x => x.kind === 'land')) { const body = g.body[n.id];
    if (n.ltype !== 3) T('terreno no acuático siempre transitable', C.passable(g, n.id, undefined), true);
    else { const ferry = g.ferryBodies.has(body); T('agua sin jet ski', C.passable(g, n.id, undefined), ferry); T('agua con su jet ski', C.passable(g, n.id, body), true); T('agua con jet ski de otro cuerpo', C.passable(g, n.id, body + 1000), ferry); T('agua con jet ski null', C.passable(g, n.id, null), ferry); } }
  T('Ubicaciones siempre transitables', C.passable(g, loc.id, undefined), true);
  // Costa escapa en su último turno
  const BT = require('../src/bots'); const S2 = E.SETUP.setup({ players: [{ name: 'h', human: true }], seed: 3, upgrade: {} });
  let thrown = false; try { BT.costaFinalEscape(S2); } catch (e) { thrown = true; } T('sin Costa no falla', thrown, false);
  const co = S2.players.find(p => p.bot === 'costa'); if (co) { co.escaped = false; co.pos = Object.keys(S2.city).length ? K.G(S2).nodes[0].key : co.pos; BT.costaFinalEscape(S2); T('Costa escapa', co.escaped, true); const lc = co.lastCell; co.pos = K.G(S2).nodes[K.G(S2).nodes.length - 1].key; BT.costaFinalEscape(S2); T('si ya escapó no cambia su casilla', co.lastCell, lc); }
}

// ---- Contactos que evitan una loseta (Fighter: Condado y SWAT) y poder Kitty ----
{
  const S = mk(6); grow(S, 8, lcg(6)); const P = S.players[0]; const Tn = S.turn = S.turn || {}; X.viab = undefined; const cells = Object.keys(S.city).map(Number);
  Tn.reserve = 0; Tn.noMove = false; P.money = 99;
  Tn.av = { list: [{ cell: cells[0], t: 'C', id: 1 }, { cell: cells[1], t: 'F', id: 2 }, { cell: cells[2], t: 'S', id: 3 }, { cell: cells[3], t: '$', id: 4 }, { cell: cells[4], t: '*', id: 5 }, { cell: cells[0], t: 'S', id: 6 }] };
  const card = [...S.contactDeck, ...S.contactDisplay].find(c => c.id === 'fighter') || { id: 'fighter', cost: 2, step: 'A', avoid: ['C', 'S'] }; P.contacts[0] = { ...card, t: 'contact', used: false };
  T('Fighter evita loseta con C o S (o comodín), sin $ ni F', X.execOptions(S, P, 'avoid').filter(o => o.a === 'contact' && o.slot === 0 && !o.free && !o.keep).map(o => o.cell).sort((a, b) => a - b), [cells[0], cells[2], cells[4]].sort((a, b) => a - b));
  P.contacts[0] = null; X.viab = savedViab;
  const K1 = mk(2); const Pk = K1.players[0]; const hq = K.findLoc(K1, 'ganghq');
  const pick = (S1, P1) => { S1.pending = { kind: 'pick_power', player: P1.id }; E.act(S1, { a: 'power', id: 'kitty' }); };
  if (hq) { K1.gangCtl[hq] = null; delete K1.gangCtl[hq]; Pk.money = 10; Pk.gangMarkers = 2; Pk.gangs = 0; K1.gangAt[hq] = 3; const m0 = Pk.gangs; K1.powerPool = ['kitty', 'bones']; pick(K1, Pk);
    T('Kitty controla la banda inicial', [K1.gangCtl[hq], Pk.gangs, Pk.gangMarkers, Pk.money], [Pk.id, m0 + 3, 1, 7]);
    const K2 = mk(2); const P2 = K2.players[0]; P2.money = 10; P2.gangMarkers = 0; P2.gangs = 0; K2.powerPool = ['kitty']; pick(K2, P2); T('Kitty sin marcadores de control: no controla', [K2.gangCtl[hq] == null, P2.gangs], [true, 0]);
    const K3 = mk(2); const P3 = K3.players[0]; P3.money = 10; P3.gangMarkers = 2; K3.gangCtl[hq] = 99; K3.powerPool = ['kitty']; const g3 = P3.gangs; pick(K3, P3); T('Kitty con la banda ya controlada: no la quita', [K3.gangCtl[hq], P3.gangs], [99, g3]); }
}
console.log('ok', ok, 'fallos', bad); for (const f of fails.slice(0, 15)) console.log('  ✗', f);
process.exit(bad ? 1 : 0);
