// Oráculo independiente nº46 (auditoría nº28): TIENDA (pág. 15): bidón, hasta 2 Equipos distintos, colocación y sustitución (+1 notoriedad).
// Constantes escritas a mano del reglamento/mod: chaleco $2k, sombrero $2k, casco $2k, máscara $3k; 4 copias de cada uno; máx. 2 bidones por jugador.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 20), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const COST = { vest: 2, hat: 2, helmet: 2, gasmask: 3 };
const gain = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.red++; } else if (c.blue > 0) { c.blue--; c.bottom++; } return c; };
const special = (P) => P.power === 'mrv' || (P.mission && P.mission.revealed && P.mission.card === 'B2');
function gas(S) {
  const p = S.pending, P = S.players[p.player]; T('bidón: solo si <2 y hay en la tienda', P.gas < 2 && S.gasStore > 0, true);
  const C = K.clone(S); const Pc = C.players[p.player]; { const i = C.q.findIndex(x => x.s === 'turnEnd'); if (i >= 0) C.q.length = i; } E.act(C, { a: 'yes' }); cv('gas'); T('bidón: +1 jugador, -1 tienda, gratis', [Pc.gas, C.gasStore, Pc.money], [P.gas + 1, S.gasStore - 1, P.money]);
  const D = K.clone(S); E.act(D, { a: 'no' }); T('bidón no: nada', [D.players[p.player].gas, D.gasStore], [P.gas, S.gasStore]); }
function buy(S) {
  const p = S.pending, P = S.players[p.player]; const ds = P.power === 'dasilva' ? 1 : 0; const opts = E.options(S);
  const hasSpace = P.items.some(x => !x || x.t !== 'asset') && !(P.power === 'shadow' && P.items.every(x => x));
  const legal = (hasSpace ? Object.keys(COST) : []).filter(id => S.equip[id] > 0 && !p.bought.includes(id) && P.money >= COST[id] + ds).map(id => 'buy' + id).concat('skip').sort();
  T('equipo: opciones exactas', opts.map(o => o.a === 'buy' ? 'buy' + o.id : o.a).sort(), legal);
  T('equipo: máx. 2 compras', p.bought.length <= 1, true); T('equipo: sin copias agotadas', Object.keys(COST).every(id => S.equip[id] >= 0), true);
  for (const o of opts) { if (o.a !== 'buy') continue; const C = K.clone(S); const Pc = C.players[p.player]; { const i = C.q.findIndex(x => x.s === 'turnEnd'); if (i >= 0) C.q.length = i; } E.act(C, o); cv('buy_' + o.id);
    T(`compra ${o.id}: precio`, P.money - Pc.money, COST[o.id] + ds); T(`compra ${o.id}: stock -1`, S.equip[o.id] - C.equip[o.id], 1);
    T(`compra ${o.id}: hay sitio donde colocarla`, hasSpace, true); T(`compra ${o.id}: pide colocar o ya colocada`, (C.pending && C.pending.kind === 'place_item') || Pc.items.some(x => x && x.id === o.id) || (C.pending && C.pending.kind === 'buy_equip'), true); } }
function place(S) {
  const p = S.pending, P = S.players[p.player]; if (!p.item || p.item.t !== 'equip' || special(P)) return; const opts = E.options(S);
  const empties = P.items.map((s, i) => s ? -1 : i).filter(i => i >= 0); const repl = P.items.map((s, i) => s && s.t !== 'asset' ? i : -1).filter(i => i >= 0);
  if (P.power !== 'shadow') { const exp = (empties.length ? [empties[0] + 'v'] : []).concat(repl.map(i => i + 'r')).sort(); T('colocar: huecos exactos', opts.map(o => o.i + (o.repl ? 'r' : 'v')).sort(), exp); }
  for (const o of opts) { if (o.stack) continue; const C = K.clone(S); const Pc = C.players[p.player]; const cb0 = { ...P.cb }; const old = P.items[o.i]; { const i = C.q.findIndex(x => x.s === 'turnEnd'); if (i >= 0) C.q.length = i; } E.act(C, o); cv(o.repl ? 'repl' : 'vacío');
    T('colocar: queda el equipo', Pc.items[o.i] && Pc.items[o.i].id, p.item.id); if (o.repl) { T('sustituir: +1 notoriedad', Pc.cb, gain(cb0)); T('sustituir: había non-asset', old && old.t !== 'asset', true); } else { T('vacío: sin notoriedad', Pc.cb, cb0); T('vacío: estaba vacío', old, null); } } }
// Casos sintéticos exactos (sin sitio / sin existencias / Da Silva)
{ const mk = (power, items, money, stock) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 5, upgrade: { powers: true, missions: false } }); E.advance(S); const P = S.players[0]; P.power = power; P.items = items; P.money = money; for (const id of Object.keys(COST)) S.equip[id] = stock; S.pending = { kind: 'buy_equip', player: 0, n: 2, bought: [] }; return E.options(S).map(o => o.a === 'buy' ? 'buy' + o.id : o.a).sort(); };
  const eq = { t: 'equip', id: 'vest', used: false }, as = { t: 'asset', id: 'x', used: false };
  T('sin sitio (shadow, todo ocupado)', mk('shadow', [eq, eq, eq, eq, eq].slice(0, 5), 20, 4), ['skip']);
  T('sin sitio (todo Activos)', mk('claws', [as, as, as, as, as], 20, 4), ['skip']);
  T('con sitio (sustituir)', mk('claws', [eq, as, as, as, as], 20, 4), ['buygasmask', 'buyhat', 'buyhelmet', 'buyvest', 'skip']);
  T('sin existencias', mk('claws', [null, null, null, null, null], 20, 0), ['skip']);
  T('$2k: solo 2k', mk('claws', [null, null, null, null, null], 2, 4), ['buyhat', 'buyhelmet', 'buyvest', 'skip']);
  T('Da Silva con $2k: nada', mk('dasilva', [null, null, null, null, null], 2, 4), ['skip']);
  T('Da Silva con $4k: todo', mk('dasilva', [null, null, null, null, null], 4, 4), ['buygasmask', 'buyhat', 'buyhelmet', 'buyvest', 'skip']); }
{ const og = (gas, store) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 5, upgrade: { powers: false, missions: false } }); E.advance(S); S.players[0].gas = gas; S.gasStore = store; S.pending = null; S.opts.announce = false; S.q = [{ s: 'offerGas', a: { pid: 0 } }]; E.advance(S); return !!(S.pending && S.pending.kind === 'opt' && S.pending.what === 'gas'); };
  T('bidón con 0 → se ofrece', og(0, 5), true); T('bidón con 1 → se ofrece', og(1, 5), true); T('bidón con 2 → NO (máx. 2)', og(2, 5), false); T('tienda vacía → NO', og(0, 0), false); T('1 en tienda → sí', og(1, 1), true); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0;
  T('setup: 4 copias', Object.keys(COST).map(id => S.equip[id] <= 4).every(Boolean), true);
  while (!S.over && guard++ < 6000) { if (!S.pending) { E.advance(S); continue; } const k = S.pending.kind;
    if (k === 'opt' && S.pending.what === 'gas') gas(S); else if (k === 'buy_equip') buy(S); else if (k === 'place_item') place(S);
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
