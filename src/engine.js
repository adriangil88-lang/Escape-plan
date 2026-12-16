'use strict';
const K = require('./core');
const { D, C, TILES, ri, shuffle, log } = K;
const SETUP = require('./setup');

const STEP = {};   // pasos automáticos: {announce(S,a)->texto|null, run(S,a)}
const DEC = {};    // decisiones: {options(S)->[acciones], apply(S,action)}

function push(S, ...steps) { S.q.push(...steps); }
function pushFront(S, ...steps) { S.q.unshift(...steps); }

/** Avanza el motor hasta que haga falta una decisión (o un anuncio al jugador) */
function advance(S) {
  let guard = 0;
  while (!S.pending && !S.over) {
    if (++guard > 100000) throw new Error('bucle en advance');
    if (!S.q.length) { S.over = true; break; }
    const st = S.q.shift();
    const def = STEP[st.s];
    if (!def) throw new Error('paso desconocido ' + st.s);
    if (S.opts.announce && def.announce) {
      const text = def.announce(S, st.a);
      if (text) { S.pending = { kind: 'announce', player: announceFor(S), text, step: st }; return S; }
    }
    def.run(S, st.a);
  }
  return S;
}
function announceFor(S) { const h = S.players.find(p => p.human); return h ? h.id : 0; }

function options(S) {
  const p = S.pending; if (!p) return [];
  if (p.kind === 'announce') return [{ a: 'ok' }];
  return DEC[p.kind].options(S, p);
}
function act(S, action) {
  const p = S.pending;
  if (!p) throw new Error('sin decisión pendiente');
  if (p.kind === 'announce') { S.pending = null; STEP[p.step.s].run(S, p.step.a); return advance(S); }
  const ok = options(S);
  // la acción debe coincidir con una opción legal (por su clave JSON)
  const key = JSON.stringify(action);
  if (!ok.some(o => JSON.stringify(o) === key)) throw new Error('acción ilegal: ' + key + ' en ' + p.kind);
  S.pending = null;
  DEC[p.kind].apply(S, action, p);
  return advance(S);
}

// =================== Utilidades de reglas ===================
function lockedAssets(P) { const r = []; for (const row of [P.items, P.contacts]) row.forEach((s, i) => { if (s && s.t === 'asset') r.push(s.id); }); return r; }
function compactRow(P, row) { // mover fichas de activo a la derecha para llenar huecos (mantiene el orden)
  const slots = row === 'items' ? P.items : P.contacts;
  const keepCuffs = 5 - P.cuffs; // los espacios >= keepCuffs están bloqueados (esposas) en la fila de contactos
  const lim = row === 'contacts' ? keepCuffs : 5;
  const assets = []; for (let i = 0; i < lim; i++) if (slots[i] && slots[i].t === 'asset') assets.push(slots[i]);
  // reubicar: otros objetos permanecen; los activos se compactan a la derecha entre los espacios libres
  const free = []; for (let i = 0; i < lim; i++) if (!slots[i] || slots[i].t === 'asset') free.push(i);
  for (const i of free) slots[i] = null;
  assets.forEach((a, k) => { slots[free[free.length - assets.length + k]] = a; });
}
function unlockAsset(S, P, id) {
  for (const row of ['items', 'contacts']) {
    const slots = P[row];
    for (let i = 0; i < 5; i++) if (slots[i] && slots[i].t === 'asset' && slots[i].id === id) { slots[i] = null; compactRow(P, row); return unlockPlace(P, id); }
  }
  return false;
}
function unlockPlace(P, id) {
  if (P.unlocked.length < 6) { P.unlocked.push({ id, used: false }); return true; }
  return false; // se retira del juego
}
function assetPrice(P, idx) { return K.cost(P, 5 - idx); }

function hasEmptyItem(P) { return P.items.some(s => !s); }

// Coloca un objeto en un espacio de objetos; devuelve true si pidió reemplazo (requiere decisión)
// Pág. 4/5: «All game components are limited with the exception of money»; hay 8 discos de Acción Extra (reserva junto al tablero). Tomar uno «from the supply» exige que quede alguno; un disco gastado vuelve a la reserva.
function takeDisc(S, P) { if (!(S.discSupply > 0)) return false; S.discSupply--; P.discs++; return true; }
function returnDisc(S) { S.discSupply++; }
function gainDisc(S, P) { return takeDisc(S, P); }

