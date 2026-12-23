// Oráculo independiente nº79 (auditoría nº61): lo que dejó sin vigilar la mutación semilla 6101.
//  · Misión K2 (cumplida con 2 Negocios «I» o con una loseta de Taquilla Y una de Salida; también apiladas por Sombra): no basta con otros objetos ni con sólo una de las dos clases.
//  · Habilidad de misión K2-2 (tomar un Contacto gratis una vez): se ofrece mientras haya algún hueco de contacto libre (no hace falta que TODOS lo estén), con Contactos en el expositor, sin usar y sólo en el turno principal.
//  · Alcantarilla: sólo mueve (y 1 PM si cambia el tipo de terreno); no activa habilidades de banda.
//  · Curar 1 por visita (Clínica/Hospital): curar no cuesta dinero ni notoriedad (la Iglesia es otra opción distinta).
//  · Metro: empezando en una estación con 0 PM y sin gasolina se puede saltar a las demás (el salto da +1 PM la primera vez).
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: { powers: true, missions: true } }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
// ---- K2 ----
{ const S = mk(3); const P = S.players[0]; const done = (items, biz) => { P.mission = { card: 'K2', revealed: false, ab: null, used: false }; P.items = items.concat([null, null, null, null, null]).slice(0, 5); P.vis.biz = biz || {}; return !!E.STEP.missionCheck.announce(S, { pid: 0 }); };
  const L = { t: 'locker' }, X_ = { t: 'exit' }, Q = { t: 'equip', id: 'e' }, Fx = { t: 'fixer', id: 'f' };
  T('K2: Taquilla + Salida', done([L, X_]), true); T('K2: Taquilla + Salida + otros', done([Q, L, Fx, X_]), true); T('K2: sólo Taquilla + otro objeto', done([L, Q]), false); T('K2: sólo Salida + otro objeto', done([X_, Q]), false);
  T('K2: dos Taquillas', done([L, L]), false); T('K2: dos Salidas', done([X_, X_]), false); T('K2: objetos ajenos', done([Q, Fx]), false); T('K2: sin objetos', done([]), false);
  T('K2: Salida apilada bajo Taquilla (Sombra)', done([Object.assign({}, L, { with: { t: 'exit' } })]), true); T('K2: 2 Negocios «I»', done([], { a: 'I', b: 'I' }), true); T('K2: 1 Negocio «I»', done([], { a: 'I', b: 'x' }), false); }
// ---- K2 habilidad 2 ----
{ const S = mk(4); const P = S.players[0]; S.turn = S.turn || {}; S.turn.stage = 'main'; P.mission = { card: 'K2', revealed: true, ab: 2, used: false }; P.money = 99; S.contactDisplay = S.contactDisplay.length ? S.contactDisplay : [{ t: 'contact', id: 'x', cost: 1, step: 'T' }];
  const c = { t: 'contact', id: 'c', used: false, cost: 9, step: 'T' }; const off = (cts, st) => { P.contacts = cts; return X.execOptions(S, P, st || 'main').some(o => o.a === 'mabcontact'); };
  T('K2-2: 1 hueco libre de 5', off([c, c, c, c, null]), true); T('K2-2: 4 huecos libres', off([c, null, null, null, null]), true); T('K2-2: todos libres', off([null, null, null, null, null]), true); T('K2-2: sin huecos', off([c, c, c, c, c]), false);
  P.mission.used = true; T('K2-2: ya usada', off([c, null, null, null, null]), false); P.mission.used = false; T('K2-2: no en el viaje', off([c, null, null, null, null], 'travel'), false); S.turn.stage = 'main';
  const cd = S.contactDisplay; S.contactDisplay = []; T('K2-2: sin Contactos en el expositor', off([c, null, null, null, null]), false); S.contactDisplay = cd; P.mission.ab = 1; T('K2-2: otra habilidad elegida', off([c, null, null, null, null]), false); }
