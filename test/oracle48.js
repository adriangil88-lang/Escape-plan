// Oráculo independiente nº48 (auditoría nº30): HERIDAS y ESPOSAS (págs. 8 y 13) en partidas reales IA-vs-IA + casos sintéticos exactos.
// Regla: cada Herida mueve un cubo Verde→Rojo; con la caja Verde vacía: tomar una Esposa (espacio libre más a la derecha; cubre un Contacto o descarta un Activo a elección)
// y mover un cubo Rojo→Verde. Varias Heridas se resuelven una a una. Solo hay 5 espacios y 10 cartas de Esposas en total.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
// Modelo independiente
function model(st, k, supply) { let { green, red, cuffs } = st; for (let i = 0; i < k; i++) { if (green > 0) { green--; red++; } else { if (cuffs < 5 && supply > 0) { cuffs++; supply--; } red--; green++; } } return { green, red, cuffs }; }
const cnt = (P) => { const c = P.contacts; return { real: c.filter(x => x && (x.t === 'contact' || (x.t === 'cuffs' && x.card))).length, cuffCards: c.filter(x => x && x.t === 'cuffs').length, assets: c.concat(P.items).filter(x => x && x.t === 'asset').length }; };
const supplyOf = (S) => 10 - S.players.reduce((a, p) => a + p.cuffs, 0);
const deferred = {}; const origTW = E.takeWound;
E.takeWound = function (S, P, k = 1) { const pre = { green: P.wounds.green, red: P.wounds.red, cuffs: P.cuffs }; const sup = supplyOf(S); const c0 = cnt(P); origTW.apply(this, arguments); cv('herida' + Math.min(k, 4));
  const exp = model(pre, k, sup); const rec = { exp, c0, P, S, k, pre };
  if (S.pending && S.pending.kind === 'cuff_asset') { deferred[P.id] = rec; cv('elige_activo'); } else check(rec); };
function check(r) { const P = r.P; const got = { green: P.wounds.green, red: P.wounds.red, cuffs: P.cuffs }; T('heridas/esposas tras ' + r.k + ' herida(s)', got, r.exp); T('3 cubos siempre', P.wounds.green + P.wounds.red, 3);
  const c1 = cnt(P); T('cartas de esposa = P.cuffs', c1.cuffCards, P.cuffs); T('un Contacto nunca se pierde (queda cubierto)', c1.real, r.c0.real);
  T('Activos perdidos ≤ esposas nuevas', r.c0.assets - c1.assets <= r.exp.cuffs - r.pre.cuffs, true); T('esposas ≤ 5', P.cuffs <= 5, true); T('esposas en juego ≤ 10', 10 - supplyOf(r.S) <= 10 && supplyOf(r.S) >= 0, true); }
// --- sintéticos exactos
{ const mk = (w, cuffsOthers) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 3, upgrade: { powers: false, missions: false } }); E.advance(S); S.opts.announce = false; S.pending = null; S.q = []; const P = S.players[0]; P.wounds = w; P.contacts = [null, null, null, null, null]; P.items = [null, null, null, null, null]; if (cuffsOthers) S.players[1].cuffs = cuffsOthers; return [S, P]; };
  let [S, P] = mk({ green: 0, red: 3 }); origTW(S, P, 3); T('ejemplo del libro (Claws): 3 rojas + 3 heridas', [P.wounds.green, P.wounds.red, P.cuffs], [1, 2, 2]);
  [S, P] = mk({ green: 3, red: 0 }); origTW(S, P, 1); T('1 herida con verdes', [P.wounds.green, P.wounds.red, P.cuffs], [2, 1, 0]);
  [S, P] = mk({ green: 3, red: 0 }); origTW(S, P, 4); T('4 heridas desde 3 verdes', [P.wounds.green, P.wounds.red, P.cuffs], [1, 2, 1]);
  [S, P] = mk({ green: 3, red: 0 }); origTW(S, P, 7); T('7 heridas desde 3 verdes', [P.wounds.green, P.wounds.red, P.cuffs], [0, 3, 2]);
  [S, P] = mk({ green: 0, red: 3 }); P.cuffs = 5; P.contacts = [{ t: 'cuffs', card: null }, { t: 'cuffs', card: null }, { t: 'cuffs', card: null }, { t: 'cuffs', card: null }, { t: 'cuffs', card: null }]; origTW(S, P, 1); T('5 esposas: no hay sexto espacio, el cubo vuelve igual', [P.wounds.green, P.wounds.red, P.cuffs], [1, 2, 5]);
  [S, P] = mk({ green: 0, red: 3 }, 10); origTW(S, P, 1); T('reserva de 10 esposas agotada: solo cubo', [P.wounds.green, P.wounds.red, P.cuffs], [1, 2, 0]);
  [S, P] = mk({ green: 0, red: 3 }); P.contacts = [null, null, null, null, { t: 'contact', id: 'x', card: 'x' }]; origTW(S, P, 1); T('Esposa cubre el Contacto de la derecha', [P.cuffs, P.contacts.filter(x => x && x.t === 'cuffs' && x.card).length, cnt(P).real], [1, 1, 1]);
  [S, P] = mk({ green: 0, red: 3 }); P.contacts = [null, null, null, null, { t: 'asset', id: 'idcard2' }]; P.items = [{ t: 'equip', id: 'vest' }, null, null, null, null]; origTW(S, P, 1); T('Activo sobre la esposa con huecos libres: se decide (pending)', [S.pending && S.pending.kind, S.pending && S.pending.canKeep], ['cuff_asset', true]);
  [S, P] = mk({ green: 0, red: 3 }); P.contacts = [{ t: 'contact', id: 'a', card: 'a' }, { t: 'contact', id: 'b', card: 'b' }, { t: 'contact', id: 'c', card: 'c' }, { t: 'contact', id: 'd', card: 'd' }, { t: 'asset', id: 'idcard2' }]; origTW(S, P, 1); T('Activo y sin hueco: se pierde el Activo', [S.pending, P.cuffs, cnt(P).assets], [null, 1, 0]); }
let gid = 0;
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [2, 3, 4, 5][g % 4]; const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 9000) { if (!S.pending) { E.advance(S); continue; }
    if (S.pending.kind !== 'cuff_asset') for (const id of Object.keys(deferred)) { if (deferred[id].S === S) { check(deferred[id]); delete deferred[id]; } }
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } for (const id of Object.keys(deferred)) delete deferred[id]; }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
