// Oráculo independiente nº47 (auditoría nº29): Negocios, Casas Seguras y bonificaciones de grupo (págs. 13-14) sobre partidas reales IA-vs-IA.
// Cada visita: -1 cubo de Ingresos, el cubo queda en el hexágono del Plan (dinero al final / Ingreso inmediato), cierre con 2 visitas (1-3 jug.) o 3 (4-5), una sola visita por Negocio/Casa.
// Bonus de grupo (una vez): Negocios = Disco o Activo + perder 1 notoriedad; Casas Seguras = Disco o Activo + ganar Ingreso.
const E = require('../src/engine'); const K = E.K; const D = require('../src/defs');
const n = Number(process.argv[2] || 20), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const GROUPS = [['casino', 'bar', 'restaurant'], ['gym', 'nightclub', 'art']]; const SH = ['sh1', 'sh2', 'sh3'];
const gain = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.red++; } else if (c.blue > 0) { c.blue--; c.bottom++; } return c; };
const lose = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.blue++; } else if (c.red > 0) { c.red--; c.bottom++; } return c; };
const special = (P) => P.power === 'mrv' || (P.mission && P.mission.revealed && P.mission.card === 'B2');
// --- envolver los pasos de cubo para verificar la visita con el estado exacto antes/después
const wrap = (name, fn) => { const o = E.STEP[name].run; E.STEP[name].run = function (S, a) { const P = S.players[a.pid]; const pre = { cubes: P.cubes, money: P.money, vis: JSON.stringify(P.vis), bz: JSON.stringify(S.bizCubes), shc: JSON.stringify(S.shCubes), nP: S.players.length, closed: JSON.stringify(S.bizClosed) }; o.apply(this, arguments); fn(S, P, a, pre); }; };
wrap('bizCube', (S, P, a, pre) => { cv('biz'); const v = P.vis.biz[a.id]; const before = JSON.parse(pre.vis).biz[a.id];
  T('negocio: primera visita', before === undefined || before === null || before === false, true); T('negocio: -1 cubo', pre.cubes - P.cubes, 1);
  T('negocio: cubo anotado', S.bizCubes[a.id].includes(P.id), true); T('negocio: +1 cubo en la loseta', S.bizCubes[a.id].length - JSON.parse(pre.bz)[a.id].length, 1);
  const need = S.players.length >= 4 ? 3 : 2; T('negocio: cierra con ' + need, !!S.bizClosed[a.id], S.bizCubes[a.id].length >= need);
  if (v === 'I') { cv('biz_I'); T('negocio: Ingreso inmediato', P.money - pre.money, K.income(P)); } else T('negocio: dinero sin cobrar ahora', P.money, pre.money); });
wrap('shCube', (S, P, a, pre) => { cv('sh'); const before = JSON.parse(pre.vis).sh[a.id]; T('casa: primera visita', before === undefined || before === null || before === false, true); T('casa: -1 cubo', pre.cubes - P.cubes, 1); T('casa: cubo anotado', S.shCubes[a.id].includes(P.id), true);
  if (P.vis.sh[a.id] === 'I') { cv('sh_I'); T('casa: Ingreso inmediato', P.money - pre.money, K.income(P)); } else T('casa: dinero sin cobrar ahora', P.money, pre.money); });
const nb = {}; // bonificaciones ofrecidas por jugador y grupo
function bonus(S) {
  const p = S.pending, P = S.players[p.player], w = p.which; const g = w.t === 'biz' ? w.g : 's'; const key = S.__gid + ':' + P.id + ':' + w.t + g; nb[key] = (nb[key] || 0) + 1; T('bonus: una sola vez por grupo', nb[key], 1);
  if (w.t === 'biz') { T('bonus negocios: todo visitado', GROUPS[w.g].every(b => P.vis.biz[b]), true); T('bonus negocios: no cobrado antes', !P.vis.bonusBiz[w.g], true); } else { T('bonus casas: todas visitadas', SH.every(s => P.vis.sh[s]), true); T('bonus casas: no cobrado antes', !P.vis.bonusSh, true); }
  const locked = E.lockedAssets(P).length; const exp = [].concat(S.discSupply > 0 ? ['disc'] : [], locked ? ['unlock'] : []); T('bonus: opciones exactas', E.options(S).map(o => o.a).sort(), (exp.length ? exp : ['skip']).sort());
  for (const o of E.options(S)) { const C = K.clone(S); const Pc = C.players[p.player]; C.q.length = 0; E.act(C, o); cv('bonus_' + w.t + '_' + o.a);
    T('bonus: marcado', w.t === 'biz' ? Pc.vis.bonusBiz[w.g] : Pc.vis.bonusSh, true);
    if (o.a === 'disc') T('bonus disco: +1 disco, -1 reserva', [Pc.discs - P.discs, S.discSupply - C.discSupply], [1, 1]);
    if (o.a === 'unlock' && !special(P)) { if (w.t === 'biz') { T('bonus negocios activo: -1 notoriedad (+1 si el Activo sustituye una loseta)', [JSON.stringify(lose(P.cb)), JSON.stringify(gain(lose(P.cb)))].includes(JSON.stringify(Pc.cb)), true); T('bonus negocios: sin dinero', Pc.money, P.money); } else { T('bonus casas activo: +Ingreso', Pc.money - P.money, K.income(P)); T('bonus casas: notoriedad igual (+1 si el Activo sustituye una loseta)', [JSON.stringify(P.cb), JSON.stringify(gain(P.cb))].includes(JSON.stringify(Pc.cb)), true); } } } }
