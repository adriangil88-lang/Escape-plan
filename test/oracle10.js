// Oráculo independiente nº10: PREPARACIÓN (SETUP) para 1-5 jugadores, con y sin Upgrade Pack. Cada punto cita el paso del reglamento 2022
// (CITY SETUP 1-4, POLICE SETUP 5-8, LOCATIONS 9-12, tiendas 13-14, ADDITIONAL 15-17, PLAYER SETUP A-N, 2 jugadores a-f). Constantes transcritas a mano.
const E = require('../src/engine'); const K = require('../src/core'); const D = require('../src/defs');
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 200) }; v.n++; };
const eq = (id, a, b, ex) => { if (JSON.stringify(a) !== JSON.stringify(b)) V(id, `${JSON.stringify(a)} vs ${JSON.stringify(b)} ${ex || ''}`); };
const sorted = a => a.slice().sort();
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const upv = [{}, { powers: true }, { missions: true }, { powers: true, missions: true }][g % 4];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 31337, upgrade: upv }); games++; const S0 = K.clone(S); E.advance(S); // S0 = recién preparada (antes de la 1ª fase de patrulla)

  const up = !!(upv.powers || upv.missions); const tag = `np${np}`;
  // 1. tablero: cara según nº de jugadores (1-3 → cara con pista de 6 niveles; 4-5 → 7 niveles); negocios se cierran a 2 visitas (1-3) o 3 (4-5)
  eq('PREP 1: cara del tablero según jugadores', S.side, np <= 3 ? 'B' : 'A', tag);
  eq('NEGOCIOS: visitas para cerrar (2 con 1-3 jugadores, 3 con 4-5)', S.closeAt, np <= 3 ? 2 : 3, tag);
  // 2. dos losetas iniciales, misma orientación, una con Hospital y otra con Sede de Bandas
  const cells = Object.keys(S.city); eq('PREP 2: 2 losetas iniciales', cells.length, 2);
  const ts = cells.map(c => S.city[c]); eq('PREP 2: misma orientación', ts[0].rot, ts[1].rot); if (![0, 3].includes(ts[0].rot)) V('PREP 2: flechas arriba o abajo', ts[0].rot);
  eq('PREP 2: una es la del Hospital y otra la de la Sede de Bandas', sorted(ts.map(t => t.tile)), ['147', '149']);
  // 3-4. 4 pilas A-D de 3 losetas; la de arriba boca arriba en la exposición (1 + 2 = 3)
  for (const l of 'ABCD') { eq('PREP 3-4: pila ' + l + ' = 3 losetas (1 visible + 2 ocultas)', (S.stacks[l].length + (S.display[l] ? 1 : 0)), 3, tag); }
  const all = [].concat(...[...'ABCD'].map(l => S.stacks[l].concat(S.display[l].tile))).concat(ts.map(t => t.tile));
  eq('PREP 3: 14 losetas distintas', new Set(all).size, 14);
  // 5. patrulla: 6 cartas (1,1,2,2,3,3), se devuelve 1 al azar → 5
  eq('PREP 5: 5 cartas de patrulla', S0.patrolDeck.length, 5); const pd = S0.patrolDeck; if (pd.some(c => ![1, 2, 3].includes(c)) || [1, 2, 3].some(n => pd.filter(c => c === n).length > 2)) V('PREP 5: cartas 1,2,3 con máx. 2 de cada una', pd);
  eq('PREP 5: patrullas vacías y salidas libres', [S0.patrol, S0.blocked], [{ 1: 0, 2: 0, 3: 0 }, { 1: false, 2: false, 3: false }]);
  // 6-8. policías: 30 en bolsa; 2 por cada loseta de la exposición y 2 en la inicial sin hospital; si hay 2 del mismo tipo se devuelve 1 (sin reposición)
  const onDisp = [...'ABCD'].map(l => S.display[l].off.length); onDisp.forEach(n => { if (n < 1 || n > 2) V('PREP 7: 1-2 policías por loseta de la exposición', n); });
  const gangCell = cells.find(c => S.city[c].tile === '149'), hospCell = cells.find(c => S.city[c].tile === '147');
  if (S.officers[gangCell].length < 1 || S.officers[gangCell].length > 2) V('PREP 7: 1-2 policías en la loseta inicial sin hospital', S.officers[gangCell]);
  eq('PREP 7: ninguno en la loseta del Hospital', S.officers[hospCell], []);
  const placed = onDisp.reduce((a, b) => a + b, 0) + S.officers[gangCell].length; eq('PREP 6-8: 30 policías entre bolsa y losetas', S.bag.length + placed, 30);
  for (const t of ['F', 'C', 'S']) { const n = S.bag.filter(x => x === t).length + [].concat(...[...'ABCD'].map(l => S.display[l].off), S.officers[gangCell]).filter(x => x === t).length; eq('PREP 6: 10 policías del tipo ' + t, n, 10); }
  for (const l of 'ABCD') if (new Set(S.display[l].off).size !== S.display[l].off.length) V('PREP 8: sin 2 policías iguales en una loseta', S.display[l].off);
  // 9-12. negocios, casas seguras, llaves (9 al azar en 3×3), fixers, taquillas por color
  eq('PREP 9: 6 negocios y 3 casas seguras', [S.bizFree.length, S.shFree.length], [6, 3]);
  eq('PREP 10: 9 llaves (3 de cada color) repartidas 3 por casa segura', [3, 3, 3].map((_, i) => S.shKeys['sh' + (i + 1)].length), [3, 3, 3]);
  eq('PREP 10: 3 llaves de cada color', ['black', 'green', 'brown'].map(c => [].concat(...Object.values(S.shKeys)).filter(x => x === c).length), [3, 3, 3]);
  eq('PREP 11: 8 fixers', S.fixers.length, 8);
  eq('PREP 12: 5 taquillas por color', [S.lockers.black.length, S.lockers.green.length, S.lockers.brown.length], [5, 5, 5]);
  // 13-14. equipo 4 de cada, 6 bidones, 10 fichas de salida (2 tipos)
  eq('PREP 13: equipo 4 de cada tipo y 6 bidones', [S.equip, S.gasStore], [{ vest: 4, hat: 4, helmet: 4, gasmask: 4 }, 6]);
  eq('PREP 14: 2 montones de fichas de salida (5 cada uno)', S0.exitFree.map(s => s.length), [5, 5]);
  // 15. contactos: baraja + exposición de 7 (33; con Upgrade Pack +1 «Gas Can»)
  eq('PREP 15: exposición de 7 contactos', S.contactDisplay.length, 7); eq('PREP 15: 33 contactos (+1 con Upgrade Pack)', S.contactDeck.length + S.contactDisplay.length, 33 + (up ? 1 : 0), tag);
  // 16-17. bandas: 6 en el tablero + 2 en la Sede de Bandas de la loseta inicial; tiempo al inicio
  eq('PREP 16: 6 bandas en su sitio', S.gangReserve, 6); const hq = Object.keys(S.gangAt).filter(k => S.gangAt[k]); eq('PREP 16: 2 bandas en la Sede de Bandas inicial', [hq.length, hq.length && S.gangAt[hq[0]], hq.length && hq[0].split(':')[0]], [1, 2, gangCell]);
  eq('PREP 17: tiempo en la casilla inicial', [S.day, S.part], [1, 0]);
  // jugadores
  const humans = S.players.filter(p => !p.bot); eq('PREP: nº de jugadores humanos', humans.length, np);
  eq('PREP: bots (1 jugador: Sandra y Costa; 2: Sandra; 3-5: ninguno)', S.players.filter(p => p.bot).map(p => p.bot), np === 1 ? ['sandra', 'costa'] : np === 2 ? ['sandra'] : [], tag);
  const plans = humans.map(p => p.plan); eq('PREP L: cartas de Plan de Escape distintas (0-8)', new Set(plans).size, humans.length); if (plans.some(x => x < 0 || x > 8)) V('PREP L: plan entre las 9 cartas', plans);
  for (const P of S.players) {
    eq('PREP A: peón en el Hospital', P.pos, S.hospitalKey, P.name);
    eq('PREP: notoriedad en el fondo (1) con 4 cubos abajo', [P.level, P.cb], [1, { bottom: 4, red: 0, blue: 0 }], P.name);
    eq('PREP H: 3 heridas verdes', P.wounds, { green: 3, red: 0 });
    eq('PREP B: 9 cubos de ingreso', P.cubes, 9); eq('PREP F: 2 marcadores de control de Banda', P.gangMarkers, 2);
    if (P.bot) { eq('PREP: Sandra/Costa sin dinero (no ganan ingresos)', P.money, 0); continue; }
    eq('PREP K: 9k de dinero', P.money, 9);
    eq('PREP C: 3 Activos de escudo policial en espacios de Objeto', [P.items.slice(0, 2), sorted(P.items.slice(2).map(x => x && x.t + ':' + x.id))], [[null, null], ['asset:moveC', 'asset:moveF', 'asset:moveS']], P.name);
    eq('PREP D: Activo de Acción Extra desbloqueado en la casilla de $5k', P.unlocked.map(u => u.id), ['extra']);
    eq('PREP E: 3 Activos restantes en los espacios de Contacto', [P.contacts.slice(0, 2), P.contacts.slice(2).every(x => x && x.t === 'asset')], [[null, null], true], P.name);
    eq('PREP: sin Esposas, gasolina, bandas ni llaves', [P.cuffs, P.gas, P.gangs, P.keys], [0, 0, 0, [null, null, null]]);
  }
  // orden de turno: permutación de todos; con 2 jugadores Sandra en la 3ª posición; en solitario Sandra y Costa mueven primero en la fase 5 (Costa en la 2ª casilla)
  eq('PREP M: orden de turno es una permutación de todos los jugadores', sorted(S.order.map(String)), sorted(S.players.map(p => String(p.id))));
  if (np === 2) eq('PREP 2J d: marcador de turno de Sandra en la posición 3', S.players[S.order[2]].bot, 'sandra');
  if (np === 1) eq('SOLO: Costa en la 2ª casilla del orden de turno', S.players[S.order[1]].bot, 'costa');
  if (np === 1) eq('SOLO: Costa y Sandra con mazo de 16', [S.sandraDeck.length, S.costaDeck.length], [16, 16]);
  if (np === 2) eq('PREP 2J f: mazo del Inspector de 16 cartas', S.sandraDeck.length, 16);
}
console.log('partidas', games); console.log('VIOLACIONES', JSON.stringify(viol, null, 1));
