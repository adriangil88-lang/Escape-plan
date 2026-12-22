// Oráculo independiente nº37 (auditoría nº20): 5.ª tanda de MUTACIÓN (índices 496-661, semilla 9) → lagunas halladas.
// Estructura de cada día (ingresos solo desde el día 2), misión B1.1 (2 Acciones Extra en el día), reinicio diario del contador.
const E = require('../src/engine'); const PW = require('../src/powers'); const X = require('../src/exec'); const PH = require('../src/phases');
let ok = 0, bad = 0; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; console.log('FALLO', n, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const mk = (seed, up) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: false }], seed, upgrade: up || {} }); E.advance(S); return S; };
// ---- Estructura del día: [ingresos solo días 2 y 3], patrulla, ciudad, orden de turno, 5 partes, fin de día ----
for (const day of [1, 2, 3]) { const S = mk(5); S.day = day; S.q.length = 0; E.STEP.startDay.run(S, {});
  const names = S.q.map(x => x.s); const exp = [...(day > 1 ? ['income'] : []), 'patrol', 'city', 'turnOrder', 'partStart', 'partStart', 'partStart', 'partStart', 'partStart', 'endOfDay'];
  T(`día ${day}: pasos`, names, exp); T(`día ${day}: partes 0..4`, S.q.filter(x => x.s === 'partStart').map(x => x.a.part), [0, 1, 2, 3, 4]); }
// ---- B1 (misión): se revela con 2 Acciones Extra en el mismo día (o 3 contactos con estrella) ----
for (const [n, exp] of [[0, false], [1, false], [2, true], [3, true]]) { const S = mk(7, { missions: true }); const P = S.players[0]; P.mission = { card: 'B1', revealed: false }; P.extraDay = n; P.contacts = [null, null, null, null, null]; T(`B1 con ${n} extra`, !!PW.missionDone(S, P), exp); }
// ---- usar el Activo «extra» suma exactamente 1 al contador diario y se reinicia al cambiar de día ----
{ const S = mk(7, { missions: true }); const P = S.players[0]; P.extraDay = 0; P.money = 99; P.unlocked = [{ id: 'extra', used: false }]; S.turn = S.turn || {}; S.phase = 'action';
  try { X.applyExec(S, P, { a: 'asset', idx: 0 }); } catch (e) { console.log('err', e.message); }
  T('extra: contador +1', P.extraDay, 1); PW.newDay(S); T('nuevo día: contador a 0', P.extraDay, 0); }
console.log('ok', ok, 'fallos', bad);
