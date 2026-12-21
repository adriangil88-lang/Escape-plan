// Oráculo independiente nº3: VIAJE (coste de PM, metro, helipuerto, ferry, gas), UMBRALES de notoriedad, policías, desempates.
// Constantes transcritas a mano del reglamento; geometría leída del grafo público S._graph solo para ADYACENCIA (no para costes).
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const VAR = [{}, { powers: true }, { missions: true }, { powers: true, missions: true }];
const viol = {}, cov = {};
const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; };
const C = id => { cov[id] = (cov[id] || 0) + 1; };
const THR = { A: [2, 5, 6], B: [2, 4, 5] }; // líneas de umbral del tablero (se cruzan al pasar de ≤t a >t)
const CELLS = K.C.CELLS;
function cellDist(a, b) { if (a === b) return 0; const d = { [a]: 0 }; const q = [a]; while (q.length) { const x = q.shift(); for (const n of CELLS[x].nb) if (n >= 0 && d[n] === undefined) { d[n] = d[x] + 1; if (n === b) return d[n]; q.push(n); } } return 99; }
function wrapStep(name, fn) { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; }
let checkedCity = -1;
function checkGraph(S) {
  const g = K.G(S); const key = Object.keys(S.city).filter(c => S.city[c]).length; if (key === checkedCity) return; checkedCity = key; C('grafo');
  g.adj.forEach((es, i) => es.forEach(e => {
    const a = g.nodes[i], b = g.nodes[e.to];
    const back = g.adj[e.to].find(x => x.to === i); if (!back) V('VIAJE: adyacencia simétrica', a.key + '→' + b.key);
    let exp; if (a.kind === 'land' && b.kind === 'land') exp = a.ltype === b.ltype ? 0 : 1; else exp = 1; // salir/entrar/ubic→ubic = 1 PM; mismo tipo de tierra = 0
    if (e.cost !== exp) V('VIAJE: coste de PM (tierra mismo tipo 0; cambio de tipo 1; salir/entrar ubicación 1)', `${a.kind}${a.ltype}→${b.kind}${b.ltype}: ${e.cost} vs ${exp}`);
    if (a.kind === 'loc' && b.kind === 'loc' && a.cell !== b.cell && cellDist(a.cell, b.cell) !== 1) V('VIAJE: ubicaciones adyacentes de tiles lejanas', a.key + b.key);
  }));
}
const _tr = E.DEC.travel.apply;
E.DEC.travel.apply = function (S, act, p) {
  checkGraph(S);
  const P = S.players[p.player]; const T = S.turn; const g = K.G(S);
  const mp0 = T.mp, pos0 = T.pos, gas0 = P.gas, store0 = S.gasStore, bonus0 = T.subwayBonus;
  const here = g.nodes[g.index[pos0]];
  _tr.call(this, S, act, p);
  if (act.a === 'step') { C('v-paso'); const to = g.nodes[act.to];
    let exp = (here.kind === 'land' && to.kind === 'land') ? (here.ltype === to.ltype ? 0 : 1) : 1;
    if (mp0 - T.mp !== exp) V('VIAJE: PM gastados por paso', `${here.kind}${here.ltype}→${to.kind}${to.ltype}: ${mp0 - T.mp} vs ${exp}`);
    if (!g.adj[here.id].some(e => e.to === to.id)) V('VIAJE: paso a no adyacente', here.key + to.key);
    if (to.kind === 'land' && to.ltype === 3 && here.kind === 'land' && here.ltype !== 3 && false) V('x');
    if (to.kind === 'land' && to.ltype === 3 && !g.ferryBodies.has(g.body[to.id]) && !T.jetski && !(P.mission && 0) && !(P.mission && P.mission.card === 'R2')) V('VIAJE: cruzar agua solo con icono de Ferry (o Jetski)', to.key);
  } else if (act.a === 'subway') { C('v-metro'); const to = g.nodes[act.to];
    if (here.name !== 'subway' || to.name !== 'subway') V('VIAJE: Metro solo entre ubicaciones de Metro', here.key + to.key);
    if (T.mp !== mp0 + (bonus0 ? 0 : 1)) V('VIAJE: Metro cuesta 0 PM y da +1 PM una vez por turno', `${mp0}->${T.mp} bonus0=${bonus0}`);
  } else if (act.a === 'heliport') { C('v-heli'); const to = g.nodes[act.to];
    if (here.name !== 'heliport') V('VIAJE: Helipuerto solo desde el Helipuerto', here.key);
    if (mp0 - T.mp !== 1) V('VIAJE: Helipuerto cuesta 1 PM', mp0 - T.mp);
    const d = cellDist(here.cell, to.cell); if (d < 1 || d > 2) V('VIAJE: Helipuerto a 1 o 2 tiles de distancia', d);
  } else if (act.a === 'gas') { C('v-gas');
    if (T.mp !== mp0 + 1 || P.gas !== gas0 - 1 || S.gasStore !== store0 + 1) V('VIAJE: devolver un bidón da +1 PM', `${mp0}->${T.mp}`);
  }
  if (T.mp < 0) V('VIAJE: PM negativos', T.mp);
};
// PM iniciales: 3 (Mr. Bones: 2 en su versión del Upgrade Pack)
const _turn = E.DEC.turn.apply;
E.DEC.turn.apply = function (S, act, p) { _turn.call(this, S, act, p); if (act.a === 'move') { C('mp-inicial'); const P = S.players[p.player]; const exp = P.power === 'bones' ? 2 : 3; if (S.turn.mp !== exp) V('VIAJE: PM iniciales 3 (Bones 2)', S.turn.mp); } };

