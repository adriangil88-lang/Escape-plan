'use strict';
const E = require('./engine');
const { STEP, pushFront } = E;
const K = E.K;
const { D, log } = K;

const CONTACT_PTS = [0, 10, 30, 60, 100];

function planSum(P, S) {
  const plan = D.ESCAPE_PLANS[P.plan]; let b1 = 0, b2 = 0, sh = 0;
  for (const b of D.GROUPS[0]) if (P.vis.biz[b] != null && P.vis.biz[b] !== 'I') b1 += plan[b];
  for (const b of D.GROUPS[1]) if (P.vis.biz[b] != null && P.vis.biz[b] !== 'I') b2 += plan[b];
  ['sh1', 'sh2', 'sh3'].forEach((s, i) => { if (P.vis.sh[s] != null && P.vis.sh[s] !== 'I') sh += plan.sh[i]; });
  return { b1, b2, sh };
}
function botPlanSum(W) { // Costa/Sandra: visitas marcadas con 'x'
  const plan = D.ESCAPE_PLANS[W.plan != null ? W.plan : 0]; let t = 0;
  for (const b of D.BIZ) if (W.vis.biz[b]) { const v = plan[b]; if (v !== 'I') t += v; }
  ['sh1', 'sh2', 'sh3'].forEach((s, i) => { if (W.vis.sh[s]) { const v = plan.sh[i]; if (v !== 'I') t += v; } });
  return t;
}
function score(S, P) {
  if (P.bot === 'costa') {
    const s = { plans: botPlanSum(P) };
    const n = Math.min(5, P.costaCards.length);
    s.contacts = n ? CONTACT_PTS[n - 1] : 0;
    // lockers/salidas: cada pila de 3 → el más alto; ceros cuentan como el más alto de su pila
    // cada visita deja una pila en un espacio de objeto: solo cuenta la loseta de mayor valor de la pila
    const piles = {}; for (const t of P.pile) { let v = t.val; if (v === 0) v = t.exit ? Math.max(...D.EXIT_STACK) : Math.max(...D.LOCKERS[t.color].vals); const g = t.g != null ? t.g : Math.random(); piles[g] = Math.max(piles[g] || 0, v); }
    let tiles = Object.values(piles).reduce((a, b) => a + b, 0);
    s.tiles = tiles;
    s.noto = -D.NOTORIETY[S.side].penalty[P.level - 1];
    s.total = s.plans + s.contacts + s.tiles + s.noto;
    return s;
  }
  const s = planSum(P, S);
  s.cash = P.money;
  s.assets = 10 * P.unlocked.filter(u => u.used).length;
  const held = P.contacts.filter(c => c && (c.t === 'contact' || (c.t === 'cuffs' && c.card))).length - P.cuffs;
  const n = Math.max(0, Math.min(5, held));
  s.contacts = n ? CONTACT_PTS[n - 1] : 0;
  s.tiles = P.items.reduce((a, it) => a + (it && (it.t === 'locker' || it.t === 'exit') ? it.val + (it.with ? it.with.val : 0) : 0), 0);
  s.noto = -D.NOTORIETY[S.side].penalty[P.level - 1];
  s.wounds = -20 * P.wounds.red;
  s.total = s.b1 + s.b2 + s.sh + s.cash + s.assets + s.contacts + s.tiles + s.noto + s.wounds;
  return s;
}

STEP.endGame = {
  announce: () => 'Fin de la partida: puntuación final.',
  run(S) {
    S.q.length = 0;
    costaFinal(S);
    const rows = S.players.filter(p => p.bot !== 'sandra').map(P => { const sc = score(S, P); if (!P.escaped) { sc.raw = sc.total; sc.total = 0; sc.notScored = true; } /* pág. 3: «arrested, score no points, and cannot win» */ return { id: P.id, name: P.name, escaped: !!P.escaped, score: sc }; });
    const elig = rows.filter(r => r.escaped);
    let winners = [];
    if (elig.length) {
      const best = Math.max(...elig.map(r => r.score.total));
      winners = elig.filter(r => r.score.total === best);
      if (winners.length > 1) { const m = Math.max(...winners.map(r => S.players[r.id].money)); winners = winners.filter(r => S.players[r.id].money === m); }
      if (winners.length > 1) { const m = Math.min(...winners.map(r => S.players[r.id].level)); winners = winners.filter(r => S.players[r.id].level === m); }
      if (winners.length > 1) { const m = Math.min(...winners.map(r => S.players[r.id].wounds.red)); winners = winners.filter(r => S.players[r.id].wounds.red === m); }
    }
    S.result = { rows, winners: winners.map(w => w.id) };
    S.over = true;
    log(S, 'Fin de la partida');
  },
};
function costaFinal(S) { const co = S.players.find(p => p.bot === 'costa'); if (co && !co.escaped) co.escaped = true; }

module.exports = { score };
