'use strict';
const E = require('./engine');
const { STEP, DEC, push, pushFront } = E;
const K = E.K;
const { D, C, TILES, ri, shuffle, log } = K;

const PN = (S, i) => S.players[i].name;
const PW = require('./powers');

// =================== Día ===================
STEP.startDay = {
  announce: (S) => `Comienza el día ${S.day}.`,
  run(S) {
    S.phase = 'day'; PW.newDay(S);
    const steps = [];
    if (S.day > 1) steps.push({ s: 'income' });
    steps.push({ s: 'patrol' }, { s: 'city' }, { s: 'turnOrder' });
    for (let p = 0; p < 5; p++) steps.push({ s: 'partStart', a: { part: p } });
    steps.push({ s: 'endOfDay' });
    pushFront(S, ...steps);
    log(S, `Día ${S.day}`);
  },
};

// =================== 1. Ingresos ===================
STEP.income = {
  announce: (S) => 'Fase 1 · Ingresos: cada jugador recibe tanto dinero como cubos de ingresos le quedan en su tablero.\n' +
    S.players.filter(p => !p.bot).map(p => { const cb = p.cubes != null ? p.cubes : 0; const ex = []; if (p.power === 'dasilva') ex.push('Da Silva +$3k'); if (PW.mab(p, 'K2', 1)) ex.push('misión K2.1 +$5k'); return `${p.name}: ${cb} cubos${ex.length ? ' + ' + ex.join(' + ') : ''} = $${K.income(p) + (PW.mab(p, 'K2', 1) ? 5 : 0)}k`; }).join('\n'),
  run(S) {
    S.phase = 'income';
    for (const id of S.order) { const P = S.players[id]; if (P.bot || P.escaped || P.arrested) continue; P.money += K.income(P) + (PW.mab(P, 'K2', 1) ? 5 : 0); }
    // oferta de desbloqueo ($3k) a quienes tengan notoriedad 1 o 2 (por debajo de la primera línea)
    const tr = D.NOTORIETY[S.side];
    const steps = [];
    for (const id of S.order) {
      const P = S.players[id];
      if (P.bot || P.escaped || P.arrested) continue;
      if (P.level <= tr.thresholds[0]) steps.push({ s: 'offerUnlock', a: { pid: id } });
    }
    pushFront(S, ...steps);
  },
};
STEP.offerUnlock = {
  run(S, a) {
    const P = S.players[a.pid];
    if (P.money < K.cost(P, 3) || !E.lockedAssets(P).length) return;
    S.pending = { kind: 'unlock_offer', player: a.pid };
  },
};
DEC.unlock_offer = {
  options: () => [{ a: 'pay' }, { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'pay') { S.players[p.player].money -= K.cost(S.players[p.player], 3); log(S, `${PN(S, p.player)} paga $3k para desbloquear un activo`); pushFront(S, { s: 'unlockN', a: { pid: p.player, n: 1 } }); }
  },
};
/** Desbloquear n activos: pide elección si hay varios distintos (un único candidato se elige directamente) */
function requestUnlock(S, pid, n) {
  const P = S.players[pid];
  const locked = E.lockedAssets(P);
  if (!locked.length) return;
  if (locked.length === 1) { E.unlockAsset(S, P, locked[0]); log(S, `${P.name} desbloquea ${locked[0]}`); if (n > 1) requestUnlock(S, pid, n - 1); return; }
  pushFront(S, { s: 'askUnlock', a: { pid, n } });
}
STEP.askUnlock = { run(S, a) { S.pending = { kind: 'choose_asset', player: a.pid, n: a.n }; } };
DEC.choose_asset = {
  options(S, p) { return [...new Set(E.lockedAssets(S.players[p.player]))].map(id => ({ a: 'asset', id })); },
  apply(S, act, p) {
    const P = S.players[p.player];
    E.unlockAsset(S, P, act.id); log(S, `${P.name} desbloquea ${act.id}`);
    if (p.n > 1) pushFront(S, { s: 'unlockN', a: { pid: p.player, n: p.n - 1 } });
  },
};

// =================== 2. Patrulla ===================
STEP.patrol = {
  announce: (S) => 'Fase 2 · Patrulla: se revelan ' + (S.day === 3 ? 'la última carta' : 'las 2 cartas superiores') + ' del mazo de patrulla y se colocan en su espacio; con la 2ª carta en un espacio, esa salida queda bloqueada.',
  run(S) {
    S.phase = 'patrol';
    const n = S.day === 3 ? S.patrolDeck.length : 2;
    for (let i = 0; i < n && S.patrolDeck.length; i++) {
      const c = S.patrolDeck.shift();
      S.patrol[c]++;
      log(S, `Patrulla: carta ${c} (${S.patrol[c]})`);
      if (S.patrol[c] === 2) { S.blocked[c] = true; S.exitStack[c] = S.exitFree.shift(); log(S, `Salida ${c} bloqueada`); }
    }
  },
};

