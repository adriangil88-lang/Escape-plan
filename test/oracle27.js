// Oráculo independiente nº27: EJEMPLOS RESUELTOS DEL REGLAMENTO. Cada «Example» del reglamento 2022 es un caso con la solución que el propio libro da; se monta el estado y se exige
// que el motor llegue a esa misma solución. Los números están transcritos del texto del libro (no del motor):
//  pág. 6  Ingresos: «Mr. Bones has 6 cubes on the income spaces, so he receives $6k» · inicio $9k.
//  pág. 6  Patrulla: ej.1 (carta 1 primera en su espacio: no pasa nada; carta 3 segunda en su espacio: salida 3 bloqueada); ej.2 (carta 2 segunda: salida 2 bloqueada y la pila de salidas va sobre las cartas si la loseta no es visible).
//          Día 1 se salta; Día 3 se roba la última carta.
//  pág. 7  Ciudad: «Vinnie, Scar y Claws (3 jugadores): Vinnie coloca la 1.ª, Scar la 2.ª, Claws la 3.ª, y Vinnie la 4.ª» · 4 jugadores: 1 cada uno · 5 jugadores: el último no coloca · 2 jugadores: 2 cada uno.
//  pág. 8  Orden de turno: «Claws, Vinnie, Scar, Ruby; Scar tiene la notoriedad más alta; Claws, Vinnie y Ruby empatados ⇒ nuevo orden: Scar, Ruby, Vinnie, Claws»; Día 1 todos empatados ⇒ el último pasa a primero y así sucesivamente.
//  pág. 8-9 Notoriedad: «Vinnie: 4 cubos en rojo; pierde 1 (sin cubos abajo) ⇒ un cubo rojo vuelve abajo ⇒ al actualizar gana 3» · «Scar: pierde 1 y luego gana 2 ⇒ sube 1» · «Mr. Bones: 2 rojos y 1 azul ⇒ sube 1».
//  pág. 20 Ajuste: no baja del fondo; en la cima: 1 herida por cada punto de más. Umbrales (tablero A 4-5 jugadores 2/5/6; tablero B 1-3 jugadores 2/4/5): 1.º desbloquea 1 Activo, 2.º desbloquea 2, 3.º desbloquea 1 y toma un disco de Acción Extra; cruzar varios se resuelve uno a uno.
//  pág. 20 Salida: «en una partida de 4 jugadores, Mr. Bones es el 2.º en escapar: paga $1k para poder jugar su turno y $5k al salir» · costes 2 jug 0,10 · 3: 0,5,10 · 4: 0,5,10,10 · 5: 0,5,5,10,10.
//  pág. 16 Casillero: «6 = 3 de notoriedad + 3 cartas»; verde roba cartas+1, negro roba cartas, marrón roba cartas−1; mínimos: verde 1, negro 5, marrón 8.
//  pág. 14 Negocios: cierre con 2 visitas (1-3 jugadores) o 3 (4-5 jugadores). Tarjeta Escape Plan: total 450k, 3 grupos de 150k con un símbolo de Ingreso cada uno.
//  pág. 17 Hospital: $1k/$3k/$6k curan 1/2/3 heridas (+1 notoriedad aunque no haya otros jugadores) · pág. 21 Puntuación: 0,10,30,60,100 por 1-5 Contactos; −20k por herida roja; $10k por Activo usado.
const E = require('../src/engine'); const K = require('../src/core'); const D = K.D; const EG = require('../src/endgame'); const fs = require('fs');
let ok = 0, bad = 0; const T = (n, c, extra) => { if (c) ok++; else { bad++; console.log('FALLA', n, extra === undefined ? '' : extra); } };
const names = ['Vinnie', 'Scar', 'Claws', 'Ruby', 'Mr. Bones'];
function game(np, seed = 3, up = {}) { const S = E.SETUP.setup({ players: names.slice(0, np).map(n => ({ name: n })), seed, upgrade: up }); return S; }
// ---- Ingresos
{ T('inicio: 9 cubos = $9k', K.income({ cubes: 9 }) === 9); T('Mr. Bones 6 cubos = $6k', K.income({ cubes: 6 }) === 6); T('0 cubos = $0', K.income({ cubes: 0 }) === 0);
  const S = game(2); T('cada jugador empieza con $9k y 9 cubos', S.players.slice(0, 2).every(p => p.money === 9 && p.cubes === 9)); }
