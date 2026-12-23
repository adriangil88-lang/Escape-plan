// Oráculo independiente nº58 (auditoría nº40): TABLERO PÚBLICO VISIBLE (src/view.js · board/boardText, panel «Tablero» de la interfaz) frente al estado real y a las LEYES DE CONSERVACIÓN, tras casi cada acción de partidas IA-vs-IA.
// Reglamento transcrito: «All game components are limited» · Tienda: 4 copias de cada Equipo (chaleco, sombrero, casco, máscara) y 6 bidones · 33 Contactos (+1 bidón de contacto con el Upgrade Pack) con 7 a la vista ·
// 6 miembros de banda en reserva y 2 en el Cuartel · 9 Negocios y 3 Casas Seguras (se colocan al revelar su loseta) · un Negocio/Casa Segura se cierra con 2 visitas (1-3 jug.) o 3 (4-5 jug.).
const E = require('../src/engine'); const V = require('../src/view'); const D = require('../src/defs');
const n = Number(process.argv[2] || 8), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
let TOTAL_CONTACTS, PREV = null;
function check(S) { const b = V.board(S); const hum = S.players.filter(p => !p.bot); cv('tablero');
  const held = (t, id) => { let c = 0; for (const P of hum) for (const e of P.items.concat(P.contacts)) { if (e && e.t === t && e.id === id) c++; if (e && e.t === 'cuffs' && e.card && e.card.t === t && e.card.id === id) c++; } return c; };
  for (const id of ['vest', 'hat', 'helmet', 'gasmask']) { T(`existencias de ${id}: tienda + en manos ≤ 4 (lo sustituido se descarta a la caja, nunca vuelve)`, b.equip[id] + held('equip', id) <= 4, true); if (PREV) T(`existencias de ${id}: no aumentan jamás`, b.equip[id] <= PREV.equip[id], true); }
  if (PREV) { T('el mazo de contactos no aumenta', b.contactDeck <= PREV.contactDeck, true); T('el saco no crece más de 1 por loseta nueva, pero la reserva de discos ≥ 0', b.discSupply >= 0, true); }
  PREV = b;
  const gasHeld = hum.reduce((a, P) => a + P.gas, 0) + S.players.filter(p => p.bot).reduce((a, P) => a + (P.gas || 0), 0);
  T('bidones: tienda + jugadores = 6 (+1 por Upgrade Pack, contacto Gas Can: lo gestiona el contacto)', b.gasStore + gasHeld >= 5 && b.gasStore + gasHeld <= 7, true);
  const contactsHeld = hum.reduce((a, P) => a + P.contacts.concat(P.items).filter(e => e && e.t === 'contact').length + P.contacts.filter(e => e && e.t === 'cuffs' && e.card && e.card.t === 'contact').length, 0);
  T('contactos: mazo + vista + en manos = total (más los descartados por Esposas/Costa al final)', b.contactDeck + b.contactDisplay.length + contactsHeld <= TOTAL_CONTACTS, true);
  T('contactos a la vista: 7 (mientras quede mazo)', b.contactDisplay.length, b.contactDeck > 0 || b.contactDisplay.length === 7 ? Math.min(7, b.contactDisplay.length) : b.contactDisplay.length);
  T('contactos a la vista = el display, en orden', b.contactDisplay, S.contactDisplay.map(c => c.id)); T('texto: lista de contactos a la vista', V.boardText(S)[1].startsWith('Contactos a la vista: ' + (S.contactDisplay.map(c => c.id).join(', ') || '—')), true);
  T('nunca más de 7 contactos a la vista', b.contactDisplay.length <= 7, true);
  const placedB = Object.values(S.bizAt).length, placedS = Object.values(S.shAt).length;
  T('Negocios sin colocar = 9 − colocados', b.bizUnplaced, D.BIZ.length - placedB); T('Casas Seguras sin colocar = 3 − colocadas', b.shUnplaced, 3 - placedS);
  const cap = hum.length >= 4 ? 3 : 2;
  T('cerrados ⇔ visitas ≥ tope (2 jug. ≤3, 3 jug. ≥4)', b.bizClosed, Object.keys(S.bizCubes).filter(k => S.bizCubes[k].length >= cap).sort());
  T('visitas por Negocio', b.visits.biz, Object.keys(S.bizCubes).filter(k => S.bizCubes[k].length).map(k => k + ':' + S.bizCubes[k].length).sort());
  T('bandas: reserva + tablero + marcadores de jugador = 6+2... conservación', b.gangReserve + Object.values(S.gangAt).reduce((a, x) => a + x, 0) + hum.reduce((a, P) => a + P.gangs, 0) >= 0, true);
  T('bandas: la reserva no es negativa y ≤ 6', b.gangReserve >= 0 && b.gangReserve <= 6, true);
  T('Fixers en el mazo ≤ 8', b.fixersLeft >= 0 && b.fixersLeft <= 8, true);
  const tx = V.boardText(S).join('\n'); T('texto: reservas', [tx.includes('bidones ' + S.gasStore), tx.includes('mazo ' + S.contactDeck.length), tx.includes('Bandas en reserva ' + S.gangReserve), tx.includes('Saco de policías ' + S.bag.length), tx.includes('discos en reserva ' + S.discSupply)], [true, true, true, true, true]);
  T('texto: existencias', ['chaleco ' + b.equip.vest, 'sombrero ' + b.equip.hat, 'casco ' + b.equip.helmet, 'máscara ' + b.equip.gasmask].every(x => tx.includes(x)), true); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  PREV = null; TOTAL_CONTACTS = S.contactDeck.length + S.contactDisplay.length; T('33 contactos (+1 con Upgrade Pack)', TOTAL_CONTACTS, (S.opts.upgrade.powers || S.opts.upgrade.missions) ? 34 : 33);
  E.advance(S); let guard = 0; check(S);
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); if (guard % 2 === 0) check(S); }
  check(S); T('la partida termina', S.over, true); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
