// Oráculo independiente nº17: TIENDAS, TAQUILLAS, FIXERS y COLOCACIÓN DE OBJETOS (reglamento 2022 págs. 15-16 y Fixer pág. 14-15).
// Transcrito: Tienda: +1 notoriedad por cada otro jugador; puedes tomar 1 bidón (máx. 2 en tu tablero); puedes comprar hasta 2 piezas de Equipo DISTINTAS pagando su coste y colocando cada una en un
// espacio de Objeto disponible (uno sin loseta de Activo); si el espacio ya tenía otra loseta que no es Activo → +1 notoriedad y la sustituida vuelve a la caja. Taquilla: hace falta la llave del MISMO color
// (o el Activo Llave maestra); (posición en la pista de notoriedad + nº de Contactos de tu tablero, boca arriba o abajo, sin contar los tapados por Esposas) ≥ número grande de la loseta de Taquilla;
// se gira la llave; se roban en secreto tantas losetas como Contactos (verde: +1, negra: +0, marrón: -1); eliges 1 y la colocas boca abajo en un Objeto (mismas reglas de sustitución); las demás vuelven a la pila, que se baraja.
// Fixer: se elige cualquiera de la pila, se paga su precio y se coloca igual que el Equipo.
const E = require('../src/engine'); const AI = require('../src/ai'); const SETUP = require('../src/setup'); const K = require('../src/core'); const D = K.D; const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const LOCK = { black: { min: 5, draw: 0 }, green: { min: 1, draw: 1 }, brown: { min: 8, draw: -1 } };
const contacts = P => P.contacts.filter(c => c && c.t === 'contact').length;
const canPlace = P => P.items.some(s => !s || s.t !== 'asset') || P.power === 'shadow';
const cost = (P, c) => c + (P.power === 'dasilva' ? 1 : 0);
const norm = o => JSON.stringify(o.map(x => JSON.stringify(x)).sort());
let notoCalls = 0; const _gn = K.gainNoto; K.gainNoto = function (P, n = 1) { notoCalls += n; return _gn.call(this, P, n); };
const wrapD = (name, key, fn) => { const o = E.DEC[name][key]; E.DEC[name][key] = function (...a) { return fn.call(this, o, ...a); }; };
// ---- opciones de Equipo: exactamente las piezas con existencias, no repetidas en esta visita, que puedes pagar y colocar ----
wrapD('buy_equip', 'options', function (o, S, p) { const P = S.players[p.player]; const got = o.call(this, S, p); Cv('equipo-opciones');
  const exp = []; for (const id of Object.keys(D.EQUIP)) if (S.equip[id] > 0 && !p.bought.includes(id) && P.money >= cost(P, D.EQUIP[id].cost) && canPlace(P)) exp.push({ a: 'buy', id }); exp.push({ a: 'skip' });
  if (norm(got) !== norm(exp)) V('EQUIPO: sólo piezas distintas, con existencias, pagables y con espacio de Objeto disponible', `ofrece ${got.map(x => x.id || x.a)} esperado ${exp.map(x => x.id || x.a)} dinero ${P.money} items ${P.items.map(i => i && i.t)}`);
  if (p.bought.length >= 2) V('EQUIPO: máximo 2 piezas por visita'); return got; });
wrapD('buy_equip', 'apply', function (o, S, act, p) { const P = S.players[p.player]; if (act.a === 'skip') return o.call(this, S, act, p);
  const m0 = P.money, st0 = S.equip[act.id]; o.call(this, S, act, p); Cv('equipo-compra'); if (m0 - P.money !== cost(P, D.EQUIP[act.id].cost)) V('EQUIPO: se paga el coste de la pieza', `${m0 - P.money}`); if (st0 - S.equip[act.id] !== 1) V('EQUIPO: sale 1 pieza de la reserva'); });
