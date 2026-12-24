'use strict';
// Acciones ejecutivas (contactos, equipo, fixers, primeros auxilios, banda, activos desbloqueados)
const E = require('./engine');
const K = E.K;
const { D, C, TILES, log } = K;

const HEAL = (P) => { if (P.wounds.red > 0) { P.wounds.red--; P.wounds.green++; return true; } return false; };
function canHeal(P) { return P.wounds.red > 0; }

const hasHelipad = (S, P, cell) => (P.power === 'bones') || require('./powers').mab(P, 'R1', 1) || K.HELIPAD.includes(Number(S.city[cell].tile));
const kindOf = (c) => c.id.replace(/[CFS]$/, '');

// --------- listas de policías ---------
function allOfficers(S) {
  const r = [];
  for (const [c, offs] of Object.entries(S.officers)) { if (!S.city[c]) continue; for (const t of offs) r.push({ cell: Number(c), t }); }
  return r;
}
function moveDestinations(S, t, src) {
  const r = [];
  for (const c of Object.keys(S.city).map(Number)) {
    if (c === src) continue;
    if (S.city[c].tile === K.START.hospital) continue;
    if ((S.officers[c] || []).includes(t)) continue;
    r.push(c);
  }
  return r;
}
function moveOfficerOpts(S, type, mk) {
  const res = [];
  for (const o of allOfficers(S)) {
    if (type && o.t !== type) continue;
    for (const d of moveDestinations(S, o.t, o.cell)) res.push(mk({ from: o.cell, t: o.t, to: d }));
  }
  return res;
}
function doMoveOfficer(S, x) {
  const arr = S.officers[x.from]; arr.splice(arr.indexOf(x.t), 1);
  (S.officers[x.to] = S.officers[x.to] || []).push(x.t);
  log(S, `Policía ${x.t} movido de ${x.from} a ${x.to}`);
}
function removeOfficerOpts(S, type, mk) { const r = []; for (const o of allOfficers(S)) if (o.t === type) r.push(mk({ cell: o.cell, t: o.t })); return r; }

// --------- avoid helpers (stage avoid) ---------
// S.turn.av = {list:[{cell,t,id}]}
function avoidTargetsSingle(S, types, mk) {
  const av = S.turn.av; const r = [], seen = new Set();
  for (const e of av.list) {
    if (!(types === 'any' || e.t === '*' || types.includes(e.t))) continue;
    const k = e.cell + ':' + e.t; if (seen.has(k)) continue; seen.add(k);
    r.push(mk({ cell: e.cell, t: e.t }));
  }
  return r;
}
function avoidTargetsTile(S, types, mk) {
  const av = S.turn.av; const r = [], seen = new Set();
  for (const e of av.list) {
    // pág. 23: «Although Costa is a Police Officer…»: «TODOS los policías de una loseta» lo incluye; un tipo concreto (Federal/Condado/SWAT) no, porque Costa no tiene tipo
    if (types && types !== 'any' && !(e.t === '*' || types.includes(e.t))) continue;
    if (seen.has(e.cell)) continue; seen.add(e.cell); r.push(mk({ cell: e.cell }));
  }
  return r;
}
function avoidSingleApply(S, t) {
  const av = S.turn.av; const i = av.list.findIndex(e => e.cell === t.cell && e.t === t.t);
  if (i >= 0) av.list.splice(i, 1);
}
function avoidTileApply(S, t, types) {
  const av = S.turn.av;
  av.list = av.list.filter(e => !(e.cell === t.cell && (!types || types === 'any' || (e.t !== '$' && (e.t === '*' || types.includes(e.t))))));
}

// --------- movimiento especial (heli) ---------
function heliDestinations(S, P, fromKey, mpAfter) {
  const g = K.G(S); const from = K.cellOfKey(fromKey); const res = [];
  for (const n of g.nodes) {
    if (n.cell === from) continue;
    const d = C.bfsCityDist(S, from, n.cell);
    if (d >= 1 && d <= 2) res.push(n.id);
  }
  return mpAfter == null || !module.exports.viab ? res : res.filter(id => module.exports.viab(S, P, id, mpAfter));
}

