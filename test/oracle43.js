// Oráculo independiente nº43 (auditoría nº25): movimiento durante el Viaje, verificado sobre partidas reales IA-vs-IA (pág. 14-16): paso, Metro (+1 PM la 1.ª vez), Helipuerto (-1 PM), Bidón (+1 PM), Cancelar.
// En cada decisión de Viaje se aplica CADA opción sobre una copia y se comprueba el efecto exacto.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 12), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function checkTravel(S) {
  const p = S.pending; const P = S.players[p.player]; const opts = E.options(S);
  for (const o of opts) { if (!['step', 'subway', 'heliport', 'gas', 'cancel'].includes(o.a)) continue; const C = K.clone(S); const Pc = C.players[p.player]; const T0 = JSON.parse(JSON.stringify(S.turn)); const g0 = P.gas, gs0 = S.gasStore;
    const here = K.cellOfKey(T0.pos);
    try { E.act(C, o); } catch (e) { T(`opción ${o.a} sin error`, e.message, ''); continue; } const T1 = C.turn || { steps: 0, path: [], left: {}, mp: 0 }; cov[o.a] = (cov[o.a] || 0) + 1;
    if (o.a === 'step') { const to = K.cellOfKey(K.nodeOf(S, T0.pos) && K.G(S).nodes[o.to].key); T('paso: pasos +1', T1.steps, T0.steps + 1); T('paso: recorrido +1', T1.path.length, T0.path.length + 1); T('paso: llega al destino', T1.pos, K.G(S).nodes[o.to].key); T('paso: gasta 0 o 1 PM', [0, 1].includes(T0.mp - T1.mp), true); T('paso: abandonar loseta ⇔ cambia de loseta', !!T1.left[here], here !== to || !!T0.left[here]); }
    if (o.a === 'subway') { T('metro: pasos +1', T1.steps, T0.steps + 1); T('metro: abandona la loseta', !!T1.left[here], true); T('metro: PM (+1 solo la 1.ª vez)', T1.mp - T0.mp, T0.subwayBonus ? 0 : 1); T('metro: bono marcado', !!T1.subwayBonus, true); T('metro: destino', T1.pos, K.G(S).nodes[o.to].key); }
    if (o.a === 'heliport') { T('helipuerto: -1 PM', T0.mp - T1.mp, 1); T('helipuerto: abandona la loseta', !!T1.left[here], true); T('helipuerto: pasos +1', T1.steps, T0.steps + 1); T('helipuerto: destino', T1.pos, K.G(S).nodes[o.to].key); }
    if (o.a === 'gas') { T('bidón: +1 PM', T1.mp - T0.mp, 1); T('bidón: -1 bidón del jugador', g0 - Pc.gas, 1); T('bidón: +1 en la tienda', C.gasStore - gs0, 1); T('bidón: no se mueve', T1.pos, T0.pos); }
    if (o.a === 'cancel') { T('cancelar: el jugador queda en la loseta inicial', Pc.pos, T0.start); T('cancelar: no quedan marcas de loseta abandonada para evitar', !T1 || Object.keys(T1.left || {}).length === 0 || T1.pid !== T0.pid, true); } }
}
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 === 0 } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 6000) { if (!S.pending) { E.advance(S); continue; } if (S.pending.kind === 'travel' && S.pending.player != null) checkTravel(S); const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
