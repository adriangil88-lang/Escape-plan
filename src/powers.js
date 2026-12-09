'use strict';
// Upgrade Pack: 10 poderes de jugador y 6 cartas de misión (texto del archivo "Rules & Cards - Missions & Powers").
// Se activan con opts.upgrade = { powers: true } y/o { missions: true } (el reglamento recomienda no combinarlos).
const E = require('./engine');
const { STEP, DEC, pushFront } = E;
const K = E.K;
const { D, C, log } = K;

const POWERS = {
  mrv: 'Mr.V - El Cerebro', ladyt: 'Lady T. - La Fixer', bones: 'Mr. Bones - El Jefe', kitty: 'Kitty - Miembro de banda', ruby: 'Ruby - Hacker',
  vinnie: 'Vinnie - Explosivos', claws: 'Claws - Experto en cajas fuertes', scar: 'Scar - Conductora', shadow: 'Shadow - El Músculo', dasilva: 'Da Silva - El Hombre de Dentro',
};
const POWER_TEXT = {
  mrv: 'Al visitar una Casa Segura, en lugar de perder 1 de notoriedad puedes ganar 1 o no perder ninguna. Si lo haces, recibes una Herida.',
  ladyt: 'Puedes refrescar fichas de Fixer como si fueran de Equipo. Cada vez, paga $1k más el coste del Fixer.',
  bones: 'Empiezas con 1 Bidón de gasolina. Todas las losetas cuentan como si tuvieran Helipuerto. Solo tienes 2 PM por turno.',
  kitty: 'Empiezas controlando las Bandas de la loseta inicial y con $3k menos. No puedes contratar Bandas.',
  ruby: 'Puedes entrar en un Negocio cerrado sin llave. Ganas 2 de notoriedad cada vez.',
  vinnie: 'Puedes abrir Taquillas sin llave. Ganas 1 de notoriedad cada vez que tomas una loseta de Taquilla.',
  claws: 'Al robar losetas de Salida o Taquilla puedes robar 1 o 2 adicionales para elegir. Por cada una paga $2k.',
  scar: 'Durante el paso Evitar puedes pagar $2k y descartar un Bidón de gasolina para evitar 1 Policía de cualquier tipo.',
  shadow: 'Puedes apilar 2 losetas de Taquilla o Salida en un mismo espacio de objeto. No puedes reemplazar ninguna loseta.',
  dasilva: 'Cada vez que recibes ingresos ganas $3k adicionales. Todos los costes aumentan en $1k.',
};
// Cartas de misión: dos misiones (cualquiera revela la carta) y 3 habilidades continuas.
const MISSIONS = {
  B1: { goals: ['2 acciones extra gastadas en un día', '3 cartas con estrella de notoriedad'], abs: ['Ignoras la presencia de otros jugadores en las Casas Seguras.', 'Intercambias tu posición en el orden de turno con el jugador de delante.', 'Una vez al día, evita 1 Policía del Condado.'] },
  B2: { goals: ['5 activos desbloqueados', '3 fichas de Equipo boca arriba'], abs: ['Los activos desbloqueados con escudo pueden evitar 1 Policía de cualquier tipo.', 'Una vez al día, ignora la ganancia de 1 de notoriedad.', 'Una vez al día, evita 1 Policía del Condado.'] },
  R1: { goals: ['Visitar 2 Casas Seguras', 'Nivel de notoriedad 7'], abs: ['Todas las losetas cuentan como si tuvieran Helipuerto.', 'Controlas Bandas gratis.', 'Una vez al día, evita 1 Policía Federal.'] },
  R2: { goals: ['Controlar 2 Bandas', '3 cartas sin contar Sobornos ni Chivatos'], abs: ['Puedes cruzar el agua.', 'Una vez al día, usa un Helipuerto como si tuvieras un helicóptero.', 'Una vez al día, evita 1 Policía Federal.'] },
  K1: { goals: ['Visitar los 3 edificios de un mismo grupo', '3 cartas sin estrella de notoriedad'], abs: ['Una vez al día, usa una carta de Contacto sin pagarla.', 'Al usar un Contacto, paga $2k más para no girarlo.', 'Una vez al día, evita 1 Policía SWAT.'] },
  K2: { goals: ['Recibir ingresos de 2 Negocios', '1 loseta de Taquilla y 1 de Salida'], abs: ['Recibes $5k adicionales en la fase de Ingresos.', 'Una vez al día, durante tu turno, toma 1 carta de Contacto.', 'Una vez al día, evita 1 Policía SWAT.'] },
};
const MAB_TYPE = { B1: { 3: 'C' }, B2: { 3: 'C' }, R1: { 3: 'F' }, R2: { 3: 'F' }, K1: { 3: 'S' }, K2: { 3: 'S' } };

