// Oráculo independiente nº4: ACCIONES EJECUTIVAS (Equipo, Fixers, Primeros Auxilios, Activos, Bandas) y Contactos, según DESCRIPTIONS OF TILES AND CARDS.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const VAR = [{}, { powers: true }, { missions: true }, { powers: true, missions: true }];
const viol = {}, cov = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; }; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const EQ = { vest: ['F'], hat: ['C'], helmet: ['S'], gasmask: ['S', 'C'] }; // Equipo: qué policía evita cada ficha
const dsx = P => (P.power === 'dasilva' ? 1 : 0);
const cnt = S => { const r = {}; for (const c in S.officers) for (const t of S.officers[c]) r[t] = (r[t] || 0) + 1; return r; };
const off = S => JSON.stringify(Object.keys(S.officers).sort().map(c => [c, S.officers[c].slice().sort()]));
const lst = S => (S.turn && S.turn.av ? S.turn.av.list.filter(e => e.t !== '$').map(e => e.cell + e.t) : []);
const raw = S => (S.turn && S.turn.av ? S.turn.av.list.length : 0);
function snap(S, P) { return { raw: raw(S), money: P.money, red: P.wounds.red, discs: P.discs, cb: { ...P.cb }, mp: S.turn && S.turn.mp, pos: S.turn && S.turn.pos, av: lst(S), off: off(S), cnt: cnt(S), lvl: P.level, q: S.q.length,
  eq: P.items.map(i => i && i.t === 'equip' && i.used), ct: P.contacts.map(c => c && c.t === 'contact' && c.used), unl: P.unlocked.map(u => u.used) }; }
