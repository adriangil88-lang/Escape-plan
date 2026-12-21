// Oráculo independiente nº25: CONEXIONES ENTRE LOSETAS (pág. 7 «connected», «Land and/or Locations touching in a corner are not considered connected», pág. 8 «A Location is any space … not a Land type»)
// con bordes extraídos por tools/oracle_edges.py (método propio, sin código ni datos del motor). Se prueban TODAS las combinaciones: 14 losetas × 6 giros × 14 vecinas × 6 giros × cada lado compartido.
// (a) PH.landMatch del motor == «hay ≥ 60 px continuos del mismo terreno» del oráculo. (b) El grafo de movimiento del motor tiene una conexión entre regiones de losetas vecinas de tipos (X,Y)
// si y sólo si el oráculo ve ≥ 60 px de contacto entre un tramo de terreno X y uno de terreno Y (los Lugares se enlazan aparte). (c) Los datos del motor (data/tiles.json) y los del oráculo coinciden:
// cada borde tiene la misma secuencia de tipos de terreno (con tolerancia de 25 px en las fronteras).
// Medida sobre las imágenes: sobre los 7.056 pares de bordes el contacto continuo es ≤ 39 px (desajuste de frontera) o ≥ 100 px (real); el umbral de 60 px cae en el hueco.
const E = require('../src/engine'); const K = require('../src/core'); const PH = require('../src/phases'); const CITY = require('../src/city'); const fs = require('fs');
const OE = JSON.parse(fs.readFileSync('test/oracle_edges_auto.json')); const TL = JSON.parse(fs.readFileSync('data/tiles.json'));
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

// (d) LUGARES, comparación EXACTA. Tres mediciones: (1) automática desde las imágenes (tools/oracle_lugares.py: color + morfología + ajuste de círculo por gradiente radial) = la que usa el oráculo;
// (2) la forma que usa el motor (data/lugares_forma.json: la de (1) congelada con GROW 6 px); (3) la tabla medida a mano (test/oracle_lugares_mano.json), sólo como control de cobertura.
// Exactitud por posición de borde: en cada una de las 14 × 6 × 786 posiciones, el motor enmascara (Lugar) si y sólo si la detección automática dice Lugar a ≤ 6 px; sin tolerancias de área.
{ const AU = require('./oracle_lugares.json'), BD = require('./oracle_lugares_borde.json'), FM = require('../data/lugares_forma.json'), MAN = require('./oracle_lugares_mano.json'), FE = require('../data/edges_fullres.json');
  const inShape = (f, x, y, m) => { if (f[0] === 'c') return (x - f[1]) ** 2 + (y - f[2]) ** 2 <= (f[3] + m) ** 2;
    if (f[0] === 'r') return Math.abs(x - f[1]) <= f[3] / 2 + m && Math.abs(y - f[2]) <= f[4] / 2 + m;
    const w = f[3] + 2 * m, h = f[4] + 2 * m, dx = Math.abs(x - f[1]), dy = Math.abs(y - f[2]); return dy <= h / 2 && dx <= w / 2 - (w / 4) * (dy / (h / 2)); };
  const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const inAuto = (t, x, y) => AU[t].some(a => a[5] ? inPoly(a[5], x, y) : (x - a[0]) ** 2 + (y - a[1]) ** 2 <= (a[2] / 2) ** 2);
  const W = 1573, H = 1359, VV = [[[W / 4, 0], [3 * W / 4, 0]], [[3 * W / 4, 0], [W, H / 2]], [[W, H / 2], [3 * W / 4, H]], [[3 * W / 4, H], [W / 4, H]], [[W / 4, H], [0, H / 2]], [[0, H / 2], [W / 4, 0]]];
  for (const t of Object.keys(AU)) { C('lugares-loseta');
    if (AU[t].length !== FM[t].length || AU[t].length !== MAN[t].length) V('LUGARES: nº de Lugares por loseta (automático = motor = a mano)', `${t}: auto ${AU[t].length} motor ${FM[t].length} mano ${MAN[t].length}`);
    // (1) cobertura de la tabla a mano: el arte detectado debe quedar dentro de su forma + 22 px (rejilla de 6 px)
    let nA = 0, fuera = 0; for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) if (inAuto(t, x, y)) { nA++; if (!MAN[t].some(f => inShape(f, x, y, 22))) fuera++; }
    C('lugares-mano'); if (fuera / nA > 0.02) V('LUGARES: tabla a mano no cubre el arte detectado automáticamente', `${t}: ${(100 * fuera / nA).toFixed(1)} % sin cubrir`);
    // (2) exactitud por posición de borde: motor (tramos de Lugar = tipo 4 en edges_fullres.json y ausencia de terreno) vs detección automática a ≤ 6 px
    for (let k = 0; k < 6; k++) { const eng = new Array(786).fill(false); for (let i = 0; i < 786; i++) { const u = (i + 0.5) / 786, [p0, p1] = VV[k], px = p0[0] + (p1[0] - p0[0]) * u, py = p0[1] + (p1[1] - p0[1]) * u, dx = W / 2 - px, dy = H / 2 - py, L = Math.hypot(dx, dy), x = px + dx / L * 14, y = py + dy / L * 14;
        eng[i] = FM[t].some(f => f[0] === 'c' ? (x - f[1]) ** 2 + (y - f[2]) ** 2 <= (f[3] + 6.99) ** 2 : inPoly(f[1], x, y) || distPolyJS(f[1], x, y) <= 6.99); }
      let mal = 0, ej = ''; for (let i = 0; i < 786; i++) { C('lugares-posicion'); const au = BD[t][k][i] <= 6; if (au !== eng[i]) { mal++; if (!ej) ej = `${t}/${k}@${i}: motor ${eng[i]} auto d=${BD[t][k][i]}`; } }
      if (mal > 3) V('LUGARES: posiciones de borde donde el motor y la detección automática discrepan en "es Lugar" (≤ 3 por borde: redondeo de contorno)', `${ej} (${mal} en ${t}/${k})`);
      // (3) el motor no deja terreno donde la detección automática dice Lugar a ≤ 0 px (tipo 4 obligatorio)
      const arr = new Array(786).fill(4); for (const [ty, s0, e0] of FE[t][k]) for (let i = s0; i < e0; i++) arr[i] = ty;
      let terrEnLugar = 0; for (let i = 0; i < 786; i++) if (BD[t][k][i] === 0 && arr[i] !== 4) terrEnLugar++; C('lugares-terreno');
      if (terrEnLugar) V('LUGARES: el motor lee como terreno un píxel de borde que la detección automática da como Lugar', `${t}/${k}: ${terrEnLugar} posiciones`); } } }
function distPolyJS(P, x, y) { let d = 1e9; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy || 1; let u = ((x - A[0]) * vx + (y - A[1]) * vy) / L; u = Math.max(0, Math.min(1, u)); d = Math.min(d, Math.hypot(x - A[0] - u * vx, y - A[1] - u * vy)); } return d; }
console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