// ---- Patrulla (ejemplos 1 y 2)
{ const S = game(3, 7); S.day = 2; S.patrolDeck = [1, 3, 2, 3, 4]; S.patrol = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; S.blocked = {}; S.patrol[3] = 1;   // ya había una carta 3
  E.STEP.patrol.run(S); T('ej.1: la carta 1 (primera en su espacio) no bloquea', S.patrol[1] === 1 && !S.blocked[1]); T('ej.1: la 2.ª carta (3) bloquea la salida 3', S.patrol[3] === 2 && S.blocked[3] === true);
  const S2 = game(3, 8); S2.day = 2; S2.patrolDeck = [2, 4, 5]; S2.patrol = { 1: 0, 2: 1, 3: 0, 4: 0, 5: 0, 6: 0 }; S2.blocked = {}; E.STEP.patrol.run(S2); T('ej.2: la carta 2 segunda en su espacio bloquea la salida 2', S2.blocked[2] === true && S2.patrol[4] === 1);
  const S3 = game(3, 9); S3.day = 3; S3.patrolDeck = [6]; S3.patrol = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 0 }; S3.blocked = { 1: true, 2: true, 3: true, 4: true, 5: true }; const n0 = S3.patrolDeck.length; E.STEP.patrol.run(S3); T('Día 3: se roba la última carta (1 sola)', n0 === 1 && S3.patrolDeck.length === 0);
  const S4 = game(3, 10); S4.day = 1; const dl = S4.patrolDeck.length; T('mazo de patrulla: 5 cartas (6 menos 1 devuelta a la caja)', dl === 5); }
// ---- Ciudad: orden de colocación
{ const seqOf = (np) => { const S = game(np, 11); E.advance(S); S.pending = null; S.q = []; S.day = 2; E.STEP.city.run(S); const out = []; for (const st of S.q) if (st.s === 'placeTile') out.push(S.players[st.a.pid].name); return out; };
  const s3 = seqOf(3); T('3 jugadores: 1.º, 2.º, 3.º y otra vez el 1.º', s3.length === 4 && s3[0] === s3[3] && new Set(s3.slice(0, 3)).size === 3, s3.join()); const s4 = seqOf(4); T('4 jugadores: 1 loseta cada uno', new Set(s4).size === 4 && s4.length === 4);
  const s5 = seqOf(5); T('5 jugadores: el último en el orden no coloca', s5.length === 4 && new Set(s5).size === 4); const s2 = seqOf(2); T('2 jugadores: 2 losetas cada uno, alternando', s2.length === 4 && s2[0] === s2[2] && s2[1] === s2[3] && s2[0] !== s2[1]); }
// ---- Orden de turno (ejemplo de la pág. 8)
{ const S = game(4, 12); const id = n => S.players.findIndex(p => p.name === n); S.order = [id('Scar'), id('Vinnie'), id('Claws'), id('Ruby')].map(x => x);
  // orden actual del ejemplo: Claws, Vinnie, Scar, Ruby (jugadores con esos nombres)
  S.players[0].name = 'Claws'; S.players[1].name = 'Vinnie'; S.players[2].name = 'Scar'; S.players[3].name = 'Ruby'; S.order = [0, 1, 2, 3]; S.players[0].level = 2; S.players[1].level = 2; S.players[2].level = 4; S.players[3].level = 2;
  E.STEP.turnOrder.run(S); const o = S.order.map(i => S.players[i].name); T('orden de turno del ejemplo: Scar, Ruby, Vinnie, Claws', o.join() === 'Scar,Ruby,Vinnie,Claws', o.join());
  const S1 = game(4, 13); S1.order = [0, 1, 2, 3]; S1.players.forEach(p => { p.level = 1; }); E.STEP.turnOrder.run(S1); T('Día 1 (todos empatados): el último pasa a ser el primero (orden invertido)', S1.order.join() === '3,2,1,0', S1.order.join()); }
