'use strict';
// Geometría de la ciudad: celdas hexagonales del tablero, losetas colocadas con rotación,
// y grafo de movimiento (regiones de terreno y ubicaciones) derivado de la segmentación de las imágenes.

const COLS = [545, 747, 950, 1152, 1355];
const COL_Y = [
  [157, 392, 628, 863],
  [275, 510, 745],
  [157, 393, 628, 863],
  [275, 510, 745],
  [157, 393, 628, 863],
];
const DX = 202.5, DY = 235.5;
// vecino por borde: 0 arriba, 1 arriba-der, 2 abajo-der, 3 abajo, 4 abajo-izq, 5 arriba-izq
const DIRS = [[0, -DY], [DX, -DY / 2], [DX, DY / 2], [0, DY], [-DX, DY / 2], [-DX, -DY / 2]];

function buildCells() {
  const cells = [];
  for (let c = 0; c < 5; c++) for (const y of COL_Y[c]) cells.push({ id: cells.length, col: c, x: COLS[c], y, nb: [] });
  for (const a of cells) {
    for (let e = 0; e < 6; e++) {
      const tx = a.x + DIRS[e][0], ty = a.y + DIRS[e][1];
      const b = cells.find(o => Math.abs(o.x - tx) < 40 && Math.abs(o.y - ty) < 40);
      a.nb[e] = b ? b.id : -1;
    }
  }
  return cells;
}
const CELLS = buildCells();
// celdas iniciales (hachuradas): columna 3, y=393 y y=628
const START_CELLS = CELLS.filter(c => c.col === 2 && (c.y === 393 || c.y === 628)).map(c => c.id);

const LAND = { INDUSTRIAL: 0, COMMERCIAL: 1, RESIDENTIAL: 2, WATER: 3 };

/**
 * Tile data: {regions:[type], locs:[{kind,adj:[regionIdx]}], edges:[6][N] of [regionIdx, locIdx|kindString|null], regionAdj}
 * edges de data/tiles.json guardan [region, kindStringOrNull]. Con la rotación `rot` (pasos de 60° en sentido horario)
 * el borde colocado k corresponde al borde original (k - rot + 6) % 6.
 */
// Contacto real entre dos bordes (pág. 7: tocarse en una esquina no es conectar): nº de píxeles (de 786) en que el tramo de terreno de tipo ta de un borde está frente al de tipo tb del otro,
// con 12 px de esquina ignorados; los desajustes de frontera dan ≤ 35 px y los contactos reales ≥ 95 px, así que bajo 60 px se considera que no hay contacto.
const EF = require('../data/edges_fullres.json'); const _ef = {}, _contact = {};
function edgeTypes(t, k) { const key = t + '/' + k; if (_ef[key]) return _ef[key]; const a = new Array(786).fill(4); for (const [ty, st, en] of EF[t][k]) for (let i = st; i < en; i++) a[i] = ty; return (_ef[key] = a); }
function seamContact(ta, ea, tb, eb, typeA, typeB) {
  const key = ta + '/' + ea + '|' + tb + '/' + eb; let m = _contact[key];
  if (!m) { m = _contact[key] = {}; const x = edgeTypes(ta, ea), y = edgeTypes(tb, eb); for (let i = 12; i < 774; i++) { const p = x[i], q = y[785 - i]; if (p === 4 || q === 4) continue; m[p * 4 + q] = (m[p * 4 + q] || 0) + 1; } }
  return m[typeA * 4 + typeB] || 0;
}
function origEdge(k, rot) { return (k - rot + 6) % 6; }

/** Construye el grafo de movimiento a partir de las losetas colocadas.
 * placed: { cellId: {tile:'131', rot:0} }  tilesData: tiles.json  ferryTiles: [numeros]
 * Devuelve {nodes, adj, body, ...}
 * nodo: {id, cell, kind:'land'|'loc', ltype (tipo de terreno) | name (tipo de ubicación), idx}
 * adj[id] = [{to, cost}]  (cost 0 solo dentro de un mismo cuerpo de terreno)
 */
