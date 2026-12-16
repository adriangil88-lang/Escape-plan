'use strict';
// Sandra (inspectora, partidas de 1-2 jugadores) y Teniente Costa (solitario): jugadores controlados por el juego
const E = require('./engine');
const { STEP, DEC, push, pushFront } = E;
const K = E.K;
const { D, C, log } = K;

function locationInCity(S, id) {
  if (/^sh[123]$/.test(id)) return Object.values(S.shAt).includes(id);
  if (D.BIZ.includes(id)) return Object.values(S.bizAt).includes(id);
  return !!K.findLoc(S, id); // tiendas y salidas
}
function exitNum(id) { return /^exit(\d)$/.test(id) ? Number(id[4]) : 0; }

function removeContacts(S, who, n) { // Sandra descarta n cartas; Costa toma solo 'la carta' más a la derecha (singular en el reglamento)
  if (who.bot === 'costa') n = 1;
  for (let i = 0; i < n && S.contactDisplay.length; i++) {
    const c = S.contactDisplay.pop();
    if (who.bot === 'costa') who.costaCards.push(c);
    if (c.id === 'fixer' || c.id === 'fixer3') E.takeDisc(S, who);
    if (S.contactDeck.length) S.contactDisplay.unshift(S.contactDeck.shift());
  }
}
function botGroupBonus(S, who) {
  for (let g = 0; g < 2; g++) if (!who.vis.bonusBiz[g] && D.GROUPS[g].every(b => who.vis.biz[b])) { who.vis.bonusBiz[g] = true; E.takeDisc(S, who); }
  if (!who.vis.bonusSh && ['sh1', 'sh2', 'sh3'].every(s => who.vis.sh[s])) { who.vis.bonusSh = true; E.takeDisc(S, who); }
}
// Costa sólo tiene 5 espacios de Objeto (5 pilas). Si ya los tiene ocupados y toma otra pila, debe REEMPLAZAR una (Notoriedad +1: «reemplazas una carta o loseta de tu tablero»).
// El reglamento no dice cuál: Costa no mira las losetas, así que se descarta una pila al azar (consenso de la comunidad BGG: 5 pilas máximo y +1 de notoriedad).
function costaMakeRoom(S, W) {
  const gs = [...new Set(W.pile.map(t => t.g))]; if (gs.length < 5) return;
  const g = gs[K.ri(S, gs.length)]; W.pile = W.pile.filter(t => t.g !== g); K.gainNoto(W, 1);
  log(S, `${W.name} no tiene espacio libre: reemplaza una pila de losetas y gana 1 de notoriedad`);
}
function botDeck(S, who) { return who.bot === 'sandra' ? S.sandraDeck : S.costaDeck; }

