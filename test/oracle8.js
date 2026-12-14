// Oráculo independiente nº8: LEYES DE CONSERVACIÓN. Ninguna ficha, cubo, loseta o carta se crea ni se pierde salvo por reglas que lo permiten.
// Los totales son los del listado de componentes del reglamento (transcritos a mano); solo se lee el estado público tras cada acción.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const D = require('../src/defs'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 40), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 300) }; v.n++; };
const sumv = o => Object.values(o).reduce((a, b) => a + b, 0);
const TYPES = ['F', 'C', 'S'];
function officersCount(S) { const c = { F: 0, C: 0, S: 0 }; const add = a => (a || []).forEach(t => { c[t]++; });
  for (const k in S.officers) add(S.officers[k]); for (const l in S.display) if (S.display[l]) add(S.display[l].off); add(S.bag); return c; }
function snapshot(S) {
  const humans = S.players.filter(p => !p.bot);
  const held = (pred) => { let n = 0; for (const P of S.players) { for (const it of P.items) if (it) { if (pred(it)) n++; if (it.with && pred(it.with)) n++; } } return n; };
  const contactsHeld = S.players.reduce((n, P) => n + P.contacts.filter(c => c && c.t === 'contact').length, 0) + S.players.reduce((n, P) => n + (P.costaCards ? P.costaCards.length : 0), 0);
  return { off: officersCount(S), contacts: S.contactDeck.length + S.contactDisplay.length + contactsHeld, keys: sumv(Object.fromEntries(Object.entries(S.shKeys).map(([k, v]) => [k, v.length]))) + S.players.reduce((n, P) => n + P.keys.filter(Boolean).length, 0),
    lockers: S.lockers.black.length + S.lockers.green.length + S.lockers.brown.length + held(i => i.t === 'locker') + S.players.reduce((n, P) => n + (P.pile || []).filter(t => !t.exit).length, 0),
    fixers: S.fixers.length + held(i => i.t === 'fixer'), equip: sumv(S.equip) + held(i => i.t === 'equip'), exits: S.exitFree.reduce((n, s) => n + s.length, 0) + [1, 2, 3].reduce((n, k) => n + (S.exitStack[k] ? S.exitStack[k].length : 0), 0) + held(i => i.t === 'exit') + S.players.reduce((n, P) => n + (P.pile || []).filter(t => t.exit).length, 0) };
}
function check(S, b, act, init) {
  const where = `d${S.day}p${S.part} ${S.pending && S.pending.kind} ${act && act.a}`;
  const a = snapshot(S); const stable = !(S.pending && ['place_item', 'locker_choose', 'exit_choose'].includes(S.pending.kind)); // una loseta robada y aún sin colocar está «en vuelo»
  // oficiales: nunca aumentan; solo bajan con Snitch; ≤10 por tipo; nunca 2 del mismo tipo en una loseta; ninguno en el Hospital
  for (const t of TYPES) { if (a.off[t] > b.off[t]) V('POLICÍAS: el nº de policías ' + t + ' no puede aumentar', where + ` ${b.off[t]}->${a.off[t]}`); if (a.off[t] > 10) V('POLICÍAS: 10 de cada tipo', a.off[t]);
    if (a.off[t] < b.off[t] && !(act && act.a === 'contact')) V('POLICÍAS: solo el Snitch retira policías', where + ` ${t} ${b.off[t]}->${a.off[t]}`); }
  for (const k in S.officers) { const arr = S.officers[k]; if (new Set(arr).size !== arr.length) V('POLICÍAS: nunca 2 del mismo tipo en una loseta', k + ' ' + arr); if (S.city[k] && S.city[k].tile === K.START.hospital && arr.length) V('POLICÍAS: ninguno en la loseta del Hospital', where); }
  for (const l in S.display) { const d = S.display[l]; if (d && new Set(d.off).size !== d.off.length) V('POLICÍAS: nunca 2 del mismo tipo en una loseta (exposición)', l + ' ' + d.off); }
  // componentes: solo pueden bajar (a la caja por sustitución/Snitch/Sandra) y nunca superar el total del reglamento
  const CMAX = 33 + (init && init.upgrade ? 1 : 0); // el Upgrade Pack añade la carta de Contacto «Gas Can»
  for (const [k, max] of [['contacts', CMAX], ['keys', 9], ['lockers', 15], ['fixers', 8], ['equip', 16], ['exits', 10]]) {
    if (stable && a[k] > b[k]) V('COMPONENTES: ' + k + ' no se crean', where + ` ${b[k]}->${a[k]}`); if (stable && a[k] > max) V('COMPONENTES: ' + k + ' ≤ ' + max, a[k]); }
  // conservación exacta
  const cityTiles = Object.keys(S.city).length + sumv(Object.fromEntries(Object.entries(S.stacks).map(([k, v]) => [k, v.length]))) + Object.values(S.display).filter(Boolean).length;
  if (cityTiles !== 14) V('LOSETAS DE CIUDAD: 14 en total (tablero + pilas + exposición)', where + ' ' + cityTiles);
  const gangs = S.gangReserve + sumv(S.gangAt) + S.players.reduce((n, P) => n + (P.gangs || 0), 0); if (gangs !== 8) V('BANDAS: 8 miembros en total', where + ' ' + gangs);
  const gas = S.gasStore + S.players.reduce((n, P) => n + P.gas, 0); if (gas !== 6) V('GASOLINA: 6 bidones en total', where + ' ' + gas);
  if (S.patrolDeck.length + sumv(S.patrol) !== 5) V('PATRULLA: 5 cartas en juego (se retira 1 al preparar)', where + ' ' + (S.patrolDeck.length + sumv(S.patrol)));
  for (const n of [1, 2, 3]) if (!!S.blocked[n] !== (S.patrol[n] >= 2)) V('PATRULLA: una salida está bloqueada si y solo si tiene 2 cartas', where + ' ' + n);
  const cuffs = S.players.reduce((n, P) => n + P.cuffs, 0); if (cuffs > 10) V('ESPOSAS: 10 cartas en total', cuffs);
  for (const P of S.players) {
    const ci = Object.values(S.bizCubes).flat().filter(x => x === P.id).length + Object.values(S.shCubes).flat().filter(x => x === P.id).length;
    if (!P.bot && P.cubes + ci !== 9) V('CUBOS DE INGRESO: 9 por jugador (pista + visitas)', `${P.name} ${P.cubes}+${ci}`);
    for (const b2 in S.bizCubes) if (S.bizCubes[b2].filter(x => x === P.id).length > 1) V('NEGOCIOS: un jugador visita cada Negocio una sola vez', P.name + ' ' + b2);
    for (const s2 in S.shCubes) if (S.shCubes[s2].filter(x => x === P.id).length > 1) V('CASAS SEGURAS: una sola visita', P.name + ' ' + s2);
    if (P.cb.bottom + P.cb.red + P.cb.blue !== 4) V('NOTORIEDAD: 4 cubos', JSON.stringify(P.cb));
    if (!P.bot && P.wounds.green + P.wounds.red !== 3) V('HERIDAS: 3 cubos de herida (verde + rojo)', `${P.name} ${JSON.stringify(P.wounds)}`);
    if (P.cuffs > 5) V('ESPOSAS: máximo 5 por jugador (una por espacio de Contacto)', P.cuffs);
    if (P.level < 1 || P.level > D.NOTORIETY[S.side].levels) V('NOTORIEDAD: marcador dentro de la pista', P.level);
    if (!P.bot) { const mk = Object.values(S.gangCtl).filter(x => x === P.id).length + (P.gangMarkers || 0); if (mk !== 2) V('BANDAS: 2 marcadores de control por jugador', `${P.name} ${mk}`); }
    if (P.money < 0) V('DINERO ≥ 0', P.money);
    const inGang = P.gangs || 0; const ctl = Object.values(S.gangCtl).filter(x => x === P.id).length; if (!P.bot && (inGang < 0 || inGang > 2 * ctl)) V('BANDAS: cada Banda controlada aporta 2 miembros (máx. 2 por marcador colocado)', inGang + ' ctl ' + ctl);
    if (!P.bot && P.gas > 2) V('GASOLINA: máx. 2 por jugador', P.gas);
  }
  if (S.day < 1 || S.day > 3 || S.part < 0 || S.part > 4) V('TIEMPO: día 1-3, parte 0-4', `${S.day}/${S.part}`);
  const exWins = S.players.filter(p => p.escaped && !p.bot).length; if (exWins !== S.escapedCount && !S.over) V('ESCAPADOS: contador coherente', `${exWins} vs ${S.escapedCount}`);
  return a;
}
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i })); const up = g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: specs, seed: g * 104729, upgrade: up });
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() }); let n = 0;
  try {
    E.advance(S); let b = snapshot(S);
    // totales iniciales según el listado de componentes
    if (b.off.F + b.off.C + b.off.S !== 30 - 0 && b.off.F + b.off.C + b.off.S > 30) V('PREPARACIÓN: 30 policías'); if (b.contacts !== 33 + ((up.powers || up.missions) ? 1 : 0)) V('PREPARACIÓN: 33 cartas de Contacto (+1 Gas Can con el Upgrade Pack)', b.contacts); if (b.keys !== 9) V('PREPARACIÓN: 9 llaves', b.keys); if (b.lockers !== 15) V('PREPARACIÓN: 15 Taquillas', b.lockers); if (b.fixers !== 8) V('PREPARACIÓN: 8 Fixers', b.fixers); if (b.equip !== 16) V('PREPARACIÓN: 16 Equipos', b.equip); if (b.exits !== 10) V('PREPARACIÓN: 10 losetas de Salida', b.exits);
    check(S, b, null, { upgrade: !!(up.powers || up.missions) });
    while (!S.over && n < 30000) { const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); E.act(S, a); n++; const r = check(S, b, a, { upgrade: !!(up.powers || up.missions) }); if (!(S.pending && ['place_item', 'locker_choose', 'exit_choose'].includes(S.pending.kind))) b = r; }
  } catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1));
