// Oráculo independiente nº74 (auditoría nº56): lo que dejó sin vigilar la mutación semilla 5601.
//  · Estado inicial (setup): Descanso (restMoon) y Primeros Auxilios (firstAid) NO están usados/boca abajo al empezar (pág. 17: se giran sólo al usarlos).
//  · Activos «mover policía» (F/C/S) en EVITAR: sólo ofrecen mover policías, nunca objetivos de evitar (sólo el activo «avoid» los ofrece).
//  · Bidones de gasolina: sobran PM → nunca REDUCEN las opciones de Metro (más gasolina = más alcance, nunca menos).
//  · Callejón sin salida: ningún paso ofrecido puede dejar al jugador aislado por AGUA (sin transbordador/moto acuática): BFS propio sobre el grafo (Metro = salto gratis entre estaciones).
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec'); const TU = require('../src/turn'); const PH = require('../src/phases');
let ok = 0, bad = 0; const fails = [];
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const HELI = [131, 141, 143, 145, 147];
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed, np) { const S = E.SETUP.setup({ players: Array.from({ length: np || 2 }, (_, i) => ({ name: 'p' + i, human: true })), seed, upgrade: {} }); return S; }
// ---- A: estado inicial ----
for (const np of [1, 2, 3, 4, 5]) { const S = mk(7 + np, np); for (const P of S.players) { T(`inicio np${np}: restMoon`, P.restMoon, false); T(`inicio np${np}: firstAid`, P.firstAid, false); } }
{ const S = mk(5, 2); E.advance(S); let g = 0; while (!(S.pending && S.pending.kind === 'turn') && g++ < 80) E.act(S, E.options(S)[0]);
  if (S.pending && S.pending.kind === 'turn') { const P = S.players[S.pending.player]; P.wounds.red = 1; P.wounds.green = 2; T('primer turno: Primeros Auxilios ofrecidos con herida roja', E.options(S).some(o => o.a === 'firstaid'), true); T('primer turno: Descansar ofrecido', E.options(S).some(o => o.a === 'rest'), true); } }
function grow(S, n, rng, noHeli) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t) && !(noHeli && HELI.includes(Number(t)))); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
// ---- B: activos moveF/moveC/moveS en EVITAR ----
for (const seed of [3, 11, 27]) { const S = mk(seed); E.advance(S); const rng = lcg(seed); grow(S, 9, rng); const P = S.players[0]; const g = K.G(S);
  const cells = Object.keys(S.city); S.turn = S.turn || {}; const Tn = S.turn; Tn.reserve = 0; P.money = 99;
  const nd = g.nodes.find(n => n.kind === 'loc'); Tn.pos = nd.key; Tn.start = nd.key; Tn.mp = 2; Tn.noMove = false; Tn.path = [nd.key]; Tn.av = { list: [{ cell: Number(cells[0]), t: 'F', id: 1 }, { cell: Number(cells[1]), t: 'C', id: 2 }, { cell: Number(cells[2]), t: 'S', id: 3 }] };
  for (const id of ['moveF', 'moveC', 'moveS']) { P.unlocked = [{ id, used: false }]; const os = X.execOptions(S, P, 'avoid').filter(o => o.a === 'asset');
    T(`activo ${id} en EVITAR: ningún objetivo de evitar`, os.filter(o => o.cell !== undefined).length, 0); }
  P.unlocked = [{ id: 'avoid', used: false }]; T('activo avoid en EVITAR: sí ofrece objetivos (control)', X.execOptions(S, P, 'avoid').filter(o => o.a === 'asset' && o.cell !== undefined).length > 0, true); }
