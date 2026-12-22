'use strict';
const E = require('./engine');
const { STEP, DEC, push, pushFront } = E;
const X = require('./exec');
const K = E.K;
const { D, C, TILES, log } = K;

function othersAt(S, P, key) { return S.players.filter(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === key); }
function planVal(P, id) { const p = D.ESCAPE_PLANS[P.plan]; if (['sh1', 'sh2', 'sh3'].includes(id)) return p.sh[Number(id[2]) - 1]; return p[id]; }
function contactsHeld(P) { return E.contactsCountable(P); }

// =================== Entrada de la visita ===================
STEP.visit = {
  announce: (S, a) => {
    const P = S.players[a.pid]; const d = K.locDesc(S, P.pos); const T = S.turn;
    const n = othersAt(S, P, P.pos).length; const L = [];
    const oth = () => (n ? `ganas +${n} de notoriedad (hay ${n} otro(s) jugador(es) aquí, Sandra/Costa incluidos)` : null);
    const mb11 = require('./powers').mab(P, 'B1', 1);
    switch (d.kind) {
      case 'business':
        if (T && T.endKey) L.push('se usa la llave elegida (queda girada)');
        if (oth()) L.push(oth());
        L.push('se coloca tu cubo en el Negocio (dinero para tu Plan de Escape o ingreso; con el 2.º cubo el Negocio se cierra)', 'después tomas un Contacto (eliges tú)');
        break;
      case 'safehouse':
        if (!mb11 && oth()) L.push(oth());
        L.push('se coloca tu cubo en la Casa Segura', 'pierdes 1 de notoriedad', 'tomas una Llave', 'después puedes elegir un Fixer');
        break;
      case 'ganghq': L.push('puedes pagar $5k para tomar las 2 bandas de la loseta'); break;
      case 'storeA': case 'storeB': case 'storeC': case 'storeD':
        if (oth()) L.push(oth());
        L.push('puedes comprar bidones, hasta 2 Equipos y una loseta de Taquilla (eliges tú)'); break;
      case 'clinic': if (oth()) L.push(oth()); L.push('puedes desbloquear un Activo gratis, curar 1 herida y tomar un Contacto'); break;
      case 'church': if (oth()) L.push(oth()); L.push('puedes dar limosna, desbloquear un Activo gratis y tomar un Contacto'); break;
      case 'hospital': L.push('puedes curarte; después ganas 1 de notoriedad'); break;
      default: if (/^exit/.test(d.kind)) { if (oth()) L.push(oth()); L.push('se toma una loseta de Salida', 'después tomas un Contacto'); }
    }
    return `${P.name} visita: ${d.id}. Se resuelve en orden: ${L.join('; ')}.`;
  },
  run(S, a) {
    const P = S.players[a.pid]; const T = S.turn; const key = P.pos; const d = K.locDesc(S, key);
    const steps = [];
    const ck = { pid: P.id, key };
    switch (d.kind) {
      case 'business':
        if (T.endKey) steps.push({ s: 'useKey', a: { pid: P.id, k: T.endKey } });
        steps.push({ s: 'gainOthers', a: ck }, { s: 'bizCube', a: { pid: P.id, id: d.id } }, { s: 'takeContact', a: { pid: P.id } });
        break;
      case 'safehouse':
        if (!require('./powers').mab(P, 'B1', 1)) steps.push({ s: 'gainOthers', a: ck });
        steps.push({ s: 'shCube', a: { pid: P.id, id: d.id } }, { s: 'loseNoto', a: { pid: P.id } },
          { s: 'takeKey', a: { pid: P.id, id: d.id } }, { s: 'offerFixer', a: { pid: P.id } });
        break;
      case 'ganghq': steps.push({ s: 'hireGang', a: { pid: P.id, key } }); break;
      case 'storeA': case 'storeB': case 'storeC': case 'storeD':
        steps.push({ s: 'gainOthers', a: ck }, { s: 'offerGas', a: { pid: P.id } }, { s: 'offerEquip', a: { pid: P.id, n: 2, bought: [] } }, { s: 'offerLocker', a: { pid: P.id } });
        break;
      case 'clinic':
        steps.push({ s: 'gainOthers', a: ck }, { s: 'offerUnlockFree', a: { pid: P.id } }, { s: 'offerHeal1', a: { pid: P.id } }, { s: 'takeContact', a: { pid: P.id } });
        break;
      case 'church':
        steps.push({ s: 'gainOthers', a: ck }, { s: 'offerChurch', a: { pid: P.id } }, { s: 'offerUnlockFree', a: { pid: P.id } }, { s: 'takeContact', a: { pid: P.id } });
        break;
      case 'hospital': steps.push({ s: 'offerHospital', a: { pid: P.id } }, { s: 'gainNotoSimple', a: { pid: P.id } }); break;
      default:
        if (/^exit/.test(d.kind)) steps.push({ s: 'gainOthers', a: ck }, { s: 'exitVisit', a: { pid: P.id, id: Number(d.kind.slice(4)) } }, { s: 'takeContact', a: { pid: P.id } });
    }
    steps.push({ s: 'turnEnd', a: { pid: P.id } });
    pushFront(S, ...steps);
  },
};
STEP.useKey = {
  run(S, a) {
    const P = S.players[a.pid]; const k = a.k;
    if (k.k === 'key') P.keys[k.i].used = true;
    else if (k.k === 'master') P.unlocked[k.i].used = true;
    else if (k.k === 'ruby') K.gainNoto(P, 2);
  },
};
STEP.gainOthers = { run(S, a) { const P = S.players[a.pid]; const n = othersAt(S, P, a.key).length; if (n) { K.gainNoto(P, n); log(S, `${P.name} gana ${n} notoriedad por otros jugadores en la ubicación`); } } };
STEP.gainNotoSimple = { announce: () => 'Hospital: ganas 1 de notoriedad (la ley obliga a los médicos a informar de las heridas de bala).', run(S, a) { K.gainNoto(S.players[a.pid], 1); } };
STEP.loseNoto = { run(S, a) { const P = S.players[a.pid]; if (P.power === 'mrv') { S.pending = { kind: 'mrv', player: P.id }; return; } K.loseNoto(P, 1); } };

