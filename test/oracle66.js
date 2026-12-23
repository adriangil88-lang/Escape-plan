// Oráculo independiente nº66 (auditoría nº49): textos de aviso que el jugador ve ANTES de que el motor actúe automáticamente (regla fija del usuario) coinciden con la regla.
// Umbral (p. 20): línea 1 → 1 activo; línea 2 → 2 activos; línea 3 → 1 activo + disco de Acción Extra. Casa Segura (p. 7): si solo queda 1 disponible se coloca sin elegir (aviso); con 0 o ≥2 no hay aviso de «última».
const E = require('../src/engine'); let ok = 0, bad = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
for (let seed = 1; seed <= 4; seed++) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed }); E.advance(S);
  for (const k of [0, 1, 2]) { const t = E.STEP.threshold.announce(S, { pid: 0, k }); const nm = S.players[0].name;
    T(`umbral ${k} cita línea ${k + 1}`, t.includes(`umbral ${k + 1}:`), true);
    T(`umbral ${k} activos`, [/\b1 activo\b/.test(t) && !/y toma un disco/.test(t), /2 activos/.test(t), /disco de acción extra/.test(t)], [k === 0, k === 1, k === 2]); }
  const orig = S.shFree.slice();
  for (const n of [0, 1, 2, 3]) { S.shFree = orig.slice(0, Math.min(n, orig.length)).concat(n > orig.length ? new Array(n - orig.length).fill('x') : []); if (S.shFree.length !== n) continue;
    const a = E.STEP.pickSh.announce(S); T(`Casa Segura libres=${n}: aviso de «última» solo con 1`, a != null, n === 1); }
}
console.log('ok', ok, 'fallos', bad);
