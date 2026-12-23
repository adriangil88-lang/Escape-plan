// Oráculo independiente nº67 (auditoría nº49): REGLA DEL FERRY (p. 11): «Water can only be crossed using normal movement if there is a Ferry icon on the Water space of a City tile that is part of
// the same body of water. The presence of a Ferry icon indicates there is a Ferry on the entire body of water». Losetas con icono de Ferry en el dato del juego: 135, 139 y 142 (solo su casilla de AGUA).
// Modelo propio: cuerpos de agua = componentes conexas de casillas de agua unidas por aristas de coste 0; ferryBodies debe ser EXACTAMENTE los cuerpos que contienen agua de una loseta Ferry,
// y ningún terreno que no sea agua puede ser ferry. Se prueba con ciudades aleatorias de 2 a 14 losetas.
const C = require('../src/city'); const TL = require('../data/tiles.json'); const names = Object.keys(TL);
const n = Number(process.argv[2] || 100), seed0 = Number(process.argv[3] || 1); let s = seed0 * 104729; const rnd = (m) => (s = (s * 1664525 + 1013904223) >>> 0) % m;
const FER = new Set(['135', '139', '142']);
let ok = 0, bad = 0, withFerry = 0, withWaterNoFerry = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
for (let it = 0; it < n; it++) {
  const placed = {}; const free = names.slice(); const cells = []; const start = rnd(C.CELLS.length); placed[start] = { tile: free.splice(rnd(free.length), 1)[0], rot: rnd(6) }; cells.push(start);
  const target = 2 + rnd(13);
  for (let g = 0; g < 400 && cells.length < target && free.length; g++) { const c = cells[rnd(cells.length)]; const nb = C.CELLS[c].nb[rnd(6)]; if (nb < 0 || placed[nb]) continue; placed[nb] = { tile: free.splice(rnd(free.length), 1)[0], rot: rnd(6) }; cells.push(nb); }
  const G = C.buildGraph(placed, TL, [135, 139, 142]);
  const water = G.nodes.filter(m => m.kind === 'land' && m.ltype === C.LAND.WATER);
  const par = {}; const f = (x) => par[x] === x ? x : (par[x] = f(par[x])); water.forEach(m => par[m.id] = m.id);
  for (const m of water) for (const e of G.adj[m.id]) if (e.cost === 0 && par[e.to] !== undefined) par[f(m.id)] = f(e.to);
  const expRoots = new Set(water.filter(m => FER.has(String(m.tile))).map(m => f(m.id)));
  // equivalencia de cuerpos: dos aguas están en el mismo body del grafo si y solo si en el mío
  for (let i = 0; i < water.length; i++) for (let j = i + 1; j < water.length && j < i + 6; j++) T('mismo cuerpo de agua', G.body[water[i].id] === G.body[water[j].id], f(water[i].id) === f(water[j].id));
  for (const m of G.nodes.filter(x => x.kind === 'land')) { const isF = G.ferryBodies.has(G.body[m.id]); const e = m.ltype === C.LAND.WATER && expRoots.has(f(m.id)); T(`ferry de ${m.key} (${m.ltype === C.LAND.WATER ? 'agua' : 'tierra'})`, isF, e); }
  if (expRoots.size) withFerry++; else if (water.length) withWaterNoFerry++;
}
console.log('ciudades con ferry', withFerry, 'con agua sin ferry', withWaterNoFerry); console.log('ok', ok, 'fallos', bad);