// =================== Negocios y casas seguras ===================
STEP.bizCube = {
  run(S, a) {
    const P = S.players[a.pid]; const v = planVal(P, a.id);
    P.cubes--; P.vis.biz[a.id] = v; S.bizCubes[a.id].push(P.id);
    if (v === 'I') { P.money += K.income(P); log(S, `${P.name} recibe ingresos en ${a.id}`); }
    if (S.bizCubes[a.id].length >= S.closeAt) { S.bizClosed[a.id] = true; log(S, `${a.id} cerrado`); }
  },
};
STEP.shCube = {
  run(S, a) {
    const P = S.players[a.pid]; const v = planVal(P, a.id);
    P.cubes--; P.vis.sh[a.id] = v; S.shCubes[a.id].push(P.id);
    if (v === 'I') { P.money += K.income(P); }
  },
};
STEP.takeKey = {
  run(S, a) {
    const P = S.players[a.pid]; const ks = S.shKeys[a.id];
    if (!ks.length) return;
    const colors = [...new Set(ks)];
    if (colors.length === 1) { giveKey(S, P, a.id, colors[0]); return; }
    S.pending = { kind: 'take_key', player: P.id, id: a.id };
  },
};
function giveKey(S, P, shId, color) {
  const ks = S.shKeys[shId]; ks.splice(ks.indexOf(color), 1);
  P.keys[Number(shId[2]) - 1] = { color, used: false };
}
DEC.take_key = {
  options: (S, p) => [...new Set(S.shKeys[p.id])].map(c => ({ a: 'key', color: c })),
  apply(S, act, p) { giveKey(S, S.players[p.player], p.id, act.color); },
};
STEP.offerFixer = {
  run(S, a) { const P = S.players[a.pid]; if (!fixerOpts(S, P).length) return; S.pending = { kind: 'buy_fixer', player: P.id }; },
};
function fixerOpts(S, P) {
  const r = []; if (!placeOpts(P, { t: 'fixer' }).length) return r; // sin Espacio de Objeto disponible no se puede colocar la loseta (pág. 15): no se compra
  for (const id of S.fixers) { const f = D.FIXERS.find(x => x.id === id); if (P.money >= K.cost(P, f.cost)) r.push({ a: 'fixer', id }); }
  return r;
}
DEC.buy_fixer = {
  options: (S, p) => [...fixerOpts(S, S.players[p.player]), { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'skip') return;
    const P = S.players[p.player]; const f = D.FIXERS.find(x => x.id === act.id);
    P.money -= K.cost(P, f.cost); S.fixers.splice(S.fixers.indexOf(act.id), 1);
    requestPlaceItem(S, P, { t: 'fixer', id: act.id, used: false });
  },
};

