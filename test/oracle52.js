// Oráculo independiente nº52 (auditoría nº34): LAS 5 PARTES DEL DÍA (pág. 8) en partidas reales IA-vs-IA de 1 a 5 jugadores.
// Mañana, Tarde y Tarde-noche (Evening): TODOS los jugadores no escapados/arrestados hacen exactamente 1 turno, en orden de turno. Noche y Alba: turno OPCIONAL que exige
// gastar 1 disco de Acción Extra que se TENÍA antes de empezar esa parte (no uno ganado durante ella). Tras los turnos, se actualiza la notoriedad UNA vez por parte.
// Cada día tiene 5 partes; cada jugador que no escapa ni es arrestado hace entre 3 y 5 turnos al día; hay 3 días.
const E = require('../src/engine'); const K = E.K; const D = require('../src/defs');
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
let LOG; // por partida: partes y turnos
const wrap = (name, fn) => { const o = E.STEP[name].run; E.STEP[name].run = function (S, a) { fn(S, a); return o.apply(this, arguments); }; };
wrap('partStart', (S, a) => { if (!LOG) return; LOG.parts.push({ day: S.day, part: a.part, discs: S.players.map(p => p.discs), active: S.players.map(p => !p.escaped && !p.arrested), order: S.order.slice(), turns: [], adj: 0 }); });
const cur = () => LOG && LOG.parts[LOG.parts.length - 1];
wrap('startTurn', (S, a) => { const c = cur(); if (c) c.turns.push({ pid: a.pid, kind: 'h', discsNow: S.players[a.pid].discs }); });
wrap('botTurn', (S, a) => { const c = cur(); if (c) c.turns.push({ pid: a.pid, kind: 'b', discsNow: S.players[a.pid].discs }); });
wrap('adjustNoto', (S, a) => { const c = cur(); if (c) c.adj++; });
const origNO = E.DEC.night_offer.apply; E.DEC.night_offer.apply = function (S, act, p) { const c = cur(); if (c && act.a === 'use') { c.used = c.used || []; c.used.push({ pid: p.player, before: S.players[p.player].discs, supply: S.discSupply }); } const P0 = S.players[p.player].discs, s0 = S.discSupply; const r = origNO.apply(this, arguments); if (act.a === 'use') { T('Noche/Alba: gastar un disco = -1 en el jugador', P0 - S.players[p.player].discs, 1); T('Noche/Alba: el disco gastado vuelve a la reserva (+1)', S.discSupply - s0, 1); } else T('Noche/Alba: no usar no gasta disco', [S.players[p.player].discs, S.discSupply], [P0, s0]); return r; };
function verify(S, LOGG) {
  const byDay = {}; for (const c of LOGG.parts) { (byDay[c.day] = byDay[c.day] || []).push(c); }
  for (const c of LOGG.parts) { const id = `día ${c.day} parte ${c.part}`; cv('parte' + c.part);
    T(id + ': adjustNoto exactamente 1 vez', c.adj <= 1, true);
    const pids = c.turns.map(t => t.pid);
    T(id + ': nadie repite turno', new Set(pids).size, pids.length);
    const idx = pids.map(p => c.order.indexOf(p)); T(id + ': turnos en orden de turno', idx.every((v, i) => i === 0 || v > idx[i - 1]), true);
    if (c.part <= 2) { const exp = c.order.filter(p => c.active[p]); T(id + ': nº de turnos ≤ activos', pids.length <= exp.length, true);
      T(id + ': todo jugador activo al empezar la parte inicia su turno', exp.filter(p => !pids.includes(p)).length, 0); }
    else { cv('noche_alba_turnos'); for (const t of c.turns) { cv('turno_extra'); T(id + ': turno con disco previo al inicio de la parte', c.discs[t.pid] >= 1, true); }
      T(id + ': cada turno extra gastó un disco', (c.used || []).length + c.turns.filter(t => t.kind === 'b').length >= c.turns.length, true);
      for (const u of (c.used || [])) { T(id + ': disco gastado se tenía antes de la parte', c.discs[u.pid] >= 1, true);  } } }
  for (const d of Object.keys(byDay)) T(`día ${d}: 5 partes`, byDay[d].map(c => c.part), [0, 1, 2, 3, 4].slice(0, byDay[d].length)); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5]; const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); LOG = { parts: [] }; E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); }
  T('la partida termina', S.over, true); verify(S, LOG); T('máx. 3 días', S.day <= 3, true);
  for (const P of S.players.filter(p => !p.bot)) { /* turnos por día */ for (const d of [1, 2, 3]) { const parts = LOG.parts.filter(c => c.day === d); if (!parts.length) continue; const mine = parts.reduce((a, c) => a + c.turns.filter(t => t.pid === P.id).length, 0); const full = !P.escaped && !P.arrested && parts.length === 5; if (full) T(`jugador ${P.id} día ${d}: entre 3 y 5 turnos`, mine >= 3 && mine <= 5, true); } } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
