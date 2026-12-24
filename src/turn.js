'use strict';
const E = require('./engine');
const { STEP, DEC, push, pushFront } = E;
const X = require('./exec');
const K = E.K;
const { D, C, TILES, log } = K;

const MAX_STEPS = 400;

// =================== Bucle de turnos de la parte del día ===================
STEP.nextTurn = {
  run(S) {
    const humansLeft = S.players.filter(p => !p.bot && !p.escaped && !p.arrested);
    if (!humansLeft.length) { S.q.length = 0; pushFront(S, { s: 'endGame' }); return; }
    while (S.turnIdx < S.order.length) {
      const id = S.order[S.turnIdx++];
      const P = S.players[id];
      if (P.escaped || P.arrested) continue;
      if (P.bot) {
        if (S.part < 3 || P.discs > 0) { if (S.part >= 3) { P.discs--; E.returnDisc(S); } pushFront(S, { s: 'botTurn', a: { pid: id } }, { s: 'nextTurn' }); return; }
        continue;
      }
      if (S.part >= 3) {
        if (P.discs > 0) { S.pending = { kind: 'night_offer', player: id }; return; }
        continue;
      }
      pushFront(S, { s: 'startTurn', a: { pid: id } }, { s: 'nextTurn' });
      return;
    }
    pushFront(S, { s: 'adjustNoto' });
  },
};
DEC.night_offer = {
  options: () => [{ a: 'use' }, { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'use') { S.players[p.player].discs--; E.returnDisc(S); log(S, `${S.players[p.player].name} gasta un disco de acción extra`); pushFront(S, { s: 'startTurn', a: { pid: p.player } }, { s: 'nextTurn' }); }
    else pushFront(S, { s: 'nextTurn' });
  },
};

STEP.startTurn = {
  announce: (S, a) => (S.escapedCount > 0 && !S.players[a.pid].escaped) ? `${S.players[a.pid].name} debe pagar $1k antes de actuar (ya hay jugadores que han escapado). Si no puede, es arrestado.` : null,
  run(S, a) {
    const P = S.players[a.pid];
    if (S.escapedCount > 0) {
      if (P.money >= K.cost(P, 1)) P.money -= K.cost(P, 1);
      else { P.arrested = true; log(S, `${P.name} es arrestado (no puede pagar $1k)`); return; }
    }
    S.turn = { pid: a.pid, stage: 'main', mp: 0, pos: P.pos, start: P.pos, left: {}, path: [], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null };
    S.pending = { kind: 'turn', player: a.pid };
  },
};

// =================== Decisión principal: descansar o mover ===================
function canRest(P) { return !P.restMoon; }
DEC.turn = {
  options(S, p) {
    const P = S.players[p.player]; const r = [];
    if (canRest(P)) r.push({ a: 'rest' });
    { // solo se ofrece mover si existe algún viaje posible
      const T = S.turn; const saved = { mp: T.mp, stage: T.stage };
      T.mp = P.power === 'bones' ? 2 : 3; T.stage = 'travel';
      const ok = travelOptions(S, P).some(o => o.a !== 'cancel');
      T.mp = saved.mp; T.stage = saved.stage;
      if (ok) r.push({ a: 'move' });
    }
    for (const o of X.execOptions(S, P, 'main')) r.push(o);
    if (!r.length) r.push({ a: 'pass' });
    return r;
  },
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.a === 'pass') { log(S, `${P.name} pasa`); pushFront(S, { s: 'turnEnd', a: { pid: p.player } }); return; }
    if (act.a === 'rest') {
      P.restMoon = true;
      X.flipBack(P); P.firstAid = false;
      log(S, `${P.name} descansa`);
      pushFront(S, { s: 'turnEnd', a: { pid: p.player } });
      E.requestUnlockRef(S, p.player, 1);
      if (P.power === 'ladyt') pushFront(S, { s: 'refreshFixers', a: { pid: P.id } });
    } else if (act.a === 'move') {
      S.turn.stage = 'travel';
      S.turn.mp = P.power === 'bones' ? 2 : 3;
      pushFront(S, { s: 'travel', a: {} });
    } else execAct(S, P, act, p.kind);
  },
};
function execAct(S, P, act, kind) {
  const before = S.q.length;
  X.applyExec(S, P, act);
  const added = S.q.length - before; // pasos que el efecto ha puesto al frente (p. ej. tomar contacto)
  const T = S.turn;
  let resume;
  if (T.stage === 'main') resume = { s: 'turnAsk', a: {} };
  else if (T.stage === 'travel') resume = { s: 'travel', a: {} };
  else if (T.stage === 'avoid') resume = { s: 'avoidAsk', a: {} };
  else resume = { s: 'turnEnd', a: { pid: P.id } };
  S.q.splice(added, 0, resume);
}
STEP.turnAsk = { run(S) { S.pending = { kind: 'turn', player: S.turn.pid }; } };

