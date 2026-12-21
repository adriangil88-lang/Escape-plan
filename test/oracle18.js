// Oráculo independiente nº18: SALIDAS (reglamento 2022 págs. 17 y 20: «EXITS»). Texto transcrito:
// «When you visit an Exit: 1. Gain 1 Notoriety per other player in your Location. 2. If the Exit is open (fewer than 2 Patrol cards): a. You may receive income. Then b. Take a Contact card.
//  3. If the Exit is closed (2 Patrol cards): a. You may either receive income OR take an Exit tile. Then b. Take a Contact card.
//  Exit tile: 1. Draw as many Exit tiles from the appropriate stack as Contact cards on your Player board (face up or down, not those covered by Handcuffs). 2. Choose one secretly and place it face down in an empty Item space
//  (if none, replace a previous non-Asset tile, +1 Notoriety). 3. Return all other tiles face down to the stack and shuffle it again.»
// Patrulla (pág. 6): 2 cartas los días 1-2, 1 el día 3; con la 2ª carta en un espacio la salida está bloqueada y recibe una pila de 5 losetas (10 losetas = 2 pilas); en el día 3 sólo queda abierta 1 salida (1 carta).
// Sólo se lee el estado público; las constantes están transcritas a mano.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const STACKVALS = [0, 0, 50, 50, 70]; // pila de Salida (transcrita; 10 losetas = 2 pilas de 5)
const sorted = a => a.slice().sort((x, y) => x - y);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const cnt = P => P.contacts.filter((c, i) => c && c.t === 'contact' && i < 5 - P.cuffs).length; // no cuentan los tapados por Esposas
const wrapStep = (n, f) => { const o = E.STEP[n].run; E.STEP[n].run = function (S, a) { return f.call(this, S, a, () => o.call(this, S, a)); }; };
const wrapD = (n, k, f) => { const o = E.DEC[n][k]; E.DEC[n][k] = function (...x) { return f.call(this, o, ...x); }; };
let X = null; // contexto de la tirada de losetas en curso
// ---- visita a una Salida ----
wrapStep('exitVisit', (S, a, run) => { const P = S.players[a.pid]; const pre = S.patrol[a.id]; run(); const k = S.pending && S.pending.kind, w = S.pending && S.pending.what;
  if (pre >= 2) { C('salida-cerrada'); if (k !== 'exit_closed') V('SALIDA: con 2 cartas de patrulla, ofrece ingreso o loseta', k); } else { C('salida-abierta'); if (!(k === 'opt' && w === 'exitIncome')) V('SALIDA: abierta sólo ofrece ingreso (y luego Contacto)', k + '/' + w); } });
// ---- opciones de la salida cerrada ----
wrapD('exit_closed', 'options', function (o, S, p) { const P = S.players[p.player]; const got = o.call(this, S, p); C('cerrada-opciones');
  const exp = [{ a: 'income' }]; if (cnt(P) > 0 && S.exitStack[p.id] && S.exitStack[p.id].length > 0) exp.push({ a: 'tile' });
  if (!eq(got.map(x => JSON.stringify(x)).sort(), exp.map(x => JSON.stringify(x)).sort())) V('SALIDA CERRADA: ingreso O loseta (loseta sólo con ≥1 Contacto no esposado y pila no vacía)', `${JSON.stringify(got)} vs ${JSON.stringify(exp)} contactos ${cnt(P)}`);
  return got; });
wrapD('exit_closed', 'apply', function (o, S, act, p) { const P = S.players[p.player]; const m0 = P.money, n = cnt(P), st0 = sorted(S.exitStack[p.id] || []);
  if (act.a === 'tile') { X = { pid: p.player, id: p.id, n, st0, claws: P.power === 'claws', money0: m0 }; C('cerrada-loseta'); }
  o.call(this, S, act, p);
  if (act.a === 'income') { C('cerrada-ingreso'); if (P.money !== m0 + P.cubes + (P.power === 'dasilva' ? 3 : 0)) V('SALIDA CERRADA: elegir ingreso da exactamente los cubos que te quedan (+3 Da Silva)', `${m0}->${P.money} cubos ${P.cubes}`); if (S.exitStack[p.id] && !eq(sorted(S.exitStack[p.id]), st0)) V('SALIDA CERRADA: elegir ingreso no toca la pila'); } });
// ---- tirada de losetas ----
const checkFinal = (S, val, tag) => { if (!X) return; const exp = X.st0.slice(); const i = exp.indexOf(val); if (i < 0) { V('SALIDA: la loseta elegida salió de la pila', `${val} no está en ${X.st0}`); X = null; return; } exp.splice(i, 1);
  if (!eq(sorted(S.exitStack[X.id]), exp)) V('SALIDA: las demás losetas vuelven a la pila (queda la pila menos la elegida)', `${sorted(S.exitStack[X.id])} vs ${exp}`); C('pila-final-' + tag); X = null; };
