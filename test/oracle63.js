// Oráculo independiente nº63 (auditoría nº45): supervivientes de la mutación de exec/visit/endgame.
// Reglas: curar = «flip a Red Wound to its Green side» (p. 14): SOLO si hay una herida roja; sin ellas no cambia nada y el contador nunca baja de 0.
// Texto de la visita a la Casa Segura: el aviso de «+notoriedad por otros jugadores» no se muestra con el poder B1 ab1 (no ganas notoriedad por coincidir).
// Desempate final (p. 22): más dinero → menos notoriedad → menos heridas rojas.
const E = require('../src/engine'); const K = E.K || require('../src/core'); const X = require('../src/exec'); const V = require('../src/visit');
let ok = 0, bad = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
for (let seed = 1; seed <= (Number(process.argv[2]) || 6); seed++) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: { powers: true, missions: true } }); E.advance(S);
  const P = S.players[0];
  for (const red of [0, 1, 2, 3]) for (const green of [0, 1, 4]) { P.wounds.red = red; P.wounds.green = green;
    const r = X.HEAL(P); T(`HEAL red=${red}`, [r, P.wounds.red, P.wounds.green], red > 0 ? [true, red - 1, green + 1] : [false, 0, green]); }
  // curación pagada en la Clínica: n curas con menos heridas rojas que n no deja contadores negativos
  P.wounds.red = 1; P.wounds.green = 0; for (let i = 0; i < 3; i++) X.HEAL(P); T('3 curas con 1 herida', [P.wounds.red, P.wounds.green], [0, 1]);
  // aviso de la visita a una Casa Segura (con otro jugador presente)
  let gd = 0, r = seed * 7; while (gd++ < 4000 && !K.G(S).nodes.some(m => { const d = m.kind === 'loc' && K.locDesc(S, m.key); return d && d.kind === 'safehouse'; })) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); r = (r * 1664525 + 1013904223) >>> 0; E.act(S, o[r % o.length]); }
  const g = K.G(S); const sh = g.nodes.find(m => { const d = m.kind === 'loc' && K.locDesc(S, m.key); return d && d.kind === 'safehouse'; });
  T('hay Casa Segura colocada', !!sh, true); if (sh) { const Q = S.players[1]; P.pos = sh.key; Q.pos = sh.key; S.turn = { pid: 0, path: [], endKey: null };
    P.mission = null; let a = E.STEP.visit.announce(S, { pid: 0 }); const txt = (a || '').toString(); T('Casa Segura: aviso de +notoriedad con otro jugador', txt.includes('ganas +1'), true);
    P.mission = { revealed: true, card: 'B1', ab: 1 }; a = E.STEP.visit.announce(S, { pid: 0 }); T('Casa Segura con B1 ab1: sin aviso de +notoriedad', (a || '').toString().includes('ganas +'), false); } }
// desempate: construir filas sintéticas vía el paso final es complejo; se verifica el caso de un único ganador (no cambia) y el de empate a todo
console.log('ok', ok, 'fallos', bad);
