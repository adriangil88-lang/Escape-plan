// Oráculo independiente nº20: HERIDAS, ESPOSAS Y FILA DE CONTACTOS (reglamento 2022, págs. 12-13). Texto transcrito:
// «For each Police Officer you are unable to avoid, you suffer a Wound: move one of your cubes in the Green Wounds box to the Red Wounds box. When your Green Wounds box is empty and you take another Wound:
//  1. Take a Handcuffs card and place it on the rightmost space on the bottom of your Player board that does not currently have a Handcuffs card on it. This space is blocked for the remainder of the game.
//     a. If the space had an Asset tile on it, discard that tile. b. If the space had a Contact card on it, cover it with the Handcuffs card.
//  2. Move one of your cubes from the Red Wounds box back to the Green Wounds box. If you take multiple Wounds at the same time, resolve each Wound separately.
//  Note: You may rearrange the position of your Asset tiles on your Contact spaces at any time. Therefore, when you take a Handcuffs card, you choose which Asset tile to lose.»
// Contactos (pág. 13): elegir una carta del display y A) devolverla a la caja, B) colocarla en el espacio de Contacto vacío más a la izquierda (sin Contacto ni Activo; si no hay vacío no se puede), C) sustituir cualquier Contacto (+1 notoriedad, el sustituido a la caja);
// después se roba una carta nueva del mazo a la posición más a la izquierda del display (si el mazo está vacío, no). Como los Activos se pueden reordenar en cualquier momento, el «más a la izquierda vacío» puede ser cualquiera de los (nº Activos + 1) primeros espacios libres.
// Componentes: 10 cartas de Esposas en total; 5 espacios en la fila de Contactos. Sólo se leen los estados antes/después; las decisiones se fuerzan para ejercitar todos los casos.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 40), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };

const snap = P => ({ g: P.wounds.green, r: P.wounds.red, c: P.cuffs, row: P.contacts.map(x => x ? (x.t === 'asset' ? 'A:' + x.id : x.t === 'cuffs' ? 'H' + (x.card ? '+c' : '') : 'C') : '-') });
const _tw = E.takeWound; let rnd = mkRng(11);
const isC = x => x === 'C' || x === 'H+c';
// ---- una herida (se resuelven por separado) ----
function oneWound(S, P, tag) {
  const b = snap(P); const supply = 10 - S.players.reduce((q, p) => q + p.cuffs, 0); const cuffPossible = b.g === 0 && b.c < 5 && supply > 0;
  // expectativa de decisión
  let needDec = false, expOpts = null, idx = -1;
  if (cuffPossible) { idx = 4 - b.c; if (b.row[idx] !== 'C') { const free = b.row.slice(0, idx + 1).filter(x => x !== 'C').length; const ids = b.row.slice(0, idx + 1).filter(x => x.startsWith('A:')).map(x => x.slice(2)); const dist = [...new Set(ids)].sort();
      const canKeep = free > ids.length; needDec = ids.length > 0 && (canKeep || dist.length >= 2); if (needDec) expOpts = (canKeep ? ['keep'] : []).concat(dist.map(i => 'lose:' + i)); } }
  _tw.call(E, S, P, 1); let lost = null, kept = false;
  if (S.pending && S.pending.kind === 'cuff_asset') { C('decision-esposas'); const o = E.options(S).map(x => x.a === 'keep' ? 'keep' : 'lose:' + x.id);
    if (!needDec) V('ESPOSAS: sólo hay decisión si hay Activos y (sobra un espacio libre o ≥2 Activos distintos)', JSON.stringify(b));
    else if (JSON.stringify(o.slice().sort()) !== JSON.stringify(expOpts.slice().sort())) V('ESPOSAS: opciones = «no perder nada» (si sobra espacio libre) + un Activo distinto por opción', `${o} vs ${expOpts}`);
    const pick = E.options(S)[Math.floor(rnd() * E.options(S).length)]; const p = S.pending; S.pending = null; E.DEC.cuff_asset.apply(S, pick, p); if (pick.a === 'lose') lost = pick.id; else kept = true;
  } else if (needDec) V('ESPOSAS: el jugador debe elegir (el motor no puede decidir por él)', JSON.stringify(b));
  const a = snap(P);
  if (b.g > 0) { if (a.g !== b.g - 1 || a.r !== b.r + 1 || a.c !== b.c) V('HERIDAS: con Verde ≥1, un cubo pasa de Verde a Rojo', JSON.stringify([b, a])); C('herida-verde'); return; }
  if (a.g !== b.g + 1 || a.r !== b.r - 1) V('HERIDAS: con Verde vacío, tras las Esposas un cubo vuelve de Rojo a Verde', JSON.stringify([b, a]));
  if (!cuffPossible) { if (a.c !== b.c) V('ESPOSAS: tope de 5 espacios y 10 cartas', JSON.stringify([b, a])); C('sin-esposa-posible'); return; }
  if (a.c !== b.c + 1) V('ESPOSAS: una Esposa por herida con Verde vacío', JSON.stringify([b, a]));
  C('esposa'); if (!a.row[idx].startsWith('H')) V('ESPOSAS: se coloca en el espacio libre más a la derecha', JSON.stringify([b, a]));
  if (b.row[idx] === 'C') { C('esposa-cubre-contacto'); if (a.row[idx] !== 'H+c') V('ESPOSAS: un Contacto bajo la Esposa queda cubierto (no descartado)', JSON.stringify([b, a])); }
  const nA = r => r.filter(x => x.startsWith('A:')).length, nC = r => r.filter(isC).length;
  if (nC(a.row) !== nC(b.row)) V('ESPOSAS: los Contactos no se descartan', JSON.stringify([b, a]));
  const expLost = (b.row[idx] === 'C') ? 0 : (lost != null ? 1 : (needDec ? 0 : (b.row.slice(0, idx + 1).filter(x => x.startsWith('A:')).length && !needDec ? 1 : 0)));
  if (nA(b.row) - nA(a.row) !== expLost) V('ESPOSAS: se pierde 1 Activo sólo si se elige perderlo (o no cabe otra cosa)', `${nA(b.row)}→${nA(a.row)} esperado −${expLost} ${JSON.stringify([b, a])}`);
  if (lost != null) { const ids = r => r.filter(x => x.startsWith('A:')).map(x => x.slice(2)).sort(); const e = ids(b.row); e.splice(e.indexOf(lost), 1); if (JSON.stringify(e) !== JSON.stringify(ids(a.row))) V('ESPOSAS: se descarta exactamente el Activo elegido', JSON.stringify([b, a, lost])); }
  for (let j = 0; j < 5; j++) if (a.row[j].startsWith('A:') && j >= 5 - a.c) V('ESPOSAS: un Activo no puede estar bajo una Esposa', JSON.stringify(a.row));
}
function wounds(S, P, n, tag) { for (let i = 0; i < n; i++) oneWound(S, P, tag); C('heridas-' + tag); }
E.takeWound = function (S, P, n = 1) { wounds(S, P, n, 'juego'); };
// ---- Contactos (pág. 13) ----
let notoCalls = 0; const _gn = K.gainNoto; K.gainNoto = function (P, n = 1) { notoCalls += n; return _gn.call(this, P, n); };
const _co = E.DEC.contact_pick.options;
E.DEC.contact_pick.options = function (S, p) { const P = S.players[p.player]; const got = _co.call(this, S, p); C('contacto-opciones');
  const lim = 5 - P.cuffs; const row = P.contacts; const free = []; for (let j = 0; j < lim; j++) if (!(row[j] && row[j].t === 'contact')) free.push(j); const na = row.slice(0, lim).filter(x => x && x.t === 'asset').length;
  const slots = free.length > na ? free.slice(0, na + 1) : []; const exp = [];
  for (const c of S.contactDisplay) { exp.push({ a: 'box', uid: c.uid }); for (const i of slots) exp.push({ a: 'slot', uid: c.uid, i }); row.forEach((x, i) => { if (x && x.t === 'contact') exp.push({ a: 'replace', uid: c.uid, i }); }); }
  const k = a => JSON.stringify(a.map(x => JSON.stringify(x)).sort()); if (k(got) !== k(exp)) V('CONTACTO: A) caja, B) espacio vacío más a la izquierda (reordenando Activos), C) sustituir un Contacto', `${got.length} vs ${exp.length} (activos ${na}, libres ${free})`);
  if (na > 0 && slots.length > 1) C('contacto-varios-espacios'); return got; };
