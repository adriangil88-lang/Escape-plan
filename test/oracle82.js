// Oráculo independiente nº82 (auditoría nº64): lo que dejó sin vigilar la mutación semilla 6401.
//  · Pasos: nunca se vuelve a un nodo ya recorrido (ni al de salida), SALVO a una estación de Metro (se puede volver a entrar en un Metro); un Lugar que no es Metro recorrido no se repite.
//  · Al escapar (pág. 14) se anota la parte del día en que ocurrió: escapedPart = día·10 + parte.
//  · Fase de Patrulla: se revelan 2 cartas, o la última carta el día 3.
const E = require('../src/engine'); const K = E.K; const C = K.C;
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
const mkT = (n, mp, path, start) => ({ pid: 0, stage: 'travel', mp, pos: n.key, start: start || n.key, left: {}, path: path || [n.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: { list: [] }, reserve: 0 });
// ---- no volver a nodos recorridos, salvo Metro ----
let rev = 0, back = 0;
for (const seed of [2, 9, 21, 33, 48, 57]) { const S = mk(seed); grow(S, 12, lcg(seed * 9 + 2)); const g = K.G(S); const P = S.players[0]; P.power = null; P.gas = 9; P.contacts = [null, null, null, null, null]; P.items = [null, null, null, null, null]; P.unlocked = []; S.pending = { kind: 'travel', player: 0 };
  P.vis = JSON.parse(JSON.stringify(P.vis));
  for (const a of g.nodes) { if (a.kind !== 'land') continue; for (const e of g.adj[a.id]) { const L = g.nodes[e.to]; if (L.kind !== 'loc' || e.cost > 4) continue;
      S.turn = mkT(a, 4, [L.key, a.key], L.key); const got = new Set(E.options(S).filter(o => o.a === 'step').map(o => o.to));
      if (L.name === 'subway') { T(`vuelta a un Metro recorrido (seed ${seed}) se ofrece`, got.has(L.id), true); rev++; } else { T(`vuelta a un Lugar no-Metro recorrido (seed ${seed}) NO se ofrece`, got.has(L.id), false); back++; } } }
  const land = g.nodes.filter(m => m.kind === 'land').slice(0, 40); for (const a of land) for (const e of g.adj[a.id]) { const b = g.nodes[e.to]; if (b.kind !== 'land' || e.cost > 4) continue; S.turn = mkT(a, 4, [b.key, a.key], b.key); const got = new Set(E.options(S).filter(o => o.a === 'step').map(o => o.to)); T(`vuelta a un terreno recorrido (seed ${seed}) NO se ofrece`, got.has(b.id), false); } }
T('casos de Metro y de Lugar probados', rev > 0 && back > 0, true);
// ---- escapedPart ----
let esc = 0;
for (const seed of [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28]) { const S = mk(seed); const had = new Set(); let g = 0;
  while (g++ < 6000 && !S.over) { const o = E.options(S); if (!o.length) break; const pre = S.day * 10 + S.part; E.act(S, o[Math.floor(((g * 2654435761) >>> 0) % o.length)]); for (const P of S.players) if (P.escaped && !had.has(P.id)) { had.add(P.id); T(`escapedPart = día·10 + parte del turno en que escapó (seed ${seed})`, P.escapedPart, pre); esc++; } } }
T('hubo escapes en las partidas', esc > 0, true);
// ---- Patrulla ----
{ const S = mk(3); for (const d of [1, 2, 3]) { S.day = d; const a = E.STEP.patrol.announce(S); T(`Patrulla día ${d}`, [a.includes('la última carta'), a.includes('las 2 cartas superiores')], d === 3 ? [true, false] : [false, true]); } }
console.log('ok', ok, 'fallos', bad, 'Metro', rev, 'Lugar', back, 'escapes', esc); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