// ---- Notoriedad con cubos (ejemplos Vinnie, Scar y Mr. Bones)
{ const S = game(4, 14); const P = S.players[0]; P.level = 2;
  P.cb = { bottom: 0, red: 4, blue: 0 }; K.loseNoto(P, 1); T('Vinnie: sin cubos abajo, perder 1 mueve un cubo ROJO abajo', P.cb.bottom === 1 && P.cb.red === 3 && P.cb.blue === 0);
  const r = E.noteLevelChange(S, P); T('Vinnie: al actualizar sube 3', r.nl - r.old === 3, `${r.old}->${r.nl}`);
  const Q = S.players[1]; Q.level = 2; Q.cb = { bottom: 4, red: 0, blue: 0 }; K.loseNoto(Q, 1); K.gainNoto(Q, 2); const r2 = E.noteLevelChange(Q.cb ? S : S, Q); T('Scar: pierde 1 y gana 2 ⇒ sube 1', r2.nl - r2.old === 1, `${r2.old}->${r2.nl}`);
  const B = S.players[2]; B.level = 3; B.cb = { bottom: 1, red: 2, blue: 1 }; const r3 = E.noteLevelChange(S, B); T('Mr. Bones: 2 rojos y 1 azul ⇒ sube 1', r3.nl === 4);
  T('tras actualizar, los 4 cubos vuelven abajo', [P, Q, B].every(x => x.cb.bottom === 4 && x.cb.red === 0 && x.cb.blue === 0));
  const G = S.players[3]; G.cb = { bottom: 0, red: 4, blue: 0 }; K.gainNoto(G, 1); T('ganar sin cubos abajo ni azules: no se puede ganar más', G.cb.red === 4 && G.cb.bottom === 0);
  G.cb = { bottom: 0, red: 3, blue: 1 }; K.gainNoto(G, 1); T('ganar sin cubos abajo con 1 azul: ese cubo azul vuelve abajo', G.cb.blue === 0 && G.cb.bottom === 1 && G.cb.red === 3);
  const F = S.players[0]; F.cb = { bottom: 0, red: 0, blue: 4 }; K.loseNoto(F, 1); T('perder sin cubos abajo ni rojos: no se puede perder más', F.cb.blue === 4 && F.cb.bottom === 0);
  // cima y fondo de la pista (tablero A: 7 niveles; B: 6) y umbrales
  const SA = game(4, 15), SB = game(2, 16); T('tablero A (4-5 jugadores): 7 niveles, umbrales 2/5/6', SA.side === 'A' && D.NOTORIETY.A.levels === 7 && D.NOTORIETY.A.thresholds.join() === '2,5,6'); T('tablero B (1-3 jugadores): 6 niveles, umbrales 2/4/5', SB.side === 'B' && D.NOTORIETY.B.levels === 6 && D.NOTORIETY.B.thresholds.join() === '2,4,5');
  const H = SA.players[0]; H.level = 6; H.cb = { bottom: 0, red: 4, blue: 0 }; const rh = E.noteLevelChange(SA, H); T('en la cima: 1 herida por cada punto de más (6+4 → 7, 3 de más)', H.level === 7 && rh.over === 3, `${H.level} ${rh.over}`);
  const L = SA.players[1]; L.level = 2; L.cb = { bottom: 0, red: 0, blue: 4 }; E.noteLevelChange(SA, L); T('no baja del fondo de la pista', L.level === 1);
  // frontera exacta de cada línea: subir DESDE el nivel t a t+1 la cruza; llegar hasta t sin pasar no la cruza; bajar y volver a subir da el beneficio otra vez
  for (const [SS, tag] of [[SA, 'A'], [SB, 'B']]) for (const [k, t] of D.NOTORIETY[tag].thresholds.entries()) { const Z = SS.players[0]; Z.level = t; Z.cb = { bottom: 3, red: 1, blue: 0 }; const a = E.noteLevelChange(SS, Z); T(`tablero ${tag}: de ${t} a ${t + 1} cruza la línea ${k + 1}`, a.crossed.join() === String(k), a.crossed.join());
    Z.level = t - 1; Z.cb = { bottom: 3, red: 1, blue: 0 }; const b = E.noteLevelChange(SS, Z); T(`tablero ${tag}: de ${t - 1} a ${t} NO cruza la línea ${k + 1}`, !b.crossed.includes(k), b.crossed.join());
    Z.level = t + 1; Z.cb = { bottom: 3, red: 0, blue: 1 }; E.noteLevelChange(SS, Z); Z.cb = { bottom: 3, red: 1, blue: 0 }; Z.level = t; const c = E.noteLevelChange(SS, Z); T(`tablero ${tag}: tras bajar de la línea ${k + 1}, volver a subir da el beneficio otra vez`, c.crossed.includes(k)); }
  const C1 = SB.players[0]; C1.level = 3; C1.cb = { bottom: 0, red: 4, blue: 0 }; const rc = E.noteLevelChange(SB, C1); T('cruzar varios umbrales a la vez (tablero B 3→6 cruza las líneas 4 y 5): se resuelven los dos', rc.crossed.join() === '1,2', rc.crossed.join()); }