wrapStep('exitChoose', (S, a, run) => { if (X && X.claws) { X = null; return run(); }
  if (X) { const drawn = a.drawn, exp = Math.min(X.n, X.st0.length); C('tirada');
    if (drawn.length !== exp) V('SALIDA: se roban tantas losetas como Contactos (máx. la pila)', `${drawn.length} vs ${exp}`);
    const pool = X.st0.slice(); for (const v of drawn) { const i = pool.indexOf(v); if (i < 0) V('SALIDA: las losetas robadas salen de la pila', `${v} no estaba`); else pool.splice(i, 1); }
    if (!eq(sorted(S.exitStack[X.id]), sorted(pool))) V('SALIDA: la pila pierde exactamente las robadas', `${sorted(S.exitStack[X.id])} vs ${sorted(pool)}`); }
  const vals = [...new Set(a.drawn)]; run();
  if (X && vals.length === 1) checkFinal(S, vals[0], 'unica'); });
wrapD('exit_choose', 'options', function (o, S, p) { const got = o.call(this, S, p); const exp = [...new Set(p.drawn)].sort((x, y) => x - y).map(v => JSON.stringify({ a: 'pick', val: v }));
  if (!eq(got.map(x => JSON.stringify(x)).sort(), exp.sort())) V('SALIDA: se elige una de las losetas robadas (valores distintos)', JSON.stringify(got)); C('elegir-opciones'); return got; });
wrapD('exit_choose', 'apply', function (o, S, act, p) { const r = o.call(this, S, act, p); if (X && !X.claws) checkFinal(S, act.val, 'elegida'); else X = null; return r; });
// ---- invariantes de patrulla y pilas en todo momento ----
function inv(S, g) { if (!S.patrol) return;
  const nb = [1, 2, 3].filter(c => S.patrol[c] >= 2).length;
  for (const c of [1, 2, 3]) { if (S.patrol[c] > 2) V('PATRULLA: nunca más de 2 cartas en un espacio', g); if (!!S.blocked[c] !== (S.patrol[c] >= 2)) V('PATRULLA: bloqueada ⇔ 2 cartas', `${c}: ${S.patrol[c]} ${S.blocked[c]}`);
    if ((S.patrol[c] >= 2) !== !!S.exitStack[c]) V('SALIDA: la salida con 2 cartas recibe una pila de Salida (y sólo ella)', `${c}`);
    if (S.exitStack[c]) { const o = sorted(S.exitStack[c]); if (o.length > 5 || o.some(v => !STACKVALS.includes(v))) V('SALIDA: pila ≤5 losetas de valores 0/50/70', JSON.stringify(o)); } }
  if (S.exitFree && S.exitFree.length !== 2 - nb) V('SALIDA: pilas libres = 2 − salidas bloqueadas', `${S.exitFree.length} vs ${2 - nb}`);
  const placed = S.patrol[1] + S.patrol[2] + S.patrol[3]; const exp = S.phase === 'patrol' || S.phase === undefined ? null : null; void exp; }
let games = 0, day3 = 0; const rnd = mkRng(99);
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 3 === 0 ? {} : g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 104729, upgrade: up }); const pol = new AI.Policy(W, { tau: 0.9, eps: g % 2 ? 0.15 : 0.05, rng: mkRng(g * 3) });
  X = null; E.advance(S); let n = 0, seen3 = false;
  while (!S.over && n++ < 30000) { inv(S, g); if (S.day === 3 && !seen3 && S.phase !== 'patrol' && S.patrolDeck && S.patrolDeck.length === 0 && S.part >= 0 && S.phase && S.phase !== 'income') { const one = [1, 2, 3].filter(c => S.patrol[c] === 1), two = [1, 2, 3].filter(c => S.patrol[c] === 2);
      if (S.phase !== 'patrol' && !(one.length === 1 && two.length === 2)) V('PATRULLA: el día 3 queda exactamente 1 salida abierta (1 carta) y 2 cerradas', JSON.stringify(S.patrol)); else { seen3 = true; day3++; } }
    let a = pol.decide(S); if (g % 4 !== 0 && S.pending && S.pending.kind === 'exit_closed') { const t = E.options(S).find(x => x.a === 'tile'); if (t) a = t; } if (S.pending && S.pending.kind === 'exit_choose') { const o = E.options(S); a = o[Math.floor(rnd() * o.length)]; }
    try { E.act(S, a); } catch (e) { V('EXCEPCIÓN del motor', e.message); break; } }
  games++; }
console.log('partidas', games, 'día3-verificado', day3); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
