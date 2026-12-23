// Oráculo independiente nº54 (auditoría nº35→36): FASE 3 · CIUDAD (pág. 7) en partidas reales IA-vs-IA de 1 a 5 jugadores.
// Transcrito: «Beginning with the first player and continuing in turn order, players place 1 new City tile from the display … until all 4 face-up tiles have been placed. In a 4-player game each player
// will place 1 tile. In games with fewer than 4 players the sequence repeats. In a 5-player game the player last in turn order does not get to place a tile.» «adjacent to at least 2 existing City tiles»
// «All Police Officers on the tile are moved along with it.» «Business (A) space: choose any available Business tile … Safe House (B) space: any available Safe House tile … Gang space: place 2 Gang members.»
// «After all 4 City tiles have been placed, flip the top tile of each City tile stack to form a new display. For each new face-up tile draw 2 Police Officers at random from the bag and place them on top.
// After placing, if any tile has 2 Police Officers of the same type, return 1 back to the bag (do not draw a replacement).»
const E = require('../src/engine'); const K = E.K; const D = K.D; const TILES = K.TILES;
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const TYPES = ['F', 'C', 'S']; // tipos de policía del reglamento (10 de cada uno)
let LOG = null, ROUND = null;
const oc = E.STEP.city.run; E.STEP.city.run = function (S, a) { if (LOG) { ROUND = { day: S.day, order: S.order.slice(), nHuman: S.players.filter(p => !p.bot).length, humans: S.players.filter(p => !p.bot).map(p => p.id), places: [], dispBefore: null }; LOG.push(ROUND); } return oc.apply(this, arguments); };
const op = E.DEC.place_tile.apply; E.DEC.place_tile.apply = function (S, act, p) {
  if (!ROUND) return op.apply(this, arguments);
  const d = S.display[act.stack]; const cellsBefore = Object.keys(S.city).length; const adjBefore = require('../src/city').CELLS[act.cell].nb.filter(x => x >= 0 && S.city[x]).length;
  const rec = { pid: p.player, tile: d.tile, off: d.off.slice(), adjBefore, cellFree: !S.city[act.cell], biz0: S.bizFree.length, sh0: S.shFree.length, gang0: S.gangReserve, nDisp0: 'ABCD'.split('').filter(l => S.display[l]).length, cells0: cellsBefore };
  const r = op.apply(this, arguments);
  rec.placedTile = S.city[act.cell].tile; rec.officersAfter = (S.officers[act.cell] || []).slice(); rec.displayNow = S.display[act.stack]; rec.nDisp1 = 'ABCD'.split('').filter(l => S.display[l]).length; rec.cells1 = Object.keys(S.city).length;
  ROUND.places.push(rec); return r; };
let DRAWS = 0; const obd = K.bagDraw; K.bagDraw = function () { DRAWS++; return obd.apply(this, arguments); };
const orv = E.STEP.revealCity.run; E.STEP.revealCity.run = function (S, a) {
  if (!ROUND) return orv.apply(this, arguments);
  const pre = { bag: S.bag.length, bagC: TYPES.map(t => S.bag.filter(x => x === t).length), stacks: {}, tops: {} }; for (const l of 'ABCD') { pre.stacks[l] = S.stacks[l].length; pre.tops[l] = S.stacks[l][0]; }
  pre.dispEmpty = 'ABCD'.split('').filter(l => !S.display[l]).length;
  DRAWS = 0; const r = orv.apply(this, arguments);
  ROUND.reveal = { draws: DRAWS, pre, bag1: S.bag.length, bagC1: TYPES.map(t => S.bag.filter(x => x === t).length), disp: 'ABCD'.split('').map(l => S.display[l] && { tile: S.display[l].tile, off: S.display[l].off.slice() }), stacks1: 'ABCD'.split('').map(l => S.stacks[l].length) }; return r; };
