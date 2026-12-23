// Oráculo independiente nº50 (auditoría nº32): TOMAR UN CONTACTO (pág. 13) sobre partidas reales IA-vs-IA.
// Hay que elegir 1 carta de la exposición y: A) devolverla a la caja; B) colocarla en el espacio de Contacto vacío más a la izquierda (sin Contacto ni Activo; los Activos
// se pueden reordenar «en cualquier momento»); si no hay vacío no se puede; C) sustituir un Contacto propio (se puede aunque haya hueco): +1 notoriedad y el sustituido a la caja.
// Después de A, B o C se roba la carta superior del mazo a la exposición; si el mazo está vacío, no se roba.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const gain = (c) => { c = { ...c }; if (c.bottom > 0) { c.bottom--; c.red++; } else if (c.blue > 0) { c.blue--; c.bottom++; } return c; };
const special = (P) => P.power === 'mrv' || (P.mission && P.mission.revealed && P.mission.card === 'B2');
const nContacts = (P) => P.contacts.filter(x => x && x.t === 'contact').length;
function pick(S) {
  const p = S.pending, P = S.players[p.player]; const opts = E.options(S); const disp = S.contactDisplay.map(c => c.uid);
  // modelo independiente de huecos
  const lim = 5 - P.cuffs; const nonContact = []; for (let j = 0; j < lim; j++) if (!(P.contacts[j] && P.contacts[j].t === 'contact')) nonContact.push(j); const a = P.contacts.slice(0, lim).filter(x => x && x.t === 'asset').length;
  const slotIdx = nonContact.length > a ? nonContact.slice(0, a + 1) : []; const mine = P.contacts.map((c, i) => c && c.t === 'contact' ? i : -1).filter(i => i >= 0);
  const exp = []; for (const u of disp) { exp.push('box:' + u); slotIdx.forEach(i => exp.push('slot:' + u + ':' + i)); mine.forEach(i => exp.push('rep:' + u + ':' + i)); }
  T('contacto: opciones exactas', opts.map(o => o.a === 'box' ? 'box:' + o.uid : o.a === 'slot' ? 'slot:' + o.uid + ':' + o.i : 'rep:' + o.uid + ':' + o.i).sort(), exp.sort());
  T('contacto: B imposible sin vacío', slotIdx.length === 0 ? opts.every(o => o.a !== 'slot') : true, true);
  T('contacto: C posible aunque haya hueco', mine.length === 0 || opts.some(o => o.a === 'replace'), true);
  const seen = new Set(); let k = 0;
  for (const o of opts) { const key = o.a + (o.i !== undefined ? o.i : ''); if (seen.has(key) && Math.random() < 0.7) continue; seen.add(key); if (k++ > 8) break;
    const C = K.clone(S); const Pc = C.players[p.player]; C.q.length = 0; const card = S.contactDisplay.find(c => c.uid === o.uid); const deck0 = S.contactDeck.slice(); const cb0 = { ...P.cb }; const old = o.i !== undefined ? P.contacts[o.i] : null; const n0 = nContacts(P); const asset0 = P.contacts.filter(x => x && x.t === 'asset').length;
    E.act(C, o); cv(o.a);
    T('contacto: sale de la exposición', C.contactDisplay.some(c => c.uid === o.uid), false);
    if (deck0.length) { T('contacto: se roba la carta superior del mazo', [C.contactDisplay.length, C.contactDeck.length, C.contactDisplay.some(c => c.uid === deck0[0].uid)], [S.contactDisplay.length, deck0.length - 1, true]); } else { T('contacto: mazo vacío, no se roba', C.contactDisplay.length, S.contactDisplay.length - 1); cv('mazo_vacio'); }
    if (o.a === 'box') { T('A: nº de contactos igual', nContacts(Pc), n0); T('A: notoriedad igual', Pc.cb, cb0); }
    if (o.a === 'slot') { T('B: el tablero sigue con 5 espacios y los Activos dentro de los no esposados', [Pc.contacts.length, Pc.contacts.every((x, j) => !(x && x.t === 'asset') || j < lim)], [5, true]); T('B: ningún Contacto en un espacio esposado', Pc.contacts.every((x, j) => j < lim || !(x && x.t === 'contact')), true); T('B: +1 contacto', nContacts(Pc), n0 + 1); T('B: la carta está en el espacio elegido', Pc.contacts[o.i] && Pc.contacts[o.i].id, card.id); T('B: sin notoriedad', Pc.cb, cb0); T('B: Activos intactos', Pc.contacts.filter(x => x && x.t === 'asset').length, asset0); T('B: nueva carta boca arriba', Pc.contacts[o.i].used, false); }
    if (o.a === 'replace') { T('C: mismo nº de contactos', nContacts(Pc), n0); T('C: la carta nueva está', Pc.contacts[o.i] && Pc.contacts[o.i].id, card.id); T('C: había un Contacto', old && old.t, 'contact'); if (!special(P)) T('C: +1 notoriedad', Pc.cb, gain(cb0)); } } }
// Sintéticos: mazo vacío, sin espacios vacíos, con Esposas/Activos
{ const mk = (f) => { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b' }, { name: 'c' }], seed: 11, upgrade: { powers: false, missions: false } }); E.advance(S); S.opts.announce = false; const P = S.players[0]; P.mission = null; P.power = 'claws'; f(P, S); S.pending = { kind: 'contact_pick', player: 0 }; S.q = []; return S; };
  const ct = (id) => ({ t: 'contact', id, used: false }); const as = { t: 'asset', id: 'heal' };
  let S = mk((P, S2) => { S2.contactDeck = []; P.contacts = [null, null, null, null, null]; }); pick(S); cv('sint_mazo_vacio');
  S = mk((P) => { P.contacts = [ct('a'), ct('b'), ct('c'), ct('d'), ct('e')]; }); T('sin espacio vacío: no hay opción B', E.options(S).every(o => o.a !== 'slot'), true); pick(S);
  S = mk((P) => { P.contacts = [ct('a'), ct('b'), ct('c'), as, as]; }); pick(S); T('2 Activos en los 2 espacios no-Contacto: B imposible', E.options(S).every(o => o.a !== 'slot'), true);
  S = mk((P) => { P.contacts = [ct('a'), ct('b'), ct('c'), as, null]; }); pick(S); T('1 Activo y 1 vacío: B posible en 2 sitios (reordenando)', E.options(S).filter(o => o.a === 'slot' && o.uid === S.contactDisplay[0].uid).map(o => o.i), [3, 4]);
  S = mk((P) => { P.contacts = [ct('a'), ct('b'), as, as, as]; }); pick(S);
  S = mk((P) => { P.cuffs = 2; P.contacts = [ct('a'), null, null, { t: 'cuffs', card: null }, { t: 'cuffs', card: null }]; }); pick(S); T('con 2 Esposas: solo 3 espacios', E.options(S).filter(o => o.a === 'slot' && o.uid === S.contactDisplay[0].uid).map(o => o.i).every(i => i < 3), true);
  S = mk((P) => { P.cuffs = 3; P.contacts = [ct('a'), ct('b'), as, { t: 'cuffs', card: null }, { t: 'cuffs', card: null }]; }); pick(S); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [2, 3, 4, 5][g % 4]; const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0;
  T('inicio: 7 cartas en exposición (preparación 15)', [S.contactDisplay.length, S.contactDeck.length], [7, 33 + ((S.opts.upgrade.powers || S.opts.upgrade.missions) ? 1 : 0) - 7]);
  while (!S.over && guard++ < 9000) { if (!S.pending) { E.advance(S); continue; } if (S.pending.kind === 'contact_pick') pick(S);
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
