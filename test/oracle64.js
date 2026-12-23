// Oráculo independiente nº64 (auditoría nº46): ENLACES DE UBICACIONES ENTRE LOSETAS VECINAS (págs. 7-8: «A Location is any space … not a Land type»; una Ubicación en el borde de una loseta
// está conectada con lo que tiene enfrente en la loseta vecina, sea Terreno u otra Ubicación). Complementa a oracle25 (que sólo comprueba Terreno-Terreno).
// Modelo propio: para cada par de losetas colocadas en celdas vecinas, cada muestra s del borde k de A se enfrenta a la muestra N-1-s del borde opuesto de B (sentido horario inverso); si en alguna
// de las dos muestras hay una Ubicación (segundo campo del dato), debe existir la arista entre esa Ubicación y lo que hay enfrente; y NO debe haber más aristas Ubicación-X entre losetas distintas.
const C = require('../src/city'); const TL = require('../data/tiles.json');
const names = Object.keys(TL); const rot6 = (k, rot) => (k - rot + 6) % 6;
const mine = Number(process.argv[2] || 20), seed0 = Number(process.argv[3] || 1);
let s = seed0 * 7919; const rnd = (n) => (s = (s * 1664525 + 1013904223) >>> 0) % n;
let ok = 0, bad = 0, withLoc = 0, pairs = 0; const T = (nm, got, exp) => { if (got === exp) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, got, exp); } };
const locIdx = (t, kind) => TL[t].locs.findIndex(l => l.kind === kind);
for (let it = 0; it < mine * 300; it++) {
  const cellA = rnd(C.CELLS.length), k = rnd(6), cellB = C.CELLS[cellA].nb[k]; if (cellB < 0) continue;
  const tA = names[rnd(names.length)], tB = names[rnd(names.length)]; if (tA === tB) continue; const rA = rnd(6), rB = rnd(6);
  const g = C.buildGraph({ [cellA]: { tile: tA, rot: rA }, [cellB]: { tile: tB, rot: rB } }, TL, []);
  const id = {}; g.nodes.forEach(n => id[n.key] = n.id);
  const eA = TL[tA].edges[rot6(k, rA)], eB = TL[tB].edges[rot6((k + 3) % 6, rB)]; const N = eA.length;
  const exp = new Set();
  for (let x = 0; x < N; x++) { const a = eA[x], b = eB[N - 1 - x]; const la = a[1] != null, lb = b[1] != null; if (!la && !lb) continue;
    const na = la ? `${cellA}:l${locIdx(tA, a[1])}` : `${cellA}:r${a[0]}`, nb = lb ? `${cellB}:l${locIdx(tB, b[1])}` : `${cellB}:r${b[0]}`; exp.add(Math.min(id[na], id[nb]) + '|' + Math.max(id[na], id[nb])); }
  const got = new Set(); g.nodes.forEach(n => { for (const e of g.adj[n.id]) { const m = g.nodes[e.to]; if (n.cell === m.cell || n.id > m.id) continue; if (n.kind === 'loc' || m.kind === 'loc') got.add(n.id + '|' + m.id); } });
  pairs++; if (exp.size) withLoc++;
  T(`enlaces de ubicaciones ${tA}r${rA}/${tB}r${rB} lado ${k}`, [...got].sort().join(','), [...exp].sort().join(','));
}
console.log('pares', pairs, 'con ubicación en la costura', withLoc); console.log('ok', ok, 'fallos', bad);