// =================== Viaje ===================
STEP.travel = { run(S) { S.pending = { kind: 'travel', player: S.turn.pid }; } };

function nodeAt(S, key) { return K.nodeOf(S, key); }
function isLoc(S, key) { return nodeAt(S, key).kind === 'loc'; }
function playersAt(S, key, exceptId) {
  return S.players.filter(p => p.id !== exceptId && !p.escaped && !p.arrested && p.pos === key);
}
function canVisit(S, P, key, keyOpt) {
  const d = K.locDesc(S, key);
  if (!d) return false;
  switch (d.kind) {
    case 'business': {
      if (P.vis.biz[d.id]) return false;
      if (S.bizClosed[d.id]) return !!keyOpt;
      return true;
    }
    case 'safehouse': return !P.vis.sh[d.id];
    case 'ganghq': {
      if (S.gangCtl[key] != null) return false;
      if (P.gangMarkers < 1) return false; // pág. 15: «Place 1 of your Gang Control markers on the location» (cada jugador sólo tiene 2)
      if (playersAt(S, key, P.id).some(q => !q.bot || true)) return false;
      if (P.power === 'kitty') return false;
      return P.power !== 'kitty' && P.money >= require('./powers').gangCost(P) && (S.gangAt[key] || 0) >= 2;
    }
    case 'subway': case 'heliport': return true;
    default: return true;
  }
}
function keyOptions(S, P, key) {
  // llaves para visitar negocios cerrados
  const d = K.locDesc(S, key); const r = [];
  if (!d || d.kind !== 'business' || !S.bizClosed[d.id]) return [null];
  P.keys.forEach((k, i) => { if (k && !k.used) r.push({ k: 'key', i }); });
  P.unlocked.forEach((u, i) => { if (u.id === 'masterkey' && !u.used) r.push({ k: 'master', i }); });
  if (P.power === 'ruby') r.push({ k: 'ruby' });
  return r;
}

