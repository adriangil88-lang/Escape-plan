// Oráculo independiente nº55 (auditoría nº37): MARCADOR DE TIEMPO (pág. 8 y pág. 18) en partidas reales IA-vs-IA.
// Transcrito: «Place the Time marker on the starting space of the Time track» (preparación). «The Time marker is advanced along the Time track to keep track of which part of the day it is, and whether
// players are taking Actions or adjusting their Notoriety.» (5 partes × [acciones, notoriedad] = 10 casillas tras la de inicio). Cambio de día: «Reset the Time marker to the start space on the Time track».
// Casillas modeladas aquí: inicio = -1; Mañana-acciones 0, Mañana-notoriedad 1, … Alba-notoriedad 9.
const E = require('../src/engine');
const n = Number(process.argv[2] || 12), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
let ON = false, last = null, PREDAY = 0;
/* Día 3: «Skip this Phase on Day 3» → no hay reinicio */
const w = (name, f) => { const o = E.STEP[name].run; E.STEP[name].run = function (S, a) { if (ON) f(S, a, 'pre'); const r = o.apply(this, arguments); if (ON) f(S, a, 'post'); return r; }; };
w('partStart', (S, a, ph) => { if (ph === 'post') { T(`día ${S.day} parte ${a.part}: marcador en la casilla de acciones`, S.timeMarker, 2 * a.part); if (last !== null) T('el marcador sólo avanza dentro del día', S.timeMarker > last, true); last = S.timeMarker; cv('acciones'); } });
w('adjustNoto', (S, a, ph) => { if (ph === 'post') { T(`día ${S.day} parte ${S.part}: al actualizar notoriedad el marcador pasa a la casilla siguiente`, S.timeMarker, 2 * S.part + 1); last = S.timeMarker; cv('notoriedad'); } });
w('startTurn', (S, a, ph) => { if (ph === 'pre') { T('durante un turno de acción el marcador está en la casilla de acciones de su parte', S.timeMarker, 2 * S.part); cv('turno'); } });
w('adjustOne', (S, a, ph) => { if (ph === 'pre') T('al ajustar la notoriedad de cada jugador el marcador está en la casilla de notoriedad', S.timeMarker, 2 * S.part + 1); });
w('endOfDay', (S, a, ph) => { if (ph === 'pre') { T('antes del cambio de día el marcador está en la última casilla (Alba-notoriedad)', S.timeMarker, 9); } if (ph === 'pre') PREDAY = S.day; if (ph === 'post' && PREDAY < 3) { T('Cambio de día: el marcador vuelve a la casilla de inicio', S.timeMarker, -1); last = null; cv('reinicio'); } });
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  T('preparación: marcador en la casilla de inicio', S.timeMarker, -1); ON = true; last = null; E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } ON = false;
  T('la partida termina', S.over, true); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