// =================== 3. Ciudad ===================
STEP.city = {
  announce: (S) => 'Fase 3 · Ciudad: en orden de turno cada jugador coloca una loseta de las 4 visibles.',
  run(S) {
    S.phase = 'city';
    const seq = [];
    const humans = S.order.filter(i => !S.players[i].bot);
    for (let k = 0; k < 4; k++) seq.push(humans[k % humans.length]);
    // 5 jugadores: el último en el orden no coloca (se usan solo los 4 primeros)
    S.cityLeft = 4;
    const steps = seq.map(pid => ({ s: 'placeTile', a: { pid } }));
    steps.push({ s: 'revealCity' });
    pushFront(S, ...steps);
  },
};
STEP.placeTile = { run(S, a) { S.pending = { kind: 'place_tile', player: a.pid }; } };

// Pág. 7: al colocar una loseta, al menos un tipo de terreno debe conectar con el MISMO tipo de otra loseta. «Land and/or Locations touching in a corner are not considered connected»
// y un Lugar no es terreno. Bordes a resolución completa (786 px): tramos de tipo 0-3 (4 = Lugar/otro). Se ignoran 12 px en cada esquina y se exige un contacto continuo de ≥ 60 px:
// los desajustes de frontera entre losetas vecinas son de ≤ 35 px y los contactos reales de ≥ 95 px (hueco medido sobre todos los pares de bordes).
const EDGE_N = 786, EDGE_CORNER = 12, EDGE_CONNECT = 60, _edgeCache = {};
function edgeArr(tile, k) { const key = tile + '/' + k; if (_edgeCache[key]) return _edgeCache[key]; const a = new Array(EDGE_N).fill(4); for (const [ty, st, en] of K.EDGES_FULL[tile][k]) for (let i = st; i < en; i++) a[i] = ty; return (_edgeCache[key] = a); }
function landMatch(S, cell, tile, rot) {
  const c = C.CELLS[cell];
  for (let k = 0; k < 6; k++) {
    const nb = c.nb[k]; if (nb < 0 || !S.city[nb]) continue;
    const q = S.city[nb];
    const ea = edgeArr(String(tile), C.origEdge(k, rot)), eb = edgeArr(String(q.tile), C.origEdge((k + 3) % 6, q.rot));
    let run = 0;
    for (let i = EDGE_CORNER; i < EDGE_N - EDGE_CORNER; i++) { const x = ea[i], y = eb[EDGE_N - 1 - i]; if (x !== 4 && x === y) { if (++run >= EDGE_CONNECT) return true; } else run = 0; }
  }
  return false;
}
function placements(S, relax) {
  relax = relax || 0;
  const res = [];
  for (const l of 'ABCD') {
    const d = S.display[l]; if (!d) continue;
    for (const c of C.CELLS) {
      if (S.city[c.id]) continue;
      const adj = c.nb.filter(n => n >= 0 && S.city[n]).length;
      if (adj < (relax >= 2 ? 1 : 2)) continue;
      for (let rot = 0; rot < 6; rot++) if (relax >= 1 || landMatch(S, c.id, d.tile, rot)) res.push({ a: 'place', stack: l, cell: c.id, rot });
    }
  }
  return res;
}
function placementsFB(S) { // el reglamento no prevé que no exista colocación legal: se relajan las condiciones solo en ese caso
  let r = placements(S, 0); if (r.length) return r;
  r = placements(S, 1); if (r.length) return r;
  return placements(S, 2);
}
DEC.place_tile = {
  options: (S) => placementsFB(S),
  apply(S, act, p) {
    const d = S.display[act.stack];
    S.city[act.cell] = { tile: d.tile, rot: act.rot };
    S.officers[act.cell] = d.off.slice();
    S.display[act.stack] = null;
    K.rebuildGraph(S);
    log(S, `${PN(S, p.player)} coloca la loseta ${d.tile} en la celda ${act.cell} (rot ${act.rot})`);
    const t = TILES[d.tile];
    const steps = [];
    t.locs.forEach((l, j) => {
      const key = `${act.cell}:l${j}`;
      if (l.kind === 'business') steps.push({ s: 'pickBiz', a: { pid: p.player, key } });
      else if (l.kind === 'safehouse') steps.push({ s: 'pickSh', a: { pid: p.player, key } });
      else if (l.kind === 'ganghq') steps.push({ s: 'placeGang', a: { key } });
    });
    pushFront(S, ...steps);
  },
};
STEP.pickBiz = {
  announce: (S) => S.bizFree.length === 1 ? 'Se coloca en esta loseta el último Negocio disponible (no queda otro que elegir).' : null,
  run(S, a) {
    if (S.bizFree.length === 1) { assignBiz(S, a.key, S.bizFree[0]); return; }
    S.pending = { kind: 'pick_biz', player: a.pid, key: a.key };
  },
};
DEC.pick_biz = { options: (S) => S.bizFree.map(b => ({ a: 'biz', id: b })), apply(S, act, p) { assignBiz(S, p.key, act.id); } };
function assignBiz(S, key, id) { S.bizAt[key] = id; S.bizFree.splice(S.bizFree.indexOf(id), 1); log(S, `Negocio ${id} colocado`); }
STEP.pickSh = {
  announce: (S) => S.shFree.length === 1 ? 'Se coloca en esta loseta la última Casa Segura disponible (no queda otra que elegir).' : null,
  run(S, a) {
    if (S.shFree.length === 1) { assignSh(S, a.key, S.shFree[0]); return; }
    S.pending = { kind: 'pick_sh', player: a.pid, key: a.key };
  },
};
DEC.pick_sh = { options: (S) => S.shFree.map(b => ({ a: 'sh', id: b })), apply(S, act, p) { assignSh(S, p.key, act.id); } };
function assignSh(S, key, id) { S.shAt[key] = id; S.shFree.splice(S.shFree.indexOf(id), 1); log(S, `Casa segura ${id} colocada`); }
STEP.placeGang = { announce: () => 'Cuartel de Bandas: se colocan 2 miembros de banda en la loseta (de la reserva).', run(S, a) { S.gangAt[a.key] = (S.gangAt[a.key] || 0) + 2; S.gangReserve -= 2; } };

