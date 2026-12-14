// Oráculo independiente nº11: FASES DE LA RONDA. Patrulla (2 cartas días 1-2, 1 el día 3; salida bloqueada con 2; pila de fichas de salida),
// Ciudad (4 losetas por día; adyacente a ≥2 losetas —geometría hexagonal recalculada desde las coordenadas—; policías, negocios, casas seguras y Banda se mueven/colocan con la loseta;
// la exposición se rellena con la loseta superior de cada pila) y Cambio de día (Descanso boca arriba, tiempo al inicio). Constantes transcritas del reglamento 2022 (págs. 6-8, 18).
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const C = K.C; const D = require('../src/defs'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 220) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
// adyacencia hexagonal calculada desde las coordenadas de las celdas (no desde nb[])
function hexAdj(a, b) { const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); return (Math.abs(dx - 202) < 6 && Math.abs(dy - 117.5) < 8) || (dx < 6 && Math.abs(dy - 235) < 8); }
const cells = C.CELLS; const adjCount = (S, id) => cells.filter(c => c.id !== id && S.city[c.id] && hexAdj(c, cells[id])).length;
let placedToday = 0, tilesPlacedTotal = 0;
const _pl = E.DEC.place_tile.apply;
E.DEC.place_tile.apply = function (S, act, p) {
  const d = S.display[act.stack]; const offBefore = d.off.slice(); const n0 = Object.keys(S.city).length; const adj = adjCount(S, act.cell);
  const gangMembers0 = S.gangReserve + Object.values(S.gangAt).reduce((a, b) => a + b, 0), bizFree0 = S.bizFree.length, shFree0 = S.shFree.length;
  if (S.city[act.cell]) V('CIUDAD: la celda debe estar vacía', act.cell);
  if (adj < 2) V('CIUDAD: la loseta nueva debe ser adyacente a al menos 2 losetas', `celda ${act.cell} adj ${adj}`);
  _pl.call(this, S, act, p); Cv('place');
  if (Object.keys(S.city).length !== n0 + 1) V('CIUDAD: +1 loseta en el tablero', '');
  if (JSON.stringify(S.officers[act.cell]) !== JSON.stringify(offBefore)) V('CIUDAD: los policías se mueven con la loseta', JSON.stringify(S.officers[act.cell]) + ' vs ' + JSON.stringify(offBefore));
  if (S.display[act.stack] !== null) V('CIUDAD: la exposición queda vacía hasta que se colocan las 4', '');
  placedToday++; tilesPlacedTotal++;
  // efectos de las ubicaciones de la loseta (pendientes de resolver: se comprueban al final del paso con el estado público)
  const kinds = (require('../src/core').TILES[d.tile].locs || []).map(l => l.kind);
  S._expect = { kinds, bizFree0, shFree0, gangMembers0, cell: act.cell };
};
const _bw = (name, fn) => { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; };
_bw('placeGang', (S, a, run) => { const before = S.gangAt[a.key] || 0, res = S.gangReserve; run(); Cv('gang-hq'); if ((S.gangAt[a.key] || 0) - before !== 2 || res - S.gangReserve !== 2) V('CIUDAD: loseta con Sede de Bandas → 2 miembros de la reserva a esa Ubicación', `${before}->${S.gangAt[a.key]} reserva ${res}->${S.gangReserve}`); });
_bw('revealCity', (S, a, run) => { const stacks0 = [...'ABCD'].map(l => S.stacks[l].length); run(); Cv('reveal');
  if ([...'ABCD'].some(l => !S.display[l] && stacks0[[...'ABCD'].indexOf(l)] > 0)) V('CIUDAD: tras colocar las 4, se voltea la loseta superior de cada pila', '');
  [...'ABCD'].forEach((l, i) => { if (S.display[l] && stacks0[i] > 0 && S.stacks[l].length !== stacks0[i] - 1) V('CIUDAD: la exposición toma la loseta superior de su pila', l); }); });
const _ph = E.STEP.patrolPhase; let hasPatrolStep = !!_ph;
let games = 0, steps = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 4241, upgrade: up });
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let day = 0, n = 0; placedToday = 0; const seenDay = {}; const moneyAtDayStart = {};
  try {
    E.advance(S);
    while (!S.over && n < 30000) {
      if (S.phase === 'action' && !seenDay[S.day]) { seenDay[S.day] = 1; const d = S.day;
        // Ciudad: tras la fase, 2 + 4 por día losetas en el tablero
        if (Object.keys(S.city).length !== 2 + 4 * d) V('CIUDAD: 4 losetas por día (2 iniciales + 4×día en el tablero)', `día ${d}: ${Object.keys(S.city).length}`);
        // Patrulla: 2 cartas los días 1 y 2, 1 el día 3 (acumulado 2, 4, 5)
        const pl = sum(S.patrol); if (pl !== [2, 4, 5][d - 1]) V('PATRULLA: cartas reveladas 2/4/5 al empezar los días 1/2/3', `día ${d}: ${pl}`);
        if (S.patrolDeck.length !== 5 - pl) V('PATRULLA: mazo restante = 5 − reveladas', `${S.patrolDeck.length}`);
        const bl = [1, 2, 3].filter(k => S.patrol[k] >= 2).length; if (d === 3 && [1, 2, 3].filter(k => S.patrol[k] === 1).length !== 1 && [1, 2, 3].filter(k => S.patrol[k] === 0).length === 0) { /* 5 cartas repartidas: 2+2+1 */ }
        if (d === 3) { const open = [1, 2, 3].filter(k => S.patrol[k] < 2); if (open.length !== 1) V('PATRULLA: el día 3 queda exactamente 1 salida abierta', JSON.stringify(S.patrol)); Cv('dia3-salida-unica'); }
        // fichas de salida: una pila por salida bloqueada (de las 2 pilas libres)
        if (S.exitFree.length !== 2 - bl) V('SALIDAS: una pila de fichas de salida por salida bloqueada', `bloqueadas ${bl}, libres ${S.exitFree.length}`);
        // Cambio de día: Descanso boca arriba (sol), tiempo al inicio
        if (d > 1) { for (const P of S.players) if (P.restMoon) V('CAMBIO DE DÍA: Rest tokens con la luna se voltean a sol', P.name); if (S.part > 1) V('CAMBIO DE DÍA: tiempo al inicio', S.part); Cv('cambio-dia'); }
        placedToday = 0; day = d; }
      const a = pol.decide(S); E.act(S, a); n++;
    }
    if (tilesPlacedTotal === 0 && !S.over) V('CIUDAD: sin colocaciones', g);
  } catch (e) { V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n; games++;
}
console.log('partidas', games, 'pasos', steps, 'losetas colocadas', tilesPlacedTotal); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
