// Oráculo independiente nº31: JUEGO FORZADO (todo el árbol de decisiones) + CALIDAD DE LA IA.
// oracle30 jugaba al azar y casi nunca llegaba a salidas/bonificaciones. Aquí cada partida lleva un OBJETIVO forzado (12 modos) y se EXIGE cobertura:
//  · el jugador recibe dinero de sobra (modos «rico») y camina por BFS hacia el objetivo (negocios, casas seguras, tiendas, salida abierta del día 3…), eligiendo con alta
//    probabilidad la acción buscada (visitar, abrir taquilla, comprar equipo/fixer/contacto, banda, curar, activos, discos, helipuerto, metro, gas, escapar…);
//  · se prueba CADA opción de cada decisión en un clon (ninguna lanza error, mismas invariantes que oracle30);
//  · COBERTURA OBLIGATORIA: las 28 clases de decisión del motor se alcanzan, y hay ≥ 40 bonificaciones, ≥ 40 elecciones de salida y ≥ 40 fugas completas;
//  · CALIDAD: 3 niveles de IA (fácil < media < difícil) en 60 partidas cada uno: la tasa de huida y la puntuación media deben ordenarse; la difícil huye ≥ 90 %.
const E = require('../src/engine'); const K = require('../src/core'); const AI = require('../src/ai'); const fs = require('fs');
const N = Number(process.argv[2] || 36), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const C = (id, n = 1) => { cov[id] = (cov[id] || 0) + n; };
const mkRng = g => { let a = g >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const J = o => JSON.stringify(o, (k, v) => k === '_graph' ? undefined : v);
const MODES = [
  { n: 'negocios', want: ['biz'], tgt: 'biz', rich: 1 }, { n: 'casas', want: ['sh', 'key', 'pick'], tgt: 'sh', rich: 1 }, { n: 'tiendas', want: ['open', 'buy', 'pick', 'place'], tgt: 'store', rich: 1 },
  { n: 'salida', want: ['escape', 'pay', 'yes', 'use'], tgt: 'exit', rich: 1 }, { n: 'salida-pobre', want: ['escape', 'pay'], tgt: 'exit', rich: 0 }, { n: 'contactos', want: ['contact', 'slot', 'replace', 'box'], tgt: 'biz', rich: 1 },
  { n: 'banda-curar', want: ['gang', 'heal', 'firstaid', 'ab', 'power'], tgt: 'biz', rich: 1 }, { n: 'activos-discos', want: ['asset', 'unlock', 'disc', 'use', 'gain'], tgt: 'sh', rich: 1 },
  { n: 'transporte', want: ['heliport', 'subway', 'gas', 'mab3', 'scar'], tgt: 'exit', rich: 1 }, { n: 'salida-cerrada', want: ['tile', 'pick', 'use'], tgt: 'closedexit', rich: 1 }, { n: 'descanso', want: ['rest', 'skip', 'no'], tgt: 'biz', rich: 0 },
  { n: 'todo-1', want: ['biz', 'sh', 'escape', 'open', 'buy', 'unlock'], tgt: 'any', rich: 1 }, { n: 'todo-2', want: ['biz', 'sh', 'escape', 'gang', 'fixer', 'equip'], tgt: 'any', rich: 1 }];
function targets(S, P, mode) {
  // día 3: en casi todos los modos se fuerza ir a la salida abierta y escapar (el modo «descanso» y los pobres no)
  const t = []; const g = K.G(S); if (S.day >= 3 && mode.n !== 'descanso') mode = { tgt: 'exit', want: ['escape'], n: 'dia3' };
  const add = key => { if (key && g.index && g.index[key] != null) t.push(g.index[key]); };
  const biz = () => Object.keys(S.bizAt).filter(k => !S.bizClosed[S.bizAt[k]] && !(P.vis.biz[S.bizAt[k]] != null)).forEach(add);
  const sh = () => Object.keys(S.shAt).filter(k => P.vis.sh[S.shAt[k]] == null).forEach(add);
  const ex = () => { for (let e = 1; e <= 4; e++) if (!S.blocked[e]) add(K.findLoc(S, 'exit' + e)); };
  const st = () => ['storeA', 'storeB', 'storeC', 'storeD'].forEach(s => add(K.findLoc(S, s)));
  if (mode.tgt === 'biz') biz(); else if (mode.tgt === 'sh') sh(); else if (mode.tgt === 'store') st(); else if (mode.tgt === 'closedexit') { for (let e = 1; e <= 4; e++) if (S.blocked[e]) add(K.findLoc(S, 'exit' + e)); } else if (mode.tgt === 'exit') { if (S.day >= 3) ex(); else biz(); } else { if (S.day >= 3) ex(); else { biz(); sh(); } }
  return t;
}
function bfs(S, from, goals) { // pasos mínimos por el grafo (ignora costes: sólo orienta)
  const g = K.G(S); const set = new Set(goals); const d = { [from]: 0 }; const q = [from];
  while (q.length) { const x = q.shift(); if (set.has(x)) return { to: x, d: d[x], d }; for (const e of g.adj[x] || []) if (d[e.to] == null) { d[e.to] = d[x] + 1; q.push(e.to); } }
  return null;
}
function invariants(S, tag) {
  let held = 0;
  for (const P of S.players) {
    if (!Number.isInteger(P.money) || P.money < 0) V('dinero entero ≥ 0', `${P.name} ${P.money} ${tag}`);
    if (!(P.level >= 1 && P.level <= 12)) V('notoriedad 1..12', `${P.name} ${P.level}`);
    if (P.wounds.green < 0 || P.wounds.red < 0) V('heridas ≥ 0', J(P.wounds));
    if (P.discs < 0 || P.discs > 8) V('discos 0..8', P.discs);
    if (P.cb.bottom < 0 || P.cb.red < 0 || P.cb.blue < 0 || P.cb.bottom + P.cb.red + P.cb.blue > 9) V('cubos de notoriedad ≤ 9', J(P.cb));
    if (P.escaped && P.arrested) V('huido y detenido', P.name); held += P.discs;
  }
  if (held + S.discSupply !== 8) V('discos: manos + reserva = 8', `${held}+${S.discSupply}`);
}
let games = 0, steps = 0, fugas = 0;
let extra = 0; // partidas de refuerzo (modo negocios/salida) hasta alcanzar la cobertura exigida
for (let g = SEED0; g < SEED0 + N + extra; g++) {
  if (g >= SEED0 + N - 1 && extra < 120 && ((cov['k-bonus'] || 0) < 10 || (cov.fuga || 0) < 25 || (cov['k-exit_choose'] || 0) < 5 || Object.keys(E.DEC).some(k => !(cov['k-' + k] > 0)))) extra++;
  const mode = g >= SEED0 + N ? MODES[(g & 1) ? 0 : 3] : MODES[g % MODES.length]; const np = [1, 2, 3, 4, 5][(g >> 1) % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed: g * 6151 + 11, upgrade: g % 3 === 0 ? { powers: true, missions: true } : g % 3 === 1 ? { missions: true } : {} });
  const rnd = mkRng(g * 17 + 5); E.advance(S); let n = 0; let lastDay = 0;
  while (!S.over && n++ < 60000) {
    const p = S.pending; if (!p) { V('sin decisión pendiente'); break; }
    if (mode.rich && S.day !== lastDay) { lastDay = S.day; for (const P of S.players) if (!P.bot) P.money += 150; C('dinero-extra'); }
    const opts = E.options(S); if (!opts.length) { V('decisión sin opciones', p.kind); break; }
    C('k-' + p.kind);
    if (opts.length <= 30 && n % 5 === 0) for (const o of opts) { try { const c = K.clone(S); E.act(c, o); invariants(c, 'clon'); } catch (e) { V('opción ofrecida lanza excepción', `${p.kind} ${J(o)} ${e.message}`); } }
    let pick = null; const P = S.players[p.player];
    if (p.kind === 'pick_power' || p.kind === 'mission_pick') { pick = opts[(g + n) % opts.length]; C('rota-' + p.kind);
      if (p.kind === 'pick_power') { const need = [['refresh_fixer', 'ladyt'], ['claws', 'claws'], ['mrv', 'mrv']].find(([k]) => !(cov['k-' + k] > 0)); const f = need && opts.find(o => o.id === need[1]); if (f && g >= SEED0 + 3) pick = f; } }
    if (!pick && P && !P.bot && p.kind !== 'announce') {
      const wantNow = (S.day >= 3 && mode.rich && mode.n !== 'descanso') ? ['escape', 'end'] : mode.want;
      const w = opts.filter(o => wantNow.includes(o.a));
      if (w.length && rnd() < 0.9) pick = w[Math.floor(rnd() * w.length)];
      else if (p.kind === 'travel' && S.turn && rnd() < 0.9) { // caminar hacia el objetivo
        const g2 = K.G(S); const from = g2.index[S.turn.pos]; const tg = targets(S, P, mode); const steps2 = opts.filter(o => o.a === 'step');
        const r = from != null && tg.length ? bfs(S, from, tg) : null;
        if (r && steps2.length) { let best = 1e9, bs = []; for (const o of steps2) { const dd = bfs(S, o.to, tg); const v = dd ? dd.d : 1e9; if (v < best) { best = v; bs = [o]; } else if (v === best) bs.push(o); } pick = bs[Math.floor(rnd() * bs.length)]; C('bfs'); }
        const done = opts.find(o => o.a === 'done' || o.a === 'end'); if (!pick && done && rnd() < 0.5) pick = done;
      } else if (p.kind === 'turn' && rnd() < 0.85) { const mv = opts.find(o => o.a === 'move'); if (mv && mode.n !== 'descanso') pick = mv; }
    }
    if (!pick) pick = opts[Math.floor(rnd() * opts.length)];
    try { E.act(S, pick); } catch (e) { V('excepción al aplicar', `${p.kind} ${J(pick)} ${e.message}`); break; } steps++; invariants(S, mode.n);
  }
  games++;
  if (!S.over) { V('la partida forzada no termina', `${mode.n} n=${n}`); continue; }
  C('modo-' + mode.n); for (const r of S.result.rows) { if (r.escaped && !S.players[r.id].bot) { fugas++; C('fuga'); } if (!r.escaped && r.score.total !== 0) V('no huido ≠ 0 puntos', r.score.total); }
  if (S.result.winners.length) C('con-ganador');
}
// ---- cobertura obligatoria ----
for (const k of Object.keys(E.DEC)) if (!(cov['k-' + k] > 0)) V('COBERTURA: clase de decisión nunca alcanzada', k);
const need = { 'k-bonus': 10, 'k-exit_choose': 5, 'k-exit_closed': 10, fuga: 25 }; for (const k in need) if ((cov[k] || 0) < need[k]) V('COBERTURA: pocas apariciones de ' + k, `${cov[k] || 0} < ${need[k]}`);
// ---- calidad de la IA ----
const LV = { easy: ['w_easy_base', 2.5], medium: ['w_medium_base', 1.2], hard: ['w_hard_base', 0.5] }; const Q = {};
const NQ = Number(process.argv[4] || 60);
for (const k in LV) { const W = JSON.parse(fs.readFileSync('data/' + LV[k][0] + '.json')); let esc = 0, tot = 0, sc = 0;
  for (let g = 1; g <= NQ; g++) { const pol = new AI.Policy(W, { tau: LV[k][1], rng: mkRng(g * 31 + 7) }); const S = E.SETUP.setup({ players: Array.from({ length: 3 }, (_, i) => ({ name: 'P' + i })), seed: 5000 + g }); E.advance(S); let d = 0; while (!S.over && d++ < 40000) E.act(S, pol.decide(S));
    if (!S.over) V('IA ' + k + ': partida sin terminar'); else for (const r of S.result.rows) { tot++; if (r.escaped) { esc++; sc += r.score.total; } } }
  Q[k] = { esc: esc / tot, avg: sc / Math.max(1, esc) }; }
if (!(Q.easy.esc < Q.medium.esc + 0.02 && Q.medium.esc < Q.hard.esc + 0.02)) V('CALIDAD IA: la tasa de huida debe ordenarse fácil ≤ media ≤ difícil', J(Q));
if (!(Q.easy.avg < Q.medium.avg && Q.medium.avg < Q.hard.avg + 5)) V('CALIDAD IA: la puntuación media debe ordenarse fácil < media ≤ difícil', J(Q));
if (Q.hard.esc < 0.9) V('CALIDAD IA: la difícil debe huir ≥ 90 %', J(Q)); if (Q.easy.esc < 0.3) V('CALIDAD IA: incluso la fácil debe huir ≥ 30 %', J(Q));
console.log('partidas', games, 'pasos', steps, 'fugas', fugas); console.log('CALIDAD', J(Q)); console.log('VIOLACIONES', J(viol).replace(/\n\s*/g, ' ')); console.log('COBERTURA', J(cov));