// =================== Colocar objeto en espacio de objetos ===================
function requestPlaceItem(S, P, item) {
  const opts = placeOpts(P, item);
  if (!opts.length) { log(S, `${P.name} no puede colocar la loseta y la descarta`); return; }
  if (opts.length === 1 && opts[0].repl === false) { P.items[opts[0].i] = item; return; }
  pushFront(S, { s: 'askPlace', a: { pid: P.id, item } });
}
function placeOpts(P, item) {
  const r = []; let emptyDone = false;
  const shadow = P.power === 'shadow';
  const stackable = (x) => x && (x.t === 'locker' || x.t === 'exit');
  P.items.forEach((s, i) => {
    if (!s) { if (!emptyDone) { r.push({ a: 'slot', i, repl: false }); emptyDone = true; } }
    else if (shadow) { if (item && stackable(item) && stackable(s) && !s.with) r.push({ a: 'slot', i, repl: false, stack: true }); }
    else if (s.t !== 'asset') r.push({ a: 'slot', i, repl: true });
  });
  return r;
}
STEP.askPlace = { run(S, a) { S.pending = { kind: 'place_item', player: a.pid, item: a.item }; } };
DEC.place_item = {
  options: (S, p) => placeOpts(S.players[p.player], p.item),
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.stack) { P.items[act.i].with = p.item; return; }
    if (act.repl) { K.gainNoto(P, 1); }
    P.items[act.i] = p.item;
  },
};
E.requestPlaceItem = requestPlaceItem;

// =================== Contactos ===================
function leftmostEmptyContact(P) { for (let i = 0; i < 5; i++) if (!P.contacts[i]) return i; return -1; }
// Pág. 13: el Contacto va «on the leftmost empty Contact card space (contains no other Contact card or an Asset tile)» y pág. 13 (Esposas): «You may rearrange the position of your Asset tiles on your Contact spaces at any time».
// Espacios libres = sin Contacto ni Esposa; con a Activos, reordenándolos el «más a la izquierda vacío» puede ser cualquiera de los a+1 primeros espacios libres (si hay algún vacío).
function slotChoices(P) {
  const free = []; for (let j = 0; j < 5 - P.cuffs; j++) if (!(P.contacts[j] && P.contacts[j].t === 'contact')) free.push(j);
  const a = P.contacts.slice(0, 5 - P.cuffs).filter(x => x && x.t === 'asset').length;
  if (free.length <= a) return []; return free.slice(0, a + 1);
}
STEP.takeContact = { run(S, a) { if (!S.contactDisplay.length) return; S.pending = { kind: 'contact_pick', player: a.pid }; } };
DEC.contact_pick = {
  options(S, p) {
    const P = S.players[p.player]; const r = [];
    const slots = slotChoices(P);
    for (const c of S.contactDisplay) {
      r.push({ a: 'box', uid: c.uid });
      for (const i of slots) r.push({ a: 'slot', uid: c.uid, i });
      P.contacts.forEach((s, i) => { if (s && s.t === 'contact') r.push({ a: 'replace', uid: c.uid, i }); });
    }
    return r;
  },
  apply(S, act, p) {
    const P = S.players[p.player];
    const idx = S.contactDisplay.findIndex(c => c.uid === act.uid);
    const card = S.contactDisplay.splice(idx, 1)[0];
    if (act.a === 'slot') { // los Activos se reordenan para que el espacio elegido quede libre; los demás se agrupan a la derecha
      const lim = 5 - P.cuffs; const assets = P.contacts.slice(0, lim).filter(x => x && x.t === 'asset'); for (let j = 0; j < lim; j++) if (P.contacts[j] && P.contacts[j].t === 'asset') P.contacts[j] = null;
      P.contacts[act.i] = Object.assign({ t: 'contact', used: false }, card);
      const fr = []; for (let j = 0; j < lim; j++) if (!P.contacts[j]) fr.push(j); assets.forEach((a, k) => { P.contacts[fr[fr.length - assets.length + k]] = a; }); }
    else if (act.a === 'replace') { P.contacts[act.i] = Object.assign({ t: 'contact', used: false }, card); K.gainNoto(P, 1); }
    // (box): devuelta a la caja
    log(S, `${P.name} elige el contacto ${card.id} (${act.a})`);
    if (S.contactDeck.length) S.contactDisplay.unshift(S.contactDeck.shift());
  },
};

