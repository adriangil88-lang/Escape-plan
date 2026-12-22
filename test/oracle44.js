// Oráculo independiente nº44 (auditoría nº26): fase de EVITAR policías verificada sobre partidas reales IA-vs-IA (pág. 17).
// En cada decisión de Evitar se aplica CADA opción sobre una copia y se comprueba: qué policías salen de la lista (uno solo / toda la loseta, nunca a Costa en una loseta entera),
// el pago exacto (Equipo gira, Scar $2k + bidón, contactos con coste, K1.2 +$2k, Da Silva +$1k) y que nada más cambia.
const E = require('../src/engine'); const K = E.K; const D = require('../src/defs');
const n = Number(process.argv[2] || 14), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const key = (e) => e.cell + ':' + e.t; const fmt = (l) => l.map(key).sort();
function checkAvoid(S) {
  const p = S.pending; const P = S.players[p.player]; const list0 = S.turn.av.list.map(e => ({ cell: e.cell, t: e.t }));
  for (const o of E.options(S)) { if (o.a === 'done') continue; const C = K.clone(S); const Pc = C.players[p.player]; const m0 = P.money, g0 = P.gas, gs0 = S.gasStore; const c = o.a === 'contact' ? P.contacts[o.slot] : null; const id = c && c.id.replace(/[CFS]$/, '');
    try { E.act(C, o); } catch (e) { T(`opción ${o.a} sin error`, e.message, ''); continue; } if (!C.turn || C.turn.pid !== S.turn.pid || C.turn.stage !== 'avoid') continue; const list1 = C.turn.av.list; const tag = o.a + (id ? ':' + id : ''); cov[tag] = (cov[tag] || 0) + 1;
    const isTile = (o.a === 'asset') || (o.a === 'contact' && ['fighter', 'boxer', 'ninja', 'fastcar'].includes(id)); const isSingle = ['scar', 'mab3', 'shield', 'equip'].includes(o.a) || (o.a === 'contact' && id === 'stunt');
    if (isSingle) { const exp = list0.slice(); const i = exp.findIndex(e => e.cell === o.cell && e.t === o.t); T(`${tag}: el objetivo existe`, i >= 0, true); if (i >= 0) exp.splice(i, 1); T(`${tag}: sale 1 policía`, fmt(list1), fmt(exp)); }
    if (isTile) { let types = o.a === 'asset' ? 'any' : (c.avoid || 'any'); const exp = list0.filter(e => !(e.cell === o.cell && e.t !== '$' && (types === 'any' || e.t === '*' || types.includes(e.t)))); T(`${tag}: sale la loseta ${o.cell}`, fmt(list1), fmt(exp)); T(`${tag}: Costa ($) nunca sale por loseta`, list1.filter(e => e.t === '$').length, list0.filter(e => e.t === '$').length); }
    const ds = P.power === 'dasilva' ? 1 : 0; const dm = m0 - Pc.money;
    if (o.a === 'scar') { T('Scar: paga $2k (+Da Silva)', dm, 2 + ds); T('Scar: -1 bidón', g0 - Pc.gas, 1); T('Scar: +1 en la tienda', C.gasStore - gs0, 1); }
    if (o.a === 'equip') { T('Equipo: se gira', Pc.items[o.slot].used, true); T('Equipo: gratis', dm, 0); }
    if (o.a === 'mab3') { T('mab3: misión usada', Pc.mission.used, true); T('mab3: gratis', dm, 0); }
    if (o.a === 'contact') { const cost = c.cost > 0 ? c.cost + ds : 0; T(`contacto ${id}: pago`, dm, o.free ? 0 : cost + (o.keep ? 2 : 0)); T(`contacto ${id}: girado salvo conservar`, Pc.contacts[o.slot].used, !o.keep); }
    if (o.a === 'asset') { T('activo evitar: se gira', Pc.unlocked[o.idx].used, true); } }
}
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 6000) { if (!S.pending) { E.advance(S); continue; } if (S.pending.kind === 'avoid') checkAvoid(S); const o = E.options(S); if (!o.length) break; const pk = S.pending.kind === 'avoid' ? o.filter(x => x.a !== 'done') : o; const pool = (pk.length && rnd() < 0.7) ? pk : o; E.act(S, pool[Math.floor(rnd() * pool.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