// =================== Opciones ejecutivas ===================
/** stage: 'main'|'travel'|'avoid'|'visit'|'end' */
function execOptions(S, P, stage) {
  const res = [];
  const T = S.turn;
  const inTravel = stage === 'travel', inAvoid = stage === 'avoid';
  const spare = P.money - ((T && T.reserve) || 0); // dinero disponible tras reservar lo necesario para la visita/escape previstas
  // ---- Contactos ----
  P.contacts.forEach((c, i) => {
    if (!c || c.t !== 'contact' || c.used) return;
    const PWm = require('./powers'); const cc = K.cost(P, c.cost);
    const freeOk = PWm.mabFree(P, 'K1', 1), keepOk = PWm.mab(P, 'K1', 2) && spare >= K.cost(P, c.cost + 2);
    if (spare < cc && !freeOk) return;
    const k = kindOf(c);
    const okStep = c.step === 'B' ? (inTravel || inAvoid) : c.step === 'T' ? inTravel : inAvoid;
    if (!okStep) return;
    for (const o of contactEffectOpts(S, P, c, stage)) {
      if (spare >= cc) res.push(Object.assign({ a: 'contact', slot: i }, o));
      if (freeOk && cc > 0) res.push(Object.assign({ a: 'contact', slot: i, free: true }, o));
      if (keepOk) res.push(Object.assign({ a: 'contact', slot: i, keep: true }, o));
    }
  });
  // ---- Equipo (aviso: avoid) ----
  if (inAvoid) {
    P.items.forEach((it, i) => {
      if (!it || it.t !== 'equip' || it.used) return;
      for (const o of avoidTargetsSingle(S, D.EQUIP[it.id].avoid, x => x)) res.push(Object.assign({ a: 'equip', slot: i }, o));
    });
  }
  if (stage === 'main' && require('./powers').mabFree(P, 'K2', 2) && S.contactDisplay.length && P.contacts.slice(0, 5).some(c => !c)) res.push({ a: 'mabcontact' });
  // ---- Misión R2.2: Helipuerto como helicóptero (1 vez al día) ----
  if (inTravel && require('./powers').mabFree(P, 'R2', 2) && S.turn.mp >= 1 && !S.turn.noMove && hasHelipad(S, P, K.cellOfKey(S.turn.pos))) for (const d of heliDestinations(S, P, S.turn.pos, S.turn.mp - 1)) res.push({ a: 'mab2heli', to: d });
  // ---- Poderes/misiones: evitar policías ----
  if (inAvoid) {
    const PW = require('./powers');
    const real = (types) => avoidTargetsSingle(S, 'any', x => x).filter(o => o.t !== '$' && (types === 'any' || o.t === '*' || o.t === types));
    if (P.power === 'scar' && P.gas > 0 && spare >= K.cost(P, 2)) for (const o of real('any')) res.push(Object.assign({ a: 'scar' }, o));
    const m = P.mission;
    if (m && m.revealed && m.ab === 3 && !m.used) for (const o of real(PW.MAB_TYPE[m.card][3])) res.push(Object.assign({ a: 'mab3' }, o));
    if (m && m.revealed && m.card === 'B2' && m.ab === 1) P.unlocked.forEach((u, i) => { if (D.ASSET_ITEM_SLOTS.includes(u.id) && !u.shUsed) for (const o of real('any')) res.push(Object.assign({ a: 'shield', idx: i }, o)); });
  }
  // ---- Fixers (sin símbolo: libres) ----
  P.items.forEach((it, i) => {
    if (!it || it.t !== 'fixer' || it.used) return;
    if (P.power === 'ladyt') { /* se refrescan, no cambia el uso */ }
    for (const o of fixerOpts(S, P, it, stage)) res.push(Object.assign({ a: 'fixer', slot: i }, o));
  });
  // ---- Primeros auxilios ----
  if (!P.firstAid) res.push({ a: 'firstaid' });
  // ---- Banda ----
  if (P.gangs > 0) {
    for (const key of Object.keys(S.gangCtl)) {
      if (S.gangCtl[key] !== P.id) continue;
      for (const o of gangAbilityOpts(S, P, stage)) res.push(Object.assign({ a: 'gang', at: key }, o));
    }
  }
  // ---- Activos desbloqueados ----
  P.unlocked.forEach((u, idx) => {
    if (u.used) return;
    const price = E.assetPrice(P, idx);
    if (spare < price) return;
    for (const o of assetOpts(S, P, u, stage)) res.push(Object.assign({ a: 'asset', idx }, o));
  });
  // ---- Disco extra: solo en parte nocturna/alba (gestionado fuera) ----
  return res;
}

