// Oráculo independiente nº34 (auditoría nº15): segunda campaña de MUTACIÓN (165 mutantes nuevos, semilla 9) → lagunas halladas.
// Tienda (pág. 15: hasta 2 piezas DISTINTAS de Equipo, coste k/$2k/$2k/$3k), desbloqueo en Ingresos (pág. 6: $3k, Notoriedad 1-2), Helicóptero (1 PM), objetivos de misión, coste de Contactos, umbrales (pág. 20), B1.2.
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
const PW = require('../src/powers'); const D = require('../src/defs'); const savedViab = X.viab;
function toTravel(seed, np) { const S = E.SETUP.setup({ players: Array.from({ length: np || 3 }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: { powers: true, missions: true } }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
const COST = { vest: 2, hat: 2, helmet: 2, gasmask: 3 };
for (const seed of [3, 12, 25]) {
  const S = toTravel(seed); const P = S.players[S.pending.player];
  // ---- Tienda: hasta 2 piezas DISTINTAS de Equipo; coste exacto; existencias ----
  const offerEq = (n, bought) => { S.pending = null; S.q.length = 0; E.STEP.offerEquip.run(S, { pid: P.id, n, bought }); return S.pending ? E.options(S).filter(o => o.a === 'buy').map(o => o.id).sort() : null; };
  S.equip = { vest: 4, hat: 4, helmet: 4, gasmask: 4 }; P.power = null;
  for (const [m, exp] of [[0, null], [1, null], [2, ['hat', 'helmet', 'vest']], [3, ['gasmask', 'hat', 'helmet', 'vest']], [99, ['gasmask', 'hat', 'helmet', 'vest']]]) { P.money = m; T(`equipo con $${m}k`, offerEq(2, []), exp); }
  P.money = 99; S.equip.vest = 0; T('equipo agotado no se ofrece', offerEq(2, []), ['gasmask', 'hat', 'helmet']); S.equip.vest = 1; T('última existencia sí', offerEq(2, []), ['gasmask', 'hat', 'helmet', 'vest']);
  T('2 piezas DISTINTAS: la ya comprada no se repite', offerEq(1, ['hat']), ['gasmask', 'helmet', 'vest']); T('límite de 2: n=0 no ofrece', offerEq(0, ['hat', 'vest']), null); T('n=1 aún ofrece', offerEq(1, ['hat']) !== null, true);
  S.equip = { vest: 4, hat: 4, helmet: 4, gasmask: 4 }; P.money = 10; P.items = [null, null, null, null, null]; S.pending = null; S.q.length = 0; E.STEP.offerEquip.run(S, { pid: P.id, n: 2, bought: [] });
  E.act(S, { a: 'buy', id: 'gasmask' }); T('comprar: dinero y existencias', [P.money, S.equip.gasmask], [10 - COST.gasmask, 3]);
  { let g = 0; while (S.pending && S.pending.kind !== 'buy_equip' && g++ < 5) E.act(S, E.options(S)[0]); T('comprar: encadena la 2ª pieza', S.pending && [S.pending.kind, S.pending.n, S.pending.bought], ['buy_equip', 1, ['gasmask']]); }
  // ---- Heli (Fixer): gasta 1 PM y mueve; Chopper (Contacto): no gasta PM ----
  { const S2 = mk(seed); grow(S2, 9, lcg(seed + 5)); const P2 = S2.players[0]; const Tn = S2.turn = S2.turn || {}; const g = K.G(S2); X.viab = undefined; Tn.reserve = 0; P2.money = 99;
    const hc = Object.keys(S2.city).find(c => HELI.includes(Number(S2.city[c].tile))); const n0 = g.nodes.find(n => String(n.cell) === hc);
    for (const [kind, mpCost] of [['fixer', 1], ['chopper', 0]]) { Tn.pos = n0.key; Tn.start = n0.key; Tn.mp = 3; Tn.noMove = false; Tn.path = [n0.key]; Tn.left = {};
      if (kind === 'fixer') { P2.items[0] = { t: 'fixer', id: 'helicopter', used: false }; P2.contacts[0] = null; } else { P2.items[0] = null; P2.contacts[0] = { id: 'chopper', cost: 3, step: 'T', t: 'contact', used: false }; }
      const o = X.execOptions(S2, P2, 'travel').find(o => (o.a === kind || (kind === 'chopper' && o.a === 'contact')) && o.to != null && !o.free && !o.keep);
      X.applyExec(S2, P2, o); T(`${kind}: PM gastados`, 3 - Tn.mp, mpCost); T(`${kind}: llega al destino`, Tn.pos, g.nodes[o.to].key); T(`${kind}: marca la loseta dejada`, !!Tn.left[Number(hc)], true); }
    X.viab = undefined; }
  // ---- Contactos: coste exacto (con dinero reservado para la Visita) ----
  { const S2 = toTravel(seed); const P2 = S2.players[S2.pending.player]; P2.power = null; P2.mission = null; const Tn = S2.turn; P2.cb = { bottom: 2, red: 0, blue: 7 };
    P2.contacts[0] = { id: 'informer', cost: 3, step: 'T', t: 'contact', used: false, star: false };
    const has = (m, r) => { P2.money = m; Tn.reserve = r; return X.execOptions(S2, P2, 'travel').filter(o => o.a === 'contact' && o.slot === 0 && !o.free && !o.keep).length; };
    T('informer $2k de $3k', has(2, 0), 0); T('informer $3k exactos', has(3, 0), 1); T('informer $4k', has(4, 0), 1); T('informer $3k con 1 reservado', has(3, 1), 0); T('informer $4k con 1 reservado', has(4, 1), 1); Tn.reserve = 0;
    // contactsCountable: sólo Contactos (no Activos ni Esposas), hasta 5 casillas
    P2.contacts = [{ t: 'contact', id: 'medic' }, { t: 'asset', id: 'heal' }, { t: 'cuffs' }, { t: 'contact', id: 'jetski' }, null]; T('contactos contables', E.contactsCountable(P2), 2); P2.contacts = [1, 2, 3, 4, 5].map(i => ({ t: 'contact', id: 'c' + i })); T('5 contactos', E.contactsCountable(P2), 5); }
}
// ---- Ingresos: oferta de desbloqueo ($3k, Notoriedad 1-2) ----
for (const seed of [4, 17]) {
  const S = toTravel(seed, 3); const P = S.players[0]; P.power = null; const off = () => { S.pending = null; S.q.length = 0; E.STEP.offerUnlock.run(S, { pid: P.id }); return !!(S.pending && S.pending.kind === 'unlock_offer'); };
  for (const [m, exp] of [[2, false], [3, true], [4, true]]) { P.money = m; T(`desbloqueo con $${m}k`, off(), exp); }
  P.money = 99; const keep = P.items.slice(), kc = P.contacts.slice(); P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; T('sin activos bloqueados no se ofrece', off(), false); P.items = keep; P.contacts = kc;
  const tr = D.NOTORIETY[S.side]; T('1ª línea de umbral en 2 (Notoriedad 1 o 2)', tr.thresholds[0], 2);
  for (const [lvl, exp] of [[1, true], [2, true], [3, false], [5, false]]) { S.day = 2; S.q.length = 0; S.pending = null; S.players.forEach(p => { p.level = lvl; p.escaped = false; p.arrested = false; }); E.STEP.income.run(S); T(`ingresos: oferta con Notoriedad ${lvl}`, S.q.filter(s => s.s === 'offerUnlock').length > 0, exp); }
  S.q.length = 0; S.players.forEach(p => { p.level = 1; }); S.players[1].escaped = true; S.players[2].arrested = true; E.STEP.income.run(S); T('no se ofrece a huidos/arrestados', S.q.filter(s => s.s === 'offerUnlock').map(s => s.a.pid), S.order.filter(id => !S.players[id].bot && id === 0));
}
// ---- Objetivos de misión (mod, textos de MISSIONS) ----
{
  const S = toTravel(9, 3); const P = S.players[0]; P.cuffs = 0; const cd = (id, star) => ({ t: 'contact', id, star: !!star, used: false });
  const set = (card, f) => { P.mission = { card, revealed: false, used: false }; P.extraDay = 0; P.unlocked = [{ id: 'extra', used: false }]; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.vis = { biz: {}, sh: {}, bonusBiz: [false, false], bonusSh: false }; P.level = 1; f && f(); return PW.missionDone(S, P); };
  // B1: 2 acciones extra gastadas en un día / 3 cartas con estrella
  T('B1: nada', set('B1'), false); T('B1: 1 extra', set('B1', () => P.extraDay = 1), false); T('B1: 2 extras', set('B1', () => P.extraDay = 2), true);
  T('B1: 2 estrellas', set('B1', () => { P.contacts[0] = cd('a', 1); P.contacts[1] = cd('b', 1); }), false); T('B1: 3 estrellas', set('B1', () => { P.contacts[0] = cd('a', 1); P.contacts[1] = cd('b', 1); P.contacts[2] = cd('c', 1); }), true);
  T('B1: 3 cartas pero 2 con estrella', set('B1', () => { P.contacts[0] = cd('a', 1); P.contacts[1] = cd('b', 1); P.contacts[2] = cd('c', 0); }), false);
  // B2: 5 activos desbloqueados / 3 fichas de equipo boca arriba
  T('B2: 4 activos', set('B2', () => P.unlocked = [1, 2, 3, 4].map(i => ({ id: 'x' + i }))), false); T('B2: 5 activos', set('B2', () => P.unlocked = [1, 2, 3, 4, 5].map(i => ({ id: 'x' + i }))), true);
  T('B2: 2 equipos', set('B2', () => { P.items[0] = { t: 'equip', id: 'vest', used: false }; P.items[1] = { t: 'equip', id: 'hat', used: false }; }), false);
  T('B2: 3 equipos boca arriba', set('B2', () => { P.items[0] = { t: 'equip', id: 'vest', used: false }; P.items[1] = { t: 'equip', id: 'hat', used: false }; P.items[2] = { t: 'equip', id: 'helmet', used: false }; }), true);
  T('B2: equipo girado no cuenta', set('B2', () => { P.items[0] = { t: 'equip', id: 'vest', used: false }; P.items[1] = { t: 'equip', id: 'hat', used: false }; P.items[2] = { t: 'equip', id: 'helmet', used: true }; }), false);
  // R1: visitar 2 Casas Seguras / Notoriedad 7
  T('R1: 1 casa', set('R1', () => P.vis.sh = { sh1: 'x' }), false); T('R1: 2 casas', set('R1', () => P.vis.sh = { sh1: 'x', sh2: 'x' }), true); T('R1: nivel 6', set('R1', () => P.level = 6), false); T('R1: nivel 7', set('R1', () => P.level = 7), true);
  // K1: 3 negocios de un grupo / 3 cartas sin estrella
  const grp = D.GROUPS[0]; T('K1: grupo incompleto', set('K1', () => grp.slice(0, grp.length - 1).forEach(b => P.vis.biz[b] = 'x')), false); T('K1: grupo completo', set('K1', () => grp.forEach(b => P.vis.biz[b] = 'x')), true);
  T('K1: 2 cartas sin estrella', set('K1', () => { P.contacts[0] = cd('a'); P.contacts[1] = cd('b'); }), false); T('K1: 3 cartas sin estrella', set('K1', () => { P.contacts[0] = cd('a'); P.contacts[1] = cd('b'); P.contacts[2] = cd('c'); }), true);
  T('K1: 3 cartas con 1 estrella', set('K1', () => { P.contacts[0] = cd('a'); P.contacts[1] = cd('b'); P.contacts[2] = cd('c', 1); }), false);
  // K2: ingresos de 2 negocios / 1 Taquilla y 1 Salida
  T('K2: 1 ingreso', set('K2', () => P.vis.biz = { bar: 'I', gym: 'x' }), false); T('K2: 2 ingresos', set('K2', () => P.vis.biz = { bar: 'I', gym: 'I' }), true);
  T('K2: sólo taquilla', set('K2', () => P.items[0] = { t: 'locker', id: 1 }), false); T('K2: taquilla y salida', set('K2', () => { P.items[0] = { t: 'locker', id: 1 }; P.items[1] = { t: 'exit', id: 1 }; }), true);
}
// ---- Umbral (pág. 20): quién mueve un Policía, y B1.2 ----
{
  const S = toTravel(6, 4); const [A, B, Cc, Dd] = S.players.filter(p => !p.bot); S.q.length = 0; S.pending = null;
  A.level = 4; B.level = 2; Cc.level = 4; Dd.level = 1; B.arrested = false; Cc.arrested = false; Dd.arrested = false; for (const p of [A, B, Cc, Dd]) p.escaped = false;
  const movers = (k) => { S.q.length = 0; E.STEP.threshold.run(S, { pid: A.id, k }); return S.q.filter(s => s.s === 'movePolice').map(s => s.a.of).sort(); };
  T('umbral: sólo con MENOS notoriedad', movers(0), [B.id, Dd.id].sort()); Dd.arrested = true; T('umbral: el arrestado no mueve', movers(0), [B.id]); Dd.arrested = false; Dd.escaped = true; T('umbral: el huido sigue contando', movers(0), [B.id, Dd.id].sort()); Dd.escaped = false;
  for (const [k, n, disc] of [[0, 1, false], [1, 2, false], [2, 1, true]]) { S.q.length = 0; E.STEP.threshold.run(S, { pid: A.id, k }); const u = S.q.find(s => s.s === 'unlockN'); T(`umbral ${k + 1}: desbloquea ${n}`, u && u.a.n, n); T(`umbral ${k + 1}: disco`, S.q.some(s => s.s === 'gainDisc'), disc); }
  // B1.2: quien no va el primero puede intercambiar su posición
  for (const p of S.players) p.mission = null; const second = S.order[1], first = S.order[0];
  S.players[first].mission = { card: 'B1', revealed: true, ab: 2, used: false }; S.q.length = 0; E.STEP.swapOrder.run(S); T('B1.2: el primero no puede', S.q.filter(s => s.s === 'swapAsk').length, 0);
  S.players[first].mission = null; S.players[second].mission = { card: 'B1', revealed: true, ab: 2, used: false }; S.q.length = 0; E.STEP.swapOrder.run(S); T('B1.2: el segundo sí', S.q.filter(s => s.s === 'swapAsk').map(s => s.a.pid), [second]);
}

// ---- Escape sólo el DÍA 3, por una salida abierta, pagando el coste; Scar; misión: revelar; ajuste de notoriedad; Kitty con 1 marcador ----
{
  const S = toTravel(8, 3); grow(S, 30, lcg(8)); const g = K.G(S); const P = S.players[S.pending.player]; const Tn = S.turn; X.viab = undefined;
  const exits = g.nodes.filter(n => n.kind === 'loc' && /^exit\d$/.test(n.name));
  if (exits.length) { const ex = exits[0]; const id = Number(ex.name.slice(4)); Tn.pos = ex.key; Tn.start = ex.key; Tn.mp = 0; Tn.noMove = false; const TV = require('../src/turn');
    const can = (day, patrol, blocked, money) => { S.day = day; S.patrol[id] = patrol; S.blocked[id] = blocked; P.money = money; return TV.travelOptions(S, P).some(o => o.a === 'escape'); }; const cost = TV.escapeCost(S, P);
    T('escapar: día 3, abierta, con dinero justo', can(3, 1, false, cost), true); T('escapar con $1k menos: la opción existe (pág. 21: sin dinero te arrestan; oracle87 comprueba el arresto)', can(3, 1, false, cost - 1), true); T('escapar: día 2', can(2, 1, false, 99), false); T('escapar: día 1', can(1, 1, false, 99), false);
    T('escapar: salida bloqueada', can(3, 1, true, 99), false); T('escapar: salida con 2 patrullas', can(3, 2, true, 99), false); T('escapar: sin patrulla (0)', can(3, 0, false, 99), false); }
  X.viab = savedViab;
}
{
  const S = toTravel(8, 3); const P = S.players[S.pending.player]; const Tn = S.turn; Tn.av = { list: [{ cell: Object.keys(S.city).map(Number)[0], t: 'C', id: 1 }] };
  P.power = 'scar'; P.money = 10; P.gas = 2; S.gasStore = 3; X.applyExec(S, P, { a: 'scar', cell: Tn.av.list[0].cell, t: 'C' }); T('Scar: paga $2k, descarta 1 bidón y vuelve a la tienda', [P.money, P.gas, S.gasStore], [8, 1, 4]);
  // misión: se revela al cumplirla (sólo si aún no estaba revelada y se cumple)
  const R = (rev, done) => { P.mission = { card: 'R1', revealed: rev, used: false }; P.vis.sh = done ? { sh1: 'x', sh2: 'x' } : {}; P.level = 1; S.pending = null; S.q.length = 0; PW.STEP ? 0 : 0; E.STEP.missionCheck.run(S, { pid: P.id }); return [!!P.mission.revealed, !!(S.pending && S.pending.kind === 'mission_pick')]; };
  T('misión cumplida: se revela y se elige habilidad', R(false, true), [true, true]); T('misión sin cumplir: nada', R(false, false), [false, false]); T('misión ya revelada: no se repite', R(true, true), [true, false]);
  // Kitty con exactamente 1 marcador de control: controla la banda inicial
  const K1 = toTravel(2, 3); const hq = K.findLoc(K1, 'ganghq'); const Pk = K1.players[0]; Pk.money = 10; Pk.gangMarkers = 1; Pk.gangs = 0; delete K1.gangCtl[hq]; K1.gangAt[hq] = 2; K1.powerPool = ['kitty']; K1.pending = { kind: 'pick_power', player: Pk.id }; E.act(K1, { a: 'power', id: 'kitty' });
  T('Kitty con 1 marcador controla la banda', [K1.gangCtl[hq], Pk.gangMarkers], [Pk.id, 0]);
  // ajuste de notoriedad en orden de turno: arrestados no; huidos sólo en la parte en que escaparon
  const S2 = toTravel(5, 4); const hs = S2.players.filter(p => !p.bot); for (const p of hs) { p.arrested = false; p.escaped = false; } hs[1].arrested = true; hs[2].escaped = true; hs[2].escapedPart = 999; hs[3].escaped = true; hs[3].escapedPart = S2.day * 10 + S2.part;
  S2.q.length = 0; E.STEP.adjustNoto.run(S2); T('ajuste: sólo no-arrestados y huidos en esta parte', S2.q.filter(s => s.s === 'adjustOne').map(s => s.a.pid).sort(), [hs[0].id, hs[3].id, ...S2.players.filter(p => p.bot).map(p => p.id)].filter(id => S2.order.includes(id)).sort());
}
console.log('ok', ok, 'fallos', bad); for (const f of fails.slice(0, 15)) console.log('  ✗', f);
process.exit(bad ? 1 : 0);
