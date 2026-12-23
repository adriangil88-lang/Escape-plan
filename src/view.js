'use strict';
// Información PÚBLICA del tablero que el reglamento exige que el jugador vea (pista de Patrulla/Salidas, coste de salida, impuesto de $1k, reserva).
const D = require('./defs');
function exitCostRow(S) { const nPlayers = S.nHuman === 1 ? 2 : S.nHuman; return D.EXIT_COST[Math.max(2, nPlayers)]; }
function status(S) {
  const row = exitCostRow(S);
  const exits = [1, 2, 3].map(id => ({ id, cards: S.patrol[id], blocked: !!S.blocked[id] }));
  return {
    day: S.day, exits,
    open: exits.filter(e => !e.blocked).map(e => e.id),
    escaped: S.escapedCount,
    nextExitCost: row[Math.min(S.escapedCount, row.length - 1)],
    turnTax: S.escapedCount > 0 ? 1 : 0, // pág. 20: «all other players must pay $1k on each of their turns»
    gasStore: S.gasStore, discSupply: S.discSupply,
    players: S.players.filter(p => !p.bot).map(p => ({ id: p.id, discs: p.discs, income: p.cubes, gas: p.gas, red: p.cb.red, blue: p.cb.blue, bottom: p.cb.bottom, cuffs: p.cuffs })),
  };
}
function text(S) {
  const v = status(S);
  const ex = v.exits.map(e => `S${e.id}:${e.blocked ? '✖' : e.cards + '/2'}`).join(' ');
  return `Salidas ${ex} · coste próxima salida $${v.nextExitCost}k${v.turnTax ? ' · impuesto $1k por turno' : ''} · bidones tienda ${v.gasStore} · discos reserva ${v.discSupply}`;
}
module.exports = { status, text };
