// Oráculo independiente nº16: LOSETAS DE COSTA y su puntuación (reglamento 2022, pág. 24-25 modo solitario).
// Transcrito: Tienda D → toma la loseta superior de CADA pila de Taquilla (3) y las coloca en UNA pila sobre un espacio de Objeto vacío, sin mirarlas.
// Salidas cerradas y las demás tiendas → toma las 2 losetas superiores (de la pila de esa tienda: A marrón, B negra, C verde; o de la Salida) y las pone en UNA pila.
// Puntuación: de cada pila se elige la loseta de mayor valor; una loseta de valor 0 cuenta como la de mayor valor de SU pila de origen (verde 90k, negra 100k, marrón 110k, salida 70k).
// Costa no puntúa dinero ni heridas, sí la penalización de notoriedad. Siempre escapa. Costa sólo tiene 5 espacios de Objeto (hallazgo informativo: nº de pilas).
const E = require('../src/engine'); const AI = require('../src/ai'); const SETUP = require('../src/setup'); const K = require('../src/core'); const D = K.D; const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const MAXV = { green: 90, black: 100, brown: 110 }, STORE = { storeA: 'brown', storeB: 'black', storeC: 'green' }, EXITMAX = 70;
let maxPiles = 0; const hist = {};
let gained = 0; const _gn = K.gainNoto; K.gainNoto = function (P, n = 1) { if (P.bot === 'costa') gained += n; return _gn.call(this, P, n); };
const _bt = E.STEP.botTurn.run;
E.STEP.botTurn.run = function (S, a) {
  const Wb = S.players[a.pid]; if (!Wb || Wb.bot !== 'costa') return _bt.call(this, S, a);
  const n0 = Wb.pile.length, sizes = { brown: S.lockers.brown.length, black: S.lockers.black.length, green: S.lockers.green.length }, ex0 = {}; for (const k of Object.keys(S.exitStack || {})) ex0[k] = S.exitStack[k] && S.exitStack[k].length;
  const gs0 = new Set(Wb.pile.map(t => t.g)).size, old = Wb.pile.slice(); gained = 0; const posBefore = Wb.pos; _bt.call(this, S, a);
  const add = Wb.pile.filter(t => !old.includes(t)); if (!add.length) return; const kind = K.locDesc(S, Wb.pos).kind; const en = /^exit(\d)$/.test(kind) ? Number(kind[4]) : 0;
  Cv('costa-visita-' + kind.replace(/\d/, ''));
  const gs = new Set(add.map(t => t.g)); if (add.some(t => t.g == null)) V('COSTA: cada pila de losetas lleva un identificador de pila');
  if (kind === 'storeD') { const cols = add.map(t => t.color).sort(); const want = ['black', 'brown', 'green'].filter(c => sizes[c] > 0); if (gs.size !== 1 || JSON.stringify(cols) !== JSON.stringify(want)) V('COSTA Tienda D: 1 loseta de CADA pila (negra, verde, marrón) en UNA pila', JSON.stringify(add)); }
  else if (STORE[kind]) { if (gs.size !== 1 || add.length !== 2 && sizes[STORE[kind]] >= 2 || add.some(t => t.color !== STORE[kind])) V('COSTA Tienda A/B/C: 2 losetas de la pila de su color en UNA pila', kind + JSON.stringify(add)); }
  else if (en && S.blocked[en]) { if (gs.size !== 1 || add.length !== 2 && (ex0[en] == null || ex0[en] >= 2) || add.some(t => t.exit !== en)) V('COSTA Salida cerrada: 2 losetas de esa Salida en UNA pila', JSON.stringify(add)); }
  else V('COSTA sólo toma losetas en tiendas y salidas cerradas', kind);
  for (const c of ['brown', 'black', 'green']) { const took = add.filter(t => t.color === c).length; if (sizes[c] - S.lockers[c].length !== took) V('COSTA: las losetas tomadas salen de la pila de Taquilla correspondiente', c); }
  const piles = new Set(Wb.pile.map(t => t.g)).size; const repl = gs0 >= 5; const gone = [...new Set(old.map(t => t.g))].filter(g => !Wb.pile.some(t => t.g === g));
  const others = S.players.filter(q => q.id !== Wb.id && !q.escaped && !q.arrested && q.pos === Wb.pos).length; const exp = others + (kind === 'storeA' || kind === 'storeC' ? 1 : 0) + (repl ? 1 : 0);
  if (repl) { Cv('costa-reemplaza'); if (gone.length !== 1) V('COSTA con 5 pilas: reemplaza exactamente UNA pila', gone.length); }
  else if (gone.length) V('COSTA: sólo reemplaza una pila cuando no tiene espacio libre');
  if (gained !== exp) V('COSTA: notoriedad ganada en la visita (otros jugadores, Tienda A/C, +1 por reemplazar una pila)', `${kind} ganó ${gained} esperado ${exp}`); maxPiles = Math.max(maxPiles, piles); hist[piles] = (hist[piles] || 0) + 1; if (piles > 5) V('COSTA: nunca más de 5 pilas (5 espacios de Objeto)', piles);
};
const _eg = E.STEP.endGame.run;
E.STEP.endGame.run = function (S, a) {
  const co = S.players.find(p => p.bot === 'costa'); let exp = null;
  if (co) { const piles = {}; for (const t of co.pile) { const v = t.val === 0 ? (t.exit ? EXITMAX : MAXV[t.color]) : t.val; piles[t.g] = Math.max(piles[t.g] || 0, v); } exp = Object.values(piles).reduce((x, y) => x + y, 0); if (co.pile.some(t => t.val === 0)) Cv('costa-cero'); }
  _eg.call(this, S, a); if (!co) return; Cv('costa-fin'); const row = S.result.rows.find(r => r.id === co.id);
  if (row.score.tiles !== exp) V('COSTA: puntuación de losetas = máximo de cada pila, con el 0 como el máximo de su pila', `${row.score.tiles} vs ${exp}`);
  if (!co.escaped) V('COSTA: siempre escapa');
  if (row.score.cash !== undefined || row.score.wounds !== undefined || row.score.assets !== undefined) V('COSTA: no puntúa dinero, heridas ni activos');
};
// valores máximos de cada pila según los datos del motor (deben coincidir con los transcritos de la imagen de las losetas)
for (const c of ['green', 'black', 'brown']) if (Math.max(...D.LOCKERS[c].vals) !== MAXV[c]) V('DATOS: máximo de la pila ' + c);
if (Math.max(...D.EXIT_STACK) !== EXITMAX) V('DATOS: máximo de la pila de Salida');
for (let g = 0; g < N; g++) {
  const S = SETUP.setup({ players: [{ name: 'P0', human: true }], seed: SEED0 * 1000 + g, upgrade: g % 2 ? { missions: true } : {} });
  let a = SEED0 * 7 + g; const rng = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pol = new AI.Policy(W, { tau: 0.9, eps: 0.2, rng }); let n = 0; E.advance(S);
  while (!S.over && n++ < 30000) E.act(S, pol.decide(S));
}
console.log('oracle16: ' + N + ' partidas · cobertura ' + JSON.stringify(cov) + ' · pilas de Costa (máx ' + maxPiles + ') ' + JSON.stringify(hist));
const ids = Object.keys(viol); if (ids.length) { for (const id of ids) console.log('  ✗ ' + id + ' ×' + viol[id].n + '  ej: ' + viol[id].ex); process.exit(1); } else console.log('VIOLACIONES {}');