// =================== Banda ===================
STEP.hireGang = {
  announce: (S, a) => `${S.players[a.pid].name} paga $5k, toma las 2 bandas de la loseta y coloca un marcador de control de banda.`,
  run(S, a) {
    const P = S.players[a.pid];
    if (P.money < require('./powers').gangCost(P)) return; // el dinero gastado en pasos previos (p. ej. pago a Costa) impide contratar
    P.money -= require('./powers').gangCost(P); P.gangs += 2; S.gangAt[a.key] = 0; S.gangCtl[a.key] = P.id; P.gangMarkers--;
  },
};

// =================== Tienda ===================
STEP.offerGas = { run(S, a) { const P = S.players[a.pid]; if (P.gas < 2 && S.gasStore > 0) S.pending = { kind: 'opt', player: P.id, what: 'gas' }; } };
STEP.offerEquip = {
  run(S, a) {
    const P = S.players[a.pid]; if (a.n <= 0) return;
    const opts = equipOpts(S, P, a.bought);
    if (!opts.length) return;
    S.pending = { kind: 'buy_equip', player: P.id, n: a.n, bought: a.bought };
  },
};
function equipOpts(S, P, bought) {
  const r = []; if (!placeOpts(P, { t: 'equip' }).length) return r; // sin Espacio de Objeto disponible no se puede colocar la loseta (pág. 15): no se compra
  for (const id of Object.keys(D.EQUIP)) if (S.equip[id] > 0 && !bought.includes(id) && P.money >= K.cost(P, D.EQUIP[id].cost)) r.push({ a: 'buy', id });
  return r;
}
DEC.buy_equip = {
  options: (S, p) => [...equipOpts(S, S.players[p.player], p.bought), { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'skip') return;
    const P = S.players[p.player];
    P.money -= K.cost(P, D.EQUIP[act.id].cost); S.equip[act.id]--;
    pushFront(S, { s: 'offerEquip', a: { pid: P.id, n: p.n - 1, bought: [...p.bought, act.id] } });
    requestPlaceItem(S, P, { t: 'equip', id: act.id, used: false });
  },
};
function lockerOpts(S, P) {
  const r = []; const total = P.level + contactsHeld(P);
  for (const color of D.KEY_COLORS) {
    const L = D.LOCKERS[color]; if (total < L.min) continue;
    const n = contactsHeld(P) + L.draw; if (n < 1 || !S.lockers[color].length) continue;
    P.keys.forEach((k, i) => { if (k && !k.used && k.color === color) r.push({ a: 'open', color, key: { k: 'key', i } }); });
    P.unlocked.forEach((u, i) => { if (u.id === 'masterkey' && !u.used) r.push({ a: 'open', color, key: { k: 'master', i } }); });
    if (P.power === 'vinnie') r.push({ a: 'open', color, key: { k: 'vinnie' } });
  }
  return r;
}
STEP.offerLocker = { run(S, a) { const P = S.players[a.pid]; if (lockerOpts(S, P).length) S.pending = { kind: 'open_locker', player: P.id }; } };
DEC.open_locker = {
  options: (S, p) => [...lockerOpts(S, S.players[p.player]), { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'skip') return;
    const P = S.players[p.player];
    if (act.key.k === 'key') P.keys[act.key.i].used = true; else if (act.key.k === 'master') P.unlocked[act.key.i].used = true;
    require('./powers').drawWithClaws(S, P, 'locker', act.color, contactsHeld(P) + D.LOCKERS[act.color].draw);
  },
};
STEP.lockerChoose = {
  announce: (S, a) => new Set(a.drawn).size === 1 ? `Taquilla ${a.color}: las losetas robadas son idénticas (valor ${a.drawn[0]}); no hay nada que elegir, se toma esa y las demás vuelven a la pila barajadas.` : null,
  run(S, a) {
    const vals = [...new Set(a.drawn)];
    if (vals.length === 1) { finishLocker(S, a, vals[0]); return; }
    S.pending = { kind: 'locker_choose', player: a.pid, color: a.color, drawn: a.drawn };
  },
};
function finishLocker(S, a, val) {
  const P = S.players[a.pid != null ? a.pid : a.player]; const rest = a.drawn.slice(); rest.splice(rest.indexOf(val), 1);
  S.lockers[a.color].push(...rest); K.shuffle(S, S.lockers[a.color]);
  if (P.power === 'vinnie') K.gainNoto(P, 1);
  requestPlaceItem(S, P, { t: 'locker', color: a.color, val });
}
DEC.locker_choose = { options: (S, p) => [...new Set(p.drawn)].map(v => ({ a: 'pick', val: v })), apply(S, act, p) { finishLocker(S, p, act.val); } };