function canEndAt(S, P, key) {
  const T = S.turn;
  if (key === T.start) return false;
  const n = K.nodeOf(S, key); if (n.kind !== 'loc') return false;
  for (const ko of keyOptions(S, P, key)) if (canVisit(S, P, key, ko)) return true;
  return false;
}
/** distancia mínima (en PM) desde cada nodo hasta una ubicación donde se pueda terminar */
function distToEnd(S, P) {
  const g = K.G(S); const T = S.turn; const n = g.nodes.length;
  const dist = new Array(n).fill(Infinity); const q = [];
  // Los nodos ya recorridos no se repiten (no aportan nada), SALVO las estaciones de Metro: entrar de nuevo en un Metro permite volver a saltar (p. 11) y, si se empezó el turno en uno,
  // ir a otro Metro y volver al de salida es legal (sólo está prohibido TERMINAR el movimiento en la Ubicación de salida).
  const isSub = (key) => { const m = g.nodes[K.nodeId(S, key)]; return m && m.kind === 'loc' && m.name === 'subway'; };
  const blocked = new Set(T.path.concat([T.start]).filter(k => !isSub(k)));
  for (const m of g.nodes) if (m.kind === 'loc' && !blocked.has(m.key) && m.key !== T.start && canEndAt(S, P, m.key)) { dist[m.id] = 0; q.push(m.id); }
  // Bellman-Ford sencillo (grafo pequeño, costes 0/1)
  const subs = g.nodes.filter(m => m.kind === 'loc' && m.name === 'subway').map(m => m.id);
  const heli = g.nodes.filter(m => m.kind === 'loc' && m.name === 'heliport').map(m => m.id);
  let changed = true, it = 0;
  const water = (m) => m.kind === 'land' && m.ltype === C.LAND.WATER && !g.ferryBodies.has(g.body[m.id]) && !(T.jetski) && !require('./powers').mab(P, 'R2', 1);
  while (changed && it++ < 60) {
    changed = false;
    for (let u = 0; u < n; u++) {
      for (const e of g.adj[u]) {
        if (water(g.nodes[u]) || water(g.nodes[e.to])) continue;
        if (blocked.has(g.nodes[u].key) || blocked.has(g.nodes[e.to].key)) continue;
        if (dist[e.to] + e.cost < dist[u]) { dist[u] = dist[e.to] + e.cost; changed = true; }
      }
    }
    for (const a of subs) for (const b of subs) if (a !== b && dist[b] < dist[a]) { dist[a] = dist[b]; changed = true; }
    for (const h of heli) for (const m of g.nodes) {
      if (m.id === h) continue; const d = C.bfsCityDist(S, g.nodes[h].cell, m.cell);
      if (d >= 1 && d <= 2 && dist[m.id] + 1 < dist[h]) { dist[h] = dist[m.id] + 1; changed = true; }
    }
  }
  return dist;
}
X.viab = function (S, P, nodeId_, mpAfter) {
  const T = S.turn; const d = distToEnd(S, P);
  return d[nodeId_] <= mpAfter + P.gas || (K.G(S).nodes[nodeId_].kind === 'loc' && canEndAt(S, P, K.G(S).nodes[nodeId_].key));
};
function travelOptions(S, P) {
  const T = S.turn; const g = K.G(S); const r = [];
  const here = K.nodeId(S, T.pos); const n = g.nodes[here];
  const dist = distToEnd(S, P);
  const slack = P.gas;
  if (T.steps < MAX_STEPS && !T.noMove) {
    for (const e of g.adj[here]) {
      if (e.cost > T.mp) continue;
      const m = g.nodes[e.to];
      if ((T.path.includes(m.key) || m.key === T.start) && !(m.kind === 'loc' && m.name === 'subway')) continue; // volver a un nodo ya recorrido no aporta nada, salvo entrar de nuevo en un Metro
      if (m.kind === 'land' && m.ltype === C.LAND.WATER) {
        const body = g.body[m.id];
        if (!g.ferryBodies.has(body) && !(T.jetski && (T.jetskiBody == null || T.jetskiBody === body)) && !require('./powers').mab(P, 'R2', 1)) continue;
      }
      if (dist[e.to] > T.mp - e.cost + slack) continue; // callejón sin salida
      r.push({ a: 'step', to: e.to });
    }
    if (n.kind === 'loc' && n.name === 'subway') {
      for (const m of g.nodes) if (m.kind === 'loc' && m.name === 'subway' && m.id !== here && dist[m.id] <= T.mp + P.gas + (T.subwayBonus ? 0 : 1)) r.push({ a: 'subway', to: m.id });
    }
    if (n.kind === 'loc' && n.name === 'heliport' && T.mp >= 1) {
      for (const d of X.heliDestinations(S, P, T.pos)) if (dist[d] <= T.mp - 1 + slack || (g.nodes[d].kind === 'loc' && canEndAt(S, P, g.nodes[d].key))) r.push({ a: 'heliport', to: d });
    }
  }
  if (P.gas > 0) r.push({ a: 'gas' });
  // terminar el viaje
  if (n.kind === 'loc' && T.pos !== T.start) {
    for (const ko of keyOptions(S, P, T.pos)) {
      if (!canVisit(S, P, T.pos, ko)) continue;
      r.push(ko ? { a: 'end', key: ko } : { a: 'end' });
    }
  }
  // escapar (día 3, salida abierta)
  if (S.day === 3 && n.kind === 'loc' && /^exit/.test(n.name)) {
    const id = Number(n.name.slice(4));
    if (S.patrol[id] === 1 && !S.blocked[id]) { const cost = escapeCost(S, P); r.push(P.money >= cost ? { a: 'escape' } : { a: 'escape', broke: true }); } // pág. 21: «If you do not have enough money to escape the city, you are arrested and out of the game»: se puede elegir salir sin dinero y entonces te arrestan
  }
  for (const o of X.execOptions(S, P, 'travel')) {
    // Pág. 18: «Any number of Executive Actions can be used during your turn»: no se oculta ninguna por quedarte sin dinero para la Visita (el jugador decide).
    r.push(o);
  }
  if (!r.length) r.push({ a: 'cancel' }); // sin salida posible (no debería ocurrir): se anula el movimiento
  return r;
}
function escapeCost(S, P) {
  const nPlayers = S.nHuman === 1 ? 2 : S.nHuman; // 1 jugador (solo): tabla de 2
  const row = D.EXIT_COST[Math.max(2, nPlayers)];
  return K.cost(P, row[Math.min(S.escapedCount, row.length - 1)]);
}
DEC.travel = {
  options(S, p) { return travelOptions(S, S.players[p.player]); },
  apply(S, act, p) {
    const P = S.players[p.player]; const T = S.turn; const g = K.G(S);
    switch (act.a) {
      case 'step': {
        const here = g.nodes[K.nodeId(S, T.pos)], to = g.nodes[act.to];
        const e = g.adj[here.id].find(x => x.to === act.to);
        T.mp -= e.cost; T.steps++;
        if (here.cell !== to.cell) T.left[here.cell] = true;
        if (to.kind === 'land' && to.ltype === C.LAND.WATER && T.jetski && !g.ferryBodies.has(g.body[to.id])) T.jetskiBody = g.body[to.id];
        T.pos = to.key; T.path.push(to.key); T.moved = true;
        pushFront(S, { s: 'travel', a: {} }); break;
      }
      case 'subway': {
        const here = g.nodes[K.nodeId(S, T.pos)], to = g.nodes[act.to];
        T.left[here.cell] = true; T.steps++;
        T.pos = to.key; T.path.push(to.key); T.moved = true;
        if (!T.subwayBonus) { T.subwayBonus = true; T.mp += 1; }
        pushFront(S, { s: 'travel', a: {} }); break;
      }
      case 'heliport': {
        const here = g.nodes[K.nodeId(S, T.pos)], to = g.nodes[act.to];
        T.mp -= 1; T.left[here.cell] = true; T.steps++;
        T.pos = to.key; T.path.push(to.key); T.moved = true;
        pushFront(S, { s: 'travel', a: {} }); break;
      }
      case 'gas': P.gas--; S.gasStore++; T.mp++; pushFront(S, { s: 'travel', a: {} }); break;
      case 'end': T.endKey = act.key || null; endTravel(S, P); break;
      case 'escape': doEscape(S, P); break;
      case 'cancel': T.pos = T.start; T.left = {}; log(S, `${P.name} anula su movimiento`); pushFront(S, { s: 'turnEnd', a: { pid: P.id } }); break;
      default: execAct(S, P, act, 'travel');
    }
  },
};

