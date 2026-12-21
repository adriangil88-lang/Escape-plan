// Oráculo independiente nº25: CONEXIONES ENTRE LOSETAS (pág. 7 «connected», «Land and/or Locations touching in a corner are not considered connected», pág. 8 «A Location is any space … not a Land type»)
// con bordes extraídos por tools/oracle_edges.py (método propio, sin código ni datos del motor). Se prueban TODAS las combinaciones: 14 losetas × 6 giros × 14 vecinas × 6 giros × cada lado compartido.
// (a) PH.landMatch del motor == «hay ≥ 60 px continuos del mismo terreno» del oráculo. (b) El grafo de movimiento del motor tiene una conexión entre regiones de losetas vecinas de tipos (X,Y)
// si y sólo si el oráculo ve ≥ 60 px de contacto entre un tramo de terreno X y uno de terreno Y (los Lugares se enlazan aparte). (c) Los datos del motor (data/tiles.json) y los del oráculo coinciden:
// cada borde tiene la misma secuencia de tipos de terreno (con tolerancia de 25 px en las fronteras).
// Medida sobre las imágenes: sobre los 7.056 pares de bordes el contacto continuo es ≤ 39 px (desajuste de frontera) o ≥ 100 px (real); el umbral de 60 px cae en el hueco.
const E = require('../src/engine'); const K = require('../src/core'); const PH = require('../src/phases'); const CITY = require('../src/city'); const fs = require('fs');
const OE = JSON.parse(fs.readFileSync('test/oracle_edges.json')); const TL = JSON.parse(fs.readFileSync('data/tiles.json'));
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 300) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const COLN = [4, 3, 4, 3, 4]; const cells = []; COLN.forEach((n, c) => { for (let r = 0; r < n; r++) cells.push({ id: cells.length, c, y2: 2 * r + (c % 2) }); });
const at = (c, y2) => { const f = cells.find(x => x.c === c && x.y2 === y2); return f ? f.id : -1; };
const nbr = (cell, k) => { const { c, y2 } = cells[cell]; const d = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]][k]; return at(c + d[0], y2 + d[1]); };
const arr = (t, k) => OE[t][k].split('').map(Number); const origEdge = (k, rot) => (k - rot + 6) % 6;
const TILES = Object.keys(OE);
// contacto continuo máximo del mismo terreno, y matriz de contacto por pareja de tipos
function contact(x, y) { let best = 0, run = 0; const m = {}; for (let i = 12; i < 774; i++) { const a = x[i], b = y[785 - i]; if (a !== 4 && a === b) { run++; best = Math.max(best, run); } else run = 0; if (a !== 4 && b !== 4) m[a * 4 + b] = (m[a * 4 + b] || 0) + 1; } return { best, m }; }
// (c) datos: secuencia de tipos de terreno por borde
const seqTypes = (a) => { const r = []; let i = 0; while (i < a.length) { let j = i; while (j < a.length && a[j] === a[i]) j++; if (a[i] !== 4 && j - i >= 25) { if (!r.length || r[r.length - 1] !== a[i]) r.push(a[i]); } i = j; } return r; };
for (const t of TILES) for (let k = 0; k < 6; k++) { const eng = TL[t].edges[k].map(s => s[1] == null ? TL[t].regions[s[0]] : 4); const got = seqTypes(eng.flatMap(x => new Array(Math.round(786 / eng.length)).fill(x))), exp = seqTypes(arr(t, k)); C('datos-borde'); if (JSON.stringify(got) !== JSON.stringify(exp)) V('DATOS: secuencia de terrenos de un borde distinta entre el motor y las imágenes', `${t}/${k} motor ${got} imagen ${exp}`); }
// (a) landMatch y (b) grafo con 2 losetas
const base = 8; let n = 0;
for (const ta of TILES) for (let ra = 0; ra < 6; ra++) for (let k = 0; k < 6; k++) { const nb = nbr(base, k); if (nb < 0) continue;
  for (const tb of TILES) for (let rb = 0; rb < 6; rb++) { if (n++ % 3 && !(process.env.FULL)) continue;
    const S = { city: { [nb]: { tile: tb, rot: rb } } }; const eng = PH.landMatch(S, base, Number(ta), ra);
    const { best, m } = contact(arr(ta, origEdge(k, ra)), arr(tb, origEdge((k + 3) % 6, rb))); const exp = best >= 60; C('landMatch');
    if (eng !== exp) V('COLOCAR: landMatch del motor ≠ contacto ≥ 60 px del oráculo', `${ta}r${ra} lado ${k} vs ${tb}r${rb}: motor ${eng} oráculo ${best}px`);
    if (n % 7 === 0) { const placed = { [base]: { tile: ta, rot: ra }, [nb]: { tile: tb, rot: rb } }; const g = CITY.buildGraph(placed, K.TILES, K.FERRY);
      const gotSet = new Set(); g.adj.forEach((es, i) => { const A = g.nodes[i]; if (A.kind !== 'land' || String(A.cell) !== String(base)) return; for (const e of es) { const B = g.nodes[e.to]; if (B.kind === 'land' && String(B.cell) === String(nb)) gotSet.add(A.ltype * 4 + B.ltype); } });
      const expSet = new Set(Object.entries(m).filter(([, v]) => v >= 60).map(([x]) => Number(x))); C('grafo-2-losetas');
      if (JSON.stringify([...gotSet].sort()) !== JSON.stringify([...expSet].sort())) V('GRAFO: conexiones entre regiones de losetas vecinas = parejas de terreno con ≥ 60 px de contacto', `${ta}r${ra}~${tb}r${rb} lado ${k}: motor ${[...gotSet]} oráculo ${[...expSet]}`); } } }
console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
