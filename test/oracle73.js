// Oráculo independiente nº73 (auditoría nº55): LADY T. (poder, Upgrade Pack): «Puedes refrescar fichas de Fixer como si fueran de Equipo. Cada vez, paga $1k más el coste del Fixer.»
// Las fichas de Equipo se refrescan al DESCANSAR (p. 17), con Bebida energética y con Espía 2 (giran de nuevo todas las fichas): en esos momentos Lady T. puede refrescar un Fixer gastado pagando 1 + su coste.
// Sintético: Lady T. con un Fixer gastado y dinero → tras Descansar se le ofrece refrescar (y paga exactamente 1 + coste); sin ser Lady T. nunca; sin dinero suficiente tampoco.
const E = require('../src/engine'); const D = require('../src/defs');
let ok = 0, bad = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
function restScenario(power, fixerId, money) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed: 4, upgrade: { powers: true, missions: false } }); E.advance(S); S.opts.announce = false;
  let g = 0; while (!(S.pending && S.pending.kind === 'turn') && g++ < 80) { const o = E.options(S); E.act(S, o[0]); }
  const P = S.players[S.pending.player]; P.power = power; P.items = [{ t: 'fixer', id: fixerId, used: true }, null, null, null, null]; P.money = money;
  const rest = E.options(S).find(o => o.a === 'rest'); if (!rest) return null; const m0 = P.money;
  E.act(S, rest); let offered = null, guard = 0;
  while (S.pending && guard++ < 40 && S.pending.player === P.id) { if (S.pending.kind === 'refresh_fixer') { offered = E.options(S).filter(o => o.a === 'refresh'); const r = offered[0]; if (r) { const before = P.money; E.act(S, r); return { offered: offered.length, paid: before - P.money, used: P.items[0].used }; } return { offered: 0 }; }
    const o = E.options(S); if (!o.length) break; E.act(S, o[0]); }
  return { offered: 0 };
}
const costOf = (id) => D.FIXERS.find(f => f.id === id).cost;
for (const f of D.FIXERS.slice(0, 4)) { const c = costOf(f.id);
  const a = restScenario('ladyt', f.id, 30); T(`Lady T.: tras Descansar se ofrece refrescar ${f.id}`, a && a.offered, 1); if (a && a.offered) { T(`Lady T.: paga 1 + coste (${1 + c})`, a.paid, 1 + c); T('el Fixer queda refrescado', a.used, false); }
  const b = restScenario('bones', f.id, 30); T(`otro poder: no se ofrece (${f.id})`, b && b.offered, 0);
  const d = restScenario('ladyt', f.id, c); T(`Lady T. sin dinero (${c} < ${1 + c}): no se ofrece (${f.id})`, d && d.offered, 0); }
// Carta «Gas Can» del Upgrade Pack (PDF v22, p. 2, imagen verificada): coste $0, paso de VIAJE (huellas), +1 PM, SIN estrella de notoriedad
{ const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed: 4, upgrade: { powers: true, missions: false } }); const c = S.contactDeck.concat(S.contactDisplay).find(x => x.id === 'gascan');
  T('Gas Can: coste 0, sin estrella, paso de viaje', c && [c.cost, !!c.star, c.step], [0, false, 'T']);
  const S2 = E.SETUP.setup({ players: [{ name: 'Ana', human: true }, { name: '', human: true }], seed: 4 }); T('nombres por defecto de jugadores', [S2.players[0].name, S2.players[1].name], ['Ana', 'Jugador 2']); }
console.log('ok', ok, 'fallos', bad);
