// Oráculo independiente nº40 (auditoría nº23): tanda de MUTACIÓN con operadores nuevos (=== por !==, true/false, break;, .some/.every, +/-) → lagunas halladas.
// Efecto EXACTO y AISLADO de cada Contacto / Fixer / Activo al usarlo: solo cambia lo que dice la carta (sin caídas de un `case` al siguiente).
const E = require('../src/engine'); const X = require('../src/exec'); const K = E.K;
let ok = 0, bad = 0; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; console.log('FALLO', n, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
function toTravel(seed) { const S = E.SETUP.setup({ players: Array.from({ length: 3 }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: { powers: true, missions: true } }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
const snap = (S, P) => ({ money: P.money, red: P.wounds.red, green: P.wounds.green, discs: P.discs, supply: S.discSupply, cb: JSON.stringify(P.cb), mp: S.turn.mp, pos: S.turn.pos, noMove: !!S.turn.noMove, jetski: !!S.turn.jetski, q: S.q.map(x => x.s).join(), pending: S.pending ? S.pending.kind : null });
function fresh(seed) { const S = toTravel(seed); const P = S.players[S.pending.player]; P.power = null; P.mission = null; P.money = 20; P.cubes = 4; P.wounds = { green: 1, red: 2 }; P.cb = { bottom: 3, red: 0, blue: 6 }; P.contacts = [null, null, null, null, null]; P.items = [null, null, null, null, null]; P.discs = 1; S.discSupply = 5; S.q.length = 0; S.turn.noMove = false; S.turn.jetski = false; return { S, P }; }
function check(name, setup, act, over, extra) { for (const seed of [3, 12]) { const { S, P } = fresh(seed); setup(S, P); const before = snap(S, P); const exp = Object.assign({}, before, typeof over === 'function' ? over(S, P, before) : over); X.applyExec(S, P, act(S, P)); const got = snap(S, P); T(`${name} [semilla ${seed}]`, got, exp); if (extra) extra(S, P); } }
const fx = (id) => (S, P) => { P.items[0] = { t: 'fixer', id, used: false }; };
const ct = (id) => (S, P) => { P.contacts[0] = { id, cost: 0, step: 'T', t: 'contact', used: false, star: false }; };
const AF = () => ({ a: 'fixer', slot: 0 }), AC = () => ({ a: 'contact', slot: 0 });
// ---- Fixers ----
check('Fixer Primeros auxilios', fx('firstaid'), AF, { red: 1, green: 2 });
check('Fixer Teléfono', fx('telephone'), AF, { q: 'takeContact' });
check('Fixer Disfraz', fx('disguise'), AF, { cb: JSON.stringify({ bottom: 2, red: 0, blue: 7 }) });
check('Fixer Documentación', fx('idcard'), AF, { discs: 2, supply: 4 });
check('Fixer Caja fuerte (+ingresos)', fx('safe'), AF, { money: 24 });
check('Fixer Bidón', fx('gascan'), AF, (S) => ({ mp: S.turn.mp + 1 }));
check('Fixer Bebida energética (sin efectos propios)', (S, P) => { fx('energydrink')(S, P); P.contacts[1] = { id: 'informer', cost: 0, step: 'T', t: 'contact', used: true, star: false }; P.items[1] = { t: 'equip', id: 'vest', used: true }; }, AF, {}, (S, P) => { T('Bebida: contacto vuelve a estar listo', P.contacts[1].used, false); T('Bebida: equipo vuelve a estar listo', P.items[1].used, false); });
// ---- Contactos ----
check('Contacto Informante', ct('informer'), AC, { cb: JSON.stringify({ bottom: 2, red: 0, blue: 7 }) });
check('Contacto Almacén (+ingresos)', ct('generalstore'), AC, { money: 24 });
check('Contacto Falsificador (+1 disco)', ct('fixer'), AC, { discs: 2, supply: 4 });
check('Contacto Moto acuática', ct('jetski'), AC, { jetski: true });
check('Contacto Médico', ct('medic'), AC, { red: 1, green: 2 });
check('Contacto Espía 1 (roba contacto)', ct('spy1'), AC, { q: 'takeContact', pending: null });
check('Contacto Espía 3 (desbloquea 1)', ct('spy3'), AC, { q: 'unlockN' });
check('Contacto Espía 2 (refresca)', (S, P) => { ct('spy2')(S, P); P.contacts[1] = { id: 'informer', cost: 0, step: 'T', t: 'contact', used: true, star: false }; P.items[1] = { t: 'equip', id: 'vest', used: true }; }, AC, {}, (S, P) => { T('Espía 2: contacto ajeno listo', P.contacts[1].used, false); T('Espía 2: equipo listo', P.items[1].used, false); T('Espía 2: él queda girado', P.contacts[0].used, true); });
check('Contacto Medevac', ct('medevac'), AC, (S) => ({ pos: S.hospitalKey, noMove: true }), (S, P) => { T('Medevac: último nodo del recorrido = hospital', S.turn.path[S.turn.path.length - 1], S.hospitalKey); });
// Da Silva: +$3k de ingresos también en Caja fuerte y Almacén
check('Caja fuerte con Da Silva', (S, P) => { fx('safe')(S, P); P.power = 'dasilva'; }, AF, { money: 27 });
check('Almacén con Da Silva (coste 0 + $1k de más no aplica a coste 0)', (S, P) => { ct('generalstore')(S, P); P.power = 'dasilva'; }, AC, { money: 27 });
// Activos: Curar y Acción Extra
check('Activo Curar', (S, P) => { P.unlocked = [{ id: 'heal', used: false }]; }, () => ({ a: 'asset', idx: 0 }), (S, P, b) => ({ red: 1, green: 2, money: b.money - K.cost(P, 5) }));

// Medevac: marca la loseta de origen como abandonada
for (const seed of [3, 12]) { const { S, P } = fresh(seed); ct('medevac')(S, P); const cell = K.cellOfKey(S.turn.pos); S.turn.left = {}; X.applyExec(S, P, AC()); T(`Medevac: loseta de origen abandonada [${seed}]`, S.turn.left[cell], true); }
// Opciones: cada contacto se ofrece UNA sola vez (sin caídas entre `case`) y solo si su condición se cumple (paso T = en viaje)
const cnt = (S, P, id, stage) => { P.contacts[0] = { id, cost: 0, step: 'T', t: 'contact', used: false, star: false }; return X.execOptions(S, P, stage).filter(o => o.a === 'contact' && o.slot === 0).length; };
for (const seed of [3, 12]) {
  const { S, P } = fresh(seed); P.items[2] = { t: 'asset', id: 'heal' }; const lk = E.lockedAssets(P).length;
  T(`hay activos bloqueados [${seed}]`, lk > 0, true);
  T('Espía 2: 1 opción', cnt(S, P, 'spy2', 'travel'), 1); T('Espía 3 con bloqueados: 1 opción', cnt(S, P, 'spy3', 'travel'), 1);
  P.items[2] = null; T('Espía 3 sin bloqueados: ninguna', cnt(S, P, 'spy3', 'travel'), 0);
  P.wounds = { green: 3, red: 0 }; T('Médico sin heridas rojas: se ofrece igualmente (regla literal «Heal 1 Wound», sin efecto)', cnt(S, P, 'medic', 'travel'), 1);
  P.wounds = { green: 1, red: 2 }; T('Médico con heridas rojas: 1', cnt(S, P, 'medic', 'travel'), 1);
  P.cb = { bottom: 0, red: 0, blue: 9 }; T('Informante sin cubos abajo/rojos: se puede usar igualmente (sin efecto)', cnt(S, P, 'informer', 'travel'), 1);
  P.cb = { bottom: 2, red: 0, blue: 7 }; T('Informante con cubos: 1', cnt(S, P, 'informer', 'travel'), 1);
  T('Generalstore: 1', cnt(S, P, 'generalstore', 'travel'), 1); T('Moto acuática: 1', cnt(S, P, 'jetski', 'travel'), 1);
  S.turn.jetski = true; T('Moto acuática ya usada: ninguna', cnt(S, P, 'jetski', 'travel'), 0);
}

// ---- Claws: extra n fichas (pagando n × $2k) → se roban base + n (n = 0,1,2) ----
{ const PWm = require('../src/powers');
  for (const [base, n] of [[1, 0], [1, 1], [1, 2], [2, 1]]) { const { S, P } = fresh(3); P.money = 20; P.power = 'claws'; const id = Object.keys(S.exitStack)[0]; S.exitStack[id] = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((x, i) => i + 1); const m0 = P.money; S.q.length = 0;
    E.DEC.claws.apply(S, { a: 'extra', n }, { player: P.id, src: 'exit', id, base, max: 2 }); const st = S.q[0]; T(`Claws base ${base} +${n}: fichas robadas`, [st.s, st.a.drawn.length], ['exitChoose', base + n]); T(`Claws +${n}: paga $${2 * n}k`, m0 - P.money, 2 * n); T(`Claws: pila baja ${base + n}`, S.exitStack[id].length, 6 - base - n); } }
// ---- Misiones: al empezar nadie tiene la misión revelada ----
{ const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }, { name: 'c', human: true }], seed: 9, upgrade: { missions: true } }); E.advance(S); const hs = S.players.filter(p => !p.bot);
  T('misiones: ninguna revelada al inicio', hs.map(p => !!(p.mission && p.mission.revealed)), hs.map(() => false)); T('misiones: habilidad 0 y sin usar', hs.map(p => [p.mission.ab, p.mission.used]), hs.map(() => [0, false])); T('misiones: cartas distintas', new Set(hs.map(p => p.mission.card)).size, hs.length); }
