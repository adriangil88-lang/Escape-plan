// Oráculo independiente nº7: Sandra (1-2 jugadores) y Teniente Costa (solitario).
// Las tablas están transcritas a mano de las IMÁGENES de sus mazos y del texto del reglamento (págs. 22-23); solo se lee el estado público.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const D = require('../src/defs'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const viol = {}, cov = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; }; const C = id => { cov[id] = (cov[id] || 0) + 1; };
function wrapStep(name, fn) { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; }
// ---- tablas de las cartas (imágenes) ----
const SIGN = { sh1: -1, sh2: -1, sh3: -1, storeA: 1, storeB: -1, storeC: 1, storeD: -1, exit1: -1, exit2: -1, exit3: -1, casino: 1, bar: 1, restaurant: 1, gym: 1, nightclub: 1, art: 1 };
const BIZ = ['casino', 'bar', 'restaurant', 'gym', 'nightclub', 'art'];
const LOCK = { storeA: ['brown'], storeB: ['black'], storeC: ['green'], storeD: ['green', 'black', 'brown'] };
const cp = o => JSON.parse(JSON.stringify(o));
const levelsNet = P => P.cb.red - P.cb.blue;
const group = b => D.GROUPS.findIndex(g => g.includes(b));
const visitedBiz = P => Object.keys(P.vis.biz).filter(k => P.vis.biz[k]);
const visitedSh = P => Object.keys(P.vis.sh).filter(k => P.vis.sh[k]);
const complete = P => ({ g: D.GROUPS.map(g => g.every(b => P.vis.biz[b])), sh: ['sh1', 'sh2', 'sh3'].every(s => P.vis.sh[s]) });
const visitedIds = {};
wrapStep('botTurn', (S, a, run) => {
  const P = S.players[a.pid]; const kind = P.bot; C('turno-' + kind);
  const deck = kind === 'sandra' ? S.sandraDeck : S.costaDeck;
  const b = { maxgs: kind === 'costa' ? Math.max(0, ...Object.values(P.pile.reduce((m, t) => (m[t.g] = (m[t.g] || 0) + 1, m), {}))) : 0, piles: kind === 'costa' ? new Set(P.pile.map(t => t.g)).size : 0, maxg: kind === 'costa' ? Math.max(0, ...P.pile.map(t => t.g)) : 0, dsp: S.contactDisplay.map(c => c.id), dspN: S.contactDisplay.length, cdeck: S.contactDeck.length, deck: deck.length, deckIds: deck.map(c => c[0]), net: levelsNet(P), discs: P.discs, pos: P.pos,
    lockers: cp(Object.fromEntries(Object.entries(S.lockers).map(([k, v]) => [k, v.length]))), exits: [1, 2, 3].map(n => (S.exitStack[n] || []).length), fixers: S.fixers.length,
    keys: Object.fromEntries(Object.entries(S.shKeys).map(([k, v]) => [k, v.length])), bizCubes: Object.fromEntries(Object.entries(S.bizCubes).map(([k, v]) => [k, v.length])), shCubes: Object.fromEntries(Object.entries(S.shCubes).map(([k, v]) => [k, v.length])),
    comp: complete(P), costaCards: P.costaCards ? P.costaCards.length : 0, pile: P.pile ? P.pile.length : 0, others: S.players.filter(p => p.id !== P.id && !p.escaped && !p.arrested), bizClosed: { ...S.bizClosed }, day: S.day, blocked: { ...S.blocked }, escaped: P.escaped };
  const logN = S.log.length;
  run();
  const lg = S.log.slice(logN).map(l => l.text).find(t => /se mueve a /.test(t)); if (!lg) { C('sin-ubicacion'); return; }
  const id = lg.split('se mueve a ')[1].trim(); C('visita-' + id);
  const key = visitedIds[kind] = visitedIds[kind] || {}; if (key[S.__g + ':' + id]) V('R: ' + kind + ' nunca visita la misma ubicación dos veces (su carta sale del juego)', id); key[S.__g + ':' + id] = 1;
  const a2 = { dsp: S.contactDisplay.map(c => c.id), cdeck: S.contactDeck.length, deck: deck.length, net: levelsNet(P), discs: P.discs };
  const isExit = /^exit\d$/.test(id); const en = isExit ? Number(id[4]) : 0;
  // ¿dónde está? (la ficha del bot debe estar en la ubicación)
  if (!P.pos || (K.findLoc(S, id) !== P.pos && !(BIZ.includes(id) && S.bizAt[P.pos] === id) && !(/^sh\d$/.test(id) && S.shAt[P.pos] === id))) V('R: el bot termina en la ubicación de la carta', id + ' pos=' + P.pos);
  // el mazo pierde exactamente la carta visitada (+ negocios cerrados de Costa); el resto se baraja de vuelta
  const closedGone = kind === 'costa' ? b.deckIds.filter(x => BIZ.includes(x) && b.bizClosed[x]).length : 0;
  if (kind === 'sandra' && !b.deckIds.includes(id)) V('R: la carta visitada estaba en el mazo', id);
  if (kind === 'sandra' && b.deck - a2.deck !== 1) V('R: Sandra retira del juego solo la carta visitada (las saltadas vuelven barajadas)', `${b.deck}->${a2.deck}`);
  if (kind === 'costa' && b.deck - a2.deck < 1 + closedGone) V('R: Costa retira la visitada y las cartas de negocios cerrados', `${b.deck}->${a2.deck} cerrados=${closedGone}`);
  if (a2.deck > b.deck) V('R: el mazo no crece');
  // salidas abiertas
  if (isExit && !b.blocked[en]) {
    C('salida-abierta'); if (b.day < 3) V('R: Sandra/Costa ignoran las salidas abiertas en los días 1 y 2', id + ' día ' + b.day);
    if (a2.net !== b.net || JSON.stringify(a2.dsp) !== JSON.stringify(b.dsp)) V('R: salida abierta el día 3: solo se mueve, sin otra acción', id);
    if (kind === 'costa' && !P.escaped) V('R: Costa escapa por la salida abierta del día 3', id); if (kind === 'sandra' && P.escaped) V('R: Sandra nunca escapa'); return;
  }
  if (kind === 'costa' && BIZ.includes(id) && b.bizClosed[id]) V('R: Costa no visita negocios cerrados', id);
  // Costa solo visita ubicaciones en la misma tile o adyacente a la del jugador
  if (kind === 'costa') { const h = S.players.find(p => !p.bot && !p.escaped && !p.arrested); if (h && h.pos) { const hc = K.cellOfKey(h.pos), cc = K.cellOfKey(P.pos); if (!(hc === cc || K.C.CELLS[hc].nb.includes(cc))) V('R: Costa visita en la misma tile o adyacente al jugador', id); else C('costa-adyacente'); } }
  // notoriedad: signo de la carta + 1 por cada otro jugador en la ubicación (Sandra/Costa cuentan)
  const others = b.others.filter(p => p.pos === P.pos).length; let exp = SIGN[id] + others;
  // Costa con 5 pilas que toma otra: reemplaza una (+1 notoriedad, «reemplazas una loseta de tu tablero»)
  if (kind === 'costa' && b.piles >= 5 && P.pile.some(t => t.g > b.maxg)) exp += 1;
  if (a2.net - b.net !== exp) V('R: notoriedad de la carta (' + id + ') + otros jugadores', `${a2.net - b.net} vs ${exp} (otros ${others})`); else C('noto-ok');
  // contactos: Sandra descarta los 2 más a la derecha (negocios, tiendas, salidas); Costa toma 1 solo en negocios (carta); casas seguras: ninguno
  const k = kind === 'sandra' ? (/^sh\d$/.test(id) ? 0 : 2) : (BIZ.includes(id) ? 1 : 0);
  const removed = b.dsp.slice(b.dsp.length - Math.min(k, b.dsp.length)); const keep = b.dsp.slice(0, b.dsp.length - removed.length);
  if (JSON.stringify(a2.dsp.slice(a2.dsp.length - keep.length)) !== JSON.stringify(keep)) V('R: las cartas de Contacto no retiradas se deslizan a la derecha', id);
  if (b.cdeck - a2.cdeck !== Math.min(removed.length, b.cdeck)) V('R: se repone la exposición desde el mazo (si queda)', id);
  if (a2.dsp.length !== b.dspN - removed.length + Math.min(removed.length, b.cdeck)) V('R: tamaño de la exposición', id);
  const fixers = removed.filter(x => x === 'fixer' || x === 'fixer3').length;
  // bonos de grupo (Extra Action disc)
  const c1 = complete(P); let bonus = 0; c1.g.forEach((v, i) => { if (v && !b.comp.g[i]) bonus++; }); if (c1.sh && !b.comp.sh) bonus++;
  if (a2.discs - b.discs !== fixers + bonus) V('R: discos de acción extra por Contactos Fixer retirados + grupo completado', `${a2.discs - b.discs} vs ${fixers}+${bonus}`); else if (fixers + bonus) C('disco-ok');
  if (kind === 'costa') { const n = P.costaCards.length - b.costaCards; if (n !== (BIZ.includes(id) ? (removed.length ? 1 : 0) : 0)) V('R: Costa toma 1 Contacto solo en negocios', id + ' ' + n); else if (n) { C('costa-contacto'); if (P.costaCards[P.costaCards.length - 1].id !== removed[0]) V('R: Costa toma el Contacto más a la derecha'); } }
  // efectos por tipo
  if (BIZ.includes(id)) { C('biz');
    const nc = S.bizCubes[id].length - b.bizCubes[id]; if (nc !== 1) V('NEGOCIO: 1 cubo del bot en el hexágono blanco', nc);
    const closeAt = S.players.length >= 4 ? 3 : 2; if ((S.bizCubes[id].length >= closeAt) !== !!S.bizClosed[id]) V('NEGOCIO: cierra con ' + closeAt + ' visitas', S.bizCubes[id].length + ' cerrado=' + S.bizClosed[id]);
    if (!P.vis.biz[id]) V('NEGOCIO: queda marcado como visitado por el bot');
  } else if (/^sh\d$/.test(id)) { C('sh');
    if (S.shCubes[id].length - b.shCubes[id] !== 1) V('CASA SEGURA: 1 cubo del bot en el hexágono rojo');
    if (b.fixers > 0 && b.fixers - S.fixers.length !== 1) V('CASA SEGURA: descarta 1 Fixer al azar', `${b.fixers}->${S.fixers.length}`); if (b.fixers === 0 && S.fixers.length !== 0) V('CASA SEGURA: sin Fixers');
    if (b.keys[id] > 0 && b.keys[id] - S.shKeys[id].length !== 1) V('CASA SEGURA: descarta 1 llave de esa casa', `${b.keys[id]}->${S.shKeys[id].length}`);
  } else if (/^store[A-D]$/.test(id)) { C('tienda-' + id);
    const cols = LOCK[id]; for (const c of Object.keys(b.lockers)) { const d = b.lockers[c] - S.lockers[c].length; const per = kind === 'sandra' ? 1 : (id === 'storeD' ? 1 : 2); const e = cols.includes(c) ? Math.min(per, b.lockers[c]) : 0;
      if (d !== e) V('TIENDA ' + id + ': loseta(s) de Taquilla ' + c + ' (' + (kind === 'sandra' ? 'Sandra descarta 1' : id === 'storeD' ? 'Costa toma 1 de cada pila' : 'Costa toma las 2 superiores') + ')', `${d} vs ${e}`); }
    if (kind === 'costa') { const np = P.pile.length - b.pile; const e = cols.reduce((s, c) => s + Math.min(id === 'storeD' ? 1 : 2, b.lockers[c]), 0); const room = b.piles >= 5 && e > 0; /* sin hueco libre (5 pilas): se descarta UNA pila entera al azar (1..maxgs losetas) y se gana 1 de notoriedad */ if (room ? !(np < e && np >= e - b.maxgs) : np !== e) V('COSTA: pila de losetas de la tienda', `${np} vs ${e}${room ? ' (con reemplazo, hasta ' + b.maxgs + ')' : ''}`); }
  } else if (isExit) { C('salida-cerrada');
    const d = b.exits[en - 1] - (S.exitStack[en] || []).length; const e = Math.min(kind === 'sandra' ? 1 : 2, b.exits[en - 1]); if (d !== e) V('SALIDA CERRADA: ' + (kind === 'sandra' ? 'Sandra descarta 1 loseta de Salida' : 'Costa toma las 2 superiores'), `${d} vs ${e}`);
  }
});
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2][g % 2]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i })); const up = g % 3 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up }); S.__g = g;
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() }); let n = 0;
  try { E.advance(S); while (!S.over && n < 30000) { const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); E.act(S, a); n++; } } catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
