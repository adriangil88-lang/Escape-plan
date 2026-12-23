// Oráculo independiente nº65 (auditoría nº47): Misión B1.2 (cambiar de posición en el orden de turno) — quién la puede usar y qué se anuncia.
// Regla: «puede intercambiar su posición con la del jugador anterior»: solo quien NO es el primero del orden (posición ≥ 1; la 1 es la segunda).
const E = require('../src/engine'); let ok = 0, bad = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
for (const np of [2, 3, 4, 5]) for (let seed = 1; seed <= 3; seed++) for (let pos = 0; pos < np; pos++) {
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: true })), seed, upgrade: { powers: true, missions: true } }); E.advance(S);
  const id = S.order[pos]; for (const P of S.players) P.mission = null; S.players[id].mission = { card: 'B1', revealed: true, ab: 2, used: false };
  const a = E.STEP.swapOrder.announce(S); T(`anuncio np${np} pos${pos}`, a != null && a.includes(S.players[id].name), pos > 0);
  S.q.length = 0; S.pending = null; E.STEP.swapOrder.run(S); const asked = S.q.length > 0 && S.q[0].s === 'swapAsk' && S.q[0].a.pid === id; T(`pregunta np${np} pos${pos}`, asked, pos > 0);
  // sin habilidad 2 (ab 1) nunca
  S.players[id].mission.ab = 1; T('ab1: sin anuncio', E.STEP.swapOrder.announce(S), null);
  // ejecutar el intercambio con el anterior
  if (pos > 0) { S.players[id].mission.ab = 2; S.q.length = 0; S.pending = null; const ord = S.order.slice(); E.STEP.swapOrder.run(S); E.advance(S);
    if (S.pending && S.pending.what === 'swap') { const o = E.options(S); const yes = o.find(x => x.a === 'yes' || x.a === 'swap' || x.v === true); if (yes) { E.act(S, yes); const exp = ord.slice(); [exp[pos - 1], exp[pos]] = [exp[pos], exp[pos - 1]]; T(`intercambio np${np} pos${pos}`, S.order, exp); } } } }
console.log('ok', ok, 'fallos', bad);