function gangAbilityOpts(S, P, stage) {
  const r = [];
  r.push({ ab: 'noto' }); // (pág. 19: «use any one of their 3 abilities»; el reglamento no exige que tenga efecto: si ya no quedan cubos que mover, se gasta el miembro sin efecto)
  // perder 1 notoriedad (cualquier momento); sin cubos que mover («you cannot lose any more Notoriety this turn») la habilidad no se ofrece, igual que el Informante
  if (stage === 'travel' && S.turn.mp >= 1 && hasHelipad(S, P, K.cellOfKey(S.turn.pos)) && !S.turn.noMove) { // pág. 19: «spend 1 MP to move to any Location or Land space…»
    for (const d of heliDestinations(S, P, S.turn.pos, S.turn.mp - 1)) r.push({ ab: 'heli', to: d });
  }
  if (stage === 'avoid') for (const o of avoidTargetsTile(S, 'any', x => x)) r.push({ ab: 'avoid', cell: o.cell });
  return r;
}

function contactEffectOpts(S, P, c, stage) {
  const k = kindOf(c);
  const T = S.turn;
  const r = [];
  switch (k) {
    case 'informer': r.push({}); break; // perder 1 notoriedad
    case 'medevac': if (stage === 'travel' && !T.noMove && T.pos !== S.hospitalKey && T.start !== S.hospitalKey) r.push({}); break;
    case 'jetski': if (stage === 'travel' && !T.jetski) r.push({}); break;
    case 'chopper': case 'chopper2':
      if (stage === 'travel' && !T.noMove && hasHelipad(S, P, K.cellOfKey(T.pos))) for (const d of heliDestinations(S, P, T.pos, T.mp)) r.push({ to: d });
      break;
    case 'fixer': case 'fixer3': if (S.discSupply > 0) r.push({}); break;
    case 'generalstore': r.push({}); break;
    case 'spy1': if (S.contactDisplay.length) r.push({}); break;
    case 'spy2': r.push({}); break;
    case 'spy3': if (E.lockedAssets(P).length) r.push({}); break;
    case 'sewer': case 'sewer1': if (stage === 'travel' && !T.noMove) for (const o of sewerOpts(S, P)) r.push(o); break;
    case 'gang': case 'gang2': if (P.cb) for (const o of gangAbilityOpts(S, P, stage)) r.push(o); break;
    case 'bribe': case 'rally': for (const o of moveOfficerOpts(S, c.move, x => x)) r.push(o); break;
    case 'snitch': for (const o of removeOfficerOpts(S, c.rm, x => x)) r.push(o); break;
    case 'medic': r.push({}); break;
    case 'stunt': for (const o of avoidTargetsSingle(S, 'any', x => x)) r.push(o); break;
    case 'fighter': case 'boxer': case 'ninja': for (const o of avoidTargetsTile(S, c.avoid, x => x)) r.push(o); break;
    case 'fastcar': for (const o of avoidTargetsTile(S, 'any', x => x)) r.push(o); break;
  }
  return r;
}

function fixerOpts(S, P, it, stage) {
  const T = S.turn; const r = [];
  switch (it.id) {
    case 'firstaid': r.push({}); break;
    case 'telephone': if (S.contactDisplay.length) r.push({}); break;
    case 'disguise': r.push({}); break;
    case 'helicopter':
      if (stage === 'travel' && T.mp >= 1 && !T.noMove && hasHelipad(S, P, K.cellOfKey(T.pos))) for (const d of heliDestinations(S, P, T.pos, T.mp - 1)) r.push({ to: d });
      break;
    case 'idcard': if (S.discSupply > 0) r.push({}); break;
    case 'energydrink': r.push({}); break;
    case 'gascan': if (stage === 'travel') r.push({}); break;
    case 'motorcycle': for (const o of gangAbilityOpts(S, P, stage)) r.push(o); break;
    case 'safe': r.push({}); break;
  }
  return r;
}