STEP.revealCity = {
  announce: () => 'Se revelan las nuevas losetas de la ciudad y se añaden 2 policías del saco a cada una.',
  run(S) {
    for (const l of 'ABCD') {
      if (S.stacks[l].length) {
        const t = S.stacks[l].shift();
        const off = [K.bagDraw(S), K.bagDraw(S)].filter(Boolean);
        K.dedupOfficers(S, off);
        S.display[l] = { tile: t, off };
      } else S.display[l] = null;
    }
  },
};

// =================== 4. Orden de turno ===================
STEP.turnOrder = {
  announce: (S) => 'Fase 4 · Orden de turno: el jugador con más notoriedad pasa a ser el primero; en empate se invierte la posición relativa actual.',
  run(S) {
    S.phase = 'turnorder';
    const cur = S.order.slice();
    const idx = {}; cur.forEach((id, k) => idx[id] = k);
    const sorted = cur.slice().sort((a, b) => {
      const d = S.players[b].level - S.players[a].level;
      if (d !== 0) return d;
      return idx[b] - idx[a]; // empate: se invierten las posiciones relativas
    });
    S.order = sorted;
    log(S, 'Orden de turno: ' + sorted.map(i => PN(S, i)).join(', '));
    pushFront(S, { s: 'swapOrder' });
  },
};