// ---- Umbrales ----
wrapStep('adjustOne', (S, a, run) => {
  const P = S.players[a.pid]; const old = P.level; const qn = S.q.length; run();
  const th = THR[S.side]; const nl = P.level; const exp = []; th.forEach((t, k) => { if (old <= t && nl > t) exp.push(k); });
  const got = S.q.slice(0, S.q.length - qn).filter(s => s.s === 'threshold').map(s => s.a.k);
  C('umbral-chk'); if (exp.join() !== got.join()) V('UMBRAL: líneas cruzadas al subir', `${old}->${nl} exp=${exp} got=${got}`);
});
wrapStep('threshold', (S, a, run) => {
  const P = S.players[a.pid]; const less = S.order.filter(id => id !== P.id && !S.players[id].arrested && S.players[id].level < P.level).length; // pág. 20: «all players with less Notoriety» (los que han escapado siguen siendo jugadores)
  const n0 = S.q.length; run(); const added = S.q.slice(0, S.q.length - n0); C('umbral');
  const mv = added.filter(s => s.s === 'movePolice').length; if (mv !== less) V('UMBRAL: cada jugador con menos notoriedad mueve 1 policía', `${mv} vs ${less}`);
  if (!P.bot) { const un = added.find(s => s.s === 'unlockN'); const expN = [1, 2, 1][a.k]; if (!un || un.a.n !== expN) V('UMBRAL: desbloquea 1/2/1 activos', a.k + ':' + (un && un.a.n));
    if ((a.k === 2) !== added.some(s => s.s === 'gainDisc')) V('UMBRAL: 3.ª línea da disco de acción extra', a.k); }
});
function checkPolice(S) {
  const hosp = K.findLoc(S, 'hospital'); const hc = hosp && K.cellOfKey(hosp);
  for (const c in S.officers) { const l = S.officers[c]; if (String(c) === String(hc) && l.length) V('POLICÍAS: nunca en la tile del Hospital', c + ':' + l); if (new Set(l).size !== l.length) V('POLICÍAS: 2 del mismo tipo en una tile', c); }
}
// ---- Fase Ciudad: colocación legal ----
const TL = K.TILES; const FULL = JSON.parse(require('fs').readFileSync('data/edges_fullres.json'));
function matches(S, cell, tile, rot) { // reimplementado: algún Land del borde coincide con el mismo tipo de una tile vecina
  const nb = CELLS[cell].nb; let adj = 0, ok = false;
  for (let k = 0; k < 6; k++) { const n = nb[k]; if (n < 0 || !S.city[n]) continue; adj++;
    const q = S.city[n]; const fa = FULL[tile][(k - rot + 6) % 6], fb = FULL[q.tile][(((k + 3) % 6) - q.rot + 6) % 6]; // bordes a resolución completa (786 px); contacto continuo ≥ 60 px (ver oracle24)
    const arr = r => { const a = new Array(786).fill(4); for (const [ty, st, en] of r) for (let i = st; i < en; i++) a[i] = ty; return a; };
    const x = arr(fa), y = arr(fb); let run = 0; for (let i = 12; i < 774; i++) { if (x[i] !== 4 && x[i] === y[785 - i]) { if (++run >= 60) ok = true; } else run = 0; } }
  return { adj, ok };
}