const hasPower = (P, id) => P.power === id;
function mab(P, card, n) { const m = P.mission; return !!(m && m.revealed && m.card === card && m.ab === n); }
function mabAny(P, n) { const m = P.mission; return !!(m && m.revealed && m.ab === n); }
function mabFree(P, card, n) { return mab(P, card, n) && !P.mission.used; }

function cardsOnBoard(P) { const r = []; for (let i = 0; i < 5 - P.cuffs; i++) { const c = P.contacts[i]; if (c && c.t === 'contact') r.push(c); } return r; }
function missionDone(S, P) {
  const m = P.mission; if (!m || m.revealed) return false;
  const cs = cardsOnBoard(P); const tiles = (t) => P.items.filter(it => it && (it.t === t || (it.with && it.with.t === t))).length;
  switch (m.card) {
    case 'B1': return (P.extraDay || 0) >= 2 || cs.filter(c => c.star).length >= 3;
    case 'B2': return P.unlocked.length >= 5 || P.items.filter(it => it && it.t === 'equip' && !it.used).length >= 3;
    case 'R1': return Object.keys(P.vis.sh).length >= 2 || P.level >= 7;
    case 'R2': return Object.values(S.gangCtl).filter(x => x === P.id).length >= 2 || cs.filter(c => !/^(bribe|snitch)/.test(c.id)).length >= 3;
    case 'K1': return D.GROUPS.some(g => g.every(b => P.vis.biz[b])) || cs.filter(c => !c.star).length >= 3;
    case 'K2': return Object.values(P.vis.biz).filter(v => v === 'I').length >= 2 || (tiles('locker') >= 1 && tiles('exit') >= 1);
  }
  return false;
}
STEP.missionCheck = {
  announce(S, a) { const P = S.players[a.pid]; return P.mission && !P.mission.revealed && missionDone(S, P) ? `${P.name} cumple una misión y revela su carta: debe elegir una de las 3 habilidades.` : null; },
  run(S, a) {
    const P = S.players[a.pid];
    if (!P.mission || P.mission.revealed || !missionDone(S, P)) return;
    P.mission.revealed = true; log(S, `${P.name} revela la misión ${P.mission.card}`);
    S.pending = { kind: 'mission_pick', player: P.id, card: P.mission.card };
  },
};
DEC.mission_pick = {
  options: () => [{ a: 'ab', n: 1 }, { a: 'ab', n: 2 }, { a: 'ab', n: 3 }],
  apply(S, act, p) {
    const P = S.players[p.player]; P.mission.ab = act.n; P.mission.used = false;
    log(S, `${P.name} elige la habilidad ${act.n} de su misión`);
    if (mab(P, P.mission.card, 2) && P.mission.card === 'B1') { /* se aplica en la fase de orden de turno */ }
  },
};

// ---------- Reparto inicial ----------
STEP.dealUpgrade = {
  announce(S) { const up = S.opts.upgrade || {}; const t = []; if (up.missions) t.push('Upgrade Pack · Misiones: se reparte en secreto una carta de misión a cada jugador; al cumplir una de sus dos misiones se revela y se elige 1 de 3 habilidades.'); if (up.powers) t.push('Upgrade Pack · Poderes: en orden de turno cada jugador elige un poder de jugador.'); return t.length ? t.join('\n') : null; },
  run(S) {
    const up = S.opts.upgrade || {};
    const humans = S.players.filter(p => !p.bot);
    if (up.missions) {
      const deck = K.shuffle(S, Object.keys(MISSIONS));
      humans.forEach((P, i) => { P.mission = { card: deck[i % deck.length], revealed: false, ab: 0, used: false }; });
    }
    if (up.powers) {
      const order = S.order.filter(id => !S.players[id].bot);
      S.powerPool = Object.keys(POWERS);
      pushFront(S, ...order.map(id => ({ s: 'askPower', a: { pid: id } })));
    }
  },
};
STEP.askPower = { run(S, a) { S.pending = { kind: 'pick_power', player: a.pid }; } };
DEC.pick_power = {
  options: (S) => S.powerPool.map(id => ({ a: 'power', id })),
  apply(S, act, p) {
    const P = S.players[p.player]; P.power = act.id; S.powerPool.splice(S.powerPool.indexOf(act.id), 1);
    log(S, `${P.name} elige el poder ${POWERS[act.id]}`);
    if (act.id === 'bones' && S.gasStore > 0) { P.gas = 1; S.gasStore--; }
    if (act.id === 'kitty') {
      const key = K.findLoc(S, 'ganghq'); // loseta inicial
      if (key && S.gangCtl[key] == null && P.gangMarkers > 0) { P.gangs += S.gangAt[key] || 2; S.gangAt[key] = 0; S.gangCtl[key] = P.id; P.gangMarkers--; S.gangReserve = Math.max(0, S.gangReserve); }
      P.money = Math.max(0, P.money - 3);
    }
  },
};

