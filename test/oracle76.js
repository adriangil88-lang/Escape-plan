// Oráculo independiente nº76 (auditoría nº58): lo que dejó sin vigilar la mutación semilla 5801.
//  · Colocar Negocio/Casa Segura al montar la ciudad (pág. 7): si sólo queda UNO disponible se coloca sin preguntar; con 2 o más el jugador elige (decisión pendiente con TODOS los disponibles).
//  · Panel público de reservas (view.board): bandas = «clave=n» de cada Cuartel con n > 0, ordenado.
//  · Salir de una estación de Metro (inicio del turno en un Metro con otro Metro en la ciudad): con 2 PM se puede dar cualquier paso de coste 1 a un nodo terrestre no acuático, porque se puede volver al Metro y saltar a otra estación (pág. 11; el Metro de salida no cuenta como visitado para volver).
const E = require('../src/engine'); const K = E.K; const C = K.C; const V = require('../src/view');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
// ---- pickBiz / pickSh ----
for (const [step, free, dec, kind] of [['pickBiz', 'bizFree', 'pick_biz', 'biz'], ['pickSh', 'shFree', 'pick_sh', 'sh']]) {
  for (const n of [1, 2, 3]) { const S = mk(3); const all = S[free].slice(); S[free] = all.slice(0, n); S.pending = null; E.STEP[step].run(S, { pid: 0, key: '9:9' });
    if (n === 1) { T(`${step} con 1 libre: sin decisión pendiente`, S.pending, null); T(`${step} con 1 libre: se asigna y se agota`, S[free].length, 0); }
    else { T(`${step} con ${n} libres: decisión pendiente ${dec}`, S.pending && S.pending.kind, dec); T(`${step} con ${n} libres: opciones = todos los libres`, E.options(S).map(o => o.id).sort(), all.slice(0, n).sort()); } } }
// ---- panel público: bandas ----
{ const S = mk(4); S.gangAt = { '3:1': 2, '5:0': 1, '7:2': 0, '1:1': 3 }; T('panel: bandas con n>0, «clave=n», ordenadas', V.board(S).gangs, ['1:1=3', '3:1=2', '5:0=1']); S.gangAt = {}; T('panel: sin bandas', V.board(S).gangs, []); }
// ---- salir de un Metro ----
let cases = 0;
for (const seed of [2, 9, 21, 33, 48, 57, 64, 71]) { const S = mk(seed); grow(S, 12, lcg(seed * 5 + 1)); const g = K.G(S); const P = S.players[0]; P.power = null; P.gas = 0; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.unlocked = [];
  const subs = g.nodes.filter(m => m.kind === 'loc' && m.name === 'subway'); if (subs.length < 2) continue; S.pending = { kind: 'travel', player: 0 };
  const water = (m) => m.kind === 'land' && m.ltype === C.LAND.WATER && !g.ferryBodies.has(g.body[m.id]);
  for (const sn of subs) { S.turn = { pid: 0, stage: 'travel', mp: 2, pos: sn.key, start: sn.key, left: {}, path: [sn.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null, reserve: 0 };
    const got = new Set(E.options(S).filter(o => o.a === 'step').map(o => o.to)); const exp = g.adj[sn.id].filter(e => e.cost === 1 && g.nodes[e.to].kind === 'land' && !water(g.nodes[e.to]) && g.adj[e.to].some(f => f.to === sn.id && f.cost <= 1)).map(e => e.to);
    for (const x of exp) T(`desde Metro (seed ${seed}) el paso a ${x} se ofrece`, got.has(x), true); if (exp.length) cases++; } }
console.log('ok', ok, 'fallos', bad, 'casos Metro', cases); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