const kinds = (tile) => { const t = TILES[tile]; const c = { business: 0, safehouse: 0, ganghq: 0 }; for (const l of t.locs) if (c[l.kind] != null) c[l.kind]++; return c; };
function verify(S, L) { for (const R of L) { const id = `día ${R.day}`; cv('ciudad');
  const exp = []; const seqSrc = R.order.filter(i => R.humans.includes(i)); for (let k = 0; k < 4; k++) exp.push(seqSrc[k % seqSrc.length]);
  if (R.nHuman === 5) cv('5jug'); if (R.nHuman === 1) cv('1jug');
  T(`${id}: se colocan exactamente 4 losetas`, R.places.length, 4);
  T(`${id}: colocadores en orden de turno y repitiendo la secuencia (5 jug.: el último no coloca)`, R.places.map(p => p.pid), exp);
  if (R.nHuman === 5) T(`${id}: 5 jugadores, el último del orden no coloca`, R.places.map(p => p.pid).includes(seqSrc[4]), false);
  for (const pl of R.places) { cv('colocacion');
    T(`${id}: la loseta se coloca en una celda libre`, pl.cellFree, true);
    T(`${id}: adyacente a ≥2 losetas (salvo relajación declarada)`, pl.adjBefore >= 2, true);
    T(`${id}: queda en el tablero la loseta elegida`, pl.placedTile, pl.tile);
    T(`${id}: los policías de la loseta se mueven con ella`, pl.officersAfter, pl.off);
    T(`${id}: la loseta sale del display (queda hueco) y hay una más en el tablero`, [pl.displayNow, pl.cells1 - pl.cells0], [null, 1]);
  }
  // efectos de espacios: se evalúa sobre el total de la fase (cada loseta deja sus ubicaciones)
  const sb = R.places.reduce((a, p) => a + kinds(p.tile).business, 0), ss = R.places.reduce((a, p) => a + kinds(p.tile).safehouse, 0), sg = R.places.reduce((a, p) => a + kinds(p.tile).ganghq, 0);
  const f = R.places[0], l = R.places[R.places.length - 1]; cv('b' + sb); cv('g' + sg);
  T(`${id}: Negocios colocados = nº de espacios Negocio`, (S === null) ? 0 : R.bizD, sb);
  T(`${id}: Casas Seguras colocadas = nº de espacios Casa Segura`, R.shD, ss);
  T(`${id}: miembros de banda = 2 por espacio de Banda`, R.gangD, 2 * sg);
  const rv = R.reveal; T(`${id}: revela nueva loseta de cada pila`, rv.disp.map((x, i) => x ? x.tile : null), 'ABCD'.split('').map(l2 => rv.pre.stacks[l2] ? rv.pre.tops[l2] : null));
  T(`${id}: la pila baja 1`, rv.stacks1, 'ABCD'.split('').map(l2 => Math.max(0, rv.pre.stacks[l2] - 1)));
  const nNew = rv.disp.filter(Boolean).length;
  for (const x of rv.disp) if (x) { cv('nueva'); T(`${id}: cada nueva loseta lleva 1 ó 2 policías de tipos válidos`, x.off.length >= 1 && x.off.length <= 2 && x.off.every(t => TYPES.includes(t)), true);
    T(`${id}: nunca 2 policías del mismo tipo en una loseta nueva`, new Set(x.off).size, x.off.length); if (x.off.length === 1) cv('dup_devuelto'); }
  T(`${id}: se roban exactamente 2 policías por loseta nueva`, rv.draws, 2 * nNew);
  const nOff = rv.disp.reduce((a, x) => a + (x ? x.off.length : 0), 0);
  T(`${id}: saco = antes − policías puestos (los repetidos vuelven, sin reponer)`, rv.bag1, rv.pre.bag - nOff);
  T(`${id}: se robaron exactamente 2 por loseta (puestos + devueltos = 2·nuevas)`, nOff + (rv.bag1 - (rv.pre.bag - 2 * nNew)), 2 * nNew);
  for (let t = 0; t < 3; t++) T(`${id}: policías ${TYPES[t]}: saco + display conserva`, rv.bagC1[t] + rv.disp.reduce((a, x) => a + (x ? x.off.filter(q => q === TYPES[t]).length : 0), 0), rv.pre.bagC[t]); } }
// delta de Negocios / Casas / Bandas por fase: se mide con envoltorios de las asignaciones
const cityRun2 = E.STEP.city.run; E.STEP.city.run = function (S, a) { const r = cityRun2.apply(this, arguments); if (ROUND && ROUND.day === S.day && !ROUND.base) ROUND.base = { b: S.bizFree.length, s: S.shFree.length, g: S.gangReserve }; return r; };
const orv2 = E.STEP.revealCity.run; E.STEP.revealCity.run = function (S, a) { if (ROUND && ROUND.base) { ROUND.bizD = ROUND.base.b - S.bizFree.length; ROUND.shD = ROUND.base.s - S.shFree.length; ROUND.gangD = ROUND.base.g - S.gangReserve; } return orv2.apply(this, arguments); };
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  LOG = []; ROUND = null; E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); }
  T('la partida termina', S.over, true); T('3 fases de Ciudad', LOG.length, 3); verify(S, LOG); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
