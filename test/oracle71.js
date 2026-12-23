// Oráculo independiente nº71 (auditoría nº51): DISTANCIAS ENTRE LOSETAS (pp. 7, 19: Helicóptero/Chopper 1-2 losetas, Alcantarilla 2 en línea, vecinas por lado). BFS propio sobre la
// geometría hexagonal de las 18 celdas (columnas 4,3,4,3,4; vecinas por lado) comparado con city.bfsCellDist (todas las parejas, incluida la celda 0) y con bfsCityDist sobre ciudades parciales.
const C = require('../src/city'); const E = require('../src/engine'); const K = E.K || require('../src/core');
let ok = 0, bad = 0; const T = (nm, got, exp) => { if (got === exp) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, got, exp); } };
const COLN = [4, 3, 4, 3, 4]; const cells = []; COLN.forEach((n, c) => { for (let r = 0; r < n; r++) cells.push({ c, y2: 2 * r + (c % 2) }); });
const at = (c, y2) => cells.findIndex(x => x.c === c && x.y2 === y2);
const NB = (i) => [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([dc, dy]) => at(cells[i].c + dc, cells[i].y2 + dy)).filter(j => j >= 0);
T('18 celdas', C.CELLS.length, 18);
const bfs = (a, allowed) => { const d = new Array(18).fill(-1); d[a] = 0; const q = [a]; while (q.length) { const x = q.shift(); for (const y of NB(x)) if (allowed(y) && d[y] < 0) { d[y] = d[x] + 1; q.push(y); } } return d; };
// vecindades: mismo conjunto de vecinas por celda (el orden de las celdas del motor puede diferir: se compara por posición geométrica vía distancias)
const all = (() => { const m = []; for (let a = 0; a < 18; a++) m.push(bfs(a, () => true)); return m; })();
// correspondencia de celdas motor↔modelo: por vecindad (el motor numera por columnas como el modelo, se verifica)
for (let i = 0; i < 18; i++) T(`vecinas de la celda ${i}`, C.CELLS[i].nb.filter(x => x >= 0).sort((a, b) => a - b).join(','), NB(i).sort((a, b) => a - b).join(','));
for (let a = 0; a < 18; a++) for (let b = 0; b < 18; b++) T(`dist ${a}-${b}`, C.bfsCellDist(a, b), all[a][b]);
let s = 5; const rnd = (n) => (s = (s * 1664525 + 1013904223) >>> 0) % n;
for (let it = 0; it < 300; it++) { const S = { city: {} }; const k = 2 + rnd(14); for (let j = 0; j < k; j++) S.city[rnd(18)] = { tile: '131', rot: 0 };
  const a = rnd(18), b = rnd(18); const placed = (y) => !!S.city[y]; const d = bfs(a, placed);
  if (S.city[a] && S.city[b]) T(`dist por losetas colocadas ${a}-${b}`, C.bfsCityDist(S, a, b), d[b] < 0 ? 99 : d[b]); }
console.log('ok', ok, 'fallos', bad);