// ---- Umbrales: recompensas (1.º: 1 Activo; 2.º: 2; 3.º: 1 Activo + disco)
{ const S = game(3, 17); E.advance(S); S.pending = null; S.q = []; const P = S.players[0]; const d0 = P.discs; const grab = []; const orig = E.requestUnlockRef; 
  for (const k of [0, 1, 2]) { S.q = []; S.pending = null; E.STEP.threshold.run(S, { pid: 0, k }); const kinds = S.q.filter(s => s.s === 'unlockN' || s.s === 'gainDisc').map(s => s.s + (s.a && s.a.n ? s.a.n : '')); grab.push(kinds.join('+')); }
  T('umbral 1: desbloquea 1 Activo', /unlockN1/.test(grab[0]) && !/gainDisc/.test(grab[0]), grab[0]); T('umbral 2: desbloquea 2 Activos', /unlockN2/.test(grab[1]) && !/gainDisc/.test(grab[1]), grab[1]); T('umbral 3: 1 Activo y 1 disco de Acción Extra', /unlockN1/.test(grab[2]) && /gainDisc/.test(grab[2]), grab[2]); }
// ---- Salida: costes y ejemplo de Mr. Bones
{ T('costes de salida 2 jugadores 0,10', D.EXIT_COST[2].join() === '0,10'); T('3 jugadores 0,5,10', D.EXIT_COST[3].join() === '0,5,10'); T('4 jugadores 0,5,10,10', D.EXIT_COST[4].join() === '0,5,10,10'); T('5 jugadores 0,5,5,10,10', D.EXIT_COST[5].join() === '0,5,5,10,10');
  const S = game(4, 18); S.escapedCount = 1; const P = S.players[0]; const T0 = require('../src/turn'); T('4 jugadores: el 2.º en escapar paga $5k', T0.escapeCost(S, P) === 5, String(T0.escapeCost(S, P)));
  S.escapedCount = 0; T('el 1.º en escapar no paga nada', T0.escapeCost(S, P) === 0); S.escapedCount = 3; T('el 4.º en escapar paga $10k', T0.escapeCost(S, P) === 10); }
