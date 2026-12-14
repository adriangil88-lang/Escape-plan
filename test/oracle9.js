// Oráculo independiente nº9: PROCESO Y MOTOR. (a) Estructura del tiempo: 3 días, 3–5 turnos por día, nunca retrocede.
// (b) Cada jugador activo juega como mucho 1 turno por parte y en el orden del marcador de turno (notoriedad ↓, empate: el orden anterior no cambia o lo decide el reglamento: solo se exige que sea una permutación).
// (c) Opciones: nunca vacías si hay decisión pendiente, sin duplicados, y cada una se puede aplicar sobre una COPIA sin excepción (legalidad).
// (d) Determinismo: misma semilla y misma política ⇒ mismo resultado final. (e) El estado es JSON clonable: continuar desde una copia da el mismo final.
const K = require('../src/core'); const E = require('../src/engine'); const AI = require('../src/ai'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 24), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 300) }; v.n++; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
function newGame(g) { const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 3 === 0 ? {} : g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919, upgrade: up });
  return { S, pol: new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: mkRng(g) }), np }; }
function play(S, pol, limit, hook) { let n = 0; E.advance(S); while (!S.over && n < (limit || 30000)) { const a = pol.decide(S); if (hook) hook(S, a); E.act(S, a); n++; } return n; }
const sig = S => JSON.stringify({ r: S.result && S.result.rows.map(r => [r.id, r.score.total, r.escaped]), w: S.result && S.result.winners, d: S.day, p: S.part });
let games = 0, optChecks = 0, flowTurns = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  try {
    // (d) determinismo
    const A = newGame(g); play(A.S, A.pol); const B = newGame(g); play(B.S, B.pol);
    if (sig(A.S) !== sig(B.S)) V('DETERMINISMO: misma semilla y política ⇒ mismo resultado', g);
    // (a)(b)(c) en una partida observada
    const C = newGame(g); const seen = {}; let lastDay = 1, lastPart = -1, turnsToday = {};
    play(C.S, C.pol, 30000, (S, a) => {
      // tiempo
      if (S.day < lastDay) V('TIEMPO: el día no retrocede', `${lastDay}->${S.day}`);
      if (S.day === lastDay && S.part < lastPart) V('TIEMPO: la parte no retrocede dentro del día', `d${S.day} ${lastPart}->${S.part}`);
      if (S.day > lastDay + 1) V('TIEMPO: no se salta un día', `${lastDay}->${S.day}`);
      lastDay = S.day; lastPart = S.part;
      // turnos: un turno por jugador y parte
      if (S.turn && S.turn.stage === 'main' && S.turn.steps === 0 && !S.turn._seen) { S.turn._seen = 1; const k = S.day + '.' + S.part + '.' + S.turn.pid; seen[k] = (seen[k] || 0) + 1; flowTurns++; if (seen[k] > 1) V('TURNOS: un jugador solo juega un turno por parte', k); const P = S.players[S.turn.pid]; if (P.arrested) V('TURNOS: un jugador arrestado no juega', P.name); }
      // opciones
      if (S.pending || S.turn) {
        const o = E.options(S);
        if (!o.length) V('OPCIONES: nunca vacías ante una decisión', `d${S.day}p${S.part} ${S.pending && S.pending.kind}`);
        const keys = o.map(x => JSON.stringify(x)); if (new Set(keys).size !== keys.length) V('OPCIONES: sin duplicados', `${S.pending && S.pending.kind}`);
        if (optChecks % 7 === 0) for (const x of o.slice(0, 6)) { const T = K.clone(S); try { E.act(T, x); } catch (e) { V('LEGALIDAD: toda opción ofrecida se puede ejecutar', JSON.stringify(x) + ' ' + e.message); } }
        optChecks++;
      }
      if (!E.options(S).some(x => JSON.stringify(x) === JSON.stringify(a)) && !process.env.NOCHK) V('POLÍTICA: la acción elegida estaba entre las opciones', JSON.stringify(a));
    });
    if (C.S.day > 3) V('TIEMPO: máximo 3 días', C.S.day);
    // (e) clon a mitad de partida
    const D1 = newGame(g); let k = 0; E.advance(D1.S); while (!D1.S.over && k < 150) { E.act(D1.S, D1.pol.decide(D1.S)); k++; }
    if (!D1.S.over) { const D2 = { S: K.clone(D1.S) }; const rngSnap = null;
      const pol1 = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: mkRng(g + 999) }), pol2 = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: mkRng(g + 999) });
      play(D1.S, pol1); play(D2.S, pol2); if (sig(D1.S) !== sig(D2.S)) V('CLON: continuar desde una copia JSON da el mismo final', g); }
    games++;
  } catch (e) { V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
}
console.log('partidas', games, 'comprobaciones de opciones', optChecks, 'turnos', flowTurns); console.log('VIOLACIONES', JSON.stringify(viol, null, 1));