function buildGraph(placed, tilesData, ferryTiles) {
  const nodes = [];
  const index = {}; // `${cell}:r${i}` / `${cell}:l${j}`
  const add = (n) => { n.id = nodes.length; nodes.push(n); index[n.key] = n.id; return n.id; };
  for (const cell of Object.keys(placed).map(Number)) {
    const p = placed[cell], t = tilesData[p.tile];
    t.regions.forEach((ty, i) => add({ key: `${cell}:r${i}`, cell, kind: 'land', ltype: ty, idx: i, tile: p.tile }));
    t.locs.forEach((l, j) => add({ key: `${cell}:l${j}`, cell, kind: 'loc', name: l.kind, idx: j, tile: p.tile }));
  }
  const edgeSet = new Map(); // `${a}|${b}` -> 'rr'|'lr'|'ll'
  const link = (a, b, kind) => { if (a === b) return; const k = a < b ? `${a}|${b}` : `${b}|${a}`; edgeSet.set(k, kind); };
  for (const cell of Object.keys(placed).map(Number)) {
    const p = placed[cell], t = tilesData[p.tile];
    // adyacencias dentro de la loseta
    for (const [a, b] of t.regionAdj) link(index[`${cell}:r${a}`], index[`${cell}:r${b}`], 'rr');
    t.locs.forEach((l, j) => { for (const r of l.adj) link(index[`${cell}:l${j}`], index[`${cell}:r${r}`], 'lr'); });
    // adyacencias entre losetas
    const c = CELLS[cell];
    for (let k = 0; k < 6; k++) {
      const nbCell = c.nb[k];
      if (nbCell < 0 || !placed[nbCell] || nbCell < cell) continue;
      const q = placed[nbCell], u = tilesData[q.tile];
      const ea = t.edges[origEdge(k, p.rot)], eb = u.edges[origEdge((k + 3) % 6, q.rot)];
      const N = ea.length;
      for (let s = 0; s < N; s++) {
        // los bordes se recorren en sentido horario en cada loseta => enfrentados en sentido inverso
        // (la rotación no invierte el sentido: sigue siendo horario)
        const sa = ea[s], sb = eb[N - 1 - s];
        // si el borde está rotado el orden de muestras sigue siendo horario
        const A = sa[1] !== null && sa[1] !== undefined ? locNodeOnEdge(index, cell, t, sa) : index[`${cell}:r${sa[0]}`];
        const B = sb[1] !== null && sb[1] !== undefined ? locNodeOnEdge(index, nbCell, u, sb) : index[`${nbCell}:r${sb[0]}`];
        if (A === undefined || B === undefined) continue;
        const na = nodes[A], nb = nodes[B];
        if (na.kind !== 'loc' && nb.kind !== 'loc' && seamContact(p.tile, origEdge(k, p.rot), q.tile, origEdge((k + 3) % 6, q.rot), t.regions[sa[0]], u.regions[sb[0]]) < 60) continue; // contacto de frontera/esquina: no es una conexión
        link(A, B, na.kind === 'loc' && nb.kind === 'loc' ? 'll' : (na.kind === 'loc' || nb.kind === 'loc') ? 'lr' : 'rr');
      }
    }
  }
  // cuerpos de terreno (coste 0): componentes conexas de regiones del mismo tipo
  const parent = nodes.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const [k, kind] of edgeSet) {
    if (kind !== 'rr') continue;
    const [a, b] = k.split('|').map(Number);
    if (nodes[a].ltype === nodes[b].ltype) parent[find(a)] = find(b);
  }
  const body = nodes.map((n, i) => (n.kind === 'land' ? find(i) : -1));
  // cuerpos de agua con ferry
  const ferryBodies = new Set();
  for (const n of nodes) {
    if (n.kind === 'land' && n.ltype === LAND.WATER && ferryTiles.includes(Number(n.tile))) ferryBodies.add(body[n.id]);
  }
  const adj = nodes.map(() => []);
  for (const [k, kind] of edgeSet) {
    const [a, b] = k.split('|').map(Number);
    const A = nodes[a], B = nodes[b];
    let cost;
    if (kind === 'rr') cost = A.ltype === B.ltype ? 0 : 1;
    else cost = 1; // salir de ubicación / entrar a ubicación / entre ubicaciones
    adj[a].push({ to: b, cost, kind });
    adj[b].push({ to: a, cost, kind });
  }
  return { nodes, adj, body, ferryBodies, index };
}

function locNodeOnEdge(index, cell, tileData, sample) {
  // sample[1] es el nombre del tipo de ubicación; buscar el índice por (tipo, región)
  // si una loseta tiene dos ubicaciones del mismo tipo (no ocurre), se toma la primera cuya adj incluya la región.
  const kind = sample[1];
  for (let j = 0; j < tileData.locs.length; j++) {
    const l = tileData.locs[j];
    if (l.kind === kind && (l.adj.includes(sample[0]) || true)) return index[`${cell}:l${j}`];
  }
  return undefined;
}

/** ¿Se puede cruzar este nodo de terreno con movimiento normal? Agua solo con ferry (o jet ski) */
function passable(graph, nodeId, jetSkiBody) {
  const n = graph.nodes[nodeId];
  if (n.kind !== 'land') return true;
  if (n.ltype !== LAND.WATER) return true;
  const b = graph.body[nodeId];
  return graph.ferryBodies.has(b) || (jetSkiBody !== undefined && jetSkiBody !== null && b === jetSkiBody);
}

/** Distancia de losetas (en celdas hexagonales) entre dos celdas */
function hexDist(a, b) {
  const ca = CELLS[a], cb = CELLS[b];
  // conversión a coordenadas cúbicas (columnas flat-top)
  const toCube = (c) => {
    const q = c.col; // columnas alternas desplazadas
    const rowIdx = c.y; // no se usa: calculamos por BFS en su lugar
    return null;
  };
  return bfsCellDist(a, b);
}
function bfsCellDist(a, b) {
  if (a === b) return 0;
  const dist = new Array(CELLS.length).fill(-1); dist[a] = 0;
  const q = [a];
  while (q.length) {
    const x = q.shift();
    for (const y of CELLS[x].nb) if (y >= 0 && dist[y] < 0) { dist[y] = dist[x] + 1; if (y === b) return dist[y]; q.push(y); }
  }
  return dist[b];
}

// Distancia en losetas pasando solo por losetas COLOCADAS (no se puede atravesar un hueco vacío del tablero).
function bfsCityDist(S, a, b) {
  if (a === b) return 0;
  const dist = {}; dist[a] = 0; const q = [a];
  while (q.length) {
    const x = q.shift();
    for (const y of CELLS[x].nb) if (y >= 0 && S.city[y] && dist[y] === undefined) { dist[y] = dist[x] + 1; if (y === b) return dist[y]; q.push(y); }
  }
  return 99;
}
module.exports = { CELLS, START_CELLS, LAND, DIRS, buildGraph, passable, bfsCellDist, bfsCityDist, origEdge };
