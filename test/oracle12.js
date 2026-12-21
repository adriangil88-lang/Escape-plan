// Oráculo independiente nº12: ORDEN DE TURNO, ACTUALIZACIÓN DE NOTORIEDAD, UMBRALES y ESCAPE (reglamento 2022, págs. 7-8, 20-21).
// Constantes transcritas a mano; la distancia entre losetas se recalcula desde las coordenadas de las celdas (no con los helpers del motor).
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const C = K.C; const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 220) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
// ---- tablas transcritas ----
const LEVELS = { A: 7, B: 6 };                         // niveles de la pista (cara A: 4-5 jugadores; cara B: 1-3)
const EXIT = { 2: [0, 10], 3: [0, 5, 10], 4: [0, 5, 10, 10], 5: [0, 5, 5, 10, 10] }; // coste de salida por orden de escape
const UNLOCK = [1, 2, 1];                              // activos desbloqueados al cruzar la línea 1, 2, 3 (la 3ª además da 1 disco de acción extra)
// ---- distancia hexagonal desde coordenadas ----
const cells = C.CELLS; const adj = (a, b) => { const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); return (Math.abs(dx - 202) < 6 && Math.abs(dy - 117.5) < 8) || (dx < 6 && Math.abs(dy - 235) < 8); };
function dist(S, a, b) { if (a === b) return 0; const seen = { [a]: 0 }; const q = [a]; while (q.length) { const c = q.shift(); for (const d of cells) { if (seen[d.id] !== undefined || !adj(cells[c], d)) continue; seen[d.id] = seen[c] + 1; if (d.id === b) return seen[d.id]; q.push(d.id); } } return 99; } // por el plano completo (las losetas siguen siendo vecinas aunque aún no estén todas colocadas: distancia entre losetas colocadas)
function distCity(S, a, b) { // solo a través de losetas colocadas
  if (a === b) return 0; const seen = { [a]: 0 }; const q = [a]; while (q.length) { const c = q.shift(); for (const d of cells) { if (!S.city[d.id] || seen[d.id] !== undefined || !adj(cells[c], d)) continue; seen[d.id] = seen[c] + 1; if (d.id === b) return seen[d.id]; q.push(d.id); } } return 99; }
const wrap = (obj, name, fn) => { const o = obj[name].run || obj[name].apply; const k = obj[name].run ? 'run' : 'apply'; obj[name][k] = function (...a) { return fn.call(this, o, ...a); }; };
// ---- ORDEN DE TURNO: más notoriedad primero; en empate se invierten las posiciones relativas ----
wrap(E.STEP, 'turnOrder', function (o, S, a) { const before = S.order.slice(), lv = S.players.map(p => p.level); o.call(this, S, a); Cv('orden');
  const exp = []; const pos = id => before.indexOf(id); const groups = {}; before.forEach(id => (groups[lv[id]] = groups[lv[id]] || []).push(id));
  Object.keys(groups).map(Number).sort((x, y) => y - x).forEach(l => exp.push(...groups[l].slice().reverse()));
  if (JSON.stringify(exp) !== JSON.stringify(S.order)) V('ORDEN DE TURNO: notoriedad ↓ y empates en orden invertido', `${before} niv ${lv} → ${S.order} esperado ${exp}`);
  if (S.day === 1 && new Set(lv).size === 1 && JSON.stringify(S.order) !== JSON.stringify(before.slice().reverse())) V('ORDEN DE TURNO: el día 1 (todos empatados) el último pasa a ser el primero', `${before}→${S.order}`); });