// ---- Fin de partida: S.over verdadero y resultado calculado ----
{ const { S, P } = fresh(3); for (const q of S.players) q.escaped = true; S.q.length = 0; E.STEP.endGame.run(S, {}); T('fin de partida: S.over', S.over, true); T('fin de partida: hay resultado', !!S.result && Array.isArray(S.result.winners), true); }
// ---- Cajón / Salida: con fichas iguales no hay decisión; con distintas se ofrece elegir ----
for (const [drawn, expPending] of [[[4, 4], false], [[3, 5], true], [[2], false]]) { const { S, P } = fresh(3); S.q.length = 0; S.pending = null; const colors = Object.keys(S.lockers); const color = colors[0];
  try { E.STEP.lockerChoose.run(S, { pid: P.id, color, drawn: drawn.slice() }); T(`Cajón ${drawn}: ¿decisión pendiente?`, !!(S.pending && S.pending.kind === 'locker_choose'), expPending); } catch (e) { T(`Cajón ${drawn}: sin error (${e.message})`, 0, 1); } }
for (const [drawn, expPending] of [[[4, 4], false], [[3, 5], true], [[2], false]]) { const { S, P } = fresh(3); S.q.length = 0; S.pending = null; const id = Object.keys(S.exitStack)[0]; S.exitStack[id] = [];
  try { E.STEP.exitChoose.run(S, { pid: P.id, id, drawn: drawn.slice() }); T(`Salida ${drawn}: ¿decisión pendiente?`, !!(S.pending && S.pending.kind === 'exit_choose'), expPending); } catch (e) { T(`Salida ${drawn}: sin error (${e.message})`, 0, 1); } }

