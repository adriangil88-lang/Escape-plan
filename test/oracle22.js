// Oráculo independiente nº22: DISCOS DE ACCIÓN EXTRA y límite de componentes (reglamento 2022, págs. 4, 8, 14-15, 18-20, 23). Texto transcrito:
// «All game components are limited with the exception of money.» Componentes: «8 Extra Action discs» (setup 18: se dejan junto al tablero = reserva). Umbral 3: «Unlock 1 Asset tile and take an Extra Action disc from the supply.»
// Noche/Amanecer (pág. 8): cada jugador, en orden, decide si DESCARTA un disco para jugar esa parte; «you must have that disc before the part of the day in which you are about to use it»;
// en el Amanecer se puede usar aunque no se usara en la Noche. Se juegan entre 3 y 5 turnos por día.
// Fuentes de discos (pág. 23): grupo completo de Negocios o todas las Casas Seguras; ID Card; Activo Extra Action; carta Fixer; cruzar el último umbral. Sandra: sus cartas de Contacto Fixer y grupos/3 Casas.
// Interpretación documentada: el disco gastado vuelve a la reserva (componente físico). Con la reserva vacía no se puede tomar otro, y las acciones cuyo único efecto es tomar un disco no se ofrecen.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const TOTAL = 8;
const held = S => S.players.reduce((n, p) => n + p.discs, 0);
const wrapStep = (n, f) => { const o = E.STEP[n].run; E.STEP[n].run = function (S, a) { return f.call(this, S, a, () => o.call(this, S, a)); }; };
let snapPart = null; // discos que tenía cada jugador al empezar la parte del día actual
// Umbral 3: toma disco de la reserva (si queda)
wrapStep('gainDisc', (S, a, run) => { const P = S.players[a.pid]; const d0 = P.discs, s0 = S.discSupply; run(); C('umbral3');
  if (s0 > 0 && P.discs !== d0 + 1) V('UMBRAL 3: toma 1 disco de la reserva', `${d0}->${P.discs}`); if (s0 <= 0 && P.discs !== d0) V('UMBRAL 3: sin discos en la reserva no se toma ninguno', `${d0}->${P.discs}`); if (s0 <= 0) C('umbral3-reserva-vacia'); });
// Noche/Amanecer: se ofrece sólo con disco al empezar la parte; gastarlo devuelve 1 a la reserva
const _no = E.DEC.night_offer.apply; E.DEC.night_offer.apply = function (S, act, p) { const P = S.players[p.player]; const d0 = P.discs, s0 = S.discSupply; if (!snapPart || snapPart.part !== S.part || snapPart.day !== S.day || !(snapPart.d[P.id] > 0)) V('NOCHE/AMANECER: sólo con un disco que ya tenías antes de esta parte', `parte ${S.part} tenía ${snapPart && snapPart.d[P.id]}`); _no.call(this, S, act, p);
  if (act.a === 'use') { C('usa-disco-' + (S.part === 3 ? 'noche' : 'amanecer')); if (P.discs !== d0 - 1 || S.discSupply !== s0 + 1) V('NOCHE/AMANECER: descartar un disco = −1 en mano, +1 en la reserva', `${d0}->${P.discs}, reserva ${s0}->${S.discSupply}`); } else if (P.discs !== d0) V('NOCHE/AMANECER: no usar no gasta disco', ''); };
// Bonificación de grupo: opciones exactas según la reserva
const _bo = E.DEC.bonus.options; E.DEC.bonus.options = function (S, p) { const P = S.players[p.player]; const got = _bo.call(this, S, p).map(x => x.a).sort(); const exp = [...(S.discSupply > 0 ? ['disc'] : []), ...(E.lockedAssets(P).length ? ['unlock'] : [])].sort(); if (!exp.length) exp.push('skip'); C('bonus-opciones' + (S.discSupply > 0 ? '' : '-reserva-vacia'));
  if (JSON.stringify(got) !== JSON.stringify(exp)) V('BONIFICACIÓN: «disco» sólo si queda en la reserva; «desbloquear» sólo con Activo bloqueado; si no hay nada, ninguna', `${got} vs ${exp}`); return got; };
// ---- partidas con estrés: la reserva empieza casi vacía (los discos "ya están" en manos de otros jugadores) ----
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 4421, upgrade: g % 3 === 0 ? { powers: true, missions: true } : g % 3 === 1 ? { missions: true } : {} }); if (S.discSupply !== TOTAL) V('PREPARACIÓN: 8 discos de Acción Extra en la reserva', S.discSupply);
  const rnd = mkRng(g * 11); const pol = new AI.Policy(W, { tau: 1.2, eps: 0.25, rng: mkRng(g * 3) });
  E.advance(S); const hum = S.players.filter(p => !p.bot);
  const k = [0, 1, 2, 3, 8][g % 5]; // discos que ya están repartidos al empezar (8 = reserva vacía)
  if (k > 0 && S.day === 1) { let left = k; while (left-- > 0) { const P = hum[Math.floor(rnd() * hum.length)]; P.discs++; S.discSupply--; } C('estres-reparto-' + k); }
  let n = 0, lastPart = -1, lastDay = -1; const stressed = {};
  while (!S.over && n++ < 30000) {
    if (S.part !== lastPart || S.day !== lastDay) { lastPart = S.part; lastDay = S.day; snapPart = { day: S.day, part: S.part, d: Object.fromEntries(S.players.map(p => [p.id, p.discs])) }; }
    if (k >= 3 && S.pending && S.pending.kind === 'turn' && !stressed[S.pending.player] && S.part === 1) { const P = S.players[S.pending.player]; if (P && !P.bot) { stressed[P.id] = true; ['casino', 'bar', 'restaurant'].forEach(b => { P.vis.biz[b] = P.vis.biz[b] || 50; }); C('estres-grupo-completo'); } } // grupo completo ficticio: ofrece la bonificación al terminar el turno
    // opciones que darían un disco no deben ofrecerse con la reserva vacía (se comprueba aplicando cada opción sobre un clon con 1 disco en la reserva)
    if (S.pending && S.discSupply === 0 && ['turn', 'travel', 'avoid', 'turn_end'].includes(S.pending.kind)) { const P = S.players[S.pending.player]; if (P && !P.bot && S.pending.kind !== 'announce') { const opts = E.options(S); if (opts.length < 80) { C('chequeo-opciones-reserva-vacia');
      for (const o of opts) { let c; try { c = K.clone(S); c.discSupply = 1; const d0 = c.players[P.id].discs; E.act(c, o); if (c.players[P.id].discs > d0) V('OPCIÓN OFRECIDA SIN DISCOS EN LA RESERVA: no debe poder elegirse una acción cuyo efecto es tomar un disco', JSON.stringify(o)); } catch (e) { /* opción que no es ejecutable aislada */ } } } } }
    try { E.act(S, pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; }
    const h = held(S); if (h + S.discSupply !== TOTAL || S.discSupply < 0 || S.players.some(p => p.discs < 0)) { V('COMPONENTES: manos + reserva = 8 y nunca negativos', `${h}+${S.discSupply}`); break; }
    C('paso-ok'); }
  games++; }
console.log('partidas', games); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
