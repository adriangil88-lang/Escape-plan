// Oráculo independiente nº56 (auditoría nº38): INFORMACIÓN PÚBLICA QUE LA INTERFAZ MUESTRA (src/view.js, usado por el HUD) frente al estado real, tras CADA acción de partidas IA-vs-IA.
// Reglamento transcrito: cada Salida tiene un espacio de Patrulla; «If a second card is placed on a Patrol space, that exit is now blocked» (días 1-3 se reparten 2+2+1 cartas, mazo 1,1,2,2,3,3 menos una);
// coste de salida 2 jug. 0/10 · 3 jug. 0/5/10 · 4 jug. 0/5/10/10 · 5 jug. 0/5/5/10/10 (1 jugador = tabla de 2); «As soon as the first player escapes, all other players must pay $1k on each of their turns before they
// take an action. If they are unable to pay, they are immediately arrested.» El jugador debe poder ver: salidas bloqueadas/abiertas y nº de cartas, coste de la próxima salida, impuesto de turno, discos de Acción
// Extra, cubos de ingresos, bidones, reservas. Todo se recalcula aquí sin usar view.js (sólo se compara contra él).
const E = require('../src/engine'); const V = require('../src/view');
const n = Number(process.argv[2] || 12), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const COST = { 2: [0, 10], 3: [0, 5, 10], 4: [0, 5, 10, 10], 5: [0, 5, 5, 10, 10] };
let INIT, TAXLOG;
const ost = E.STEP.startTurn.run; E.STEP.startTurn.run = function (S, a) { const P = S.players[a.pid]; const m0 = P.money, tax = S.escapedCount > 0 ? 1 : 0, need = tax ? tax + (P.power === 'dasilva' ? 1 : 0) : 0; const r = ost.apply(this, arguments);
  if (tax) { cv('impuesto'); if (m0 >= need) T('impuesto de turno pagado exactamente', [P.money, P.arrested], [m0 - need, false]); else { cv('arrestado_impuesto'); T('sin dinero para el impuesto: arrestado y sin pagar', [P.money, P.arrested], [m0, true]); } } else T('sin escapados no hay impuesto', P.money, m0); return r; };
const oa = E.STEP.afterAvoid.run; E.STEP.afterAvoid.run = function (S) { const T0 = S.turn; if (T0 && T0.escaping) { const P = S.players[T0.pid]; const st = V.status(S); const m0 = P.money; const r = oa.apply(this, arguments); cv('escape'); T('coste pagado al escapar = coste mostrado (+1 Da Silva)', m0 - P.money, st.nextExitCost + (st.nextExitCost > 0 && P.power === 'dasilva' ? 1 : 0)); return r; } return oa.apply(this, arguments); };
function check(S) { const v = V.status(S); const hum = S.players.filter(p => !p.bot);
  for (const id of [1, 2, 3]) { const shown = INIT.filter(x => x === id).length - S.patrolDeck.filter(x => x === id).length; const e = v.exits.find(x => x.id === id);
    T(`salida ${id}: nº de cartas de patrulla mostradas`, e.cards, shown); T(`salida ${id}: bloqueada ⇔ 2 cartas`, e.blocked, shown >= 2); }
  T('salidas abiertas = las no bloqueadas', v.open, [1, 2, 3].filter(id => INIT.filter(x => x === id).length - S.patrolDeck.filter(x => x === id).length < 2));
  const esc = S.players.filter(p => !p.bot && p.escaped).length; T('nº de huidos', v.escaped, esc);
  const row = COST[Math.max(2, hum.length)]; T('coste de la próxima salida (tabla del libro)', v.nextExitCost, row[Math.min(esc, row.length - 1)]);
  T('impuesto de turno', v.turnTax, esc > 0 ? 1 : 0);
  T('bidones y discos de la reserva', [v.gasStore, v.discSupply], [S.gasStore, S.discSupply]);
  hum.forEach((p, i) => T(`jugador ${p.id}: discos/ingresos/bidones/cubos`, v.players[i], { id: p.id, discs: p.discs, income: p.cubes, gas: p.gas, red: p.cb.red, blue: p.cb.blue, bottom: p.cb.bottom, cuffs: p.cuffs }));
  const tx = V.text(S); T('texto: coste y salidas', [tx.includes('$' + v.nextExitCost + 'k'), [1, 2, 3].every(id => tx.includes('S' + id + ':'))], [true, true]); T('texto: impuesto sólo con huidos', tx.includes('impuesto'), esc > 0); cv('estado'); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  INIT = S.patrolDeck.slice(); T('mazo inicial de 5 cartas', INIT.length, 5); E.advance(S); let guard = 0; check(S);
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); check(S); continue; } const o = E.options(S); if (!o.length) break; const es = o.find(x => x.a === 'escape'); E.act(S, es && rnd() < 0.9 ? es : o[Math.floor(rnd() * o.length)]); check(S); }
  T('la partida termina', S.over, true); }

// ---- casos sintéticos: coste de salida para 1-5 jugadores y cada nº de huidos; impuesto con y sin Da Silva
for (const np of [1, 2, 3, 4, 5]) for (let k = 0; k < 5; k++) { const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: true })), seed: 5 }); S.escapedCount = k; const row = COST[Math.max(2, np)]; T(`sintético ${np} jug. con ${k} huidos: coste mostrado`, V.status(S).nextExitCost, row[Math.min(k, row.length - 1)]); T(`sintético ${np} jug. ${k} huidos: impuesto`, V.status(S).turnTax, k > 0 ? 1 : 0); }
for (const [pw, money, esc] of [['dasilva', 5, 1], ['dasilva', 2, 1], ['dasilva', 1, 1], ['scar', 1, 1], ['scar', 0, 1], ['dasilva', 5, 0]]) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }, { name: 'c', human: true }], seed: 6 }); const P = S.players[0]; P.power = pw; P.money = money; S.escapedCount = esc; S.pending = null; E.STEP.startTurn.run(S, { pid: 0 }); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
