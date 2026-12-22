// Oráculo independiente nº38 (auditoría nº21): 6.ª tanda de MUTACIÓN (índices 662-827, semilla 9) → lagunas halladas.
// Activos Acción Extra / Documentación con 0,1,2 discos en la reserva; Bidón de gasolina (+1 PM exacto, solo en viaje); poder Bones (1 bidón si queda en la tienda).
const E = require('../src/engine'); const X = require('../src/exec'); const PW = require('../src/powers');
let ok = 0, bad = 0; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; console.log('FALLO', n, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
function toTravel(seed) { const S = E.SETUP.setup({ players: Array.from({ length: 3 }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: { powers: true, missions: true } }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
for (const seed of [3, 12]) {
  const S = toTravel(seed); const P = S.players[S.pending.player]; P.money = 99; P.power = null; P.mission = null;
  const offered = (id, stage) => { if (id === 'extra') { P.unlocked = [{ id, used: false }]; return X.execOptions(S, P, stage).filter(o => o.a === 'asset' && o.idx === 0).length > 0; } P.items = [{ t: 'fixer', id, used: false }, null, null, null, null]; return X.execOptions(S, P, stage).filter(o => o.a === 'fixer' && o.slot === 0).length > 0; };
  for (const [disc, exp] of [[0, false], [1, true], [2, true], [8, true]]) { S.discSupply = disc;
    T(`Acción Extra con ${disc} discos`, offered('extra', 'travel'), exp); T(`Documentación con ${disc} discos`, offered('idcard', 'travel'), exp); }
  T('Bidón: se ofrece en viaje', offered('gascan', 'travel'), true); T('Bidón: no fuera de viaje', offered('gascan', 'main'), false);
  const mp0 = S.turn.mp; P.items = [{ t: 'fixer', id: 'gascan', used: false }, null, null, null, null]; X.applyExec(S, P, { a: 'fixer', slot: 0 }); T('Bidón: +1 PM exacto', S.turn.mp - mp0, 1);
}
// Bones: recibe 1 Bidón de la tienda solo si queda alguno
for (const [store, expGas, expStore] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [6, 1, 5]]) {
  const S = toTravel(5); const P = S.players[0]; P.gas = 0; S.gasStore = store; S.powerPool = ['bones']; PW.DEC ? 0 : 0;
  E.DEC.pick_power.apply(S, { a: 'power', id: 'bones' }, { player: 0 }); T(`Bones con ${store} bidones en tienda`, [P.gas, S.gasStore], [expGas, expStore]); }
console.log('ok', ok, 'fallos', bad);
