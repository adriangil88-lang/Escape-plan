// Oráculo independiente nº6: Motocicleta, Banda, Sewer, Jet Ski, Chopper, Helicóptero y TODAS las habilidades de misión (Upgrade Pack).
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const D = require('../src/defs'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const viol = {}, cov = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; }; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const CELLS = K.C.CELLS; const ds = P => (P.power === 'dasilva' ? 1 : 0);
function wrapStep(name, fn) { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; }
function dist(a, b) { if (a === b) return 0; const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (const n of CELLS[x].nb) if (n >= 0 && d[n] === undefined) { d[n] = d[x] + 1; if (n === b) return d[n]; q.push(n); } } return 99; }
const ms = (P, card, n) => !!(P.mission && P.mission.revealed && P.mission.card === card && P.mission.ab === n);
const cellOf = (S, key) => K.cellOfKey(key);
// ¿la tile tiene Helipuerto? Bones (poder) y misión R1.1 la dan a todas; si no, hace falta una ubicación Helipuerto en esa tile.
function helipad(S, P, cell) { if (P.power === 'bones' || ms(P, 'R1', 1)) return true; return K.HELIPAD.includes(Number(S.city[cell].tile)); } // iconos de Helipuerto impresos en la loseta (dato del tablero)
const rawLen = S => (S.turn && S.turn.av ? S.turn.av.list.length : 0);
const offCount = S => { let n = 0; for (const c in S.officers) n += S.officers[c].length; return n; };

// ---- Condiciones de misión (transcritas del Upgrade Pack) ----
const GROUPS = D.GROUPS;
function goals(S, P) {
  const cs = []; for (let i = 0; i < 5 - P.cuffs; i++) { const c = P.contacts[i]; if (c && c.t === 'contact') cs.push(c); }
  const tiles = t => P.items.filter(it => it && (it.t === t || (it.with && it.with.t === t))).length;
  switch (P.mission.card) {
    case 'B1': return (P.extraDay || 0) >= 2 || cs.filter(c => c.star).length >= 3;
    case 'B2': return P.unlocked.length >= 5 || P.items.filter(it => it && it.t === 'equip' && !it.used).length >= 3;
    case 'R1': return Object.keys(P.vis.sh).length >= 2 || P.level >= 7;
    case 'R2': return Object.values(S.gangCtl).filter(x => x === P.id).length >= 2 || cs.filter(c => !/^(bribe|snitch)/.test(c.id)).length >= 3;
    case 'K1': return GROUPS.some(g => g.every(b => P.vis.biz[b])) || cs.filter(c => !c.star).length >= 3;
    case 'K2': return Object.values(P.vis.biz).filter(v => v === 'I').length >= 2 || (tiles('locker') >= 1 && tiles('exit') >= 1);
  }
}
wrapStep('missionCheck', (S, a, run) => { const P = S.players[a.pid]; if (!P.mission || P.mission.revealed) return run(); const exp = goals(S, P); run(); C('mision-objetivo');
  if (P.mission.revealed !== exp) V('MISIÓN: se revela al cumplir cualquiera de sus 2 misiones (y solo entonces)', `${P.mission.card} exp=${exp}`); });
const _mp = E.DEC.mission_pick.apply; E.DEC.mission_pick.apply = function (S, act, p) { _mp.call(this, S, act, p); const P = S.players[p.player]; C('mision-elegir'); if (P.mission.ab !== act.n) V('MISIÓN: se marca la habilidad elegida'); };

// ---- Ingresos K2.1 exactos ----
wrapStep('income', (S, a, run) => { const pre = S.players.map(P => P.money); run(); S.players.forEach((P, i) => { if (P.bot || P.escaped || P.arrested) return; const exp = P.cubes + (P.power === 'dasilva' ? 3 : 0) + (ms(P, 'K2', 1) ? 5 : 0); if (ms(P, 'K2', 1)) C('K2.1'); if (P.money - pre[i] !== exp) V('MISIÓN K2.1: +$5k en la fase de Ingresos (exacto)', `${P.money - pre[i]} vs ${exp}`); }); });