// =================== Heridas ===================
function takeWound(S, P, n = 1) {
  for (let i = 0; i < n; i++) {
    if (P.wounds.green > 0) { P.wounds.green--; P.wounds.red++; continue; }
    // caja verde vacía: esposas en el espacio libre de esposas más a la derecha (fila de contactos)
    // Solo hay 5 espacios y 10 cartas de Esposas en total (los componentes son limitados): sin espacio o sin cartas no se coloca otra, pero el cubo sigue pasando de rojo a verde.
    const supply = 10 - S.players.reduce((n, p) => n + p.cuffs, 0);
    if (P.cuffs < 5 && supply > 0) {
      // Pág. 13: la Esposa se coloca en el espacio libre de Esposas más a la derecha. Si ahí hay un Contacto, queda cubierto.
      // «You may rearrange the position of your Asset tiles on your Contact spaces at any time»: los Activos pueden estar en cualquier espacio de Contacto que no tenga un Contacto,
      // así que cuando la Esposa caería sobre un Activo (o un espacio vacío) el jugador decide qué se pierde: no perder nada (si sobra un espacio libre) o descartar uno de sus Activos.
      const idx = 4 - P.cuffs; const s0 = P.contacts[idx];
      if (s0 && s0.t === 'contact') { P.cuffs++; P.contacts[idx] = { t: 'cuffs', card: s0 }; compactRow(P, 'contacts'); }
      else {
        const freeSp = []; for (let j = 0; j <= idx; j++) if (!(P.contacts[j] && P.contacts[j].t === 'contact')) freeSp.push(j);
        const ids = P.contacts.slice(0, idx + 1).filter(x => x && x.t === 'asset').map(x => x.id); const cand = [...new Set(ids)];
        const canKeep = freeSp.length > ids.length;
        if (!ids.length || (!canKeep && cand.length === 1)) { cuffOn(P, idx, ids.length ? cand[0] : null); }
        else {
          P.wounds.red--; P.wounds.green++;
          S.pending = { kind: 'cuff_asset', player: P.id, cand, canKeep, left: n - i - 1 };
          return;
        }
      }
    }
    P.wounds.red--; P.wounds.green++;
  }
}
// Coloca la Esposa en el espacio idx (cuffs++), descartando un Activo (loseId) si se elige; los Activos restantes se reubican a la derecha entre los espacios libres.
function cuffOn(P, idx, loseId) {
  const assets = P.contacts.slice(0, idx + 1).filter(x => x && x.t === 'asset'); for (let j = 0; j <= idx; j++) if (P.contacts[j] && P.contacts[j].t === 'asset') P.contacts[j] = null;
  if (loseId != null) { const k = assets.findIndex(x => x.id === loseId); assets.splice(k, 1); }
  P.cuffs++; P.contacts[idx] = { t: 'cuffs', card: null };
  const free = []; for (let j = 0; j < idx; j++) if (!P.contacts[j]) free.push(j);
  assets.forEach((a, k) => { P.contacts[free[free.length - assets.length + k]] = a; });
}
DEC.cuff_asset = {
  options: (S, p) => (p.canKeep ? [{ a: 'keep' }] : []).concat(p.cand.map(id => ({ a: 'lose', id }))),
  apply(S, act, p) {
    const P = S.players[p.player]; const idx = 4 - P.cuffs;
    if (act.a === 'lose') { cuffOn(P, idx, act.id); log(S, `${P.name} descarta el Activo ${act.id} por las Esposas`); }
    else { cuffOn(P, idx, null); log(S, `${P.name} reordena sus Activos: las Esposas caen en un espacio vacío`); }
    if (p.left > 0) takeWound(S, P, p.left);
  },
};
function contactsCountable(P) { let c = 0; for (let i = 0; i < 5; i++) { const s = P.contacts[i]; if (s && s.t === 'contact') c++; } return c; }

// =================== Notoriedad ===================
function noteLevelChange(S, P) {
  const tr = D.NOTORIETY[S.side];
  const delta = P.cb.red - P.cb.blue;
  const old = P.level;
  let nl = old + delta, over = 0;
  if (nl < 1) nl = 1;
  if (nl > tr.levels) { over = nl - tr.levels; nl = tr.levels; }
  P.level = nl; P.cb = { bottom: 4, red: 0, blue: 0 };
  const crossed = [];
  for (let k = 0; k < tr.thresholds.length; k++) if (old <= tr.thresholds[k] && nl > tr.thresholds[k]) crossed.push(k);
  return { old, nl, over, crossed };
}

module.exports = { STEP, DEC, push, pushFront, advance, options, act, lockedAssets, compactRow, unlockAsset, unlockPlace, assetPrice, hasEmptyItem, takeWound, contactsCountable,
  noteLevelChange, gainDisc, takeDisc, returnDisc, announceFor, SETUP, K };
require('./phases');
require('./turn');
require('./powers');