function endTravel(S, P) {
  const T = S.turn; const here = K.cellOfKey(T.pos);
  T.stage = 'avoid';
  // Sin reserva: todas las acciones ejecutivas están disponibles (la Banda sólo se contrata si al llegar hay dinero, pág. 15)
  T.reserve = 0;
  const list = [];
  // Reglamento (pág. 12): sólo hay dos casos que mencionan el paso: (1) entre Ubicaciones de la MISMA loseta se omite; (2) si acabas en una loseta DISTINTA de la de salida, evitas las de cada loseta dejada.
  // Un viaje que acaba en la loseta de salida (otra Ubicación de la misma loseta) es el caso (1) y no cumple el (2): se omite el paso.
  const sameTile = here === K.cellOfKey(T.start);
  for (const c of Object.keys(T.left).map(Number)) {
    if (c === here || sameTile) continue;
    for (const t of K.officersAt(S, c)) list.push({ cell: c, t });
    for (const q of S.players) if (q.bot && q.id !== P.id && !q.escaped && K.cellOfKey(q.pos) === c) list.push({ cell: c, t: q.bot === 'sandra' ? '*' : '$' });
  }
  T.av = { list };
  pushFront(S, { s: 'avoidAsk', a: {} });
}
STEP.avoidAsk = {
  run(S) {
    const T = S.turn;
    if (!T.av.list.length) { pushFront(S, { s: 'afterAvoid', a: {} }); return; }
    S.pending = { kind: 'avoid', player: T.pid };
  },
};
DEC.avoid = {
  options(S, p) {
    const P = S.players[p.player];
    const r = [{ a: 'done' }];
    for (const o of X.execOptions(S, P, 'avoid')) r.push(o);
    return r;
  },
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.a === 'done') { pushFront(S, { s: 'resolveAvoid', a: {} }); return; }
    execAct(S, P, act, 'avoid');
  },
};
STEP.resolveAvoid = {
  announce(S) {
    const T = S.turn; const l = T.av.list; if (!l.length) return null;
    const w = l.filter(e => e.t !== '$').length, costa = l.some(e => e.t === '$');
    return `No logras evitar ${w} policía(s): sufres ${w} herida(s)` + (costa ? ` y debes pagar $${K.cost(S.players[S.turn.pid], 3)}k al Teniente Costa (si no puedes, 2 heridas más).` : '.');
  },
  run(S) {
    const T = S.turn; const P = S.players[T.pid];
    let w = 0;
    for (const e of T.av.list) { if (e.t === '$') { const c3 = K.cost(P, 3); if (P.money >= c3) P.money -= c3; else w += 2; } else w++; }
    if (w) { E.takeWound(S, P, w); log(S, `${P.name} sufre ${w} herida(s)`); }
    T.av.list = [];
    pushFront(S, { s: 'afterAvoid', a: {} });
  },
};
STEP.afterAvoid = {
  run(S) {
    const T = S.turn; const P = S.players[T.pid];
    T.stage = 'visit';
    P.pos = T.pos;
    const d = K.locDesc(S, T.pos);
    if (d && d.kind !== 'subway' && d.kind !== 'heliport') pushFront(S, { s: 'visit', a: { pid: P.id } });
    else pushFront(S, { s: 'turnEnd', a: { pid: P.id } });
  },
};