// =================== Clínica / Iglesia / Hospital ===================
STEP.offerUnlockFree = { run(S, a) { const P = S.players[a.pid]; if (E.lockedAssets(P).length) S.pending = { kind: 'opt', player: P.id, what: 'unlock' }; } };
STEP.offerHeal1 = { run(S, a) { const P = S.players[a.pid]; if (X.canHeal(P)) S.pending = { kind: 'opt', player: P.id, what: 'heal1' }; } };
STEP.offerChurch = { run(S, a) { const P = S.players[a.pid]; if (P.money >= K.cost(P, 1)) S.pending = { kind: 'opt', player: P.id, what: 'church' }; } };
STEP.offerHospital = { run(S, a) { const P = S.players[a.pid]; if (X.canHeal(P) && P.money >= K.cost(P, 1)) S.pending = { kind: 'hospital', player: P.id }; } };
DEC.hospital = {
  options(S, p) {
    const P = S.players[p.player]; const r = [{ a: 'skip' }];
    [[1, 1], [2, 3], [3, 6]].forEach(([n, c]) => { if (P.wounds.red >= n && P.money >= K.cost(P, c)) r.push({ a: 'heal', n }); });
    return r;
  },
  apply(S, act, p) {
    if (act.a === 'skip') return; const P = S.players[p.player]; const c = K.cost(P, { 1: 1, 2: 3, 3: 6 }[act.n]);
    P.money -= c; for (let i = 0; i < act.n; i++) X.HEAL(P);
  },
};
DEC.opt = {
  options: () => [{ a: 'yes' }, { a: 'no' }],
  apply(S, act, p) {
    if (act.a !== 'yes') return; const P = S.players[p.player];
    switch (p.what) {
      case 'gas': P.gas++; S.gasStore--; break;
      case 'unlock': E.requestUnlockRef(S, P.id, 1); break;
      case 'heal1': X.HEAL(P); break;
      case 'church': P.money -= K.cost(P, 1); K.loseNoto(P, 1); break;
      case 'exitIncome': P.money += K.income(P); break;
      case 'swap': { const i = S.order.indexOf(P.id); if (i > 0) { [S.order[i - 1], S.order[i]] = [S.order[i], S.order[i - 1]]; log(S, `${P.name} intercambia su posición en el orden de turno`); } break; }
    }
  },
};

// =================== Salidas ===================
STEP.exitVisit = {
  run(S, a) {
    const P = S.players[a.pid]; const closed = S.patrol[a.id] >= 2;
    if (!closed) { S.pending = { kind: 'opt', player: P.id, what: 'exitIncome' }; return; }
    S.pending = { kind: 'exit_closed', player: P.id, id: a.id };
  },
};
DEC.exit_closed = {
  options(S, p) {
    const P = S.players[p.player]; const r = [{ a: 'income' }];
    if (contactsHeld(P) > 0 && S.exitStack[p.id] && S.exitStack[p.id].length) r.push({ a: 'tile' });
    return r;
  },
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.a === 'income') { P.money += K.income(P); return; }
    require('./powers').drawWithClaws(S, P, 'exit', p.id, contactsHeld(P));
  },
};
STEP.exitChoose = {
  announce: (S, a) => new Set(a.drawn).size === 1 ? `Salida ${a.id}: las losetas robadas son idénticas (valor ${a.drawn[0]}); no hay nada que elegir, se toma esa y las demás vuelven a la pila barajadas.` : null,
  run(S, a) {
    const vals = [...new Set(a.drawn)];
    if (vals.length === 1) { finishExit(S, a, vals[0]); return; }
    S.pending = { kind: 'exit_choose', player: a.pid, id: a.id, drawn: a.drawn };
  },
};
function finishExit(S, a, val) {
  const P = S.players[a.pid != null ? a.pid : a.player]; const rest = a.drawn.slice(); rest.splice(rest.indexOf(val), 1);
  S.exitStack[a.id].push(...rest); K.shuffle(S, S.exitStack[a.id]);
  requestPlaceItem(S, P, { t: 'exit', val });
}
DEC.exit_choose = { options: (S, p) => [...new Set(p.drawn)].map(v => ({ a: 'pick', val: v })), apply(S, act, p) { finishExit(S, p, act.val); } };

module.exports = { othersAt, planVal, placeOpts };
