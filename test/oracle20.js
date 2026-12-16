// Oráculo independiente nº20: HERIDAS Y ESPOSAS (reglamento 2022, pág. 12-13). Texto transcrito:
// «For each Police Officer you are unable to avoid, you suffer a Wound: move one of your cubes in the Green Wounds box to the Red Wounds box. When your Green Wounds box is empty and you take another Wound:
//  1. Take a Handcuffs card and place it on the rightmost space on the bottom of your Player board that does not currently have a Handcuffs card on it. This space is blocked for the remainder of the game.
//     a. If the space had an Asset tile on it, discard that tile. b. If the space had a Contact card on it, cover it with the Handcuffs card.
//  2. Move one of your cubes from the Red Wounds box back to the Green Wounds box. If you take multiple Wounds at the same time, resolve each Wound separately.
//  Note: You may rearrange the position of your Asset tiles on your Contact spaces at any time. Therefore, when you take a Handcuffs card, you choose which Asset tile to lose.»
// Componentes: 10 cartas de Esposas en total; 5 espacios en la fila de Contactos. Sólo se leen los estados antes/después; las decisiones se fuerzan para ejercitar todos los casos.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 40), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const snap = P => ({ g: P.wounds.green, r: P.wounds.red, c: P.cuffs, row: P.contacts.map(x => x ? (x.t === 'asset' ? 'A:' + x.id : x.t === 'cuffs' ? 'H' + (x.card ? '+c' : '') : 'C') : '-') });
let LEFT = null;
const _tw = E.takeWound;
function check(S, P, before, n, tag) {
  // Reglas: simulación independiente sobre el estado previo (los Activos se cuentan como conjunto: la elección es del jugador)
  let g = before.g, r = before.r, c = before.c, row = before.row.slice(), lost = [], pend = null;
  const supply = 10 - S.players.reduce((q, p) => q + (p === P ? before.c : p.cuffs), 0);
  let sup = supply;
  for (let i = 0; i < n; i++) {
    if (g > 0) { g--; r++; continue; }
    if (c < 5 && sup > 0) { c++; sup--; const idx = 5 - c; const was = row[idx]; row[idx] = 'H'; if (was && was.startsWith('A:')) lost.push(was); }
    r--; g++;
  }
  return { g, r, c, lost };
}
function wounds(S, P, n, tag) {
  const b = snap(P); const exp = check(S, P, b, n, tag);
  const assetsBefore = b.row.filter(x => x.startsWith('A:')).map(x => x.slice(2)).sort();
  // ejecutar resolviendo las decisiones de Esposas con elecciones aleatorias
  _tw.call(E, S, P, n); let guard = 0; const opts = [];
  while (S.pending && S.pending.kind === 'cuff_asset' && guard++ < 12) { const o = E.options(S); const p = S.pending;
    const cand = [...new Set(P.contacts.slice(0, 5 - P.cuffs + 1 + 0).filter(x => x && x.t === 'asset').map(x => x.id))]; // Activos que quedan en espacios no esposados + el pendiente
    const want = [...new Set(P.contacts.filter(x => x && x.t === 'asset').map(x => x.id).concat([p.a0.id]))].sort();
    if (JSON.stringify(o.map(x => x.id).sort()) !== JSON.stringify(want)) V('ESPOSAS: el jugador elige entre TODOS sus Activos de la fila de Contactos', `${o.map(x => x.id)} vs ${want}`);
    if (o.length < 2) V('ESPOSAS: sólo hay decisión si hay ≥2 Activos distintos', o.length);
    C('decision-esposas'); const pick = o[Math.floor(rnd() * o.length)]; S.pending = null; E.DEC.cuff_asset.apply(S, pick, p); opts.push(pick.id); }
  // la primera Esposa que cae sobre un Activo habiendo ≥2 Activos distintos a su izquierda/en su espacio exige decisión del jugador
  { let g = b.g, c = b.c; let need = false; for (let i = 0; i < n && !need; i++) { if (g > 0) { g--; continue; } if (c < 5 && 10 - S.players.reduce((q, p) => q + (p === P ? b.c : p.cuffs), 0) > 0) { c++; const idx = 5 - c; if (b.row[idx].startsWith('A:') && new Set(b.row.slice(0, idx + 1).filter(x => x.startsWith('A:'))).size >= 2) need = true; break; } g++; }
    if (need && !opts.length) V('ESPOSAS: con ≥2 Activos distintos el jugador ELIGE cuál pierde (el motor no puede decidir por él)', JSON.stringify(b)); }
  const a = snap(P);
  if (a.g !== exp.g || a.r !== exp.r || a.c !== exp.c) V('HERIDAS: cubos Verde/Rojo y nº de Esposas según el reglamento', `${JSON.stringify({ g: a.g, r: a.r, c: a.c })} vs ${JSON.stringify({ g: exp.g, r: exp.r, c: exp.c })} (n=${n}, antes ${JSON.stringify(b)})`);
  // activos perdidos: tantos como Esposas que cayeron sobre un Activo o más (con elección, los Activos que quedan son los totales menos los perdidos)
  const assetsAfter = a.row.filter(x => x.startsWith('A:')).map(x => x.slice(2)).sort();
  const lostN = assetsBefore.length - assetsAfter.length;
  if (lostN < 0) V('ESPOSAS: nunca se ganan Activos', `${assetsBefore} -> ${assetsAfter}`);
  // cada Esposa tapa un espacio distinto, de derecha a izquierda, sin huecos
  let k = 0; for (let i = 4; i >= 0; i--) if (a.row[i].startsWith('H')) k++; if (k !== a.c) V('ESPOSAS: espacios bloqueados = nº de Esposas (de derecha a izquierda)', JSON.stringify(a.row));
  for (let i = 5 - a.c; i < 5; i++) if (!a.row[i].startsWith('H')) V('ESPOSAS: bloquean los espacios más a la derecha', JSON.stringify(a.row));
  // un Activo desaparecido se descartó (no queda en otra parte); la cantidad perdida = nº de Esposas puestas con Activo encima o con Activos tras reordenar
  const placed = a.c - b.c; if (lostN > placed) V('ESPOSAS: no se pierden más Activos que Esposas puestas', `${lostN} > ${placed}`);
  const contactsBefore = b.row.filter(x => x === 'C' || x === 'H+c').length, contactsAfter = a.row.filter(x => x === 'C' || x === 'H+c').length;
  if (contactsAfter !== contactsBefore) V('ESPOSAS: los Contactos tapados siguen en el tablero (cubiertos, no descartados)', `${contactsBefore} -> ${contactsAfter}`);
  C('heridas-' + tag); if (exp.c > b.c) C('esposas-puestas'); return a;
}
let rnd = mkRng(11);
// enganche en los puntos de herida del motor y modo estrés
E.takeWound = function (S, P, n = 1) { if (LEFT === 'inner') return _tw.call(this, S, P, n); wounds(S, P, n, 'juego'); };
// (el enganche anterior ejecuta el original sobre el estado; las decisiones pendientes se resuelven dentro)
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919, upgrade: g % 3 ? { missions: true } : {} }); const pol = new AI.Policy(W, { tau: 0.9, eps: 0.1, rng: mkRng(g * 5) });
  E.advance(S); let n = 0;
  while (!S.over && n++ < 30000) {
    // estrés: a veces, antes de actuar, el jugador sufre varias heridas fuera de turno para llegar a las Esposas
    if (!S.pending || S.pending.kind !== 'announce') { if (n % 40 === 0) { const P = S.players.filter(p => !p.bot && !p.escaped && !p.arrested)[0]; if (P && !S.pending.kind.startsWith('cuff')) { const keep = S.pending; S.pending = null; wounds(S, P, 1 + Math.floor(rnd() * 5), 'estres'); if (!S.pending) S.pending = keep; else { /* decisión de esposas pendiente ya resuelta dentro */ S.pending = keep; } } } }
    try { E.act(S, pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; } }
  games++; }
console.log('partidas', games); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
