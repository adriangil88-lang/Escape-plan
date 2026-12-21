// Oráculo independiente nº24: COLOCACIÓN LEGAL DE LOSETAS DE CIUDAD (reglamento 2022, pág. 7 «3. CITY» y pág. 8 «Land types»). Texto transcrito:
// «When placing new City tiles, they must be placed adjacent to at least 2 existing City tiles, and rotated in such a way that at least one of the Land types of the new tile is connected to the same Land type
//  on another tile. Note: Land and/or Locations touching in a corner are not considered connected.» «A Location is any space on a City tile which is not a Land type» (los Lugares no cuentan como terreno).
// Tipos de terreno: 1 Industrial (negro), 2 Comercial (gris), 3 Residencial (verde), 4 Agua (azul). Se empieza por el jugador inicial y cada jugador coloca 1 loseta del mostrador (4 en total); con <4 jugadores se repite;
// en 5 jugadores el último en el orden de turno no coloca. Tras colocar las 4: se gira la loseta superior de cada pila y se roban 2 policías por loseta nueva visible (los policías de la loseta se mueven con ella).
// Fuente independiente de los bordes: tile_analysis.json (segmentación de las imágenes del mod, 120 muestras por borde), no data/tiles.json. Geometría hexagonal propia (5 columnas de 4,3,4,3,4 celdas).
// El reglamento no prevé que no exista colocación legal: el motor relaja condiciones SOLO en ese caso (documentado); aquí se comprueba que sólo se relaja si de verdad no hay ninguna colocación legal.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const PH = require('../src/phases'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const SHAPES = JSON.parse(fs.readFileSync('tile_analysis.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 300) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const J = x => JSON.stringify(x);
const COLN = [4, 3, 4, 3, 4]; const cells = [];
COLN.forEach((n, c) => { for (let r = 0; r < n; r++) cells.push({ id: cells.length, c, y2: 2 * r + (c % 2) }); });
const at = (c, y2) => { const f = cells.find(x => x.c === c && x.y2 === y2); return f ? f.id : -1; };
const nbr = (cell, k) => { const { c, y2 } = cells[cell]; const d = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]][k]; return at(c + d[0], y2 + d[1]); };
const origEdge = (k, rot) => (k - rot + 6) % 6;           // al girar la loseta 'rot' pasos horarios, el lado k del tablero es el lado (k-rot) de la imagen
const regType = (tile, id) => SHAPES[tile].regions.find(r => r.id === id).type;
const STRONG = 8; // racha ≥ 8 muestras (≈7 % del borde): contacto claro; racha 0: sin contacto; 1-7: frontera ambigua en la segmentación (no se juzga)
const MINRUN = 3; // un tramo de contacto real abarca varias muestras seguidas; 1-2 muestras aisladas son ruido de segmentación en la frontera de una región
const EDGE_SAMPLES = 120, CORNER = 6;                     // se ignoran las muestras pegadas a las esquinas: tocar sólo en una esquina no es conectar
// ¿al menos un tipo de terreno de la loseta nueva conecta con el mismo terreno de una loseta vecina?
function landOk(city, cell, tile, rot) { return true; }
function maxRun(city, cell, tile, rot) { let best = 0; for (let k = 0; k < 6; k++) { const nb = nbr(cell, k); if (nb < 0 || !city[nb]) continue; const q = city[nb]; const ea = SHAPES[tile].edges[origEdge(k, rot)], eb = SHAPES[q.tile].edges[origEdge((k + 3) % 6, q.rot)]; let run = 0; for (let s = CORNER; s < EDGE_SAMPLES - CORNER; s++) { const sa = ea[s], sb = eb[EDGE_SAMPLES - 1 - s]; if (sa[1] == null && sb[1] == null && regType(tile, sa[0]) === regType(q.tile, sb[0])) { run++; best = Math.max(best, run); } else run = 0; } } return best; }
const DISP = {};
const adjN = (city, cell) => [0, 1, 2, 3, 4, 5].filter(k => { const n = nbr(cell, k); return n >= 0 && city[n]; }).length;
// 'yes' | 'no' | 'edge' (ambigua)
const verdict = (city, cell, tile, rot) => { if (city[cell] || adjN(city, cell) < 2) return 'no'; const r = maxRun(city, cell, tile, rot); return r >= STRONG ? 'yes' : r === 0 ? 'no' : 'edge'; };
// ---------- DEC.place_tile: el conjunto de opciones debe ser EXACTAMENTE el de las colocaciones legales ----------
const _po = E.DEC.place_tile.options; let sinLegal = 0;
E.DEC.place_tile.options = function (S, p) {
  const got = _po.call(this, S, p); const city = S.city; const yes = [], edge = [];
  for (const l of 'ABCD') { const d = S.display[l]; if (!d) continue; for (const c of cells) for (let rot = 0; rot < 6; rot++) { const v = verdict(city, c.id, String(d.tile), rot); if (v === 'yes') yes.push(`${l}:${c.id}:${rot}`); else if (v === 'edge') edge.push(`${l}:${c.id}:${rot}`); } }
  const g = got.map(o => `${o.stack}:${o.cell}:${o.rot}`); const sg = new Set(g); C('colocar-loseta');
  if (!yes.length && !edge.length) { C('colocar-sin-legal'); sinLegal++; if (!got.length) V('COLOCAR: el jugador debe poder colocar siempre (relajación si no hay legal)', ''); return got; }
  const se = new Set(yes), sedge = new Set(edge); const miss = yes.filter(x => !sg.has(x)); const extra = g.filter(x => !se.has(x) && !sedge.has(x));
  C('colocar-frontera-' + (edge.length ? 'con' : 'sin')); if (edge.length) { for (const x of edge) { DISP[sg.has(x) ? 'frontera-ofrecida' : 'frontera-no-ofrecida'] = (DISP[sg.has(x) ? 'frontera-ofrecida' : 'frontera-no-ofrecida'] || 0) + 1; } }
  if (miss.length) V('COLOCAR: falta una colocación claramente legal (adyacente a ≥2 losetas y terreno conectado ≥ 8 muestras)', `${miss.length} p.ej. ${miss.slice(0, 3)} de ${yes.length}`);
  if (extra.length) V('COLOCAR: se ofrece una colocación claramente ilegal (sin terreno conectado o con <2 vecinas)', `${extra.length} p.ej. ${extra.slice(0, 3)} de ${g.length}`);
  if (!miss.length && !extra.length) C('colocar-conjunto-coherente'); if (new Set(g).size !== g.length) V('COLOCAR: opciones duplicadas', ''); return got;
};
// ---------- aplicación: la loseta queda con la orientación elegida, conserva sus policías y el mostrador pierde esa pila ----------
const _pa = E.DEC.place_tile.apply; E.DEC.place_tile.apply = function (S, act, p) { const d = S.display[act.stack]; const off = d ? d.off.slice() : null; const before = Object.keys(S.city).length; const pol0 = Object.values(S.officers).reduce((n, a) => n + a.length, 0);
  if (!d) V('COLOCAR: se elige una loseta que está en el mostrador', J(act)); _pa.call(this, S, act, p);
  if (Object.keys(S.city).length !== before + 1) V('COLOCAR: se añade exactamente 1 loseta', ''); if (!S.city[act.cell] || S.city[act.cell].rot !== act.rot) V('COLOCAR: la loseta queda en la celda y rotación elegidas', '');
  if (J((S.officers[act.cell] || []).slice().sort()) !== J(off.slice().sort())) V('COLOCAR: los policías de la loseta se mueven con ella', J(off)); if (S.display[act.stack]) V('COLOCAR: la loseta sale del mostrador', ''); C('aplicar');
  const pol1 = Object.values(S.officers).reduce((n, a) => n + a.length, 0); if (pol1 !== pol0 + (off ? off.length : 0) && pol1 !== pol0) V('COLOCAR: no se crean ni pierden policías al colocar', `${pol0}->${pol1}`); };
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 6131, upgrade: g % 3 === 0 ? { powers: true } : {} });
  const pol = new AI.Policy(W, { tau: 1.2, eps: 0.35, rng: mkRng(g * 3) }); E.advance(S); let n = 0;
  while (!S.over && n++ < 30000) {
    try { E.act(S, pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; }
  } games++; }
console.log('partidas', games, 'colocaciones sin ninguna legal', sinLegal); console.log('DISPUTAS', J(DISP)); console.log('VIOLACIONES', J(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', J(cov));
