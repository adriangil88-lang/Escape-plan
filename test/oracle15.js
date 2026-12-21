// Oráculo independiente nº15: PUNTUACIÓN FINAL y GANADOR (reglamento 2022, pág. 21 «FINAL SCORING»).
// Transcrito: antes de puntuar, cada jugador descarta 1 Contacto por cada Esposas (puede ser el que está bajo las esposas). Se anota: dinero de Negocios del grupo 1, del grupo 2, de Casas Seguras
// (según la carta de Plan de Escape, sólo los visitados), dinero tras la pantalla, 10k por Activo usado (boca abajo), 0/10/30/60/100k por 1-5 Contactos, dinero de losetas Taquilla y Salida,
// menos la posición en la pista de notoriedad (0 a -100k) y -20k por cada herida roja. SÓLO los que han escapado pueden ganar; gana el de más dinero. Empates: más dinero tras la pantalla,
// luego MENOS notoriedad, luego MENOS heridas; si aún empatan, comparten victoria. El juego acaba al final del día 3 o cuando todos hayan escapado/sido arrestados.
// Se recalcula desde el estado de cada jugador justo antes de endGame, con fórmulas y tablas escritas aquí.
const E = require('../src/engine'); const AI = require('../src/ai'); const SETUP = require('../src/setup'); const K = require('../src/core'); const D = K.D; const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const CT = { 0: 0, 1: 0, 2: 10, 3: 30, 4: 60, 5: 100 };
const GRP1 = ['casino', 'bar', 'restaurant'], GRP2 = ['gym', 'nightclub', 'art'];
const PEN = { A: [0, 10, 30, 40, 60, 80, 100], B: [0, 10, 30, 50, 80, 100] }; // (tabla de la pista impresa en el tablero)
function expected(S, P) {
  const plan = D.ESCAPE_PLANS[P.plan != null ? P.plan : 0]; const num = v => (typeof v === 'number' ? v : 0);
  if (P.bot === 'costa') { let t = 0; for (const b of GRP1.concat(GRP2)) if (P.vis.biz[b]) t += num(plan[b]); ['sh1', 'sh2', 'sh3'].forEach((k, i) => { if (P.vis.sh[k]) t += num(plan.sh[i]); }); return { costa: 1, plans: t, kept: Math.min(5, P.costaCards.length) }; }
  let g1 = 0, g2 = 0, sh = 0;
  for (const b of GRP1) if (P.vis.biz[b] != null) g1 += num(plan[b]);
  for (const b of GRP2) if (P.vis.biz[b] != null) g2 += num(plan[b]);
  ['sh1', 'sh2', 'sh3'].forEach((k, i) => { if (P.vis.sh[k] != null) sh += num(plan.sh[i]); });
  let cards = 0; for (const c of P.contacts) { if (!c) continue; if (c.t === 'contact') cards++; else if (c.t === 'cuffs' && c.card) cards++; }
  const nCuffs = P.contacts.filter(c => c && c.t === 'cuffs').length;
  const kept = Math.min(5, Math.max(0, cards - nCuffs));
  let bags = 0; for (const it of P.items) { if (!it) continue; if (it.t === 'locker' || it.t === 'exit') bags += it.val + (it.with ? it.with.val : 0); }
  const assets = 10 * P.unlocked.filter(u => u.used).length;
  const total = g1 + g2 + sh + P.money + assets + CT[kept] + bags - PEN[S.side][P.level - 1] - 20 * P.wounds.red;
  return { g1, g2, sh, kept, bags, assets, total, nCuffs };
}
let STRESS = 0, SR = 1; const sr = () => { SR = (SR * 1664525 + 1013904223) >>> 0; return SR / 4294967296; };
function stress(S) { // fuerza empates y casos límite sobre el estado final (el oráculo recalcula todo igualmente)
  const hs = S.players.filter(p => !p.bot); if (hs.length < 2) { const P = hs[0]; if (P) { P.escaped = true; } }
  for (const P of hs) { const k = Math.floor(sr() * 6); P.contacts = P.contacts.filter(c => c && c.t !== 'contact' && (k < 5 || c.t !== 'cuffs')); for (let i = 0; i < k; i++) P.contacts.push({ t: 'contact', id: 'x' + i }); P.cuffs = P.contacts.filter(c => c.t === 'cuffs').length; }
  if (hs.length < 2) return; const A = hs[0], B = hs[1]; A.escaped = B.escaped = true;
  const cp = JSON.parse(JSON.stringify({ vis: A.vis, plan: A.plan, money: A.money, contacts: A.contacts, items: A.items, unlocked: A.unlocked, wounds: A.wounds, level: A.level, cuffs: A.cuffs }));
  Object.assign(B, JSON.parse(JSON.stringify(cp)));
  const c = Math.floor(sr() * 5); B.unlocked = B.unlocked.map(u => ({ ...u, used: false })); A.unlocked = A.unlocked.map(u => ({ ...u, used: false }));
  while (A.unlocked.length < 4) { A.unlocked.push({ used: false }); B.unlocked.push({ used: false }); }
  const L = S.side === 'A' ? 7 : 6; if (A.level >= L - 1) { A.level = 2; B.level = 2; }
  if (c === 1) { B.wounds.red = A.wounds.red + 1; B.money = A.money + 20; Cv('stress-dinero'); }                  // total igual, B más dinero → gana B
  else if (c === 2) { A.wounds.red = B.wounds.red + 1; A.unlocked[0].used = A.unlocked[1].used = true; Cv('stress-heridas'); } // total y dinero iguales, niveles iguales, B menos heridas → gana B
  else if (c === 3) { A.level = 2; B.level = 3; A.wounds.red = B.wounds.red + 1; Cv('stress-notoriedad'); }       // pen(3)-pen(2)=20 (ambas caras) = una herida: total y dinero iguales, A menos notoriedad
  else if (c === 4) { A.unlocked[0].used = true; B.unlocked[0].used = true; Cv('stress-compartida'); }
}
const _eg = E.STEP.endGame.run;
E.STEP.endGame.run = function (S, a) {
  if (STRESS) stress(S);
  const pre = S.players.map(P => expected(S, P)); const info = S.players.map(P => ({ esc: !!P.escaped || P.bot === 'costa', money: P.money, lvl: P.level, w: P.wounds.red, bot: P.bot }));
  const day = S.day, part = S.part, alive = S.players.filter(p => !p.bot && !p.escaped && !p.arrested).length;
  _eg.call(this, S, a); const R = S.result; Cv('fin');
  if (!R) { V('FIN: no hay resultado'); return; }
  // condición de fin: tercer día acabado o ningún humano en juego
  if (!(alive === 0 || day === 3)) V('FIN: la partida acaba al final del día 3 o cuando todos escaparon/fueron arrestados', `día ${day} parte ${part} vivos ${alive}`);
  if (R.rows.some(r => S.players[r.id].bot === 'sandra')) V('FIN: Sandra no puntúa');
  const exp = {};
  R.rows.forEach(r => { const e = pre[r.id]; if (e && e.costa) { Cv('fila-costa'); if (r.score.plans !== e.plans) V('COSTA: dinero de las visitas marcadas según su Plan de Escape', `${r.score.plans} vs ${e.plans}`); if (r.score.contacts !== CT[e.kept]) V('COSTA: contactos 0/10/30/60/100', `${r.score.contacts} vs ${CT[e.kept]}`); if (r.score.noto !== -PEN[S.side][info[r.id].lvl - 1]) V('COSTA: penalización de notoriedad'); if (r.score.wounds !== undefined || r.score.cash !== undefined) V('COSTA: no puntúa heridas ni dinero'); return; } if (!e) return; Cv('fila'); exp[r.id] = e.total;
    if (!r.escaped) { Cv('no-huido-0'); if (r.score.total !== 0) V('PUNTUACIÓN: quien no huye (arrestado) puntúa 0 (pág. 3 «score no points»)', `${r.name} ${r.score.total}`); } else
    if (r.score.total !== e.total) V('PUNTUACIÓN: total distinto del recalculado', `${r.name} motor ${r.score.total} esperado ${e.total} (${JSON.stringify(e)} vs ${JSON.stringify(r.score)})`);
    if (r.score.contacts !== CT[e.kept]) V('PUNTUACIÓN contactos (0/10/30/60/100 tras descartar uno por Esposas)', `motor ${r.score.contacts} esperado ${CT[e.kept]}`);
    if (r.score.tiles !== e.bags) V('PUNTUACIÓN losetas Taquilla/Salida', `motor ${r.score.tiles} esperado ${e.bags}`);
    if (r.score.assets !== e.assets) V('PUNTUACIÓN 10k por Activo usado', `${r.score.assets} vs ${e.assets}`);
    if (r.score.wounds !== -20 * S.players[r.id].wounds.red) V('PUNTUACIÓN -20k por herida roja'); if (r.score.cash !== info[r.id].money) V('PUNTUACIÓN dinero tras la pantalla');
    if (r.score.b1 !== e.g1 || r.score.b2 !== e.g2 || r.score.sh !== e.sh) V('PUNTUACIÓN dinero de Negocios/Casas Seguras según el Plan de Escape', `${r.score.b1}/${r.score.b2}/${r.score.sh} vs ${e.g1}/${e.g2}/${e.sh}`);
    if (r.score.noto !== -PEN[S.side][info[r.id].lvl - 1]) V('PUNTUACIÓN notoriedad', `${r.score.noto}`); });
  // ganador(es): sólo escapados; más total; luego más dinero; luego menos notoriedad; luego menos heridas
  const tot = id => { const r = R.rows.find(x => x.id === id); return r.score.total; };
  let el = R.rows.filter(r => info[r.id].esc).map(r => r.id); let win = [];
  if (el.length) { const keep = (arr, f, best) => { const m = best(...arr.map(f)); return arr.filter(i => f(i) === m); };
    win = keep(el, tot, Math.max); if (win.length > 1) { Cv('empate1'); win = keep(win, i => info[i].money, Math.max); }
    if (win.length > 1) { Cv('empate2'); win = keep(win, i => info[i].lvl, Math.min); } if (win.length > 1) { Cv('empate3'); win = keep(win, i => info[i].w, Math.min); } if (win.length > 1) Cv('compartida'); }
  else Cv('sin-ganador');
  if (JSON.stringify(win.slice().sort()) !== JSON.stringify(R.winners.slice().sort())) V('GANADOR: sólo escapados, más dinero y desempates (dinero, menos notoriedad, menos heridas)', `motor ${R.winners} esperado ${win}`);
  for (const w of R.winners) if (!info[w].esc) V('GANADOR: un jugador que no escapó no puede ganar');
};
for (let g = 0; g < N; g++) {
  const np = [2, 3, 4, 5, 1][g % 5]; const up = g % 3 === 0 ? {} : g % 3 === 1 ? { missions: true } : { powers: true, missions: true };
  STRESS = g % 2; SR = SEED0 * 31 + g + 1;
  const S = SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed: SEED0 * 1000 + g, upgrade: up });
  let a = SEED0 * 7 + g; const rng = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pol = new AI.Policy(W, { tau: 0.9, eps: g % 2 ? 0.3 : 0.05, rng }); let n = 0; E.advance(S);
  while (!S.over && n++ < 30000) E.act(S, pol.decide(S));
}
const ids = Object.keys(viol); console.log('oracle15: ' + N + ' partidas · cobertura ' + JSON.stringify(cov));
if (ids.length) { for (const id of ids) console.log('  ✗ ' + id + ' ×' + viol[id].n + '  ej: ' + viol[id].ex); process.exit(1); } else console.log('VIOLACIONES {}');
