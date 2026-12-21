// Oráculo independiente nº19: VIAJE DE EXTREMO A EXTREMO (reglamento 2022, págs. 10-11 «STEP 1: TRAVEL», «TRANSPORTATION», pág. 13 «cannot visit… cannot end your movement», pág. 14-15 negocios/casas seguras/bandas).
// NO usa el grafo del motor: reconstruye la ciudad desde data/tiles.json + posición/rotación de las losetas con código propio y su propia geometría hexagonal (coordenadas dobles), y calcula el CONJUNTO EXACTO de
// Ubicaciones donde se puede terminar el movimiento (Dijkstra sobre estado (nodo, PM, bidones, metro)). Luego explora TODAS las opciones del motor (E.options sobre copias) y compara los conjuntos.
// Reglas transcritas: 3 PM; salir de Ubicación→Tierra 1 PM; entrar Tierra→Ubicación 1; cruzar a otro tipo de Tierra 1; mismo tipo (aunque cruce losetas) 0; Ubicación→Ubicación adyacente (se tocan por un lado) 1;
// el agua sólo con icono de Ferry en esa masa de agua; nunca terminar en Tierra ni en la Ubicación de salida; Metro: al entrar (o empezar) puedes ir a otro Metro sin gastar PM y +1 PM una vez por turno;
// Helipuerto: al entrar o empezar, 1 PM para ir a cualquier Tierra o Ubicación de una loseta a 1 o 2 losetas; cada bidón devuelto = +1 PM; no se puede terminar donde «cannot visit»:
// Negocio ya visitado por ti, o cerrado sin llave; Casa segura ya visitada; Banda con otro jugador, con marcador de control, sin $5k o sin los 2 miembros.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const TILES = JSON.parse(fs.readFileSync('data/tiles.json')); const SHAPES = JSON.parse(fs.readFileSync('tile_analysis.json'));
const N = Number(process.argv[2] || 20), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 2000) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const FERRY_TILES = [135, 139, 142]; // losetas con icono de Ferry en el agua (verificado contra las imágenes en la auditoría nº3)
// ---------- 1) Geometría hexagonal propia: 5 columnas de 4,3,4,3,4 celdas (coordenadas dobles) ----------
const COLN = [4, 3, 4, 3, 4]; const cells = []; // id en orden columna a columna, de arriba abajo
COLN.forEach((n, c) => { for (let r = 0; r < n; r++) cells.push({ id: cells.length, c, y2: 2 * r + (c % 2) }); });
const at = (c, y2) => { const f = cells.find(x => x.c === c && x.y2 === y2); return f ? f.id : -1; };
const nbr = (cell, k) => { const { c, y2 } = cells[cell]; const d = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]][k]; return at(c + d[0], y2 + d[1]); }; // 0 arriba, luego sentido horario
for (const x of cells) for (let k = 0; k < 6; k++) if (nbr(x.id, k) !== K.C.CELLS[x.id].nb[k]) V('GEOMETRÍA: vecinos de celda (arriba y luego horario)', `${x.id}/${k}: ${nbr(x.id, k)} vs ${K.C.CELLS[x.id].nb[k]}`);
const hexDist = (a, b) => { const A = cells[a], B = cells[b]; const dx = Math.abs(A.c - B.c), dy = Math.abs(A.y2 - B.y2); return dx + Math.max(0, (dy - dx) / 2); };
// ---------- 2) Ninguna pareja de Ubicaciones de una misma loseta se toca (distancia entre formas > suma de radios mayores) ----------
for (const t in SHAPES) { const L = SHAPES[t].locations; const ext = s => s[0] === 'c' ? s[3] : Math.hypot(s[3], s[4]) / 2; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i].shape, b = L[j].shape; if (Math.hypot(a[1] - b[1], a[2] - b[2]) <= (a[0] === 'c' ? a[3] : Math.min(a[3], a[4]) / 2) + (b[0] === 'c' ? b[3] : Math.min(b[3], b[4]) / 2)) V('DATOS: dos Ubicaciones de una loseta no se tocan (no hay enlace Ubicación↔Ubicación dentro de la loseta)', t); } C('formas-gap'); }
for (const t in TILES) { const ks = TILES[t].locs.map(l => l.kind); if (new Set(ks).size !== ks.length) V('DATOS: tipos de Ubicación únicos por loseta', t); }
const FULLE = JSON.parse(fs.readFileSync('test/oracle_edges_auto.json')); const _fa = {}; const fullArr = (tile, k) => { const key = tile + '/' + k; if (_fa[key]) return _fa[key]; return (_fa[key] = FULLE[tile][k].split('').map(Number)); };
// ---------- 3) Grafo propio ----------
function ownGraph(S) {
  const nodes = [], idx = {}; const placed = Object.keys(S.city).filter(c => S.city[c]).map(Number);
  for (const c of placed) { const t = TILES[S.city[c].tile]; t.regions.forEach((ty, i) => { idx[c + 'r' + i] = nodes.length; nodes.push({ cell: c, kind: 'land', ty, key: c + ':r' + i, tile: Number(S.city[c].tile) }); }); t.locs.forEach((l, j) => { idx[c + 'l' + j] = nodes.length; nodes.push({ cell: c, kind: 'loc', name: l.kind, key: c + ':l' + j }); }); }
  const E2 = new Map(); const put = (a, b) => { if (a === b) return; E2.set(Math.min(a, b) + '|' + Math.max(a, b), [Math.min(a, b), Math.max(a, b)]); };
  const sampleNode = (c, t, s) => s[1] ? idx[c + 'l' + t.locs.findIndex(l => l.kind === s[1])] : idx[c + 'r' + s[0]];
  for (const c of placed) { const p = S.city[c], t = TILES[p.tile];
    for (const [a, b] of t.regionAdj) put(idx[c + 'r' + a], idx[c + 'r' + b]);
    t.locs.forEach((l, j) => l.adj.forEach(r => put(idx[c + 'l' + j], idx[c + 'r' + r])));
    for (let k = 0; k < 6; k++) { const d = nbr(c, k); if (d < 0 || !S.city[d] || d < c) continue; const q = S.city[d], u = TILES[q.tile];
      // el borde colocado k muestra el borde original (k − giro); en el vecino, el borde opuesto (k+3). Dos lados enfrentados se recorren en sentido contrario.
      const ea = t.edges[((k - p.rot) % 6 + 6) % 6], eb = u.edges[(((k + 3) - q.rot) % 6 + 6) % 6];
      // contacto real entre tipos de terreno (bordes a resolución completa, ≥ 60 px continuos de cada pareja de tipos); las muestras de Lugares se enlazan siempre
      const fx = fullArr(p.tile, ((k - p.rot) % 6 + 6) % 6), fy = fullArr(q.tile, (((k + 3) - q.rot) % 6 + 6) % 6), cnt = {}; for (let i = 12; i < 774; i++) { const a = fx[i], b = fy[785 - i]; if (a === 4 || b === 4) continue; cnt[a * 4 + b] = (cnt[a * 4 + b] || 0) + 1; }
      for (let s = 0; s < ea.length; s++) { const sa = ea[s], sb = eb[eb.length - 1 - s]; if (!sa[1] && !sb[1] && (cnt[t.regions[sa[0]] * 4 + u.regions[sb[0]]] || 0) < 60) continue; put(sampleNode(c, t, sa), sampleNode(d, u, sb)); } } }
  const adj = nodes.map(() => []); const cost = (a, b) => nodes[a].kind === 'land' && nodes[b].kind === 'land' ? (nodes[a].ty === nodes[b].ty ? 0 : 1) : 1;
  for (const [a, b] of E2.values()) { adj[a].push({ to: b, w: cost(a, b) }); adj[b].push({ to: a, w: cost(a, b) }); }
  // masas de agua con Ferry: componentes de regiones de agua conectadas entre sí
  const comp = nodes.map(() => -1); let nc = 0;
  nodes.forEach((n, i) => { if (n.kind !== 'land' || n.ty !== 3 || comp[i] >= 0) return; const st = [i]; comp[i] = nc; while (st.length) { const x = st.pop(); for (const e of adj[x]) if (nodes[e.to].kind === 'land' && nodes[e.to].ty === 3 && comp[e.to] < 0) { comp[e.to] = nc; st.push(e.to); } } nc++; });
  const ferryComp = new Set(nodes.map((n, i) => n.kind === 'land' && n.ty === 3 && FERRY_TILES.includes(n.tile) ? comp[i] : -1).filter(x => x >= 0));
  return { nodes, idx, adj, comp, ferryComp };
}
// ---------- 4) Conjunto exacto de finales posibles ----------
function canEnd(S, P, own, node) { // «cannot visit that Location = cannot end your movement there»
  const n = own.nodes[node]; if (n.kind !== 'loc') return false; const d = K.locDesc(S, n.key);
  if (n.name === 'business') { if (P.vis.biz[d.id]) return false; if (S.bizClosed[d.id]) return P.keys.some(k => k && !k.used) || P.unlocked.some(u => u.id === 'masterkey' && !u.used) || P.power === 'ruby'; return true; }
  if (n.name === 'safehouse') return !P.vis.sh[d.id];
  if (n.name === 'ganghq') { if (S.gangCtl[n.key] != null) return false; if (S.players.some(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === n.key)) return false; if (P.power === 'kitty') return false; return P.money >= 5 + (P.power === 'dasilva' ? 1 : 0) && (S.gangAt[n.key] || 0) >= 2; }
  return true;
}
function ownEnds(S, P) {
  const own = ownGraph(S); const T = S.turn; const start = own.idx[T.start.replace(':r', 'r').replace(':l', 'l')]; if (start === undefined) { V('VIAJE: la posición inicial existe en el grafo propio', T.start); return null; }
  const subs = own.nodes.map((n, i) => n.kind === 'loc' && n.name === 'subway' ? i : -1).filter(i => i >= 0);
  const cellsPlaced = new Set(own.nodes.map(n => n.cell));
  // «1 o 2 losetas de distancia»: se cuenta a través de losetas COLOCADAS (decisión de la auditoría nº8/oracle12: no se atraviesa un hueco todavía vacío del tablero)
  const placedDist = (a, b) => { if (a === b) return 0; const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (let k = 0; k < 6; k++) { const y = nbr(x, k); if (y >= 0 && cellsPlaced.has(y) && d[y] === undefined) { d[y] = d[x] + 1; if (y === b) return d[y]; q.push(y); } } } return 99; };
  const hel = (from) => { const r = []; own.nodes.forEach((n, i) => { const d = placedDist(own.nodes[from].cell, n.cell); if (d >= 1 && d <= 2) r.push(i); }); return r; };
  const water = i => own.nodes[i].kind === 'land' && own.nodes[i].ty === 3 && !own.ferryComp.has(own.comp[i]);
  const seen = new Set(), ends = new Set(); const st = [[start, 3, P.gas, false]]; const dxs = [];
  while (st.length) { const [u, mp, gas, bonus] = st.pop(); const k = u + '|' + mp + '|' + gas + '|' + bonus; if (seen.has(k)) continue; seen.add(k);
    if (u !== start && canEnd(S, P, own, u)) ends.add(own.nodes[u].key);
    if (gas > 0) st.push([u, mp + 1, gas - 1, bonus]);
    for (const e of own.adj[u]) { if (e.w > mp || water(e.to) || water(u)) continue; st.push([e.to, mp - e.w, gas, bonus]); }
    if (own.nodes[u].kind === 'loc' && own.nodes[u].name === 'subway') for (const s of subs) if (s !== u) st.push([s, mp + (bonus ? 0 : 1), gas, true]);
    if (own.nodes[u].kind === 'loc' && own.nodes[u].name === 'heliport' && mp >= 1) for (const h of hel(u)) { if (own.nodes[h].kind === 'land' && water(h)) continue; st.push([h, mp - 1, gas, bonus]); } }
  return { ends, own };
}
// ---------- 5) Finales según el motor: exploración exhaustiva de sus opciones ----------
function engineEnds(S0) { const ends = new Set(); const how = {}; const memo = new Set(); let n = 0; const pid = S0.turn.pid;
  const go = (S, path) => { if (!S.pending || S.pending.kind !== 'travel' || S.turn.pid !== pid) return; const T = S.turn; const k = T.pos + '|' + T.mp + '|' + S.players[pid].gas + '|' + !!T.subwayBonus; if (memo.has(k) || ++n > 600) return; memo.add(k);
    for (const o of E.options(S)) { if (o.a === 'end') { if (!ends.has(T.pos)) how[T.pos] = path.concat(T.pos + ' mp' + T.mp).join(' > '); ends.add(T.pos); } else if (o.a === 'step' || o.a === 'subway' || o.a === 'heliport' || o.a === 'gas') { const X = K.clone(S); E.act(X, o); go(X, path.concat(o.a + 'g' + S.players[pid].gas + '>' + X.players[pid].gas + 'm' + T.mp + '>' + X.turn.mp + (o.to != null ? ':' + K.G(S).nodes[o.to].key : ''))); } } };
  EXPLORING = true; try { go(K.clone(S0), []); } finally { EXPLORING = false; } return { ends, n, how }; }
