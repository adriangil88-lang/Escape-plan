// Oráculo independiente nº59 (auditoría nº41): VISITA A UNA BANDA (pág. 15 «GANGS») en partidas reales IA-vs-IA + casos sintéticos.
// Transcrito: «You can only visit a Gang Location if there is currently no other player present and no Gang Control marker present (either yours or another player's). When you visit a Gang:
// 1. Pay $5k. If you do not have $5k, you cannot visit this Location. 2. Take both Gang members from the City tile and place them on the Gang members space on your Player board.
// 3. Place 1 of your Gang Control markers on the location.» Preparación: «Place your 2 Gang Control markers in your Gang…» (cada jugador tiene 2 marcadores) · 6 miembros de banda en la reserva (+2 en el Cuartel
// inicial = 8 en total). «Return one of your Gang members to the Gang space where you have a Gang Control marker to use any one of their 3 abilities … Once both Gang members have been returned, take back your Gang
// Control marker.» Sandra/Costa cuentan como otro jugador presente («counts as another player», pág. 21). Da Silva paga $1 más en todo («Da Silva pays +$1k for everything she buys»).
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 10), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const cost = (P) => (P.power === 'dasilva' ? 6 : 5) * ((P.mission && P.mission.card && false) ? 0 : 1); // R1.2 (gratis) se comprueba por separado con 'free'
// condición esperada de visita, escrita aquí
function canEnd(S, P, key) {
  if (S.gangCtl[key] != null) return false;                                    // ningún marcador de control (ni propio ni ajeno)
  if (S.players.some(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === key)) return false;   // ningún otro jugador (incluye Sandra/Costa)
  if ((S.gangAt[key] || 0) < 2) return false;                                  // hay 2 miembros de banda en la loseta
  if (P.gangMarkers < 1) return false;                                         // hay un marcador propio que colocar
  if (P.power === 'kitty') return false;                                       // Kitty no visita Bandas
  return true;
}
const oh = E.STEP.hireGang.run; E.STEP.hireGang.run = function (S, a) { const P = S.players[a.pid]; const b = { m: P.money, g: P.gangs, at: S.gangAt[a.key], mk: P.gangMarkers, ctl: Object.keys(S.gangCtl).length, free: (P.mission && P.mission.revealed) };
  const r = oh.apply(this, arguments); cv('contrata');
  const paid = b.m - P.money; T('banda: paga 5 (6 con Da Silva, 0 con misión R1.2) o nada si no podía', [0, 5, 6].includes(paid) || paid === 0, true); if (paid) T('banda: coste exacto', paid === (P.power === 'dasilva' ? 6 : 5) || paid === 0, true);
  if (paid) { T('banda: +2 miembros al jugador', P.gangs - b.g, 2); T('banda: la loseta queda sin miembros', S.gangAt[a.key], 0); T('banda: marcador de control del jugador en la loseta', S.gangCtl[a.key], P.id); T('banda: marcadores disponibles −1', b.mk - P.gangMarkers, 1); T('banda: marcadores nunca negativos', P.gangMarkers >= 0, true); }
  return r; };
E.TRACE = null;
function checkTravel(S) { const p = S.pending; if (!p || p.kind !== 'travel' || !S.turn) return; const P = S.players[p.player]; const d = K.locDesc(S, S.turn.pos); if (!d || d.kind !== 'ganghq' || S.turn.pos === S.turn.start) return;
  const has = E.options(S).some(o => o.a === 'end'); const free = P.mission && P.mission.revealed && P.mission.card === 'R1'; const exp = canEnd(S, P, S.turn.pos) && (free || P.money >= (P.power === 'dasilva' ? 6 : 5));
  cv('en_banda'); cv(has ? 'puede' : 'no_puede'); T('puede acabar el movimiento en la Banda ⇔ condiciones del libro', has, !!exp); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  T('cada jugador empieza con 2 marcadores de control', S.players.filter(p => !p.bot).every(p => p.gangMarkers === 2), true); T('reserva 6 + Cuartel inicial 2', [S.gangReserve, Object.values(S.gangAt).reduce((a, x) => a + x, 0)], [6, 2]);
  E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } checkTravel(S); const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]);
    for (const P of S.players.filter(p => !p.bot)) { T('marcadores 0..2', P.gangMarkers >= 0 && P.gangMarkers <= 2, true); T('marcadores + control puestos = 2', P.gangMarkers + Object.values(S.gangCtl).filter(x => x === P.id).length, 2); } }
  T('la partida termina', S.over, true); }
// ---- sintéticos: un jugador con 0 marcadores NO puede visitar una Banda con 2 miembros
for (const [mk, ctl, others, money, pw, exp, gat] of [[2, null, false, 5, 'bones', true], [0, null, false, 9, 'bones', false], [1, null, false, 4, 'bones', false], [2, 1, false, 9, 'bones', false], [2, null, true, 9, 'bones', false], [2, null, false, 5, 'dasilva', false], [2, null, false, 6, 'dasilva', true], [2, null, false, 9, 'kitty', false], [2, null, false, 9, 'bones', false, 1]]) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }, { name: 'c', human: true }], seed: 9, upgrade: { powers: true, missions: false } }); E.advance(S);
  let guard = 0; while (!(S.pending && S.pending.kind === 'turn') && guard++ < 50) { const o = E.options(S); E.act(S, o[0]); }
  const key = K.findLoc(S, 'ganghq'); const P = S.players[S.pending.player]; P.gangMarkers = mk; P.money = money; P.power = pw; S.gangCtl = {}; if (ctl != null) S.gangCtl[key] = ctl; S.gangAt[key] = gat != null ? gat : 2;
  for (const q of S.players) if (q.id !== P.id) q.pos = '0:l0'; if (others) S.players.find(q => q.id !== P.id).pos = key;
  P.pos = key; S.turn.pos = key; S.turn.start = '0:l0'; S.pending = { kind: 'travel', player: P.id };
  const has = E.options(S).some(o => o.a === 'end'); T(`sintético miembros ${gat != null ? gat : 2} marcadores ${mk} control ${ctl} otros ${others} dinero ${money} ${pw}: visita posible`, has, exp); cv('sintetico'); }
// Sandra (1 jugador) y Costa (2 jugadores) en la Banda cuentan como «otro jugador presente» (p. 21): no se puede visitar; sin ellos, sí
for (const [np, botName, present, exp] of [[1, 'sandra', true, false], [1, 'sandra', false, true], [2, 'costa', true, false], [2, 'costa', false, true]]) {
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: true })), seed: 9, upgrade: { powers: true, missions: false } }); E.advance(S);
  let guard = 0; while (!(S.pending && S.pending.kind === 'turn') && guard++ < 50) { const o = E.options(S); E.act(S, o[0]); }
  const key = K.findLoc(S, 'ganghq'); const P = S.players.find(q => !q.bot && q.id === S.pending.player); const B = S.players.find(q => q.bot === botName); if (!P || !B) continue;
  P.gangMarkers = 2; P.money = 20; P.power = 'bones'; S.gangCtl = {}; S.gangAt[key] = 2; for (const q of S.players) if (q.id !== P.id) q.pos = '0:l0'; if (present) B.pos = key;
  P.pos = key; S.turn.pos = key; S.turn.start = '0:l0'; S.pending = { kind: 'travel', player: P.id };
  const has = E.options(S).some(o => o.a === 'end'); T(`${botName} ${present ? 'presente' : 'ausente'} en la Banda: visita posible`, has, exp); cv('bot_' + botName + (present ? '_si' : '_no')); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
