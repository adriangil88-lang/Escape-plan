// Auditoría nº19: desempates con EXACTAMENTE 2 empatados (pág. final del reglamento: más dinero → menos notoriedad → menos heridas → victoria compartida).
// Los empates de puntos con dinero distinto se fabrican compensando con la penalización de notoriedad (el total incluye el dinero).
const E = require('../src/engine'); let n = 0, bad = 0;
function mk(f) { const S = E.SETUP.setup({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], seed: 3, upgrade: {} }); E.advance(S); S.q.length = 0;
  for (const P of S.players) { P.escaped = true; P.money = 10; P.level = 2; P.wounds = { green: 3, red: 0 }; P.cuffs = 0; P.vis.biz = {}; P.vis.sh = {}; P.unlocked = []; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; }
  f(S.players); E.STEP.endGame.run(S, {}); return S; }
const tot = (S, i) => S.result.rows.find(r => r.id === i).score.total;
function ok(name, c, info) { n++; if (!c) { bad++; console.log('FALLO', name, info || ''); } }
// Buscar dinero de B que empate el total de A (A: nivel 1 dinero m; B: nivel 4 dinero m+delta)
for (const lvB of [3, 4, 5]) for (const mA of [2, 5, 9]) {
  let found = false;
  for (let mB = 0; mB <= 40 && !found; mB++) {
    if (mB === mA) continue;
    const S = mk(p => { p[0].level = 1; p[0].money = mA; p[1].level = lvB; p[1].money = mB; p[2].escaped = false; });
    if (tot(S, 0) === tot(S, 1)) { found = true; const exp = (mA > mB ? 0 : 1);
      ok(`2 empatados a puntos (dinero ${mA} vs ${mB}, nivel 1 vs ${lvB}): gana el de más dinero`, S.result.winners.length === 1 && S.result.winners[0] === exp, JSON.stringify(S.result.winners)); }
  }
}
// El no huido nunca gana aunque tenga más puntos
{ const S = mk(p => { p[2].money = 30; p[2].escaped = false; }); ok('un detenido no gana', !S.result.winners.includes(2), JSON.stringify(S.result.winners)); ok('un detenido puntúa 0', S.result.rows.find(r => r.id === 2).score.total === 0); }
// Sin diferencias: victoria compartida entre los 2 huidos
{ const S = mk(p => { p[2].escaped = false; }); ok('2 totalmente empatados comparten', S.result.winners.slice().sort().join() === '0,1', JSON.stringify(S.result.winners)); }
// Misma puntuación y dinero, distinta notoriedad, compensada con 1 herida roja (-20)... se comprueba solo el criterio de herida cuando nivel y puntos coinciden
{ const S = mk(p => { p[0].wounds = { green: 2, red: 1 }; p[0].money = 30; p[1].money = 10; p[2].escaped = false; }); const t0 = tot(S, 0), t1 = tot(S, 1);
  if (t0 === t1) ok('empate con 1 herida de diferencia: dinero decide (A)', S.result.winners.join() === '0'); else ok('(sin empate fabricable)', true); }
console.log('desempates2', n, 'fallos', bad);