// =================== Escapar ===================
function doEscape(S, P) {
  const T = S.turn; const cost = escapeCost(S, P);
  // paso de evitar normal (todos los policías de la loseta de salida también)
  T.escaping = true; T.escapeCost = cost; T.endKey = null; T.reserve = cost;
  const here = K.cellOfKey(T.pos);
  T.left[here] = true;
  T.stage = 'avoid';
  const list = [];
  for (const c of Object.keys(T.left).map(Number)) {
    for (const t of K.officersAt(S, c)) list.push({ cell: c, t });
    for (const q of S.players) if (q.bot && !q.escaped && K.cellOfKey(q.pos) === c) list.push({ cell: c, t: q.bot === 'sandra' ? '*' : '$' });
  }
  T.av = { list };
  pushFront(S, { s: 'avoidAsk', a: {} });
}
// override afterAvoid when escaping
const _after = STEP.afterAvoid.run;
STEP.afterAvoid.run = function (S) {
  const T = S.turn;
  if (T.escaping) {
    const P = S.players[T.pid];
    if (P.money < T.escapeCost) { P.arrested = true; log(S, `${P.name} no puede pagar la salida ($${T.escapeCost}k): es arrestado y queda fuera de la partida`); pushFront(S, { s: 'turnEndFinal', a: { pid: P.id } }); return; }
    P.money -= T.escapeCost;
    P.escaped = true; P.escapeRank = S.escapedCount; S.escapedCount++;
    P.lastCell = K.cellOfKey(T.pos); P.escapedPart = S.day * 10 + S.part;
    log(S, `${P.name} escapa de la ciudad (nº ${S.escapedCount})`);
    pushFront(S, { s: 'turnEndFinal', a: { pid: P.id } });
    return;
  }
  _after(S);
};

// =================== Fin de turno ===================
STEP.turnEnd = {
  run(S, a) {
    const P = S.players[a.pid]; const T = S.turn; T.stage = 'end';
    // bonificaciones de grupos completos
    const offer = bonusPending(S, P);
    if (offer) { S.pending = { kind: 'bonus', player: P.id, which: offer }; return; }
    const ex = X.execOptions(S, P, 'end');
    if (ex.length && P.human) { S.pending = { kind: 'turn_end', player: P.id }; return; }
    finishTurn(S, P);
  },
};
STEP.turnEndFinal = { run(S, a) { finishTurn(S, S.players[a.pid]); } };
function finishTurn(S, P) { S.turn = null; if (P.mission && !P.mission.revealed) pushFront(S, { s: 'missionCheck', a: { pid: P.id } }); }

function bonusPending(S, P) {
  for (let g = 0; g < 2; g++) {
    if (!P.vis.bonusBiz[g] && D.GROUPS[g].every(b => P.vis.biz[b])) return { t: 'biz', g };
  }
  if (!P.vis.bonusSh && ['sh1', 'sh2', 'sh3'].every(s => P.vis.sh[s])) return { t: 'sh' };
  return null;
}
DEC.bonus = {
  options(S, p) {
    const P = S.players[p.player]; const r = S.discSupply > 0 ? [{ a: 'disc' }] : [];
    if (E.lockedAssets(P).length) r.push({ a: 'unlock' });
    return r.length ? r : [{ a: 'skip' }]; // sin discos en la reserva ni Activos bloqueados no hay nada que elegir
  },
  apply(S, act, p) {
    const P = S.players[p.player];
    if (p.which.t === 'biz') P.vis.bonusBiz[p.which.g] = true; else P.vis.bonusSh = true;
    pushFront(S, { s: 'turnEnd', a: { pid: P.id } });
    if (act.a === 'disc') E.takeDisc(S, P);
    else if (act.a === 'unlock') {
      if (p.which.t === 'biz') { K.loseNoto(P, 1); E.requestUnlockRef(S, P.id, 1); }
      else { P.money += K.income(P); E.requestUnlockRef(S, P.id, 1); }
    }
  },
};
DEC.turn_end = {
  options(S, p) { const P = S.players[p.player]; return [{ a: 'endTurn' }, ...X.execOptions(S, P, 'end')]; },
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.a === 'endTurn') { finishTurn(S, P); return; }
    execAct(S, P, act, 'end');
  },
};

module.exports = { canVisit, keyOptions, travelOptions, escapeCost, playersAt };
require('./visit');
require('./bots');
require('./endgame');
