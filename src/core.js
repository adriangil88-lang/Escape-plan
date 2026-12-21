'use strict';
const D = require('./defs');
const C = require('./city');
const TILES = require('../data/tiles.json');
const EDGES_FULL = require('../data/edges_fullres.json'); // bordes de las losetas a resolución completa (tools/edges_fullres.py)

const FERRY = [135, 139, 142];
const HELIPAD = [131, 141, 143, 145, 147];
const START = { hospital: '147', gang: '149' };
const STACKS = { A: ['133', '131', '135'], B: ['146', '145', '143'], C: ['138', '137', '136'], D: ['139', '141', '142'] };

// ---------- RNG determinista (estado serializable) ----------
function rnd(S) {
  let t = (S.rng += 0x6D2B79F5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function ri(S, n) { return Math.floor(rnd(S) * n); }
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function clone(S) { return JSON.parse(JSON.stringify(S, (k, v) => (k === '_graph' ? undefined : v))); } // el grafo es derivado: se reconstruye al primer uso (G)

// ---------- Log / anuncios ----------
function log(S, text, data) { S.log.push({ day: S.day, part: S.part, text, data }); if (S.log.length > 400) S.log.splice(0, 100); }

// ---------- Grafo ----------
function rebuildGraph(S) {
  const placed = {};
  for (const [cell, t] of Object.entries(S.city)) placed[cell] = { tile: t.tile, rot: t.rot };
  S._graph = C.buildGraph(placed, TILES, FERRY);
  return S._graph;
}
function G(S) { return S._graph || rebuildGraph(S); }
function nodeId(S, key) { return G(S).index[key]; }
function nodeOf(S, key) { return G(S).nodes[G(S).index[key]]; }
function cellOfKey(key) { return Number(key.split(':')[0]); }

/** descripción de una ubicación: {kind, id}  id: 'casino'.. / 'sh1'.. / 'storeA'.. / 'exit1'.. */
function locDesc(S, key) {
  const n = nodeOf(S, key);
  if (!n || n.kind !== 'loc') return null;
  let kind = n.name, id = kind;
  if (kind === 'business') id = S.bizAt[key] || 'business';
  else if (kind === 'safehouse') id = S.shAt[key] || 'safehouse';
  return { kind, id, cell: n.cell };
}
function findLoc(S, id) { // clave de ubicación por id ('casino','sh1','storeA','exit1','hospital',...)
  const g = G(S);
  for (const n of g.nodes) {
    if (n.kind !== 'loc') continue;
    const key = n.key;
    const d = locDesc(S, key);
    if (d.id === id || d.kind === id) return key;
  }
  return null;
}

// ---------- Policía ----------
function bagDraw(S) {
  if (!S.bag.length) return null;
  const i = ri(S, S.bag.length);
  return S.bag.splice(i, 1)[0];
}
function dedupOfficers(S, arr) {
  const seen = new Set();
  for (let i = 0; i < arr.length; i++) { if (seen.has(arr[i])) { S.bag.push(arr[i]); arr.splice(i, 1); i--; } else seen.add(arr[i]); }
}
function officersAt(S, cell) { return (S.officers[cell] || []); }

// ---------- Notoriedad ----------
function track(S) { return D.NOTORIETY[S.side]; }
function gainNoto(P, n = 1) { // registra ganancia en cubos
  { const m = P.mission; if (n > 0 && m && m.revealed && m.card === 'B2' && m.ab === 2 && !m.used) { m.used = true; n--; } } // Misión B2.2: una vez al día ignora la ganancia de 1 notoriedad
  for (let i = 0; i < n; i++) {
    if (P.cb.bottom > 0) { P.cb.bottom--; P.cb.red++; }
    else if (P.cb.blue > 0) { P.cb.blue--; P.cb.bottom++; /* regla: mover 1 cubo de azul a la parte inferior en lugar */ }
  }
}
function loseNoto(P, n = 1) {
  for (let i = 0; i < n; i++) {
    if (P.cb.bottom > 0) { P.cb.bottom--; P.cb.blue++; }
    else if (P.cb.red > 0) { P.cb.red--; P.cb.bottom++; }
  }
}
// El reglamento: si no hay cubos abajo al GANAR: mover 1 cubo de azul a abajo (anula una pérdida). Si no hay en azul: no se puede ganar más.
// Al PERDER sin cubos abajo: mover 1 cubo de rojo a abajo. Si no hay en rojo: no se puede perder más. (implementado arriba)

// ---------- Dinero ----------
function income(P) { return P.cubes + (P.power === 'dasilva' ? 3 : 0); }
/** coste de pago (Da Silva: todos los costes +$1k) */
function cost(P, n) { return n > 0 && P.power === 'dasilva' ? n + 1 : n; }

// ---------- Utilidades de jugador ----------
function P_(S, i) { return S.players[i]; }
function humans(S) { return S.players.filter(p => !p.bot); }
function activeIds(S) { return S.order.filter(i => !S.players[i].escaped && !S.players[i].arrested); }

function contactCount(P) { return P.contacts.filter(c => c && c.t === 'contact').length; }
function hasCuffedSlot(P, i) { return i >= 5 - P.cuffs; }

module.exports = { D, C, TILES, EDGES_FULL, FERRY, HELIPAD, START, STACKS, rnd, ri, shuffle, clone, log, rebuildGraph, G, nodeId, nodeOf, cellOfKey, locDesc, findLoc,
  bagDraw, dedupOfficers, officersAt, track, gainNoto, loseNoto, income, cost, P_, humans, activeIds, contactCount, hasCuffedSlot };