// ---- B1.1 ignora a otros en Casas Seguras / B1.2 intercambio de orden / R1.2 bandas gratis ----
let vflag = null;
wrapStep('visit', (S, a, run) => { const P = S.players[a.pid]; const d = K.locDesc(S, P.pos); vflag = { pid: P.id, safe: d.kind === 'safehouse', b11: ms(P, 'B1', 1) }; if (vflag.safe && vflag.b11 && S.players.some(q => q.id !== P.id && q.pos === P.pos)) C('B1.1'); run(); });
wrapStep('gainOthers', (S, a, run) => { const P = S.players[a.pid]; if (vflag && vflag.pid === P.id && vflag.safe && vflag.b11) V('MISIÓN B1.1: ignora a otros jugadores en Casas Seguras'); C('gainOthers'); run(); });
const _opt = E.DEC.opt.apply; E.DEC.opt.apply = function (S, act, p) { const P = S.players[p.player]; const ord = S.order.slice(); _opt.call(this, S, act, p);
  if (p.what === 'swap' && act.a === 'yes') { C('B1.2'); const i = ord.indexOf(P.id); const e = ord.slice(); if (i > 0) { [e[i - 1], e[i]] = [e[i], e[i - 1]]; } if (e.join() !== S.order.join()) V('MISIÓN B1.2: intercambia posición con el jugador de delante', `${ord}->${S.order}`); if (!ms(P, 'B1', 2)) V('B1.2 sin habilidad'); } };
const _hg = E.STEP.hireGang.run; E.STEP.hireGang.run = function (S, a) { const P = S.players[a.pid]; const m0 = P.money, g0 = P.gangs; _hg.call(this, S, a); if (P.gangs > g0) { C('banda'); const free = ms(P, 'R1', 2); if (free) C('R1.2'); if (free && P.money !== m0) V('MISIÓN R1.2: controlar Bandas es gratis', m0 - P.money); if (!free && m0 - P.money !== 5 + ds(P) * 1 && m0 - P.money !== 5) V('Banda: cuesta $5k', m0 - P.money); } };

// ---- nuevo día: habilidades "una vez al día" y escudos se renuevan ----
wrapStep('startDay', (S, a, run) => { run(); C('dia'); for (const P of S.players) { if (P.mission && P.mission.revealed && P.mission.used) V('MISIÓN: "una vez al día" se renueva cada día', P.mission.card); P.unlocked.forEach(u => { if (u.shUsed) V('MISIÓN B2.1: escudos se renuevan cada día'); }); } });