// ---- Puntuación de Teniente Costa (negocios/casas con 'x' del plan + contactos 0/10/30/60/100 + pilas de losetas + penalización de notoriedad) ----
{ const D = require('../src/defs'); const EG = require('../src/endgame');
  for (const [nCards, lvl] of [[0, 1], [1, 2], [3, 3], [5, 4]]) {
    const S = E.SETUP.setup({ players: [{ name: 'a', human: true }], seed: 3, upgrade: {} }); const W = S.players.find(p => p.bot === 'costa'); W.plan = 0; const plan = D.ESCAPE_PLANS[0];
    const b = D.BIZ.find(x => plan[x] !== 'I'); W.vis = { biz: { [b]: true }, sh: {}, bonusBiz: [false, false], bonusSh: false }; W.costaCards = Array.from({ length: nCards }, () => ({})); W.level = lvl;
    W.pile = [{ val: 5, g: 1 }, { val: 7, g: 1 }, { val: 4, g: 2 }]; const sc = EG.score(S, W);
    const expC = [0, 10, 30, 60, 100][nCards - 1] || 0; const pen = { A: [0, 10, 30, 40, 60, 80, 100], B: [0, 10, 30, 50, 80, 100] }[S.side][lvl - 1];
    T(`Costa ${nCards} cartas: puntos de contactos`, sc.contacts, expC); T('Costa: losetas = mejor de cada pila (7+4)', sc.tiles, 11); T(`Costa nivel ${lvl}: penalización`, sc.noto, -pen); T('Costa: plan = valor del negocio visitado', sc.plans, plan[b]);
    T('Costa: total = planes + contactos + losetas − penalización', sc.total, plan[b] + expC + 11 - pen); } }
// ---- Habilidad de misión «tomar contacto» (K2.2 / mabcontact): se marca como usada y roba un contacto ----
{ const { S, P } = fresh(3); P.mission = { card: 'K2', revealed: true, ab: 2, used: false }; S.q.length = 0; X.applyExec(S, P, { a: 'mabcontact' }); T('mabcontact: marca la habilidad usada', P.mission.used, true); T('mabcontact: roba un contacto', S.q.map(x => x.s).join(), 'takeContact'); }
console.log('ok', ok, 'fallos', bad);