// ---- ACTUALIZAR NOTORIEDAD ----
wrap(E.STEP, 'adjustOne', function (o, S, a) { const P = S.players[a.pid]; const lvl = P.level, r = P.cb.red, b = P.cb.blue, w0 = P.wounds.red + 2 * P.cuffs; o.call(this, S, a); while (S.pending && S.pending.kind === 'cuff_asset') { const pd = S.pending; S.pending = null; E.DEC.cuff_asset.apply(S, E.DEC.cuff_asset.options(S, pd)[0], pd); } Cv('notoriedad');
  const max = LEVELS[S.side]; let nl = lvl + r - b, over = 0; if (nl < 1) nl = 1; if (nl > max) { over = nl - max; nl = max; }
  if (P.level !== nl) V('NOTORIEDAD: marcador = nivel + rojos − azules (mín. 1, máx. de la pista)', `${lvl}+${r}-${b} → ${P.level} esperado ${nl}`);
  if (P.cb.bottom !== 4 || P.cb.red || P.cb.blue) V('NOTORIEDAD: los 4 cubos vuelven a la parte inferior', JSON.stringify(P.cb));
  if (over && !P.bot) { Cv('notoriedad-maxima'); const w = P.wounds.red + 2 * P.cuffs - w0; const lleno = P.cuffs >= 5 || S.players.reduce((n, q) => n + q.cuffs, 0) >= 10; if (w !== over && !(lleno && w < over)) V('NOTORIEDAD: 1 herida por cada aumento sobre la fila superior', `exceso ${over} heridas ${w}`); } });
// ---- UMBRALES ----
let thr = null; let unlockExp = [];
wrap(E.STEP, 'threshold', function (o, S, a) { const P = S.players[a.pid]; Cv('umbral'); const lower = S.order.filter(id => id !== a.pid && !S.players[id].arrested && S.players[id].level < P.level);
  thr = { crosser: a.pid, k: a.k, lower: lower.slice(), movers: [] }; const q0 = S.q.length; o.call(this, S, a); const added = S.q.slice(0, S.q.length - q0);
  const mv = added.filter(x => x.s === 'movePolice').length, un = added.filter(x => x.s === 'unlockN'), gd = added.filter(x => x.s === 'gainDisc').length;
  if (mv !== lower.length) V('UMBRAL: un movimiento de policía por cada jugador con menos notoriedad', `${mv} vs ${lower.length}`);
  if (!P.bot) { if (un.length !== 1 || un[0].a.n !== UNLOCK[a.k]) V('UMBRAL: activos desbloqueados 1/2/1 según la línea', `línea ${a.k + 1}: ${JSON.stringify(un.map(x => x.a.n))}`); if (gd !== (a.k === 2 ? 1 : 0)) V('UMBRAL: solo la 3ª línea da un disco de acción extra', `línea ${a.k + 1}: ${gd}`); Cv('umbral-desbloqueo'); } else if (un.length || gd) V('UMBRAL: Sandra/Costa no desbloquean activos', ''); });
const _mp = E.DEC.move_police.apply; E.DEC.move_police.apply = function (S, act, p) { Cv('mover-policia'); const crosser = p.crosser; const P = S.players[crosser];
  const target = p.target; const ds = distCity(S, act.from, target), dd = distCity(S, act.to, target);
  if (!(dd <= ds - 1)) V('UMBRAL: el policía acaba al menos 1 loseta más cerca del jugador', `${act.from}→${act.to} hacia ${target}: ${ds}→${dd}`);
  if ((S.officers[act.to] || []).includes(act.t)) V('UMBRAL: nunca 2 policías del mismo tipo en una loseta', act.t);
  if (S.city[act.to] && S.city[act.to].tile === '147') V('UMBRAL: nunca policías en la loseta del Hospital', act.to);
  if (!(S.officers[act.from] || []).includes(act.t)) V('UMBRAL: el policía existe en su origen', JSON.stringify(act));
  const mv = p.player; const mover = S.players[mv]; if (!thr || thr.crosser !== crosser) V('UMBRAL: movimiento sin cruce', ''); else { const i = thr.movers.indexOf(mv); thr.movers.push(mv); }
  if (S.players[p.of] && S.players[p.of].level >= P.level) V('UMBRAL: solo mueven los jugadores con MENOS notoriedad que quien cruza', `${S.players[p.of].level} vs ${P.level}`);
  if (!S.players[p.of].bot && mv !== p.of) V('UMBRAL: cada jugador mueve su propio policía', `${mv} vs ${p.of}`);
  return _mp.call(this, S, act, p); };