const _ca = E.DEC.contact_pick.apply;
E.DEC.contact_pick.apply = function (S, act, p) { const P = S.players[p.player]; const row0 = snap(P).row, dsp0 = S.contactDisplay.length, deck0 = S.contactDeck.length, n0 = notoCalls, left0 = S.contactDisplay.map(c => c.uid); _ca.call(this, S, act, p);
  const row1 = snap(P).row; const nA = r => r.filter(x => x.startsWith('A:')).length, nC = r => r.filter(isC).length; C('contacto-' + act.a);
  if (nA(row1) !== nA(row0)) V('CONTACTO: los Activos no se pierden al colocar un Contacto', `${nA(row0)}→${nA(row1)}`);
  if (act.a === 'box') { if (nC(row1) !== nC(row0)) V('CONTACTO A: devolver a la caja no cambia tu tablero'); }
  if (act.a === 'slot') { if (nC(row1) !== nC(row0) + 1 || row1[act.i] !== 'C') V('CONTACTO B: la carta queda en el espacio elegido', JSON.stringify([row0, row1, act.i])); }
  if (act.a === 'replace') { if (nC(row1) !== nC(row0) || row1[act.i] !== 'C') V('CONTACTO C: sustituye la carta indicada', JSON.stringify([row0, row1, act.i])); if (notoCalls - n0 !== 1) V('CONTACTO C: +1 notoriedad', notoCalls - n0); } else if (notoCalls !== n0) V('CONTACTO A/B: no da notoriedad', act.a);
  if (S.contactDisplay.length !== dsp0 - 1 + (deck0 > 0 ? 1 : 0)) V('CONTACTO: se roba una carta nueva si queda mazo', `${dsp0}→${S.contactDisplay.length} mazo ${deck0}`);
  if (deck0 > 0 && S.contactDisplay[0] && left0.includes(S.contactDisplay[0].uid)) V('CONTACTO: la carta nueva va a la posición más a la izquierda del display'); };
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919, upgrade: g % 3 ? { missions: true } : {} }); const pol = new AI.Policy(W, { tau: 0.9, eps: 0.1, rng: mkRng(g * 5) });
  E.advance(S); let n = 0;
  while (!S.over && n++ < 30000) {
    if (n % 40 === 0 && S.pending && !S.pending.kind.startsWith('cuff') && S.pending.kind !== 'announce') { const P = S.players.filter(p => !p.bot && !p.escaped && !p.arrested)[0]; if (P) { const keep = S.pending; S.pending = null; wounds(S, P, 1 + Math.floor(rnd() * 5), 'estres'); S.pending = keep; } } // estrés: heridas fuera de turno
    try { E.act(S, pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; } }
  games++; }
console.log('partidas', games); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