// ---- Fixer ----
wrapD('buy_fixer', 'options', function (o, S, p) { const P = S.players[p.player]; const got = o.call(this, S, p); Cv('fixer-opciones');
  const exp = []; for (const id of S.fixers) { const f = D.FIXERS.find(x => x.id === id); if (P.money >= cost(P, f.cost) && canPlace(P)) exp.push({ a: 'fixer', id }); } exp.push({ a: 'skip' });
  if (norm(got) !== norm(exp)) V('FIXER: cualquiera de la pila que puedas pagar y colocar', `${got.map(x => x.id || x.a)} vs ${exp.map(x => x.id || x.a)}`); return got; });
wrapD('buy_fixer', 'apply', function (o, S, act, p) { const P = S.players[p.player]; if (act.a === 'skip') return o.call(this, S, act, p); const m0 = P.money, n0 = S.fixers.length; o.call(this, S, act, p); Cv('fixer-compra');
  const f = D.FIXERS.find(x => x.id === act.id); if (m0 - P.money !== cost(P, f.cost)) V('FIXER: se paga el precio impreso', `${m0 - P.money} vs ${f.cost}`); if (n0 - S.fixers.length !== 1) V('FIXER: sale de la pila'); });
// ---- bidón ----
wrapD('opt', 'apply', function (o, S, act, p) { if (p.what !== 'gas' || act.a !== 'yes') return o.call(this, S, act, p); const P = S.players[p.player]; const g0 = P.gas, s0 = S.gasStore; o.call(this, S, act, p); Cv('bidon');
  if (P.gas !== g0 + 1 || S.gasStore !== s0 - 1) V('BIDÓN: se toma 1 de la tienda', `${g0}→${P.gas}`); if (P.gas > 2) V('BIDÓN: máximo 2 en el tablero'); });
const _og = E.STEP.offerGas.run; let SRn = 5; const sr = () => { SRn = (SRn * 1664525 + 1013904223) >>> 0; return SRn / 4294967296; };
E.STEP.offerGas.run = function (S, a) { const P = S.players[a.pid]; if (sr() < 0.3) P.gas = Math.floor(sr() * 3); /* estrés: 0-2 bidones */ _og.call(this, S, a); const offered = !!(S.pending && S.pending.what === 'gas');
  if (offered !== (P.gas < 2 && S.gasStore > 0)) V('BIDÓN: se ofrece sólo si tienes <2 y quedan en la tienda', `gas ${P.gas} tienda ${S.gasStore}`); Cv('bidon-oferta'); };
// ---- Taquilla: condiciones, llave, nº de losetas, elección y devolución ----
wrapD('open_locker', 'options', function (o, S, p) { const P = S.players[p.player]; const got = o.call(this, S, p); if (P.power === 'vinnie') return got; Cv('taquilla-opciones');
  const exp = []; const total = P.level + contacts(P);
  for (const color of Object.keys(LOCK)) { if (total < LOCK[color].min) continue; const n = contacts(P) + LOCK[color].draw; if (n < 1 || !S.lockers[color].length) continue;
    P.keys.forEach((k, i) => { if (k && !k.used && k.color === color) exp.push({ a: 'open', color, key: { k: 'key', i } }); });
    P.unlocked.forEach((u, i) => { if (u.id === 'masterkey' && !u.used) exp.push({ a: 'open', color, key: { k: 'master', i } }); }); }
  exp.push({ a: 'skip' }); if (norm(got) !== norm(exp)) V('TAQUILLA: llave del mismo color (o llave maestra) y notoriedad + Contactos ≥ número de la loseta', `${JSON.stringify(got)} vs ${JSON.stringify(exp)} niv ${P.level} contactos ${contacts(P)}`); return got; });
let LK = null;
wrapD('open_locker', 'apply', function (o, S, act, p) { const P = S.players[p.player]; if (act.a === 'skip') return o.call(this, S, act, p);
  LK = { pid: P.id, color: act.color, n: contacts(P) + LOCK[act.color].draw, size: S.lockers[act.color].length, key: act.key, claws: P.power === 'claws', money: P.money };
  const ku = act.key.k === 'key' ? P.keys[act.key.i] : act.key.k === 'master' ? P.unlocked[act.key.i] : null;
  o.call(this, S, act, p); Cv('taquilla-abre'); if (ku && !ku.used) V('TAQUILLA: la llave usada se gira boca abajo'); });