// ---- Conjunto EXACTO de colocaciones ofrecidas (recalculado aquí) ----
// Regla: ≥2 losetas vecinas y algún tipo de terreno conectado con el mismo tipo (los tramos ocupados por un Lugar no son terreno: «A Location is any space on a City tile which is not a Land type», pág. 8).
// Excepción del diseñador (cuando no hay colocación con coincidencia): se prioriza tocar 2 losetas y se ignora el terreno.
const _po = E.DEC.place_tile.options;
E.DEC.place_tile.options = function (S, p) {
  const got = _po.call(this, S, p); C('ciudad-opciones');
  const exp = []; let relaxed = false;
  const gen = (needMatch) => { const r = []; for (const l of ['A', 'B', 'C', 'D']) { const d = S.display[l]; if (!d) continue; for (const c of CELLS) { if (S.city[c.id]) continue; for (let rot = 0; rot < 6; rot++) { const m = matches(S, c.id, d.tile, rot); if (m.adj >= 2 && (!needMatch || m.ok)) r.push(JSON.stringify({ a: 'place', stack: l, cell: c.id, rot })); } } } return r; };
  let e = gen(true); if (!e.length) { e = gen(false); relaxed = true; C('ciudad-sin-coincidencia'); }
  if (!e.length) { C('ciudad-sin-2-vecinas'); return got; }
  const g = got.map(x => JSON.stringify({ a: x.a, stack: x.stack, cell: x.cell, rot: x.rot })).sort(), w = e.slice().sort();
  if (JSON.stringify(g) !== JSON.stringify(w)) V('CIUDAD: opciones de colocación = losetas con ≥2 vecinas y terreno coincidente (o, sin ninguna, sólo ≥2 vecinas)', `motor ${g.length} esperado ${w.length} relajado=${relaxed}`);
  return got;
};
const _pt = E.DEC.place_tile.apply;
E.DEC.place_tile.apply = function (S, act, p) {
  const d = S.display[act.stack]; const m = matches(S, act.cell, d.tile, act.rot); C('ciudad-colocar');
  if (S.city[act.cell]) V('CIUDAD: celda ocupada');
  const legalExists = ['A','B','C','D'].some(l => S.display[l] && CELLS.some(c => !S.city[c.id] && [0,1,2,3,4,5].some(r => { const mm = matches(S, c.id, S.display[l].tile, r); return mm.adj >= 2 && mm.ok; })));
  if (legalExists && (m.adj < 2 || !m.ok)) V('CIUDAD: la loseta debe tocar ≥2 tiles y casar un tipo de terreno', `adj=${m.adj} ok=${m.ok}`);
  if (!legalExists) C('ciudad-sin-legal');
  const offs = d.off.slice(); _pt.call(this, S, act, p);
  if (S.officers[act.cell].join() !== offs.join()) V('CIUDAD: los policías se mueven con la tile');
};
wrapStep('revealCity', (S, a, run) => { run(); C('ciudad-reveal'); for (const l of 'ABCD') { const d = S.display[l]; if (!d) continue; if (d.off.length > 2 || new Set(d.off).size !== d.off.length) V('CIUDAD: 2 policías al azar por tile; si repetidos, se devuelve 1', d.off.join()); if (d.off.length < 1) V('CIUDAD: tile sin policías'); } });

// ---- Desempates ----
function checkTie(S) {
  const rows = S.result.rows.filter(r => r.escaped); if (!rows.length) { if (S.result.winners.length) V('FINAL: sin huidos no hay ganador'); return; }
  let c = rows; const f = (key, dir) => { const m = dir * Math.max(...c.map(r => dir * key(r))); c = c.filter(r => key(r) === m); };
  f(r => r.score.total, 1); f(r => S.players[r.id].money, 1); f(r => S.players[r.id].level, -1); f(r => S.players[r.id].wounds.red, -1);
  C('desempate'); if (c.map(r => r.id).sort().join() !== S.result.winners.slice().sort().join()) V('FINAL: desempate (puntos, dinero, menos notoriedad, menos heridas, compartir)', `${c.map(r => r.id)} vs ${S.result.winners}`);
}
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i }));
  const up = process.env.UPONLY ? JSON.parse(process.env.UPONLY) : VAR[g % 4];
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up }); E.advance(S); checkedCity = -1;
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let n = 0;
  try { while (!S.over && n < 30000) { const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); E.act(S, a); n++; if (n % 7 === 0) checkPolice(S); } if (S.result) checkTie(S); }
  catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