// ---------- 6) Enganche: al empezar cada viaje de un humano sin poderes ----------
let checks = 0, skipped = 0, rnd = mkRng(7), EXPLORING = false;
const _tp = E.STEP.travel.run;
E.STEP.travel.run = function (S, a) { _tp.call(this, S, a);
  const T0 = S.turn; if (EXPLORING || T0._seen19) return; if (!S.pending || S.pending.kind !== 'travel' || T0.steps !== 0 || (T0.path && T0.path.length) || T0.moved) return; const P = S.players[S.pending.player]; const T = S.turn;
  if (P.bot || P.power || (P.mission && P.mission.revealed) || T.jetski) { skipped++; return; }
  T._seen19 = true; if (rnd() < 0.3 && S.gasStore > 0 && P.gas < 2) { P.gas++; S.gasStore--; C('gas-forzado'); } // estrés: bidones en el tablero
  if (T.mp !== 3) { C('mp-distinto-de-3'); return; }
  if (rnd() > 0.15) return; checks++;
  const mine = ownEnds(S, P); if (!mine) return; const eng = engineEnds(S); C('viajes'); C('nodos-explorados:' + (eng.n > 200 ? '>200' : '<=200'));
  const aa = [...mine.ends].sort(), b = [...eng.ends].sort();
  const onlyMine = aa.filter(x => !eng.ends.has(x)), onlyEng = b.filter(x => !mine.ends.has(x));
  if (onlyMine.length) V('VIAJE: Ubicación alcanzable según el reglamento que el motor no ofrece', `${onlyMine} (gas ${P.gas}, inicio ${T.start}) motor [${b}] oráculo [${aa}] ciudad ${JSON.stringify(S.city)}`);
  if (onlyEng.length) V('VIAJE: el motor ofrece terminar en una Ubicación inalcanzable/ilegal', `${onlyEng} (gas ${P.gas}, inicio ${T.start}) vía ${onlyEng.map(x => eng.how[x]).join(' ## ')}`);
  if (!mine.ends.size) C('sin-finales'); else C("finales-total:" + Math.min(9, mine.ends.size)); };
// ---------- partidas ----------
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919, upgrade: {} }); const pol = new AI.Policy(W, { tau: 0.9, eps: 0.1, rng: mkRng(g * 5) });
  E.advance(S); let n = 0; while (!S.over && n++ < 30000) { try { E.act(S, pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; } } }
console.log('viajes comprobados', checks, 'omitidos', skipped); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
