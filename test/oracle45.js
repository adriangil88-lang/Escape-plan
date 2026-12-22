// Oráculo independiente nº45 (auditoría nº27): Hospital e Iglesia (págs. 17-18) verificados en partidas reales IA-vs-IA.
// Hospital: pagar $1k/$3k/$6k cura 1/2/3 heridas (rojo->verde) y después +1 notoriedad; nunca se paga sin poder ni se cura más de las rojas.
// Iglesia: pagar $1k para perder 1 notoriedad. Da Silva: costes +$1k. Notoriedad con cubos (abajo,rojo,azul) recalculada a mano.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 20), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
let SNAP = {}; const _nl = E.noteLevelChange; E.noteLevelChange = function (S2, P2) { if (!SNAP[P2.id]) SNAP[P2.id] = { ...P2.cb }; return _nl.apply(this, arguments); };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
// Reglas de cubos (reglamento): ganar = abajo->rojo; si no hay abajo, azul->abajo; si no hay, nada. Perder = abajo->azul; si no hay abajo, rojo->abajo; si no, nada.
const gain = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.red++; } else if (c.blue > 0) { c.blue--; c.bottom++; } return c; };
const lose = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.blue++; } else if (c.red > 0) { c.red--; c.bottom++; } return c; };
const special = (P) => P.power === 'mrv' || (P.mission && P.mission.revealed && P.mission.card === 'B2');
function pass(C) { let g = 0; while (C.pending && C.pending.kind === 'announce' && g++ < 20) E.act(C, { a: 'ok' }); }
function hospital(S) {
  const p = S.pending, P = S.players[p.player]; const ds = P.power === 'dasilva' ? 1 : 0; const opts = E.options(S);
  const legal = [{ a: 'skip' }]; [[1, 1], [2, 3], [3, 6]].forEach(([k, c]) => { if (P.wounds.red >= k && P.money >= c + ds) legal.push({ a: 'heal', n: k }); });
  T('hospital: opciones exactas', opts.map(o => o.a + (o.n || '')).sort(), legal.map(o => o.a + (o.n || '')).sort());
  for (const o of opts) { const C = K.clone(S); const Pc = C.players[p.player]; const w0 = { ...P.wounds }, cb0 = { ...P.cb }; SNAP = {}; { const i = C.q.findIndex(x => x.s === 'turnEnd'); if (i >= 0) C.q.length = i; } E.act(C, o); pass(C); if (process.env.DBG2) console.log('DBG2', JSON.stringify({w0, cb0, w: Pc.wounds, cb: Pc.cb, snap: SNAP, over: C.over, lvl: [P.level, Pc.level], day: C.day, esc: Pc.escaped, arr: Pc.arrested})); if (process.env.DBG && !special(P)) console.log('DBG', JSON.stringify(C.pending && {k:C.pending.kind,w:C.pending.what,t:C.pending.text}), C.q.slice(0,2).map(x=>x.s), P.name, p.player, C.turn && C.turn.pid); cov['hosp' + (o.n || 0)] = (cov['hosp' + (o.n || 0)] || 0) + 1;
    const k = o.a === 'heal' ? o.n : 0; const cost = k ? [0, 1, 3, 6][k] + ds : 0;
    T(`hospital ${k}: dinero`, P.money - Pc.money, cost); T(`hospital ${k}: rojas`, Pc.wounds.red, w0.red - k); T(`hospital ${k}: verdes`, Pc.wounds.green, w0.green + k);
    if (!special(P)) T(`hospital ${k}: +1 notoriedad`, Pc.cb, gain(cb0)); } }
function church(S) {
  const p = S.pending, P = S.players[p.player]; if (special(P)) return; const ds = P.power === 'dasilva' ? 1 : 0;
  T('iglesia: se ofrece solo con $1k', P.money >= 1 + ds, true);
  for (const o of E.options(S)) { const C = K.clone(S); const Pc = C.players[p.player]; const cb0 = { ...P.cb }; SNAP = {}; E.act(C, o); cov['church' + o.a] = (cov['church' + o.a] || 0) + 1;
    if (o.a === 'yes') { T('iglesia: paga $1k(+DaSilva)', P.money - Pc.money, 1 + ds); T('iglesia: pierde 1 notoriedad', Pc.cb, lose(cb0)); } else { T('iglesia no: dinero igual', Pc.money, P.money); T('iglesia no: cubos igual', Pc.cb, cb0); } } }
function heal1(S) { const p = S.pending, P = S.players[p.player]; T('clínica: hay herida roja', P.wounds.red > 0, true); const C = K.clone(S); const Pc = C.players[p.player]; E.act(C, { a: 'yes' }); cov.heal1 = (cov.heal1 || 0) + 1; T('clínica: cura 1 gratis', [Pc.wounds.red, Pc.wounds.green, Pc.money], [P.wounds.red - 1, P.wounds.green + 1, P.money]); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 6000) { if (!S.pending) { E.advance(S); continue; } const k = S.pending.kind;
    if (k === 'hospital') hospital(S); else if (k === 'opt' && S.pending.what === 'church') church(S); else if (k === 'opt' && S.pending.what === 'heal1') heal1(S);
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