// ---- Alcantarilla ----
let sew = 0;
for (const seed of [2, 9, 21, 33, 48, 57]) { const S = mk(seed); grow(S, 12, lcg(seed + 3)); const g = K.G(S); const P = S.players[0]; P.power = null; P.money = 99; P.gas = 0; S.pending = { kind: 'travel', player: 0 };
  P.contacts = [{ t: 'contact', id: 'sewer', used: false, cost: 0, step: 'T' }, null, null, null, null];
  for (const n of g.nodes.filter(m => m.kind === 'land').slice(0, 60)) { S.turn = { pid: 0, stage: 'travel', mp: 3, pos: n.key, start: n.key, left: {}, path: [n.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null, reserve: 0 };
    const o = X.execOptions(S, P, 'travel').find(x => x.a === 'contact' && x.slot === 0 && x.to != null); if (!o) continue; const to = g.nodes[o.to];
    const before = JSON.stringify({ off: S.officers, gc: S.gangCtl, ga: S.gangAt, noto: P.cb, w: P.wounds, m: P.money, q: S.q }); const mp0 = S.turn.mp; const from = g.nodes[K.nodeId(S, n.key)];
    X.applyExec(S, P, o, 'travel'); P.contacts[0].used = false; P.money = 99;
    T(`Alcantarilla: PM (${from.ltype}→${to.ltype})`, mp0 - S.turn.mp, to.ltype !== from.ltype ? 1 : 0); T('Alcantarilla: posición final', S.turn.pos, to.key);
    const after = JSON.stringify({ off: S.officers, gc: S.gangCtl, ga: S.gangAt, noto: P.cb, w: P.wounds, m: P.money, q: S.q }); T('Alcantarilla: sin efectos colaterales', after, before); sew++; break; } }
T('Alcantarilla: casos ejecutados', sew > 0, true);
// ---- curar 1 ----
{ const S = mk(5); const P = S.players[0]; P.wounds.red = 2; P.wounds.green = 1; P.money = 7; const cb0 = JSON.stringify(P.cb); E.DEC.opt.apply(S, { a: 'yes' }, { player: 0, what: 'heal1' }); T('curar 1: una herida roja menos', P.wounds.red, 1); T('curar 1: sin coste', P.money, 7); T('curar 1: sin tocar notoriedad', JSON.stringify(P.cb), cb0); }
// ---- Metro con 0 PM ----
for (const seed of [2, 9, 21, 33, 48, 57]) { const S = mk(seed); grow(S, 12, lcg(seed * 11)); const g = K.G(S); const P = S.players[0]; P.power = null; P.gas = 0; P.contacts = [null, null, null, null, null]; P.items = [null, null, null, null, null]; S.pending = { kind: 'travel', player: 0 };
  const subs = g.nodes.filter(m => m.kind === 'loc' && m.name === 'subway'); if (subs.length < 2) continue;
  for (const sn of subs) { S.turn = { pid: 0, stage: 'travel', mp: 0, pos: sn.key, start: sn.key, left: {}, path: [sn.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: null, reserve: 0 };
    const got = E.options(S).filter(o => o.a === 'subway').map(o => o.to).sort((a, b) => a - b); T(`Metro 0 PM sin gasolina (seed ${seed}): salta a las demás estaciones`, got, subs.filter(x => x.id !== sn.id).map(x => x.id).sort((a, b) => a - b)); } }
// ---- «Heal 1 Wound» sin heridas rojas (regla literal «You may heal 1 Wound»: la acción puede usarse sin efecto, como la habilidad de banda) ----
{ const S = mk(6); const P = S.players[0]; S.turn = S.turn || {}; S.turn.stage = 'main'; S.turn.mp = 0; P.wounds = { green: 3, red: 0 }; P.money = 99; P.firstAid = false;
  P.contacts = [{ t: 'contact', id: 'medic', used: false, cost: 0, step: 'B' }, null, null, null, null]; P.items = [{ t: 'fixer', id: 'firstaid', used: false }, null, null, null, null]; P.unlocked = [{ id: 'heal', used: false }];
  for (const st of ['avoid', 'end']) { const os = X.execOptions(S, P, st); T(`Primeros Auxilios (ficha) sin heridas: ofrecido en ${st}`, os.some(o => o.a === 'firstaid'), true); T(`Primeros Auxilios (Fixer) sin heridas: ofrecido en ${st}`, os.some(o => o.a === 'fixer' && o.slot === 0), true); T(`Médico sin heridas: ofrecido en ${st}`, os.some(o => o.a === 'contact' && o.slot === 0), st === 'avoid'); T(`Activo curar sin heridas: ofrecido en ${st}`, os.some(o => o.a === 'asset'), true); }
  const w0 = JSON.stringify(P.wounds); X.applyExec(S, P, { a: 'firstaid' }, 'end'); T('Primeros Auxilios sin heridas: sin efecto en heridas', JSON.stringify(P.wounds), w0); T('...pero la ficha queda usada', P.firstAid, true); }
console.log('ok', ok, 'fallos', bad); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