wrap(E.STEP, 'gainDisc', function (o, S, a) { Cv('disco-umbral3'); const P = S.players[a.pid]; const before = P.discs, sup = S.discSupply; o.call(this, S, a); if (P.discs !== before + (sup > 0 ? 1 : 0)) V('UMBRAL 3: +1 disco de acción extra (si queda alguno en la reserva: los discos son un componente limitado)', `reserva ${sup}`); });
// ---- ESCAPE y pagos tras el primer escape ----
wrap(E.STEP, 'afterAvoid', function (o, S, a) { const T = S.turn; if (!T || !T.escaping) return o.call(this, S, a); const P = S.players[T.pid]; const m0 = P.money, ec = S.escapedCount; const posKey = T.pos; Cv('escape');
  if (S.day !== 3) V('ESCAPE: solo el día 3', S.day); const open = [1, 2, 3].filter(k => S.patrol[k] < 2); if (open.length !== 1) V('ESCAPE: solo existe 1 salida abierta', JSON.stringify(S.patrol));
  const row = EXIT[Math.max(2, S.nHuman)]; const base = row[Math.min(ec, row.length - 1)]; const exp = base + (P.power === 'dasilva' && base > 0 ? 1 : 0);
  o.call(this, S, a); if (m0 - P.money !== exp) V('ESCAPE: coste de salida según el orden de escape y nº de jugadores', `jug ${S.nHuman} orden ${ec} coste ${m0 - P.money} esperado ${exp}`); if (!P.escaped) V('ESCAPE: el jugador queda escapado', '');
  if (S.escapedCount !== ec + 1) V('ESCAPE: contador de escapados +1', ''); });
wrap(E.STEP, 'startTurn', function (o, S, a) { const P = S.players[a.pid]; const m0 = P.money, ec = S.escapedCount, was = P.arrested; o.call(this, S, a); if (P.bot) return;
  if (ec > 0) { Cv('pago-1k'); const c = 1 + (P.power === 'dasilva' ? 1 : 0); if (m0 >= c) { if (m0 - P.money !== c) V('TRAS EL 1er ESCAPE: pagar $1k cada turno antes de actuar', `${m0}→${P.money}`); } else if (!P.arrested) V('TRAS EL 1er ESCAPE: sin $1k queda arrestado', m0); }
  else if (m0 !== P.money) V('SIN ESCAPES: el turno no cuesta nada', `${m0}→${P.money}`); });
// ---- turnos por parte: obligatorios mañana/tarde/tarde-noche; noche y alba solo con disco que ya se tenía al empezar la parte ----
let games = 0, steps = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 6151, upgrade: up });
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let n = 0; thr = null; unlockExp = []; const turns = {}; const discAtPartStart = {}; let lastKey = '';
  try {
    E.advance(S);
    while (!S.over && n < 30000) {
      const key = S.day + '.' + S.part;
      if (S.phase === 'action' && key !== lastKey) { lastKey = key; S.players.forEach(P => { discAtPartStart[P.id] = P.discs; }); }
      if (S.turn && S.turn.stage === 'main' && S.turn.steps === 0 && !S.turn._o12) { S.turn._o12 = 1; const P = S.players[S.turn.pid]; const k = key + '.' + P.id; turns[k] = (turns[k] || 0) + 1; if (turns[k] > 1) V('TURNOS: 1 turno por jugador y parte', k);
        if (S.part >= 3 && !P.bot) { Cv('turno-extra'); const d0 = discAtPartStart[P.id]; if (!(d0 >= 1)) V('EXTRA: hace falta tener el disco ANTES de la parte del día', `${P.name} disco ${d0}`); } }
      const a = pol.decide(S); E.act(S, a); n++;
    }
    if (S.over) { for (const P of S.players) { if (P.bot) continue; let t = 0; for (let d = 1; d <= 3; d++) for (let p = 0; p < 5; p++) t += turns[d + '.' + p + '.' + P.id] ? 1 : 0; if (P.escaped || P.arrested) continue; const per = d => [0, 1, 2, 3, 4].reduce((s, p) => s + (turns[d + '.' + p + '.' + P.id] ? 1 : 0), 0); for (let d = 1; d <= 3; d++) { const x = per(d); if (x < 3 || x > 5) V('TURNOS: entre 3 y 5 turnos cada día (si sigue en juego)', `día ${d}: ${x} ${P.name}`); } } }
  } catch (e) { V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n; games++;
}
console.log('partidas', games, 'pasos', steps); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