STEP.botTurn = {
  announce(S, a) { const W = S.players[a.pid]; return `Turno de ${W.name}: se revelan cartas de su mazo hasta encontrar una ubicación válida y se resuelve.`; },
  run(S, a) {
    const W = S.players[a.pid]; const deck = botDeck(S, W);
    if (W.bot === 'costa') for (let i = deck.length - 1; i >= 0; i--) if (D.BIZ.includes(deck[i][0]) && S.bizClosed[deck[i][0]]) deck.splice(i, 1); // regla: al cerrarse un negocio, su carta sale del mazo de Costa
    const skipped = []; let card = null;
    const human = S.players.find(p => !p.bot && !p.escaped && !p.arrested);
    while (deck.length) {
      const c = deck.shift();
      const [id, , eff] = c;
      if (!locationInCity(S, id)) { skipped.push(c); continue; }
      const en = exitNum(id);
      if (W.bot === 'sandra') {
        if (en && S.day < 3 && !S.blocked[en]) { skipped.push(c); continue; } // salida abierta en días 1 y 2: se ignora
      } else { // Costa: misma loseta o adyacente a la del jugador
        if (human) {
          const hc = K.cellOfKey(human.pos); const key = K.findLoc(S, id);
          if (en && !S.blocked[en] && S.day < 3) { skipped.push(c); continue; }
          const cc = K.cellOfKey(key);
          if (!(cc === hc || C.CELLS[hc].nb.includes(cc))) { skipped.push(c); continue; }
        }
      }
      if (W.bot === 'costa' && D.BIZ.includes(id) && S.bizClosed[id]) { continue; } // Costa no visita negocios cerrados: se descarta la carta
      card = c; break;
    }
    deck.push(...skipped); K.shuffle(S, deck);
    if (!card) { log(S, `${W.name} no encuentra ubicación`); return; }
    const [id, , eff] = card;
    const key = K.findLoc(S, id) || (D.BIZ.includes(id) ? Object.keys(S.bizAt).find(k => S.bizAt[k] === id) : null) || Object.keys(S.shAt).find(k => S.shAt[k] === id);
    W.pos = key;
    log(S, `${W.name} se mueve a ${id}`);
    const en = exitNum(id);
    if (en && S.day === 3 && !S.blocked[en]) { // salida abierta: solo se mueve (Costa escapa)
      if (W.bot === 'costa') { W.escaped = true; W.lastCell = K.cellOfKey(key); W.escapedPart = S.day * 10 + S.part; }
      return;
    }
    // notoriedad por otros jugadores en la ubicación
    const others = S.players.filter(p => p.id !== W.id && !p.escaped && !p.arrested && p.pos === key).length;
    if (others) K.gainNoto(W, others);
    const sign = D.SANDRA_NOTO[id];
    switch (eff) {
      case 'biz':
        if (sign > 0) K.gainNoto(W, 1); else K.loseNoto(W, 1);
        W.vis.biz[id] = 'x'; S.bizCubes[id].push(W.id); if (S.bizCubes[id].length >= S.closeAt) S.bizClosed[id] = true;
        removeContacts(S, W, 2); botGroupBonus(S, W); break;
      case 'sh': {
        K.loseNoto(W, 1); W.vis.sh[id] = 'x'; S.shCubes[id].push(W.id);
        if (S.fixers.length) S.fixers.splice(K.ri(S, S.fixers.length), 1);
        const ks = S.shKeys[id]; if (ks.length) ks.splice(K.ri(S, ks.length), 1);
        botGroupBonus(S, W); break;
      }
      case 'storeA': case 'storeB': case 'storeC': case 'storeD': {
        if (sign > 0) K.gainNoto(W, 1); else K.loseNoto(W, 1);
        if (W.bot === 'sandra') removeContacts(S, W, 2); // la carta de Costa no lleva el icono de Contacto en las tiendas (solo losetas)
        const colors = eff === 'storeA' ? ['brown'] : eff === 'storeB' ? ['black'] : eff === 'storeC' ? ['green'] : D.KEY_COLORS;
        W.__g = (W.__g || 0) + 1;
        if (W.bot === 'costa' && colors.some(c => S.lockers[c].length)) costaMakeRoom(S, W);
        for (const c of colors) {
          const st = S.lockers[c]; const take = (W.bot === 'costa' && eff !== 'storeD') ? 2 : 1;   // Costa: 2 losetas superiores (Tienda D: 1 de cada pila)
          for (let k = 0; k < take && st.length; k++) {
            const v = st.splice(K.ri(S, st.length), 1)[0];
            if (W.bot === 'costa') W.pile.push({ color: c, val: v, g: W.__g });
          }
        }
        break;
      }
      case 'exit': { // salida cerrada
        K.loseNoto(W, 1);
        const st = S.exitStack[en]; W.__g = (W.__g || 0) + 1; if (W.bot === 'costa' && st && st.length) costaMakeRoom(S, W); for (let k = 0; k < (W.bot === 'costa' ? 2 : 1) && st && st.length; k++) { const v = st.splice(K.ri(S, st.length), 1)[0]; if (W.bot === 'costa') W.pile.push({ exit: en, val: v, g: W.__g }); }
        if (W.bot === 'sandra') removeContacts(S, W, 2); break; // la carta de Costa en las salidas solo lleva la loseta de Salida
      }
    }
  },
};

// El Teniente Costa escapa en su último turno si no ha salido
function costaFinalEscape(S) {
  const co = S.players.find(p => p.bot === 'costa');
  if (co && !co.escaped) { co.escaped = true; co.lastCell = K.cellOfKey(co.pos); }
}
module.exports = { costaFinalEscape };
