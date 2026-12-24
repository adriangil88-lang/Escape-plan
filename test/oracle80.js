// Oráculo independiente nº80 (auditoría nº62): lo que dejó sin vigilar la mutación semilla 6201.
//  · Disfraz: UNA sola opción (sin colarse las del Helicóptero aunque se esté en un helipuerto).
//  · Misiones: la habilidad de misión empieza SIN usar (used=false, ab=0) al montar la partida.
//  · Más gasolina nunca REDUCE los pasos ofrecidos (los bidones dan PM extra, pág. 11).
//  · Alcantarilla: nunca se ofrece un destino que deje al jugador aislado por agua (BFS propio, igual que oracle74).
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec'); const TU = require('../src/turn');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const HELI = [131, 141, 143, 145, 147];
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed, np, up) { const S = E.SETUP.setup({ players: Array.from({ length: np || 2 }, (_, i) => ({ name: 'p' + i, human: true })), seed, upgrade: up || { powers: true, missions: true } }); E.advance(S); return S; }
function grow(S, n, rng, noHeli) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t) && !(noHeli && HELI.includes(Number(t)))); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
const mkT = (n, mp) => ({ pid: 0, stage: 'travel', mp, pos: n.key, start: n.key, left: {}, path: [n.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null, reserve: 0 });
// ---- misiones sin usar ----
for (const np of [1, 2, 3, 4]) for (const seed of [1, 2, 3]) { const S = mk(seed * 7 + np, np); for (const P of S.players) if (P.mission) { T(`misión inicial ab=0 used=false (np${np})`, [P.mission.ab, P.mission.used, P.mission.revealed], [0, false, false]); } }
// ---- Disfraz en un helipuerto ----
for (const seed of [2, 9, 21]) { const S = mk(seed); grow(S, 10, lcg(seed)); const g = K.G(S); const P = S.players[0]; P.power = 'bones'; P.money = 99; P.gas = 0; P.contacts = [null, null, null, null, null]; P.unlocked = []; P.items = [{ t: 'fixer', id: 'disguise', used: false }, null, null, null, null]; S.pending = { kind: 'travel', player: 0 };
  const n = g.nodes.find(m => m.kind === 'land'); for (const st of ['travel', 'avoid', 'end']) { S.turn = mkT(n, 3); S.turn.stage = st; const os = X.execOptions(S, P, st).filter(o => o.a === 'fixer' && o.slot === 0); T(`Disfraz en ${st} (helipuerto de Bones): exactamente 1 opción sin destino`, [os.length, os.every(o => o.to === undefined)], [1, true]); } }
// ---- gasolina monótona + Alcantarilla sin aislar ----
let sew = 0, steps = 0;
for (const seed of [2, 9, 21, 33, 48, 57]) { const S = mk(seed); const rng = lcg(seed * 17 + 3); grow(S, 10, rng, true); const g = K.G(S); const P = S.players[0]; P.power = null; P.money = 99; P.items = [null, null, null, null, null]; P.unlocked = []; S.pending = { kind: 'travel', player: 0 };
  P.contacts = [{ t: 'contact', id: 'sewer', used: false, cost: 0, step: 'T' }, null, null, null, null];
  const subs = g.nodes.filter(m => m.kind === 'loc' && m.name === 'subway'); const water = (m) => m.kind === 'land' && m.ltype === C.LAND.WATER && !g.ferryBodies.has(g.body[m.id]);
  let startKey = null; const endable = (key) => key !== startKey && TU.keyOptions(S, P, key).some(ko => TU.canVisit(S, P, key, ko));
  const own = (from, budget, visited) => { const d = new Map([[from, 0]]); const q = [from]; while (q.length) { const x = q.shift(); const nx = g.nodes[x]; if (nx.kind === 'loc' && !visited.has(nx.key) && endable(nx.key)) return d.get(x);
      if (nx.kind === 'loc' && nx.name === 'subway') for (const s of subs) if (!d.has(s.id)) { d.set(s.id, d.get(x)); q.unshift(s.id); }
      for (const e of g.adj[x]) { const m = g.nodes[e.to]; if (water(m) || water(nx)) continue; const nd = d.get(x) + e.cost; if (nd > budget || d.has(e.to)) continue; d.set(e.to, nd); q.push(e.to); } } return Infinity; };
  const landNodes = g.nodes.filter(m => m.kind === 'land' && !water(m));
  for (let t = 0; t < 150; t++) { P.vis = JSON.parse(JSON.stringify(P.vis)); for (const m of g.nodes) if (m.kind === 'loc') { const d = K.locDesc(S, m.key); if (d && d.kind === 'business') P.vis.biz[d.id] = rng() < 0.8; if (d && d.kind === 'safehouse') P.vis.sh[d.id] = rng() < 0.5; }
    const n = landNodes[Math.floor(rng() * landNodes.length)]; startKey = n.key; const mp = 1 + Math.floor(rng() * 3);
    // gasolina monótona
    const sets = []; for (const gas of [0, 1, 2]) { P.gas = gas; S.turn = mkT(n, mp); sets.push(new Set(E.options(S).filter(o => o.a === 'step').map(o => o.to))); }
    for (let k = 1; k < 3; k++) T(`gasolina ${k}: no pierde pasos (seed ${seed})`, [...sets[0]].filter(x => !sets[k].has(x)), []); steps += sets[0].size;
    // Alcantarilla
    { const sw = []; for (const gas of [0, 1, 2]) { P.gas = gas; S.turn = mkT(n, mp); sw.push(new Set(X.execOptions(S, P, 'travel').filter(o => o.a === 'contact' && o.slot === 0 && o.to != null).map(o => o.to))); } for (let k = 1; k < 3; k++) T(`gasolina ${k}: Alcantarilla no pierde destinos (seed ${seed})`, [...sw[0]].filter(x => !sw[k].has(x)), []); }
    for (const gas of [0, 1]) { P.gas = gas; S.turn = mkT(n, mp); const from = g.nodes[K.nodeId(S, n.key)];
      for (const o of X.execOptions(S, P, 'travel').filter(o => o.a === 'contact' && o.slot === 0 && o.to != null)) { const to = g.nodes[o.to]; const mpAfter = mp - (to.ltype !== from.ltype ? 1 : 0); const d = own(o.to, mpAfter + gas, new Set([n.key])); T(`Alcantarilla a ${o.to} (mp ${mp}, gas ${gas}, seed ${seed}) no deja aislado`, d !== Infinity && d <= mpAfter + gas, true); sew++; } } } }
console.log('ok', ok, 'fallos', bad, 'pasos', steps, 'destinos de Alcantarilla', sew); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