function assetOpts(S, P, u, stage) {
  const r = [];
  switch (u.id) {
    case 'extra': if (S.discSupply > 0) r.push({}); break;
    case 'moveF': for (const o of moveOfficerOpts(S, 'F', x => x)) r.push(o); break;
    case 'moveC': for (const o of moveOfficerOpts(S, 'C', x => x)) r.push(o); break;
    case 'moveS': for (const o of moveOfficerOpts(S, 'S', x => x)) r.push(o); break;
    case 'avoid': if (stage === 'avoid') for (const o of avoidTargetsTile(S, 'any', x => x)) r.push(o); break;
    case 'masterkey': break; // se usa al visitar negocios cerrados/taquillas
    case 'heal': r.push({}); break;
  }
  return r;
}

// Sewer: a una loseta a 2 de distancia en línea recta; el jugador debe estar en terreno (no en ubicación)
function sewerOpts(S, P) {
  const T = S.turn; const g = K.G(S);
  const n = g.nodes[K.nodeId(S, T.pos)];
  if (n.kind !== 'land') return [];
  const res = [];
  const c = C.CELLS[n.cell];
  for (let k = 0; k < 6; k++) {
    const mid = c.nb[k]; if (mid < 0 || !S.city[mid]) continue;
    const far = C.CELLS[mid].nb[k]; if (far < 0 || !S.city[far]) continue;
    for (const m of g.nodes) {
      if (m.cell !== far || m.kind !== 'land') continue;
      if (m.ltype === C.LAND.WATER && !C.passable(g, m.id, T.jetskiBody)) continue;
      if (m.ltype !== n.ltype && T.mp < 1) continue;
      const mpAfter = T.mp - (m.ltype !== n.ltype ? 1 : 0);
      if (module.exports.viab && !module.exports.viab(S, P, m.id, mpAfter)) continue;
      res.push({ to: m.id });
    }
  }
  return res;
}