function takeKey(S) { const p = S.pending, ks = S.shKeys[p.id]; const opts = E.options(S); T('llave: colores disponibles', opts.map(o => o.color).sort(), [...new Set(ks)].sort());
  for (const o of opts) { const C = K.clone(S); const Pc = C.players[p.player]; E.act(C, o); cv('key'); const i = Number(p.id[2]) - 1; T('llave: en su espacio, boca arriba', Pc.keys[i] && [Pc.keys[i].color, Pc.keys[i].used], [o.color, false]); T('llave: -1 de la casa', C.shKeys[p.id].length, ks.length - 1); } }
// Casos sintéticos de la bonificación (turnEnd): cuándo se ofrece y cuándo no
{ const mk = (f) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 7, upgrade: { powers: false, missions: false } }); E.advance(S); S.opts.announce = false; const P = S.players[0]; P.human = false; f(P, S); S.turn = { pid: 0, stage: 'visit', path: [], av: { list: [] } }; S.pending = null; S.q = [{ s: 'turnEnd', a: { pid: 0 } }]; E.advance(S); return S.pending && S.pending.kind === 'bonus' ? JSON.stringify(S.pending.which) : null; };
  const all = (P, ids) => ids.forEach(b => P.vis.biz[b] = 'x'); const sh = (P) => SH.forEach(s => P.vis.sh[s] = 'x');
  T('grupo 1 completo → bonus', mk(P => all(P, GROUPS[0])), '{"t":"biz","g":0}'); T('grupo 2 completo → bonus', mk(P => all(P, GROUPS[1])), '{"t":"biz","g":1}');
  T('grupo 1 incompleto → nada', mk(P => all(P, GROUPS[0].slice(0, 2))), null); T('grupo 1 ya cobrado → nada', mk(P => { all(P, GROUPS[0]); P.vis.bonusBiz[0] = true; }), null);
  T('grupos mezclados (2+1) → nada', mk(P => all(P, ['casino', 'bar', 'gym', 'art'])), null);
  T('casas seguras completas → bonus', mk(P => sh(P)), '{"t":"sh"}'); T('casas 2 de 3 → nada', mk(P => { P.vis.sh.sh1 = 'x'; P.vis.sh.sh2 = 'x'; }), null); T('casas ya cobrado → nada', mk(P => { sh(P); P.vis.bonusSh = true; }), null);
  T('grupo 1 y casas: se ofrece primero el grupo', mk(P => { all(P, GROUPS[0]); sh(P); }), '{"t":"biz","g":0}'); }
{ for (const [which, supply, strip] of [[{ t: 'biz', g: 0 }, 5, false], [{ t: 'biz', g: 1 }, 0, false], [{ t: 'sh' }, 5, false], [{ t: 'sh' }, 0, false], [{ t: 'biz', g: 0 }, 0, true], [{ t: 'sh' }, 5, true]]) for (const bottom of [4, 0]) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 7, upgrade: { powers: false, missions: false } }); E.advance(S); S.opts.announce = false; const P = S.players[0]; P.power = 'claws'; P.mission = null; S.__gid = 'syn' + Math.random();
    GROUPS.flat().forEach(b => P.vis.biz[b] = 'x'); SH.forEach(s2 => P.vis.sh[s2] = 'x'); S.discSupply = supply; P.cb = { bottom, red: 4 - bottom, blue: 0 }; if (strip) { P.items = P.items.map(x => x && x.t === 'asset' ? null : x); P.contacts = P.contacts.map(x => x && x.t === 'asset' ? null : x); }
    S.turn = { pid: 0, stage: 'end', path: [], av: { list: [] } }; S.pending = { kind: 'bonus', player: 0, which }; bonus(S); } }
let gid = 0;
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [2, 3, 4, 5][g % 4]; const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); S.__gid = ++gid; let guard = 0;
  T('cierre según jugadores', S.closeAt, np >= 4 ? 3 : 2);
  while (!S.over && guard++ < 9000) { if (!S.pending) { E.advance(S); continue; } const k = S.pending.kind;
    if (k === 'bonus') bonus(S); else if (k === 'take_key') takeKey(S);
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