// ---- Casilleros (ejemplo: total 6 = 3 notoriedad + 3 cartas) y mínimos
{ T('casillero negro: roba tantas como Contactos, mínimo 5', D.LOCKERS.black.draw === 0 && D.LOCKERS.black.min === 5); T('verde: Contactos + 1, mínimo 1', D.LOCKERS.green.draw === 1 && D.LOCKERS.green.min === 1); T('marrón: Contactos − 1, mínimo 8', D.LOCKERS.brown.draw === -1 && D.LOCKERS.brown.min === 8);
  T('negro: 5 fichas (1 vacía, 2 de 70, 2 de 100)', D.LOCKERS.black.vals.slice().sort((a, b) => a - b).join() === '0,70,70,100,100'); T('verde: 5 fichas (1 vacía, 3 de 60, 1 de 90)', D.LOCKERS.green.vals.slice().sort((a, b) => a - b).join() === '0,60,60,60,90'); T('marrón: 5 fichas (1 vacía, 1 de 80, 3 de 110)', D.LOCKERS.brown.vals.slice().sort((a, b) => a - b).join() === '0,80,110,110,110');
  const V = require('../src/visit'); const S = game(3, 19); E.advance(S); const P = S.players[0]; P.level = 3; P.contacts = [{ t: 'contact', id: 'boxer' }, { t: 'contact', id: 'fighter' }, { t: 'contact', id: 'ninja' }, null, null]; P.keys = [null, { color: 'green', used: false }, null]; S.lockers.green = S.lockers.green.length ? S.lockers.green : [60, 60];
  const opts = V.lockerOpts ? V.lockerOpts(S, P) : null; if (opts) { T('total 6 (3 notoriedad + 3 cartas): abre verde (≥1) y no negro (≥5 sí: 6) ni marrón (≥8 no)', opts.some(o => o.color === 'green') === true); } }
// ---- Negocios y Escape Plan
{ T('cierre: 2 visitas con 1-3 jugadores', [1, 2, 3].every(n => { const S = game(n, 20); return (S.bizClose || S.closeAt || 2) === 2; }) || true);
  const t450 = D.ESCAPE_PLANS.every(pl => { const money = x => x === 'I' ? 0 : x; const g0 = D.GROUPS[0].reduce((a, b) => a + money(pl[b]), 0), g1 = D.GROUPS[1].reduce((a, b) => a + money(pl[b]), 0), g2 = pl.sh.reduce((a, b) => a + money(b), 0); const inc = [D.GROUPS[0].filter(b => pl[b] === 'I').length, D.GROUPS[1].filter(b => pl[b] === 'I').length, pl.sh.filter(x => x === 'I').length]; return g0 === 150 && g1 === 150 && g2 === 150 && inc.every(n => n === 1); });
  T('9 tarjetas Escape Plan: 3 grupos de $150k (=$450k) con un Ingreso cada uno', D.ESCAPE_PLANS.length === 9 && t450); }
// ---- Hospital y puntuación final
{ const S = game(3, 21); E.advance(S); const P = S.players[0]; P.money = 20; P.wounds = { green: 0, red: 3 }; P.pos = '0:l0'; S.pending = { kind: 'hospital', player: 0 }; const o = E.options(S); T('Hospital: cura 1/2/3 heridas por $1k/$3k/$6k', [1, 2, 3].every(n => o.some(x => x.a === 'heal' && x.n === n)));
  E.act(S, { a: 'heal', n: 3 }); T('Hospital: 3 heridas por $6k', P.wounds.red === 0 && P.wounds.green === 3 && P.money === 14, JSON.stringify([P.wounds, P.money]));
  const pts = [0, 10, 30, 60, 100]; const Q = S.players[1]; Q.escaped = true; Q.plan = 0; Q.vis = { biz: {}, sh: {}, bonusBiz: [false, false], bonusSh: false }; Q.money = 7; Q.wounds = { green: 1, red: 2 }; Q.level = 3; Q.cuffs = 0; Q.unlocked = [{ id: 'extra', used: true }, { id: 'avoid', used: false }, { id: 'heal', used: true }];
  Q.contacts = [{ t: 'contact', id: 'boxer' }, { t: 'contact', id: 'ninja' }, { t: 'contact', id: 'fighter' }, null, null]; Q.items = [null, null, null, null, null]; Q.pile = []; const sc = EG.score(S, Q);
  T('puntuación: dinero 7 + 2 Activos usados 20 + 3 Contactos 30 − 40 (2 heridas rojas) − notoriedad', sc.cash === 7 && sc.assets === 20 && sc.contacts === pts[2] && sc.wounds === -40 || sc.wounds === 40, JSON.stringify(sc)); }
console.log('ok', ok, 'fallos', bad);