const _lc = E.STEP.lockerChoose.run; E.STEP.lockerChoose.run = function (S, a) { const L = LK; const sz = S.lockers[a.color].length;
  if (L && L.color === a.color && !L.claws) { Cv('taquilla-robo'); const exp = Math.min(L.size, L.n); if (a.drawn.length !== exp) V('TAQUILLA: se roban tantas losetas como Contactos (verde +1, marrón -1)', `${a.color} robó ${a.drawn.length} esperado ${exp}`);
    if (L.size - sz !== a.drawn.length) V('TAQUILLA: las losetas robadas salen de su pila'); }
  const total = a.drawn.length; const sizeAfterDraw = sz; LK2 = { color: a.color, before: sizeAfterDraw + total, drawn: a.drawn.slice() }; return _lc.call(this, S, a); };
let LK2 = null;
// al terminar la elección: la pila recupera todas menos la elegida (que va al tablero o se descarta) y queda barajada (no comprobable); no se pierden ni se crean losetas
const _fin = E.STEP.turnEnd.run; E.STEP.turnEnd.run = function (S, a) { if (LK2) { const sz = S.lockers[LK2.color].length; if (sz !== LK2.before - 1) V('TAQUILLA: las demás losetas vuelven a la pila (queda 1 menos: la elegida)', `${sz} vs ${LK2.before - 1}`); Cv('taquilla-fin'); LK2 = null; } LK = null; return _fin.call(this, S, a); };
// ---- colocación ----
wrapD('place_item', 'options', function (o, S, p) { const P = S.players[p.player]; const got = o.call(this, S, p); Cv('colocar-opciones');
  if (P.power !== 'shadow') { const emptyIdx = P.items.findIndex(x => !x); const exp = []; if (emptyIdx >= 0) exp.push({ a: 'slot', i: emptyIdx, repl: false }); P.items.forEach((s, i) => { if (s && s.t !== 'asset') exp.push({ a: 'slot', i, repl: true }); });
    if (norm(got) !== norm(exp)) V('COLOCAR: espacio vacío o uno con loseta que no sea Activo (nunca sobre un Activo)', `${JSON.stringify(got)} vs ${JSON.stringify(exp)}`); } return got; });
wrapD('place_item', 'apply', function (o, S, act, p) { const P = S.players[p.player]; const old = P.items[act.i]; notoCalls = 0; o.call(this, S, act, p);
  if (!act.stack) { Cv(old ? 'colocar-sustituye' : 'colocar-vacio'); const exp = old ? 1 : 0; if (notoCalls !== exp) V('COLOCAR: sustituir una loseta que no es Activo da +1 notoriedad (sólo entonces)', `ganó ${notoCalls} esperado ${exp}`); if (old && old.t === 'asset') V('COLOCAR: no se puede sustituir un Activo'); if (P.items[act.i] !== p.item) V('COLOCAR: la loseta queda en el espacio elegido'); } });
for (let g = 0; g < N; g++) {
  const np = [2, 3, 4, 5, 1][g % 5]; const up = g % 3 === 0 ? {} : g % 3 === 1 ? { missions: true } : { powers: true, missions: true };
  const S = SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed: SEED0 * 1000 + g, upgrade: up });
  let a = SEED0 * 7 + g; const rng = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pol = new AI.Policy(W, { tau: 0.9, eps: g % 2 ? 0.4 : 0.1, rng }); let n = 0; E.advance(S);
  while (!S.over && n++ < 30000) E.act(S, pol.decide(S));
}
console.log('oracle17: ' + N + ' partidas · cobertura ' + JSON.stringify(cov));
const ids = Object.keys(viol); if (ids.length) { for (const id of ids) console.log('  ✗ ' + id + ' ×' + viol[id].n + '  ej: ' + viol[id].ex); process.exit(1); } else console.log('VIOLACIONES {}');