// ---------- Mr.V: casa segura (hook en STEP.loseNoto de visit.js) ----------
DEC.mrv = {
  options: () => [{ a: 'lose' }, { a: 'gain' }, { a: 'none' }],
  apply(S, act, p) {
    const P = S.players[p.player];
    if (act.a === 'lose') { K.loseNoto(P, 1); return; }
    if (act.a === 'gain') K.gainNoto(P, 1);
    E.takeWound(S, P, 1);
  },
};

// ---------- Claws: robar losetas adicionales ----------
// Se llama desde las decisiones de Taquilla/Salida: base = nº de losetas a robar
function drawWithClaws(S, P, src, id, base) {
  const stack = src === 'locker' ? S.lockers[id] : S.exitStack[id];
  if (hasPower(P, 'claws')) {
    const price = K.cost(P, 2); const max = Math.min(2, stack.length - base);
    let ok = 0; while (ok < max && P.money >= price * (ok + 1)) ok++;
    if (ok > 0) { S.pending = { kind: 'claws', player: P.id, src, id, base, max: ok }; return; }
  }
  doDraw(S, P.id, src, id, base);
}
DEC.claws = {
  options: (S, p) => [...Array(p.max + 1).keys()].map(n => ({ a: 'extra', n })),
  apply(S, act, p) { const P = S.players[p.player]; P.money -= K.cost(P, 2) * act.n; doDraw(S, P.id, p.src, p.id, p.base + act.n); },
};
function doDraw(S, pid, src, id, n) {
  const stack = src === 'locker' ? S.lockers[id] : S.exitStack[id];
  n = Math.min(stack.length, n); const drawn = [];
  for (let i = 0; i < n; i++) drawn.push(stack.splice(K.ri(S, stack.length), 1)[0]);
  if (src === 'locker') pushFront(S, { s: 'lockerChoose', a: { pid, color: id, drawn } });
  else pushFront(S, { s: 'exitChoose', a: { pid, id, drawn } });
}

// ---------- Lady T.: refrescar Fixers ----------
STEP.refreshFixers = {
  run(S, a) {
    const P = S.players[a.pid]; if (!hasPower(P, 'ladyt')) return;
    if (refreshOpts(P).length) S.pending = { kind: 'refresh_fixer', player: P.id };
  },
};
function fixerCost(id) { return D.FIXERS.find(f => f.id === id).cost; }
function refreshOpts(P) {
  const r = [];
  P.items.forEach((it, i) => { if (it && it.t === 'fixer' && it.used && P.money >= K.cost(P, 1 + fixerCost(it.id))) r.push({ a: 'refresh', slot: i }); });
  return r;
}
DEC.refresh_fixer = {
  options: (S, p) => [...refreshOpts(S.players[p.player]), { a: 'skip' }],
  apply(S, act, p) {
    if (act.a === 'skip') return; const P = S.players[p.player]; const it = P.items[act.slot];
    P.money -= K.cost(P, 1 + fixerCost(it.id)); it.used = false; log(S, `${P.name} refresca el Fixer ${it.id}`);
    pushFront(S, { s: 'refreshFixers', a: { pid: P.id } });
  },
};

// ---------- Misión B1.2: intercambiar posición en el orden de turno ----------
STEP.swapOrder = {
  announce(S) { const w = S.order.filter(id => mab(S.players[id], 'B1', 2) && S.order.indexOf(id) > 0); return w.length ? `Misión B1.2: ${w.map(id => S.players[id].name).join(', ')} puede intercambiar su posición en el orden de turno con la del jugador anterior.` : null; },
  run(S) {
    for (const id of S.order) {
      const P = S.players[id]; if (!mab(P, 'B1', 2)) continue;
      const pos = S.order.indexOf(id); if (pos <= 0) continue;
      pushFront(S, { s: 'swapAsk', a: { pid: id } }); return;
    }
  },
};
STEP.swapAsk = { run(S, a) { S.pending = { kind: 'opt', player: a.pid, what: 'swap' }; } };

function newDay(S) { for (const P of S.players) { if (P.mission) P.mission.used = false; P.extraDay = 0; P.mCostFree = false; P.unlocked.forEach(u => { u.shUsed = false; }); } }

const gangCost = (P) => mab(P, 'R1', 2) ? 0 : K.cost(P, 5);
module.exports = { gangCost, drawWithClaws, POWERS, POWER_TEXT, MISSIONS, MAB_TYPE, hasPower, mab, mabAny, mabFree, missionDone, cardsOnBoard, newDay, refreshOpts, doDraw };