function after(kind) {
  const o = E.DEC[kind].apply;
  E.DEC[kind].apply = function (S, act, p) {
    const P = S.players[p.player]; const b = snap(S, P); const it = act.slot != null ? P.items[act.slot] : null; const itId = it && it.id; const uId = act.idx != null && act.a === 'asset' ? P.unlocked[act.idx].id : null;
    const cId = act.a === 'contact' ? P.contacts[act.slot].id : null; const price = act.a === 'asset' ? 5 - act.idx : 0;
    o.call(this, S, act, p); const a = snap(S, P);
    const removed = b.av.filter(x => !a.av.includes(x));
    if (act.a === 'equip') { C('equipo'); if (!EQ[itId]) V('EQUIPO: id', itId); else { if (a.money !== b.money) V('EQUIPO: usar equipo es gratis', itId);
        if (removed.length !== 1 || !(EQ[itId].includes(removed[0].slice(-1)) || removed[0].slice(-1) === '*')) V('EQUIPO: evita exactamente 1 policía del tipo indicado', `${itId}: ${removed} act=${JSON.stringify(act)} b=${b.av} a=${a.av} L=${JSON.stringify(S.turn&&S.turn.av)}`); } }
    if (act.a === 'firstaid') { C('primeros-auxilios'); if (b.red > 0 && a.red !== b.red - 1) V('PRIMEROS AUXILIOS: cura 1 herida', ''); if (a.money !== b.money) V('PRIMEROS AUXILIOS: usarlo es gratis'); if (!P.firstAid) V('PRIMEROS AUXILIOS: se gira el token'); }
    if (act.a === 'asset') { C('activo-' + uId); if (b.money - a.money !== price + dsx(P) * (price > 0 ? 1 : 0)) V('ACTIVO: se paga el valor del espacio ($5k,$4k…)', `${uId} idx${act.idx}: ${b.money - a.money} vs ${price}`);
      if (uId === 'extra' && a.discs !== b.discs + 1) V('ACTIVO Acción Extra: +1 disco'); if (uId === 'heal' && b.red > 0 && a.red !== b.red - 1) V('ACTIVO Curar: cura 1 herida');
      if (uId === 'avoid') { const cells = new Set(removed.map(x => parseInt(x))); if (removed.length && cells.size !== 1) V('ACTIVO Evitar: todos los policías de UNA tile', removed.join()); }
      if (/^move[FCS]$/.test(uId)) { const t = uId[4]; const d = {}; for (const k of ['F', 'C', 'S']) d[k] = (a.cnt[k] || 0) - (b.cnt[k] || 0); if (a.off === b.off) V('ACTIVO Mover policía: debe moverse uno', uId); if (Object.values(d).some(x => x)) V('ACTIVO Mover policía: no cambia el total', JSON.stringify(d)); } }
    if (act.a === 'fixer') { C('fixer-' + itId);
      if (itId === 'firstaid' && b.red > 0 && a.red !== b.red - 1) V('FIXER Primeros auxilios: cura 1 herida');
      if (itId === 'disguise' && !(a.cb.blue === b.cb.blue + 1 || (b.cb.bottom === 0 && a.cb.red === b.cb.red - 1))) V('FIXER Disfraz: pierde 1 notoriedad');
      if (itId === 'idcard' && a.discs !== b.discs + 1) V('FIXER ID Card: +1 disco');
      if (itId === 'safe' && ![P.cubes + (P.power === 'dasilva' ? 3 : 0)].includes(a.money - b.money)) V('FIXER Safe: recibe ingresos', a.money - b.money);
      if (itId === 'energydrink' && (P.contacts.some(c => c && c.t === 'contact' && c.used) || P.items.some(i => i && i.t === 'equip' && i.used))) V('FIXER Energy Drink: gira todo');
      if (itId === 'telephone' && !(S.pending && /contact/.test(S.pending.kind)) && S.q.length === b.q && S.contactDisplay.length) C('telefono-sin-contacto');
      if (itId === 'helicopter' && b.mp - a.mp !== 1) V('FIXER Helicóptero: 1 PM', b.mp - a.mp);
      if (!(P.items.find(i => i === it) || {}).used && it && !it.used) V('FIXER: tile de 1 uso se gira'); }
    if (act.a === 'contact') { const kind = cId; C('contacto');
      if (/^informer$/.test(kind) && !(a.cb.blue > b.cb.blue || a.cb.red < b.cb.red)) V('CONTACTO Informer: pierde 1 notoriedad');
      if (/^medic$/.test(kind) && b.red > 0 && a.red !== b.red - 1) V('CONTACTO Medic: cura 1 herida');
      if (kind === 'fixer' || kind === 'fixer3') { if (a.discs !== b.discs + 1) V('CONTACTO Fixer: +1 disco'); }
      if (/^snitch[FCS]$/.test(kind)) { const t = kind[6]; const bc = b.cnt[t] || 0; if (bc > 0 && (a.cnt[t] || 0) !== bc - 1) V('CONTACTO Snitch: retira 1 policía del tipo', `${t}:${bc}->${a.cnt[t]}`); }
      if (/^(bribe|rally)[FCS]$/.test(kind)) { if (a.off === b.off && (b.cnt[kind.slice(-1)] || 0) > 0) C('movimiento-nulo'); }
      if (kind === 'medevac' && a.pos !== S.hospitalKey) V('CONTACTO Medevac: directo al Hospital');
      if (kind === 'stunt' && b.raw - a.raw !== 1 && b.raw) V('CONTACTO Stunt: evita 1 policía (Costa incluido: es policía)', b.raw+'>'+a.raw+' act='+JSON.stringify(act)+' b='+b.av+' a='+a.av+' L='+JSON.stringify(S.turn&&S.turn.av)+' kind='+p.kind);
      if (/^(fighter|boxer|ninja)$/.test(kind)) { const ts = { fighter: 'CS', boxer: 'FS', ninja: 'FC' }[kind]; if (removed.some(x => !ts.includes(x.slice(-1)) && x.slice(-1) !== '*')) V('CONTACTO Fighter/Boxer/Ninja: solo tipos indicados', removed.join()); const cells = new Set(removed.map(x => parseInt(x))); if (cells.size > 1) V('CONTACTO Luchador: una sola tile'); }
      if (/^spy2$/.test(kind) && (P.items.some(i => i && i.t === 'equip' && i.used) || P.contacts.some((c, i) => c && c.t === 'contact' && c.used && i !== act.slot))) V('CONTACTO Spy 2: gira equipo y contactos');
    }
  };
}
['turn', 'travel', 'avoid'].forEach(after);
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i })); const up = process.env.UPONLY ? JSON.parse(process.env.UPONLY) : VAR[g % 4];
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up }); E.advance(S);
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() }); let n = 0;
  try { while (!S.over && n < 30000) { const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); E.act(S, a); n++; } } catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