// =================== Aplicar ===================
function pay(P, n) { P.money -= n; }
function applyExec(S, P, act) {
  const T = S.turn;
  const g = K.G(S);
  switch (act.a) {
    case 'contact': {
      const c = P.contacts[act.slot]; const k = kindOf(c);
      if (act.free) P.mission.used = true; else pay(P, K.cost(P, c.cost + (act.keep ? 2 : 0))); if (c.star) K.gainNoto(P, 1);
      log(S, `${P.name} usa el contacto ${c.id}`);
      applyContactEffect(S, P, c, k, act);
      if (!act.keep) c.used = true; // se gira DESPUÉS de resolver el efecto (también Spy 2)
      return;
    }
    case 'mabcontact': P.mission.used = true; E.pushFront(S, { s: 'takeContact', a: { pid: P.id } }); log(S, `${P.name} toma un contacto (habilidad de misión)`); return;
    case 'mab2heli': P.mission.used = true; S.turn.mp -= 1; heliJump(S, P, act.to); log(S, `${P.name} usa un Helipuerto como helicóptero`); return;
    case 'scar': P.money -= K.cost(P, 2); P.gas--; S.gasStore++; avoidSingleApply(S, act); log(S, `${P.name} (Scar) paga $2k y descarta un bidón para evitar un policía`); return;
    case 'mab3': P.mission.used = true; avoidSingleApply(S, act); log(S, `${P.name} usa su habilidad de misión para evitar un policía`); return;
    case 'shield': P.unlocked[act.idx].shUsed = true; avoidSingleApply(S, act); log(S, `${P.name} evita un policía con un activo con escudo`); return;
    case 'equip': { const it = P.items[act.slot]; it.used = true; avoidSingleApply(S, act); log(S, `${P.name} usa ${it.id}`); return; }
    case 'fixer': {
      const it = P.items[act.slot]; pay(P, 0); it.used = true; log(S, `${P.name} usa el fixer ${it.id}`);
      applyFixer(S, P, it, act); return;
    }
    case 'firstaid': P.firstAid = true; HEAL(P); log(S, `${P.name} usa primeros auxilios`); return;
    case 'gang': {
      P.gangs--; S.gangAt[act.at] = (S.gangAt[act.at] || 0) + 1;
      if (S.gangAt[act.at] >= 2) { delete S.gangCtl[act.at]; P.gangMarkers++; }
      applyGangAbility(S, P, act); return;
    }
    case 'asset': {
      const u = P.unlocked[act.idx]; pay(P, E.assetPrice(P, act.idx)); u.used = true; log(S, `${P.name} usa el activo ${u.id}`);
      switch (u.id) {
        case 'extra': E.takeDisc(S, P); P.extraDay = (P.extraDay || 0) + 1; break;
        case 'moveF': case 'moveC': case 'moveS': doMoveOfficer(S, act); break;
        case 'avoid': avoidTileApply(S, act, 'any'); break;
        case 'heal': HEAL(P); break;
      }
      return;
    }
  }
}
function applyGangAbility(S, P, act) {
  switch (act.ab) {
    case 'noto': K.loseNoto(P, 1); break;
    case 'heli': { S.turn.mp -= 1; heliJump(S, P, act.to); break; }
    case 'avoid': avoidTileApply(S, act, 'any'); break;
  }
}
function heliJump(S, P, to) {
  const T = S.turn; const g = K.G(S);
  const from = K.nodeOf(S, T.pos); const dest = g.nodes[to];
  T.left[from.cell] = true;
  T.pos = dest.key;
  T.path.push(dest.key);
}
function applyContactEffect(S, P, c, k, act) {
  const T = S.turn;
  switch (k) {
    case 'informer': K.loseNoto(P, 1); break;
    case 'medevac': T.left[K.cellOfKey(T.pos)] = true; T.pos = S.hospitalKey; T.noMove = true; T.path.push(T.pos); break;
    case 'jetski': T.jetski = true; break;
    case 'chopper': case 'chopper2': heliJump(S, P, act.to); break;
    case 'fixer': case 'fixer3': E.takeDisc(S, P); break;
    case 'generalstore': P.money += K.income(P); break;
    case 'spy1': S.pending = null; E.pushFront(S, { s: 'takeContact', a: { pid: P.id } }); break;
    case 'spy2': flipBack(P); if (P.power === 'ladyt') E.pushFront(S, { s: 'refreshFixers', a: { pid: P.id } }); break;
    case 'spy3': E.pushFront(S, { s: 'unlockN', a: { pid: P.id, n: 1 } }); break;
    case 'sewer': case 'sewer1': {
      const from = K.nodeOf(S, T.pos); const to = g_(S).nodes[act.to];
      if (to.ltype !== from.ltype) T.mp -= 1; // si sales por otro tipo de terreno: 1 PM
      T.left[from.cell] = true; T.pos = to.key; T.path.push(to.key); break;
    }
    case 'gang': case 'gang2': applyGangAbility(S, P, act); break;
    case 'bribe': case 'rally': doMoveOfficer(S, act); break;
    case 'snitch': { const arr = S.officers[act.cell]; arr.splice(arr.indexOf(act.t), 1); log(S, `Policía ${act.t} retirado`); break; }
    case 'medic': HEAL(P); break;
    case 'stunt': avoidSingleApply(S, act); break;
    case 'fighter': case 'boxer': case 'ninja': avoidTileApply(S, act, c.avoid); break;
    case 'fastcar': avoidTileApply(S, act, 'any'); break;
  }
}
const g_ = (S) => K.G(S);
function applyFixer(S, P, it, act) {
  switch (it.id) {
    case 'firstaid': HEAL(P); break;
    case 'telephone': E.pushFront(S, { s: 'takeContact', a: { pid: P.id } }); break;
    case 'disguise': K.loseNoto(P, 1); break;
    case 'helicopter': S.turn.mp -= 1; heliJump(S, P, act.to); break;
    case 'idcard': E.takeDisc(S, P); break;
    case 'gascan': S.turn.mp += 1; break;
    case 'energydrink': flipBack(P); if (P.power === 'ladyt') E.pushFront(S, { s: 'refreshFixers', a: { pid: P.id } }); break;
    case 'motorcycle': applyGangAbility(S, P, act); break;
    case 'safe': P.money += K.income(P); break;
  }
}
function flipBack(P) {
  for (const c of P.contacts) if (c && c.t === 'contact') c.used = false;
  for (const it of P.items) if (it && it.t === 'equip') it.used = false;
}

module.exports = { execOptions, applyExec, allOfficers, moveDestinations, doMoveOfficer, flipBack, heliDestinations, hasHelipad, kindOf, canHeal, HEAL, sewerOpts, avoidTileApply };