// =================== 5. Acción: partes del día ===================
STEP.partStart = {
  run(S, a) {
    S.phase = 'action'; S.part = a.part; S.turnIdx = 0; S.turn = null;
    S.timeMarker = a.part * 2; // pág. 8: el marcador de tiempo avanza por la pista: 2 casillas por parte (acciones, notoriedad)
    pushFront(S, { s: 'nextTurn' });
  },
};
STEP.adjustNoto = {
  announce: (S) => 'La notoriedad se actualiza (en orden de turno): cada cubo rojo sube 1 y cada cubo azul baja 1 en el marcador de notoriedad.',
  run(S) {
    S.timeMarker = S.part * 2 + 1;
    const steps = [];
    for (const id of S.order) { const P = S.players[id]; if (P.arrested) continue; if (P.escaped && P.escapedPart !== S.day * 10 + S.part) continue; steps.push({ s: 'adjustOne', a: { pid: id } }); }
    pushFront(S, ...steps);
  },
};
STEP.adjustOne = {
  run(S, a) {
    const P = S.players[a.pid];
    const r = E.noteLevelChange(S, P);
    if (r.over) { if (!P.bot) E.takeWound(S, P, r.over); log(S, `${P.name}: notoriedad máxima, ${r.over} herida(s)`); }
    if (r.nl !== r.old) log(S, `${P.name}: notoriedad ${r.old} → ${r.nl}`);
    const steps = r.crossed.map(k => ({ s: 'threshold', a: { pid: a.pid, k } }));
    pushFront(S, ...steps);
  },
};
STEP.threshold = {
  announce: (S, a) => `${S.players[a.pid].name} cruza la línea de umbral ${a.k + 1}: los jugadores con menos notoriedad mueven un policía hacia ${S.players[a.pid].name}; después ${S.players[a.pid].name} desbloquea ` + (a.k === 0 ? '1 activo' : a.k === 1 ? '2 activos' : '1 activo y toma un disco de acción extra') + '.',
  run(S, a) {
    const P = S.players[a.pid];
    const steps = [];
    for (const id of S.order) {
      const Q = S.players[id];
      if (id === a.pid || Q.arrested) continue; // pág. 20: «all players with less Notoriety than you … must move one Police Officer»: los jugadores que ya han escapado siguen siendo jugadores (sólo se excluye a los arrestados, «out of the game»)
      if (Q.level < P.level) steps.push({ s: 'movePolice', a: { mover: moverFor(S, Q, a.pid), target: a.pid, of: id } });
    }
    // Sandra/Costa: si pasan umbral, los jugadores con menos notoriedad mueven; si un jugador pasa y Sandra tiene menos, "el otro jugador" mueve por ella (incluido arriba)
    if (!P.bot) {
      steps.push({ s: 'unlockN', a: { pid: a.pid, n: a.k === 0 ? 1 : a.k === 1 ? 2 : 1 } });
      if (a.k === 2) steps.push({ s: 'gainDisc', a: { pid: a.pid } });
    }
    pushFront(S, ...steps);
  },
};
function moverFor(S, Q, crosser) {
  if (!Q.bot) return Q.id;
  const hs = S.players.filter(p => !p.bot && !p.escaped && !p.arrested);
  const other = hs.find(h => h.id !== crosser);
  return (other || hs[0] || S.players[0]).id;
}
STEP.unlockN = {
  announce(S, a) { const P = S.players[a.pid]; const L = E.lockedAssets(P); return L.length === 1 ? `${P.name} sólo tiene un activo bloqueado (${L[0]}): se desbloquea automáticamente, no hay nada que elegir.` : null; },
  run(S, a) { requestUnlock(S, a.pid, a.n); },
};
STEP.gainDisc = { run(S, a) { if (E.takeDisc(S, S.players[a.pid])) log(S, `${S.players[a.pid].name} toma un disco de acción extra`); else log(S, 'no quedan discos de acción extra en la reserva'); } };

// ---- mover policía hacia un jugador ----
function targetCell(S, pid) { const P = S.players[pid]; return K.cellOfKey(P.pos); }
function policeMoveOptions(S, target) {
  const tc = target;
  const res = [];
  for (const [cs, offs] of Object.entries(S.officers)) {
    const src = Number(cs); if (!S.city[src]) continue;
    const ds = C.bfsCityDist(S, src, tc);
    for (const t of new Set(offs)) {
      for (const dst of Object.keys(S.city).map(Number)) {
        if (dst === src) continue;
        if (S.city[dst].tile === K.START.hospital) continue;
        if ((S.officers[dst] || []).includes(t)) continue;
        if (C.bfsCityDist(S, dst, tc) < ds) res.push({ a: 'police', from: src, to: dst, t });
      }
    }
  }
  return res;
}
STEP.movePolice = {
  announce: null,
  run(S, a) {
    const target = S.players[a.target].escaped ? S.players[a.target].lastCell : targetCell(S, a.target);
    const opts = policeMoveOptions(S, target);
    if (!opts.length) { log(S, 'No hay policías que puedan acercarse'); return; }
    S.pending = { kind: 'move_police', player: a.mover, target, of: a.of, crosser: a.target };
  },
};
DEC.move_police = {
  options(S, p) { return policeMoveOptions(S, p.target); },
  apply(S, act, p) {
    const arr = S.officers[act.from]; arr.splice(arr.indexOf(act.t), 1);
    (S.officers[act.to] = S.officers[act.to] || []).push(act.t);
    log(S, `Policía ${act.t} movido de ${act.from} a ${act.to}`);
  },
};

// =================== 6. Cambio de día ===================
STEP.endOfDay = {
  announce: (S) => S.day < 3 ? 'Fase 6 · Cambio de día: las fichas de descanso vuelven al lado del sol y el marcador de tiempo se reinicia.' : 'Termina el día 3: fin de la partida.',
  run(S) {
    if (S.day >= 3) { pushFront(S, { s: 'endGame' }); return; }
    for (const P of S.players) P.restMoon = false;
    S.timeMarker = -1; // pág. 18: «Reset the Time marker to the start space on the Time track»
    S.day++; S.part = 0;
    pushFront(S, { s: 'startDay' });
  },
};

E.requestUnlockRef = (S, pid, n) => pushFront(S, { s: 'unlockN', a: { pid, n } }); // siempre como paso: así el desbloqueo automático se anuncia antes
module.exports = { requestUnlock, placements, policeMoveOptions, landMatch, moverFor };
