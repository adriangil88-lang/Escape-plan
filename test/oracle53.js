// Oráculo independiente nº53 (auditoría nº35): ESTRUCTURA DEL DÍA y FASES 1-6 (págs. 5-8 «GAME PLAY», 6 fases) en partidas reales IA-vs-IA.
// Texto transcrito: «Each round consists of the following 6 phases: 1 Income · 2 Patrol · 3 City · 4 Turn order · 5 Player action (5 partes) · 6 Change of Day».
// Ingresos: «The amount of money you gain is equal to the lowest visible number on your Income track» (6 cubos → $6k). Patrulla: «Reveal the top 2 cards … If it is Day 3, draw the last remaining card»
// (mazo de 6 cartas 1,1,2,2,3,3 menos una al azar = 5 → 2+2+1); «If a second card is placed on a Patrol space, that exit is now blocked». Cambio de día: «Skip this Phase on Day 3»;
// 1) fichas de Descanso con la luna vuelven al sol; 2) el marcador de tiempo vuelve a la casilla inicial. Fin: «At the end of the third day, or after all players have escaped (or been arrested), the game ends».
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
let LOG;
const NAMES = ['income', 'patrol', 'city', 'turnOrder', 'partStart', 'endOfDay'];
for (const nm of NAMES) { const o = E.STEP[nm].run; E.STEP[nm].run = function (S, a) {
  if (!LOG) return o.apply(this, arguments);
  const rec = { nm, day: S.day, part: nm === 'partStart' ? a.part : null };
  if (nm === 'income') { rec.before = S.players.map(p => p.money); rec.cubes = S.players.map(p => p.cubes); rec.skip = S.players.map(p => p.bot || p.escaped || p.arrested); rec.pw = S.players.map(p => p.power); }
  if (nm === 'patrol') { rec.deck0 = S.patrolDeck.slice(); rec.pat0 = S.patrol.slice ? S.patrol.slice() : Object.assign({}, S.patrol); }
  if (nm === 'endOfDay') { rec.moon0 = S.players.map(p => p.restMoon); }
  const r = o.apply(this, arguments);
  if (nm === 'income') rec.after = S.players.map(p => p.money);
  if (nm === 'patrol') { rec.deck1 = S.patrolDeck.slice(); rec.pat1 = S.patrol.slice ? S.patrol.slice() : Object.assign({}, S.patrol); rec.blk = Object.assign({}, S.blocked); }
  if (nm === 'endOfDay') { rec.moon1 = S.players.map(p => p.restMoon); rec.day1 = S.day; rec.part1 = S.part; }
  LOG.push(rec); return r; }; }
function verify(S, L) {
  const days = {}; for (const r of L) (days[r.day] = days[r.day] || []).push(r);
  for (const d of Object.keys(days)) { const seq = days[d].map(r => r.nm + (r.part != null ? r.part : '')); const D = Number(d);
    const exp = [].concat(D > 1 ? ['income'] : [], ['patrol', 'city', 'turnOrder', 'partStart0', 'partStart1', 'partStart2', 'partStart3', 'partStart4'], ['endOfDay']);
    T(`día ${D}: orden de fases 1-6`, seq, exp); cv('dia' + D);
    for (const r of days[d]) {
      if (r.nm === 'income') { cv('income'); r.before.forEach((m, i) => { if (r.skip[i]) T(`día ${D} ingreso: bots/huidos/arrestados no cobran`, r.after[i] - m, 0); else { const base = r.cubes[i] + (r.pw[i] === 'dasilva' ? 3 : 0); const delta = r.after[i] - m; T(`día ${D} jugador ${i} ingreso = nº de cubos (+3 Da Silva)` + (delta === base + 5 ? ' [K2.1]' : ''), delta === base || delta === base + 5, true); } }); }
      if (r.nm === 'patrol') { cv('patrol'); const k = D === 3 ? r.deck0.length : 2; const drawn = r.deck0.slice(0, k);
        T(`día ${D} patrulla: roba ${D === 3 ? 'la última (todas las restantes)' : '2'} cartas de arriba`, [r.deck0.length - r.deck1.length, r.deck1], [Math.min(k, r.deck0.length), r.deck0.slice(k)]);
        if (D === 3) T('día 3 patrulla: mazo vacío tras robar', r.deck1.length, 0);
        const cnt = {}; for (const c of drawn) cnt[c] = (cnt[c] || 0) + 1;
        for (const c of [1, 2, 3]) { T(`día ${D} patrulla: cartas en el espacio ${c}`, r.pat1[c] - r.pat0[c], cnt[c] || 0); T(`día ${D} patrulla: salida ${c} bloqueada ⇔ 2 cartas`, !!r.blk[c], r.pat1[c] >= 2); } }
      if (r.nm === 'endOfDay') { cv('endOfDay'); if (D < 3) { T(`día ${D} cambio de día: todas las lunas → sol`, r.moon1.every(m => m === false), true); T('cambio de día: pasa al día siguiente en la parte 0', [r.day1, r.part1], [D + 1, 0]); } } } }
  const lastDay = Math.max(...Object.keys(days).map(Number)); T('hay como mucho 3 días', lastDay <= 3, true);
  T('el día 3 no hay otra fase 6 con día siguiente (la partida acaba)', S.day <= 3, true);
  const allDone = S.players.filter(p => !p.bot).every(p => p.escaped || p.arrested);
  T('fin de partida: tras el día 3 o con todos huidos/arrestados', S.over && (lastDay === 3 || allDone), true); cv(allDone ? 'fin_todos' : 'fin_dia3'); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  LOG = []; T('mazo de patrulla inicial: 5 cartas', S.patrolDeck.length, 5); T('mazo: cada número ≤2 veces', [1, 2, 3].every(c => S.patrolDeck.filter(x => x === c).length <= 2), true);
  E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); }
  T('la partida termina', S.over, true); verify(S, LOG); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
