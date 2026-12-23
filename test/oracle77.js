// Oráculo independiente nº77 (auditoría nº59): lo que dejó sin vigilar la mutación semilla 5901.
//  · Colocar una loseta de objeto (pág. 15): con UN solo espacio libre y sin reemplazos posibles se coloca sin preguntar; si hay que elegir (varios huecos, o sólo se puede reemplazar, +1 notoriedad) se pregunta con TODAS las opciones; sin ningún espacio se descarta.
//  · Una Ubicación inexistente (nodo sin descripción, p. ej. terreno) nunca se puede visitar.
//  · Policías en celdas SIN loseta colocada no cuentan como policías de la ciudad (allOfficers).
const E = require('../src/engine'); const K = E.K; const X = require('../src/exec'); const V = require('../src/visit'); const TU = require('../src/turn');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: {} }); E.advance(S); return S; }
const fx = (n) => ({ t: 'fixer', id: 'f' + n, used: false }); const asset = { t: 'asset', id: 'x' };
// ---- colocar objeto ----
const layouts = [
  { it: [null, fx(1), fx(2), fx(3), fx(4)], pend: true, n: 5, desc: '1 hueco libre + 4 reemplazables' },
  { it: [fx(0), fx(1), fx(2), fx(3), null], pend: true, n: 5, desc: '1 hueco libre (último) + 4 reemplazables' },
  { it: [null, null, fx(2), fx(3), fx(4)], pend: true, n: 4, desc: '2 libres (cuentan como una opción) + 3 reemplazos' },
  { it: [fx(0), fx(1), fx(2), fx(3), fx(4)], pend: true, n: 5, desc: 'sin libres: reemplazar' },
  { it: [asset, asset, asset, fx(3), fx(4)], pend: true, n: 2, desc: 'activos no reemplazables' },
  { it: [asset, asset, asset, asset, asset], pend: 'discard', desc: 'todo activos: se descarta' },
  { it: [asset, asset, asset, asset, null], pend: false, desc: '1 libre y resto activos' },
  { it: [asset, asset, asset, null, null], pend: false, desc: '2 libres y resto activos (misma opción)' } ];
for (const L of layouts) { const S = mk(3); const P = S.players[0]; P.items = L.it.map(x => x && Object.assign({}, x)); S.pending = null; S.q = []; const item = { t: 'equip', id: 'nuevo', used: false };
  E.requestPlaceItem(S, P, item); const queued = (S.q || []).some(s => s.s === 'askPlace');
  if (L.pend === false) { T(`${L.desc}: sin pregunta`, queued, false); T(`${L.desc}: colocada en el hueco libre`, P.items.filter(x => x && x.id === 'nuevo').length, 1); }
  else if (L.pend === 'discard') { T(`${L.desc}: sin pregunta`, queued, false); T(`${L.desc}: no se coloca`, P.items.filter(x => x && x.id === 'nuevo').length, 0); }
  else { T(`${L.desc}: se pregunta`, queued, true); T(`${L.desc}: aún no colocada`, P.items.filter(x => x && x.id === 'nuevo').length, 0); const o = V.placeOpts(P, item); T(`${L.desc}: ${L.n} opciones`, o.length, L.n); } }
// ---- visitar una Ubicación inexistente ----
{ const S = mk(4); const P = S.players[0]; const g = K.G(S); const land = g.nodes.find(n => n.kind === 'land'); S.turn = S.turn || {}; T('terreno no se puede visitar', TU.canVisit(S, P, land.key, null), false); T('clave inexistente no se puede visitar', TU.canVisit(S, P, '99:99', null), false); }
// ---- policías en celdas sin loseta ----
{ const S = mk(5); const cell = Object.keys(S.city).map(Number)[0]; const empty = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].find(c => !S.city[c]);
  S.officers = { [cell]: ['F', 'C'], [empty]: ['S'] }; const r = X.allOfficers(S); T('allOfficers ignora celdas sin loseta', r.map(o => o.cell + o.t).sort(), [cell + 'C', cell + 'F'].sort()); }
console.log('ok', ok, 'fallos', bad); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
