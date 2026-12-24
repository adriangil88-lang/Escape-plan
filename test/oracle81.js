// Oráculo independiente nº81 (auditoría nº63): lo que dejó sin vigilar la mutación semilla 6301.
//  · Desbloquear un Activo que no está en tus huecos: devuelve false y no cambia nada (pág. 15).
//  · Contacto Helicóptero (Chopper): sólo salta; NO da un disco de Acción Extra (eso es el Contacto Fixer).
//  · Fixer Motocicleta: se usa como un miembro de banda — cada opción es una habilidad de banda concreta, nunca una opción vacía añadida.
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
// ---- unlockAsset ----
{ const S = mk(3); const P = S.players[0]; P.items = [{ t: 'equip', id: 'e', used: false }, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.unlocked = [];
  const snap = JSON.stringify(P); T('desbloquear un Activo ausente devuelve false', E.unlockAsset(S, P, 'moveF'), false); T('...y no cambia nada', JSON.stringify(P), snap);
  P.items = [{ t: 'asset', id: 'moveF' }, { t: 'equip', id: 'e', used: false }, null, null, null]; const r = E.unlockAsset(S, P, 'moveF'); T('desbloquear un Activo presente: se libera el hueco y queda desbloqueado', [P.items.some(x => x && x.t === 'asset' && x.id === 'moveF'), P.unlocked.some(u => u.id === 'moveF'), r !== false], [false, true, true]); }
// ---- Chopper y Motocicleta ----
let cho = 0, mot = 0;
for (const seed of [2, 9, 21, 33]) { const S = mk(seed); grow(S, 10, lcg(seed)); const g = K.G(S); const P = S.players[0]; P.power = 'bones'; P.money = 99; P.gas = 0; P.items = [null, null, null, null, null]; P.unlocked = []; S.pending = { kind: 'travel', player: 0 };
  const n = g.nodes.find(m => m.kind === 'land'); const mkT = (st) => ({ pid: 0, stage: st, mp: 3, pos: n.key, start: n.key, left: {}, path: [n.key], subwayBonus: false, noMove: false, jetski: false, jetskiBody: null, steps: 0, moved: false, av: { list: [] }, reserve: 0 });
  for (const id of ['chopper', 'chopper2']) { P.contacts = [{ t: 'contact', id, used: false, cost: 0, step: 'T', star: id === 'chopper2' }, null, null, null, null]; S.turn = mkT('travel');
    const o = X.execOptions(S, P, 'travel').find(x => x.a === 'contact' && x.slot === 0 && x.to != null); if (!o) continue; const d0 = [P.discs, S.discSupply, P.wounds.red, P.money, JSON.stringify(P.cb)]; X.applyExec(S, P, o, 'travel'); T(`${id}: no toca discos ni heridas`, [P.discs, S.discSupply, P.wounds.red], [d0[0], d0[1], d0[2]]); if (id === 'chopper') T('chopper (sin estrella): no toca la notoriedad', JSON.stringify(P.cb), d0[4]); cho++; }
  P.contacts = [null, null, null, null, null]; P.items = [{ t: 'fixer', id: 'motorcycle', used: false }, null, null, null, null];
  for (const st of ['travel', 'avoid', 'main', 'end']) { S.turn = mkT(st); const os = X.execOptions(S, P, st).filter(x => x.slot === 0); T(`Fixer Motocicleta en ${st}: todas las opciones son habilidades de banda`, os.every(x => x.ab !== undefined), true); mot += os.length; } }
T('casos Chopper y Motocicleta ejecutados', cho > 0 && mot > 0, true);
console.log('ok', ok, 'fallos', bad, 'chopper', cho, 'moto', mot); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