// ---- Acciones ejecutivas ----
const HELI_NO_MP = ['chopper', 'chopper2'];
// R2.1 / R1.1 : agua sin ferry y helipuertos en todas las tiles
const _st = E.DEC.travel.apply; E.DEC.travel.apply = function (S, act, p) { const P = S.players[p.player]; if (act.a === 'step' && ms(P, 'R2', 1)) { const g = K.G(S); const to = g.nodes[act.to]; if (to.kind === 'land' && to.ltype === 3 && !g.ferryBodies.has(g.body[to.id]) && !S.turn.jetski) C('R2.1'); } if (ms(P, 'R1', 1) && act.a === 'gang') C('R1.1'); return _st.call(this, S, act, p); };
function post(kind) {
  const o = E.DEC[kind].apply;
  E.DEC[kind].apply = function (S, act, p) {
    const P = S.players[p.player]; const T = S.turn; const g = K.G(S);
    const c = act.a === 'contact' ? P.contacts[act.slot] : null; const it = act.a === 'fixer' ? P.items[act.slot] : null;
    const id = c ? c.id : it ? it.id : act.a; const kindId = String(id);
    const b = { money: P.money, mp: T && T.mp, pos: T && T.pos, raw: rawLen(S), off: offCount(S), cb: { ...P.cb }, gangs: P.gangs, gangAt: act.at ? S.gangAt[act.at] || 0 : 0, mark: P.gangMarkers, used: c ? c.used : false, midCell: null, plen: T && T.path.length, used2: P.mission && P.mission.used };
    const fromCell = T ? K.cellOfKey(T.pos) : null; const fromNode = T ? g.nodes[g.index[T.pos]] : null; const starB = c && c.star;
    o.call(this, S, act, p);
    const dm = b.money - P.money;
    const moved = () => { if (T.pos === b.pos) return null; return { to: g.nodes[g.index[T.pos]], d: dist(fromCell, K.cellOfKey(T.pos)) }; };
    const abil = (ab, a) => {
      if (ab === 'heli') { C('hab-heli'); const m = moved(); if (!helipad(S, P, fromCell)) V('HELIPUERTO: la tile de salida debe tener Helipuerto', id); if (!m || m.d < 1 || m.d > 2) V('HELIPUERTO: a 1 o 2 tiles', m && m.d); }
      if (ab === 'avoid') { C('hab-avoid'); const cells = new Set(); /* evita todos los policías de una tile */ }
      if (ab === 'noto') C('hab-noto');
    };
    if (act.a === 'gang') { C('banda-uso'); if (P.gangs !== b.gangs - 1) V('BANDA: gastar 1 miembro'); const need = b.gangAt + 1; if (need >= 2 && S.gangCtl[act.at] !== undefined) V('BANDA: con los 2 miembros devueltos se retira el marcador de control', act.at);
      if (need >= 2 && P.gangMarkers !== b.mark + 1) V('BANDA: recuperas el marcador de control'); if (dm !== 0) V('BANDA: usar un miembro es gratis', dm);
      if (act.ab === 'heli' && b.mp - T.mp !== 1) V('BANDA habilidad helipuerto: cuesta 1 PM (pág. 19: spend 1 MP)', b.mp - T.mp); abil(act.ab); }
    if (act.a === 'fixer' && kindId === 'motorcycle') { C('motocicleta'); if (P.gangs !== b.gangs) V('MOTOCICLETA: no necesita miembro de banda'); if (!it.used) V('MOTOCICLETA: se gira'); if (act.ab === 'heli' && b.mp - T.mp !== 1) V('MOTOCICLETA helipuerto: cuesta 1 PM (pág. 19)', b.mp - T.mp); abil(act.ab); }
    if (act.a === 'fixer' && kindId === 'helicopter') { C('helicoptero'); if (b.mp - T.mp !== 1) V('HELICÓPTERO: cuesta 1 PM', b.mp - T.mp); const m = moved(); if (!helipad(S, P, fromCell)) V('HELICÓPTERO: solo desde tile con Helipuerto'); if (!m || m.d < 1 || m.d > 2) V('HELICÓPTERO: 1 o 2 tiles', m && m.d); }
    if (act.a === 'contact' && HELI_NO_MP.includes(kindId)) { C('chopper'); if (b.mp !== T.mp) V('CHOPPER: no gasta PM', b.mp - T.mp); const m = moved(); if (!helipad(S, P, fromCell)) V('CHOPPER: solo desde tile con Helipuerto'); if (!m || m.d < 1 || m.d > 2) V('CHOPPER: 1 o 2 tiles', m && m.d); if (!c.used && !act.keep) V('CHOPPER: se gira'); }
    if (act.a === 'contact' && /^jetski/.test(kindId)) { C('jetski'); if (!T.jetski) V('JET SKI: activa agua este turno'); if (!c.used && !act.keep) V('JET SKI: se gira'); }
    if (act.a === 'contact' && /^sewer/.test(kindId)) { C('sewer'); const to = g.nodes[g.index[T.pos]]; const d = dist(fromCell, to.cell);
      if (fromNode.kind !== 'land') V('SEWER: solo desde terreno'); if (d !== 2) V('SEWER: a una tile a 2 de distancia', d);
      // línea recta: existe k tal que nb[nb[fromCell][k]][k] === destino
      const straight = CELLS[fromCell].nb.some((m, k) => m >= 0 && CELLS[m].nb[k] === to.cell); if (!straight) V('SEWER: en línea recta (según diagrama)');
      const exp = fromNode.ltype !== to.ltype ? 1 : 0; if (b.mp - T.mp !== exp) V('SEWER: 1 PM solo si cambia el tipo de terreno', `${b.mp - T.mp} vs ${exp}`);
      if (T.path.length !== b.plen + 1) V('SEWER: la tile intermedia no se pisa (solo se añade el destino al recorrido)'); }
    if (act.a === 'contact') { C('contacto-pago'); const price = c.cost + (act.keep ? 2 : 0) + (ds(P) && c.cost + (act.keep ? 2 : 0) > 0 ? 1 : 0);
      if (act.free) { const inc = kindId === 'generalstore' ? P.cubes + (P.power === 'dasilva' ? 3 : 0) : 0; if (dm !== -inc) V('MISIÓN K1.1: contacto gratis una vez al día', dm); if (!ms(P, 'K1', 1)) V('K1.1 sin habilidad'); if (!P.mission.used) V('K1.1 marca usado'); C('K1.1'); }
      else if (dm !== price && !(kindId === 'generalstore' && dm === price - P.cubes - (P.power === 'dasilva' ? 3 : 0))) V('CONTACTO: se paga su coste (+$2k por no girarlo con K1.2)', `${id}: ${dm} vs ${price}`);
      if (act.keep) { C('K1.2'); if (!ms(P, 'K1', 2)) V('K1.2 sin habilidad'); if (c.used) V('MISIÓN K1.2: pagar $2k mantiene el contacto sin girar'); } else if (!c.used) V('CONTACTO: se gira tras usarlo'); }
    if (act.a === 'mabcontact') { C('K2.2'); if (!ms(P, 'K2', 2)) V('K2.2 sin habilidad'); if (!P.mission.used) V('K2.2 marca usado'); if (dm !== 0) V('K2.2 gratis'); }
    if (act.a === 'mab2heli') { C('R2.2'); const m = moved(); if (!ms(P, 'R2', 2)) V('R2.2 sin habilidad'); if (!helipad(S, P, fromCell)) V('R2.2: desde un Helipuerto'); if (!m || m.d < 1 || m.d > 2) V('R2.2: 1 o 2 tiles', m && m.d); if (b.mp - T.mp !== 1) V('MISIÓN R2.2: como un Helicóptero = gasta 1 PM', b.mp - T.mp); if (!P.mission.used) V('R2.2 una vez al día'); }
    if (act.a === 'mab3') { C('mab3-' + P.mission.card); const ty = { B1: 'C', B2: 'C', R1: 'F', R2: 'F', K1: 'S', K2: 'S' }[P.mission.card]; if (b.raw - rawLen(S) !== 1) V('MISIÓN hab.3: evita 1 policía', b.raw - rawLen(S)); if (act.t !== ty && act.t !== '*') V('MISIÓN hab.3: tipo de policía (Condado/Federal/SWAT según carta)', P.mission.card + act.t); }
    if (act.a === 'shield') { C('B2.1'); if (!ms(P, 'B2', 1)) V('B2.1 sin habilidad'); if (b.raw - rawLen(S) !== 1) V('MISIÓN B2.1: evita 1 policía de cualquier tipo', b.raw - rawLen(S)); if (dm !== 0) V('B2.1 gratis'); if (!D.ASSET_ITEM_SLOTS.includes(P.unlocked[act.idx].id)) V('B2.1: solo activos con escudo'); }
  };
}
['turn', 'travel', 'avoid'].forEach(post);
// B2.2: una vez al día ignora 1 notoriedad
const _g = K.gainNoto; K.gainNoto = function (P, n = 1) { const pre = P.mission && P.mission.used; const b = { ...P.cb }; _g.call(this, P, n); if (ms(P, 'B2', 2)) { C('B2.2'); if (!pre && !P.mission.used) { /* debía consumirse */ if (JSON.stringify(b) !== JSON.stringify(P.cb)) V('MISIÓN B2.2: ignora la primera ganancia del día'); } } };
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i })); const up = g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up });
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() }); let n = 0;
  try { E.advance(S); if (process.env.PREREVEAL) { const ids = ['B1', 'B2', 'R1', 'R2', 'K1', 'K2']; S.players.filter(q => !q.bot).forEach((q, i) => { q.mission = { card: ids[(g + i) % 6], revealed: true, ab: ((g + i + (g >> 1)) % 3) + 1, used: false }; }); } while (!S.over && n < 30000) { const o = E.options(S); let a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); if (S.pending.kind === 'mission_pick') a = o.find(x => x.n === ((g + S.pending.player + S.day) % 3) + 1) || a; /* reparte las 3 habilidades para cubrirlas todas */ E.act(S, a); n++; } } catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