// ---- C/D ----
let subCases = 0, stepChecks = 0;
for (const seed of [2, 9, 21, 33, 48, 57]) { const S = mk(seed); E.advance(S); const rng = lcg(seed * 13 + 5); grow(S, 10, rng, true); const g = K.G(S); const P = S.players[0];
  P.power = null; P.money = 0; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.unlocked = [];
  S.pending = { kind: 'travel', player: 0 };
  const subs = g.nodes.filter(m => m.kind === 'loc' && m.name === 'subway');
  const setT = (n, mp, gas) => { S.turn = { pid: 0, stage: 'travel', mp, pos: n.key, start: n.key, left: {}, path: [n.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null, reserve: 0 }; P.gas = gas; };
  for (const sn of subs) { const sets = []; for (const gas of [0, 1, 2, 3]) { setT(sn, 0, gas); sets.push(new Set(E.options(S).filter(o => o.a === 'subway').map(o => o.to))); }
    for (let k = 1; k < sets.length; k++) { const miss = [...sets[0]].filter(x => !sets[k].has(x)); T(`Metro (seed ${seed}) con ${k} bidones no pierde destinos`, miss, []); }
    if (sets[0].size) subCases++; }
  const water = (m) => m.kind === 'land' && m.ltype === C.LAND.WATER && !g.ferryBodies.has(g.body[m.id]);
  const own = (from, budget, visited) => { const d = new Map([[from, 0]]); const q = [from]; while (q.length) { const x = q.shift(); const nx = g.nodes[x]; if (nx.kind === 'loc' && !visited.has(nx.key) && endable(nx.key)) return d.get(x);
      if (nx.kind === 'loc' && nx.name === 'subway') for (const s of subs) if (!d.has(s.id)) { d.set(s.id, d.get(x)); q.unshift(s.id); }
      for (const e of g.adj[x]) { const m = g.nodes[e.to]; if (water(m) || water(nx)) continue; const nd = d.get(x) + e.cost; if (nd > budget || d.has(e.to)) continue; d.set(e.to, nd); q.push(e.to); } } return Infinity; };
  const landNodes = g.nodes.filter(m => m.kind === 'land' && !water(m)); let startKey = null; const endable = (key) => key !== startKey && TU.keyOptions(S, P, key).some(ko => TU.canVisit(S, P, key, ko));
  for (let t = 0; t < 120; t++) { P.vis = JSON.parse(JSON.stringify(P.vis)); for (const m of g.nodes) if (m.kind === 'loc') { const d = K.locDesc(S, m.key); if (d && d.kind === 'business') P.vis.biz[d.id] = rng() < 0.8; if (d && d.kind === 'safehouse') P.vis.sh[d.id] = rng() < 0.5; } const n = landNodes[Math.floor(rng() * landNodes.length)]; const mp = 1 + Math.floor(rng() * 3), gas = Math.floor(rng() * 2); setT(n, mp, gas); startKey = n.key;
    for (const o of E.options(S).filter(o => o.a === 'step')) { const e = g.adj[K.nodeId(S, n.key)].find(x => x.to === o.to); const budget = mp - (e ? e.cost : 1) + gas; const d = own(o.to, budget, new Set([n.key]));
      stepChecks++; T(`paso a nodo ${o.to} (mp ${mp}, gas ${gas}, seed ${seed}) no deja aislado por agua`, d !== Infinity && d <= budget, true); } } }
// ---- E: mover policía hacia un jugador (pág. 12): cada policía puede ir a una loseta con la que se acerque (distancia estrictamente menor) al objetivo; no a la loseta del hospital ni a una con un policía de su mismo tipo ----
let polCases = 0;
for (const seed of [4, 15, 26, 37]) { const S = mk(seed); E.advance(S); const rng = lcg(seed * 3 + 1); grow(S, 10, rng, false); const cells = Object.keys(S.city).map(Number);
  const bd = (a, b) => { if (a === b) return 0; const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (const y of C.CELLS[x].nb) if (y >= 0 && S.city[y] && d[y] === undefined) { d[y] = d[x] + 1; if (y === b) return d[y]; q.push(y); } } return 99; };
  for (let t = 0; t < 12; t++) { S.officers = {}; for (const c of cells) if (rng() < 0.5) S.officers[c] = ['F', 'C', 'S'].filter(() => rng() < 0.5); const target = cells[Math.floor(rng() * cells.length)];
    const exp = []; for (const [cs, offs] of Object.entries(S.officers)) { const src = Number(cs); for (const tt of new Set(offs)) for (const dst of cells) { if (dst === src || S.city[dst].tile === K.START.hospital || (S.officers[dst] || []).includes(tt)) continue; if (bd(dst, target) < bd(src, target)) exp.push(src + '>' + dst + ':' + tt); } }
    const got = PH.policeMoveOptions(S, target).map(o => o.from + '>' + o.to + ':' + o.t); T(`policía hacia ${target} (seed ${seed})`, got.sort(), exp.sort()); if (exp.length) polCases++; } }
console.log('ok', ok, 'fallos', bad, 'casos Metro', subCases, 'pasos comprobados', stepChecks, 'casos policía', polCases); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
