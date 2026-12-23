// Oráculo independiente nº68 (auditoría nº49): Costa y los Negocios cerrados (p. 25): «Costa doesn't visit closed Businesses. As soon as a Business is closed, discard that card from Costa's deck.»
// Invariante tras cada turno de Costa: ninguna carta de su mazo es un Negocio cerrado, y Costa nunca queda en un Negocio cerrado en ese turno; la carta descartada no vuelve (mazo + descartadas = no crece).
const E = require('../src/engine'); const K = E.K || require('../src/core');
const n = Number(process.argv[2] || 10), seed0 = Number(process.argv[3] || 1); let ok = 0, bad = 0, cov = { costaTurns: 0, closedInDeck: 0 };
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const run0 = E.STEP.botTurn.run;
let curS = null;
E.STEP.botTurn.run = function (S, a) { const W = S.players[a.pid];
  if (W.bot === 'costa' && S.costaDeck.length && (curS = (curS || 0) + 1) % 2 === 0) { for (const c of [S.costaDeck[0], S.costaDeck[S.costaDeck.length - 1]]) { const id = c[0]; if (require('../src/defs').BIZ.includes(id) && Object.values(S.bizAt).includes(id) && !S.bizClosed[id]) { S.bizClosed[id] = true; cov.forzados = (cov.forzados || 0) + 1; } } } // sintético: cierra los Negocios de la primera/última carta
   const closed0 = Object.keys(S.bizClosed).filter(k => S.bizClosed[k]); const pos0 = W.pos; const before = W.bot === 'costa' ? S.costaDeck.map(c => c[0]) : null; const r = run0.call(this, S, a);
  if (W.bot === 'costa') { cov.costaTurns++; const closed = Object.keys(S.bizClosed).filter(k => S.bizClosed[k]); if (before && before.some(id => closed.includes(id))) cov.closedInDeck++;
    T('Costa: sin Negocios cerrados en su mazo tras su turno', S.costaDeck.filter(c => closed.includes(c[0])).map(c => c[0]), []);
    T('Costa: no visita un Negocio que ya estaba cerrado antes de su turno', closed0.some(id => Object.keys(S.bizAt).find(k => S.bizAt[k] === id) === W.pos && !W.escaped && W.pos !== pos0), false);
    if (before) T('el mazo de Costa no crece', S.costaDeck.length <= before.length, true); }
  return r; };
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2][g % 2];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: true } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 14000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
