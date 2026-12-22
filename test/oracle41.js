// Oráculo independiente nº41 (auditoría nº24): 2.ª tanda de mutación con operadores nuevos (OPS2, índices 300-520) → lagunas halladas.
// Puntuación de contactos con Esposas (pág. 22: descartas 1 Contacto por Esposa, aunque esté bajo ella), bono por grupos completos, uso de llaves/Ruby, reinicio diario, fin por cola vacía, Escapar con bots en la loseta.
const E = require('../src/engine'); const K = E.K; const X = require('../src/exec'); const EG = require('../src/endgame'); const PW = require('../src/powers');
let ok = 0, bad = 0; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; console.log('FALLO', n, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
function toTravel(seed) { const S = E.SETUP.setup({ players: Array.from({ length: 3 }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: { powers: true, missions: true } }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
function fresh(seed) { const S = toTravel(seed); const P = S.players[S.pending.player]; P.power = null; P.mission = null; P.money = 20; P.cubes = 4; P.cb = { bottom: 3, red: 0, blue: 6 }; P.contacts = [null, null, null, null, null]; P.items = [null, null, null, null, null]; P.discs = 1; S.discSupply = 5; S.q.length = 0; S.pending = null; return { S, P }; }
const CP = [0, 10, 30, 60, 100]; const card = (i) => ({ t: 'contact', id: 'c' + i, used: false, star: false, cost: 0, step: 'T' });
// ---- Puntos de contactos al final: (contactos C, esposas sobre carta W, esposas vacías D) → n = C + W − (W + D), tope 5 ----
for (const [C, W, D] of [[3, 0, 0], [3, 1, 0], [4, 1, 0], [2, 2, 1], [3, 2, 0], [5, 0, 0], [4, 0, 0], [2, 0, 1], [1, 0, 2], [2, 1, 1]]) {
  const { S, P } = fresh(3); P.escaped = true; const row = []; for (let i = 0; i < C; i++) row.push(card(i)); for (let i = 0; i < W; i++) row.push({ t: 'cuffs', card: card(90 + i) }); for (let i = 0; i < D; i++) row.push({ t: 'cuffs', card: null });
  P.contacts = [...row, ...Array(5 - row.length).fill(null)]; P.cuffs = W + D; const n = Math.max(0, Math.min(5, C + W - (W + D)));
  T(`contactos finales C${C} W${W} D${D}`, EG.score(S, P).contacts, n ? CP[n - 1] : 0); }
// ---- Bono por completar un grupo (DEC.bonus): disco o desbloquear; Negocios: pierdes 1 de notoriedad; Casas Seguras: ganas ingresos ----
for (const which of [{ t: 'biz', g: 0 }, { t: 'biz', g: 1 }, { t: 'sh' }]) for (const act of ['disc', 'unlock']) {
  const { S, P } = fresh(3); P.vis.bonusBiz = [false, false]; P.vis.bonusSh = false; P.items[2] = { t: 'asset', id: 'heal' }; const m0 = P.money, d0 = P.discs, s0 = S.discSupply;
  E.DEC.bonus.apply(S, { a: act }, { player: P.id, which });
  T(`bono ${which.t}${which.g != null ? which.g : ''}/${act}: marca`, which.t === 'biz' ? [P.vis.bonusBiz[which.g], P.vis.bonusBiz[1 - which.g], P.vis.bonusSh] : [P.vis.bonusBiz.join(), P.vis.bonusSh], which.t === 'biz' ? [true, false, false] : ['false,false', true]);
  T(`bono ${which.t}/${act}: disco`, [P.discs - d0, s0 - S.discSupply], act === 'disc' ? [1, 1] : [0, 0]);
  T(`bono ${which.t}/${act}: dinero`, P.money - m0, act === 'unlock' && which.t === 'sh' ? P.cubes : 0);
  T(`bono ${which.t}/${act}: notoriedad`, JSON.stringify(P.cb), JSON.stringify(act === 'unlock' && which.t === 'biz' ? { bottom: 2, red: 0, blue: 7 } : { bottom: 3, red: 0, blue: 6 }));
  T(`bono ${which.t}/${act}: pasos`, S.q.map(x => x.s).join(), act === 'unlock' ? 'unlockN,turnEnd' : 'turnEnd'); }
{ const { S, P } = fresh(3); S.discSupply = 0; P.items[2] = null; T('bono: sin discos ni bloqueados → solo saltar', E.DEC.bonus.options(S, { player: P.id }).map(o => o.a), ['skip']);
  S.discSupply = 3; T('bono: con disco → disco', E.DEC.bonus.options(S, { player: P.id }).map(o => o.a), ['disc']); P.items[2] = { t: 'asset', id: 'heal' }; T('bono: con disco y bloqueado → ambos', E.DEC.bonus.options(S, { player: P.id }).map(o => o.a), ['disc', 'unlock']); }
// ---- Llaves y Ruby (useKey) ----
{ const { S, P } = fresh(3); P.keys = [{ used: false }, { used: false }]; E.STEP.useKey.run(S, { pid: P.id, k: { k: 'key', i: 1 } }); T('llave: gira la elegida', P.keys.map(k => k.used), [false, true]);
  P.unlocked = [{ id: 'x', used: false }, { id: 'y', used: false }]; E.STEP.useKey.run(S, { pid: P.id, k: { k: 'master', i: 0 } }); T('llave maestra: gira la elegida', P.unlocked.map(u => u.used), [true, false]);
  P.cb = { bottom: 3, red: 0, blue: 6 }; E.STEP.useKey.run(S, { pid: P.id, k: { k: 'ruby' } }); T('Ruby: +2 notoriedad', P.cb, { bottom: 1, red: 2, blue: 6 }); }
// ---- Reinicio diario ----
{ const { S, P } = fresh(3); P.mission = { card: 'B1', revealed: true, ab: 2, used: true }; P.extraDay = 2; P.mCostFree = true; P.unlocked = [{ id: 'a', used: true, shUsed: true }]; PW.newDay(S);
  T('nuevo día: misión disponible', P.mission.used, false); T('nuevo día: extras a 0', P.extraDay, 0); T('nuevo día: coste libre apagado', P.mCostFree, false); T('nuevo día: escudos listos', P.unlocked[0].shUsed, false); T('nuevo día: activo usado se conserva', P.unlocked[0].used, true); }
// ---- Cola vacía = fin de partida ----
{ const { S } = fresh(3); S.q.length = 0; S.pending = null; S.over = false; E.advance(S); T('cola vacía → S.over', S.over, true); }
console.log('ok', ok, 'fallos', bad);
