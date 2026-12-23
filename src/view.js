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

// Contenido del tablero personal (ficha de jugador). Información pública: todo salvo la tarjeta de Plan de Escape (oculta hasta el final) y la misión sin revelar:
// sólo las ve su dueño (viewer === P.id).
function slot(e) {
  if (!e) return '—';
  switch (e.t) {
    case 'asset': return 'Activo ' + e.id;
    case 'contact': return 'Contacto ' + e.id + (e.used ? ' (usado)' : '');
    case 'cuffs': return 'Esposas' + (e.card ? ' sobre ' + (e.card.t === 'asset' ? 'Activo ' : 'Contacto ') + e.card.id : '');
    case 'equip': return 'Equipo ' + e.id + (e.used ? ' (usado)' : '');
    case 'fixer': return 'Fixer ' + e.id + (e.used ? ' (usado)' : '');
    case 'locker': return 'Taquilla ' + e.color + ' $' + e.val + 'k';
    case 'exit': return 'Salida $' + e.val + 'k';
    default: return e.t;
  }
}
function mesa(S, P, viewer) {
  const own = viewer === P.id;
  const vis = (o) => Object.keys(o || {}).filter(k => o[k] != null);
  return {
    id: P.id, money: P.money, level: P.level, cubes: { bottom: P.cb.bottom, red: P.cb.red, blue: P.cb.blue },
    wounds: { green: P.wounds.green, red: P.wounds.red }, cuffs: P.cuffs, income: P.cubes, gas: P.gas, gangs: P.gangs,
    rest: P.restMoon ? 'luna' : 'sol', firstAid: P.firstAid ? 'usado' : 'listo', discs: P.discs,
    items: P.items.map(slot), contacts: P.contacts.map(slot), keys: (P.keys || []).filter(Boolean).map(k => k.color),
    assets: (P.unlocked || []).map(u => u.id + (u.used ? ' (usada)' : '')),
    bizVisited: vis(P.vis.biz), shVisited: vis(P.vis.sh),
    plan: own ? P.plan : undefined, mission: own && P.mission ? P.mission.card : undefined,
  };
}
function mesaText(S, P, viewer) {
  const m = mesa(S, P, viewer);
  return [`Notoriedad N${m.level} · cubos abajo ${m.cubes.bottom} / rojo ${m.cubes.red} / azul ${m.cubes.blue}`, `Heridas verdes ${m.wounds.green} · rojas ${m.wounds.red} · esposas ${m.cuffs}`,
    `Ingresos: ${m.income} cubos · bidones ${m.gas} · bandas ${m.gangs} · discos ${m.discs}`, `Descanso: ${m.rest} · Botiquín: ${m.firstAid}`,
    `Objetos: ${m.items.join(' | ')}`, `Contactos: ${m.contacts.join(' | ')}`, `Llaves: ${m.keys.join(', ') || '—'}`, `Fichas de Activo: ${m.assets.join(', ') || '—'}`,
    `Negocios visitados: ${m.bizVisited.join(', ') || '—'} · Casas Seguras: ${m.shVisited.join(', ') || '—'}`].concat(own(m) ? [`Plan de Escape: nº ${m.plan}` + (m.mission ? ` · Misión ${m.mission}` : '')] : []);
  function own(x) { return x.plan !== undefined; }
}
module.exports = { status, text, mesa, mesaText };
