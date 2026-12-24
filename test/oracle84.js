// Oráculo independiente nº84 (auditoría nº67): MODELO INDEPENDIENTE del paso EVITAR (reglamento 2022 págs. 12-13, 17, 22-23), escrito SOLO desde el texto.
// Alimenta al motor y al modelo con el MISMO estado (policías a evitar, dinero, equipo, contactos, poder) y las MISMAS decisiones del jugador (aleatorias, aplicadas a los dos),
// y compara resultados exactos: (1) el CONJUNTO de opciones que ofrece el motor, (2) la lista de policías tras cada decisión, dinero, notoriedad y cartas giradas, (3) el resultado final (heridas y pago a Costa).
// Reglas transcritas (el modelo NO importa nada del motor salvo los datos de las cartas: coste/estrella/tipos de Luchador-Boxeador-Ninja, que son iconos de imagen verificados por oracle_data):
//  · Vest evita 1 policía Federal (F); Hat 1 County (C); Helmet 1 SWAT (S); Gas Mask 1 SWAT o County. El Equipo se gira (no se vuelve a usar) y no cuesta al usarse.
//  · Sandra cuenta como un policía más de CUALQUIER tipo (la elige quien la evita). Costa es policía pero corrupto: sin tipo (el Equipo no le vale) y se evita pagando $3k o 2 heridas.
//  · Stunt: evita 1 policía de cualquier tipo (también Sandra y Costa). Coche rápido: todos los policías de 1 loseta. Luchador/Boxeador/Ninja: todos los de los tipos indicados en 1 loseta.
//  · Usar un Contacto: pagar su coste (Da Silva +$1k, pág. 3 «todos los costes aumentan»), ganar 1 notoriedad si lleva estrella, y girar la carta DESPUÉS de resolver el efecto.
//  · Por cada policía no evitado: 1 herida (mover 1 cubo de verde a rojo). Costa: pagar $3k ($4k con Da Silva) o, si no se puede, 2 heridas.
//  · DUDA D6 (ver audit_indice_reglas.js): el motor NO quita a Costa con efectos de «toda la loseta» (se le paga); el modelo hereda esa interpretación documentada.
const E = require('../src/engine'); const K = E.K; const D = require('../src/defs');
const N = Number(process.argv[2] || 200), SEED0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const fails = []; const cov = {}; const Cv = (k) => { cov[k] = (cov[k] || 0) + 1; };
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: motor ${JSON.stringify(got)} modelo ${JSON.stringify(exp)}`); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
// ------------------------------ MODELO (texto del libro) ------------------------------
const M_EQUIP = { vest: ['F'], hat: ['C'], helmet: ['S'], gasmask: ['S', 'C'] };
const M_CONTACT = { gang: { kind: 'gang' }, medic: { kind: 'heal' }, stunt: { kind: 'one' }, fastcar: { kind: 'tile', types: null }, fighter: { kind: 'tile' }, boxer: { kind: 'tile' }, ninja: { kind: 'tile' } };
const typed = (t, types) => t === '*' || types.includes(t); // Sandra vale como cualquier tipo; Costa ('$') no tiene tipo
function mOptions(m) { const out = new Set(); const distinct = (f) => { const s = new Set(); for (const e of m.list) if (f(e)) s.add(e.cell + ':' + e.t); return [...s]; };
  if (!m.firstAid) out.add('firstaid|undefined|:|'); // Primeros Auxilios: «You may heal 1 Wound» en cualquier momento mientras esté boca arriba (sin herida no tiene efecto; duda D3)
  m.items.forEach((it, i) => { if (!it || it.used) return; for (const k of distinct(e => typed(e.t, M_EQUIP[it.id]))) out.add(`equip|${i}|${k}|`); });
  m.contacts.forEach((c, i) => { if (!c || c.used || c.step === 'T' || !M_CONTACT[c.kind]) return; // Contactos de VIAJE (icono T) no se usan al evitar
    if (m.money < c.cost + (m.dasilva ? 1 : 0)) return; const def = M_CONTACT[c.kind];
    if (def.kind === 'gang') { out.add(`contact|${i}|:|noto`); for (const cell of new Set(m.list.filter(e => e.t !== '$').map(e => e.cell))) out.add(`contact|${i}|${cell}:|avoid`); } // Banda: 1 de 3 habilidades (pág. 19): perder 1 notoriedad o evitar toda una loseta (icono de la ficha)
    else if (def.kind === 'heal') out.add(`contact|${i}|:|`); // Médico: «Heal 1 Wound» (sin herida roja no tiene efecto; duda D3)
    else if (def.kind === 'one') for (const k of distinct(() => true)) out.add(`contact|${i}|${k}|`);
    else { const cells = new Set(m.list.filter(e => e.t !== '$' && (!c.types || typed(e.t, c.types))).map(e => e.cell)); for (const cell of cells) out.add(`contact|${i}|${cell}:|`); } });
  return out; }
function mApply(m, sig) { const [a, slot, tgt, ab] = sig.split('|'); if (a === 'firstaid') { m.firstAid = true; return; } const i = Number(slot); const [cell, t] = tgt.split(':');
  if (a === 'equip') { const j = m.list.findIndex(e => String(e.cell) === cell && e.t === t); m.list.splice(j, 1); m.items[i].used = true; return; }
  const c = m.contacts[i]; m.money -= c.cost + (m.dasilva ? 1 : 0); if (c.star) m.noto++; const def = M_CONTACT[c.kind];
  if (def.kind === 'heal') { /* sin heridas rojas: nada que curar */ }
  else if (def.kind === 'gang') { if (ab === 'noto') m.noto--; else m.list = m.list.filter(e => !(String(e.cell) === cell && e.t !== '$')); }
  else if (def.kind === 'one') { const j = m.list.findIndex(e => String(e.cell) === cell && e.t === t); m.list.splice(j, 1); }
  else m.list = m.list.filter(e => !(String(e.cell) === cell && e.t !== '$' && (!c.types || typed(e.t, c.types))));
  c.used = true; }
function mResolve(m) { let w = 0, pay = 0; for (const e of m.list) { if (e.t === '$') { const p = 3 + (m.dasilva ? 1 : 0); if (m.money >= p) { m.money -= p; pay += p; } else w += 2; } else w++; } return { w, pay }; }
// ------------------------------ GENERADOR (sesgado a casos frontera) ------------------------------
const AVOID_CONTACTS = ['stunt', 'fastcar', 'fighter', 'boxer', 'ninja', 'gang', 'medic', 'informer', 'jetski', 'spy2']; // los 4 últimos: DECOYS (medic: se ofrece; informer/jetski/spy2 son de VIAJE y no deben ofrecerse)
function scene(seed) { const r = lcg(seed * 7919 + 13); const pick = (a) => a[Math.floor(r() * a.length)];
  const S = E.SETUP.setup({ players: [{ name: 'A' }, { name: 'B' }], seed: seed * 31 + 5, upgrade: {} }); E.advance(S); const P = S.players[0];
  const nc = pick([1, 1, 2, 3]), list = []; const types = ['F', 'C', 'S']; let sandra = r() < 0.25, costa = r() < 0.25;
  for (let i = 0, n = Math.floor(r() * 6); i < n; i++) list.push({ cell: 20 + Math.floor(r() * nc), t: pick(types) });
  if (sandra) list.push({ cell: 20 + Math.floor(r() * nc), t: '*' }); if (costa) list.push({ cell: 20 + Math.floor(r() * nc), t: '$' });
  const dasilva = r() < 0.3; const mi = [0, 1, 2, 3, 4, 5, 6]; const money = pick([0, 1, 2, 3, 4, 5, 6, pick(mi)]);
  const items = [], contacts = []; for (let i = 0, n = Math.floor(r() * 4); i < n; i++) items.push({ t: 'equip', id: pick(Object.keys(M_EQUIP)), used: r() < 0.2 });
  const ids = AVOID_CONTACTS.slice().sort(() => r() - 0.5).slice(0, Math.floor(r() * 6));
  for (const kind of ids) { const card = D.CONTACTS.find(c => c.id === kind); contacts.push({ t: 'contact', id: kind, cost: card.cost, step: card.step, star: !!card.star, avoid: card.avoid, used: r() < 0.2 }); }
  P.items = [null, null, null, null, null, null].map((_, i) => items[i] ? { ...items[i] } : null); P.contacts = [null, null, null, null, null].map((_, i) => contacts[i] ? { ...contacts[i] } : null);
  P.money = money; P.power = dasilva ? 'dasilva' : null; P.mission = null; P.unlocked = []; P.wounds = { green: 9, red: 0 }; P.cuffs = 0; P.gangs = 0; P.gas = 0; P.firstAid = r() < 0.5;
  S.turn = { pid: 0, stage: 'avoid', mp: 0, pos: P.pos, start: P.pos, left: {}, path: [P.pos], subwayBonus: 0, noMove: false, jetski: false, jetskiBody: null, steps: [], moved: true, av: { list: list.map(e => ({ ...e })) }, reserve: 0 };
  S.pending = { kind: 'avoid', player: 0 }; S.q = [];
  const m = { firstAid: P.firstAid, list: list.map(e => ({ ...e })), money, dasilva, noto: 0, items: P.items.map(x => x && { id: x.id, used: x.used }), contacts: P.contacts.map(x => x && { kind: x.id, step: x.step, cost: x.cost, star: x.star, types: x.avoid || null, used: x.used }) };
  return { S, P, m, r }; }
const sigOf = (o) => (o.a === 'done' ? null : `${o.a}|${o.slot}|${o.cell !== undefined ? o.cell : ''}:${o.t !== undefined ? o.t : ''}|${o.ab || ''}`);
E.STEP.afterAvoid.run = function (S) { S.pending = { kind: 'avoid_end', player: S.turn.pid }; }; // (sólo en la prueba) detiene el motor justo al acabar el paso Evitar
const nRed = (P) => P.cb.red - P.cb.blue;
for (let g = SEED0; g < SEED0 + N; g++) {
  const { S, P, m, r } = scene(g); if (!m.list.length) continue; const cb0 = nRed(P); let steps = 0;
  while (steps++ < 8) {
    const eng = new Set(E.options(S).map(sigOf).filter(Boolean)); const mod = mOptions(m);
    T(`seed ${g} paso ${steps}: conjunto de opciones (${[...mod]})`, [...eng].sort(), [...mod].sort()); if (!mod.size) { Cv('sin-opciones'); break; }
    const list = [...mod]; const sig = list[Math.floor(r() * list.length)]; const o = E.options(S).find(x => sigOf(x) === sig); if (!o) break; const kind = sig.split('|')[0]; Cv(kind === 'firstaid' ? 'firstaid' : kind + (kind === 'contact' ? ':' + m.contacts[Number(sig.split('|')[1])].kind : ':' + m.items[Number(sig.split('|')[1])].id));
    E.act(S, o); mApply(m, sig);
    T(`seed ${g}: lista tras ${sig}`, S.turn.av.list.map(e => e.cell + ':' + e.t).sort(), m.list.map(e => e.cell + ':' + e.t).sort()); T(`seed ${g}: dinero tras ${sig}`, P.money, m.money); T(`seed ${g}: notoriedad tras ${sig}`, nRed(P) - cb0, m.noto);
    T(`seed ${g}: cartas giradas tras ${sig}`, [P.items.map(x => x ? !!x.used : null), P.contacts.map(x => x ? !!x.used : null)], [m.items.map(x => x ? !!x.used : null), m.contacts.map(x => x ? !!x.used : null)]);
    if (S.pending && S.pending.kind === 'avoid_end') { Cv('lista-vaciada'); break; } if (!S.pending || S.pending.kind !== 'avoid') break; if (r() < 0.25) break; }
  if (S.pending && S.pending.kind === 'avoid') { const exp = mResolve(m); const m0 = P.money, r0 = P.wounds.red; E.STEP.resolveAvoid.run(S);
    T(`seed ${g}: heridas finales`, P.wounds.red - r0, exp.w); T(`seed ${g}: pago a Costa`, m0 - P.money, exp.pay); T(`seed ${g}: lista vacía tras resolver`, S.turn.av.list.length, 0); Cv('resolver'); if (exp.pay) Cv('costa-paga'); if (m.list.some(e => e.t === '$') && exp.w >= 2 && !exp.pay) Cv('costa-2-heridas'); }
}
const LIMITES = ['NO MODELADO aquí (lo cubren oracle4/oracle44/oracle13): activos con escudo y el activo «evitar», poder de Scar, habilidades de misión (K1 gratis/conservar, B2, mab3), el dinero reservado para visita/escape (T.reserve=0), esposas y heridas más allá de la caja verde (P.wounds.green=9), Heliport/Metro/Chopper como origen de la lista.', 'DATOS DE CARTAS: coste, estrella y tipos de Luchador/Boxeador/Ninja se leen de defs.js (iconos de imagen, verificados por oracle_data), no del texto del libro.', 'D6 (Costa y efectos de «toda la loseta»): el modelo hereda la interpretación del motor; ver DUDAS en audit_indice_reglas.js.'];
console.log('ok', ok, 'fallos', bad); console.log('LÍMITES', LIMITES.join(' | ')); if (fails.length) console.log(fails.join('\n')); console.log('COBERTURA', JSON.stringify(cov)); process.exit(bad ? 1 : 0);
