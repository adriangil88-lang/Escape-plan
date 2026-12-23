// Oráculo independiente nº32: CONDICIONES LÍMITE (boundary) halladas por la PRUEBA DE MUTACIÓN (tools/mutate.js, auditoría nº14).
// Cada caso es un escenario construido a mano con la frontera exacta de una regla (igual, uno menos, uno más) y el resultado esperado transcrito del reglamento 2022:
//  · Gas Can (pág. 16): «up to 2 Gas Can tokens»; sólo si quedan en la tienda. · Iglesia (pág. 17): «You may pay $1k to lose 1 Notoriety» (Da Silva +1). · Hospital (pág. 17): pagar $1k/$3k/$6k sólo si hay Heridas rojas.
//  · Informer/Disguise: «lose 1 Notoriety» sólo es posible si hay algún cubo en la parte inferior o en la caja roja (pág. 9: «you cannot lose any more Notoriety this turn»).
//  · Medevac (pág. 24): sólo en el VIAJE, si no estás ya en el Hospital ni empezaste el turno allí. · Helicóptero/Banda (pág. 19/24): cuesta 1 PM → exige PM ≥ 1, no estar inmóvil y estar en un Helipuerto.
//  · Noche/Amanecer (pág. 8): quien no tenga disco no juega; los bots gastan disco y lo devuelven a la reserva. · Fin: la partida acaba cuando no queda ningún jugador humano en juego (pág. 20 «after all players have escaped (or been arrested)»).
const E = require('../src/engine'); const K = E.K; const X = require('../src/exec');
let ok = 0, bad = 0; const fails = [];
const T = (name, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; fails.push(`${name}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function base(np, seed, up) { const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: up || {} }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
function offered(S, step, P) { S.pending = null; S.q.length = 0; E.STEP[step].run(S, { pid: P.id }); return S.pending ? S.pending.kind + ':' + (S.pending.what || '') : null; }
for (const seed of [9, 21, 33]) {
  const S = base(3, seed); const P = S.players[S.pending.player];
  // ---- Gas Can ----
  for (const [gas, store, exp] of [[0, 6, 'opt:gas'], [1, 1, 'opt:gas'], [2, 6, null], [1, 0, null], [0, 0, null], [2, 0, null]]) { P.gas = gas; S.gasStore = store; T(`gas ${gas}/${store}`, offered(S, 'offerGas', P), exp); }
  // ---- Iglesia: $1k (Da Silva $2k) ----
  P.power = null; for (const [m, exp] of [[0, null], [1, 'opt:church'], [2, 'opt:church']]) { P.money = m; T(`iglesia $${m}`, offered(S, 'offerChurch', P), exp); }
  P.power = 'dasilva'; for (const [m, exp] of [[1, null], [2, 'opt:church']]) { P.money = m; T(`iglesia Da Silva $${m}`, offered(S, 'offerChurch', P), exp); } P.power = null;
  // ---- Hospital: sólo con Heridas rojas y $1k ----
  for (const [red, m, exp] of [[0, 99, null], [1, 0, null], [1, 1, 'hospital:'], [3, 99, 'hospital:']]) { P.wounds.red = red; P.wounds.green = 3 - Math.min(3, red); P.money = m; T(`hospital rojas ${red} $${m}`, offered(S, 'offerHospital', P), exp); }
  P.wounds.red = 0; P.wounds.green = 3;
  // ---- Informer / Disguise: se pueden usar aunque no queden cubos que perder (literal p. 19) ----
  for (const id of ['informer', 'disguise']) { const card = [...S.contactDeck, ...S.contactDisplay].find(c => c.id === id); if (!card) continue; P.contacts[0] = { ...card, t: 'contact', used: false }; P.money = 60; const sv = S.turn.reserve; S.turn.reserve = 0;
    const stage = card.step === 'A' ? 'avoid' : 'travel';
    for (const [bt, rd, exp] of [[0, 0, 1], [1, 0, 1], [0, 1, 1], [2, 2, 1]]) { P.cb = { bottom: bt, red: rd, blue: 9 - bt - rd }; const has = X.execOptions(S, P, stage).filter(o => o.a === 'contact' && o.slot === 0).length; T(`${id} cubos ${bt}/${rd}`, has, exp); }
    P.contacts[0] = null; S.turn.reserve = sv; P.cb = { bottom: 4, red: 0, blue: 0 }; }
  // ---- Medevac ----
  const md = [...S.contactDeck, ...S.contactDisplay].find(c => c.id === 'medevac');
  if (md) { P.contacts[0] = { ...md, t: 'contact', used: false }; P.money = 60; const T0 = S.turn; const hk = S.hospitalKey; const other = Object.keys(S.shAt)[0] || '1:l0';
    const run = (pos, start, noMove, stage) => { T0.pos = pos; T0.start = start; T0.noMove = noMove; return X.execOptions(S, P, stage).filter(o => o.a === 'contact' && o.slot === 0).length; };
    T('medevac viaje fuera del hospital', run(other, other, false, 'travel'), 1); T('medevac ya en el hospital', run(hk, other, false, 'travel'), 0); T('medevac empezó en el hospital', run(other, hk, false, 'travel'), 0);
    T('medevac inmóvil', run(other, other, true, 'travel'), 0); T('medevac en EVITAR no', run(other, other, false, 'avoid'), 0); P.contacts[0] = null; T0.pos = T0.start; T0.noMove = false; }
  // ---- Noche/Amanecer y bots ----
  { const S2 = base(2, seed); S2.part = 3; const H = S2.players.find(p => !p.bot); const B = S2.players.find(p => p.bot === 'sandra');
    S2.order = [H.id]; S2.turnIdx = 0; H.discs = 0; S2.pending = null; S2.q.length = 0; E.STEP.nextTurn.run(S2); T('noche sin disco: no se ofrece', S2.pending && S2.pending.kind, null);
    S2.turnIdx = 0; H.discs = 1; S2.discSupply = 7; S2.pending = null; S2.q.length = 0; E.STEP.nextTurn.run(S2); T('noche con 1 disco: se ofrece', S2.pending && S2.pending.kind, 'night_offer');
    for (const [d, part, exp] of [[0, 3, false], [1, 3, true], [0, 2, true], [0, 4, false], [2, 4, true]]) { S2.part = part; S2.order = [B.id]; S2.turnIdx = 0; B.discs = d; const sup = S2.discSupply = 8 - d; S2.pending = null; S2.q.length = 0; E.STEP.nextTurn.run(S2);
      const ran = S2.q.some(s => s.s === 'botTurn'); T(`bot parte ${part} discos ${d}: juega`, ran, exp); if (part >= 3 && d > 0) T('bot gasta 1 disco y vuelve a la reserva', [B.discs, S2.discSupply], [d - 1, sup + 1]); } }
  // ---- Fin de partida: sin humanos en juego ----
  { const S3 = base(3, seed); const hs = S3.players.filter(p => !p.bot); S3.order = S3.players.map(p => p.id); S3.turnIdx = 0;
    const end = () => { S3.pending = null; S3.q.length = 0; S3.turnIdx = 0; E.STEP.nextTurn.run(S3); return S3.q.some(s => s.s === 'endGame'); };
    T('hay humanos en juego: no acaba', end(), false);
    hs.forEach((h, i) => { if (i < hs.length - 1) h.arrested = true; }); T('queda 1 humano: no acaba', end(), false);
    hs[hs.length - 1].escaped = true; T('todos huidos/arrestados: acaba', end(), true); hs[hs.length - 1].escaped = false; hs[hs.length - 1].arrested = true; T('todos arrestados: acaba', end(), true);
    hs.forEach(h => { h.arrested = false; }); hs[0].escaped = true; hs.slice(1).forEach(h => h.arrested = true); T('uno huye y el resto arrestados: acaba', end(), true); }
}
console.log('ok', ok, 'fallos', bad); for (const f of fails.slice(0, 12)) console.log('  ✗', f);
process.exit(bad ? 1 : 0);
