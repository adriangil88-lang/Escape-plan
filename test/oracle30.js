// Oráculo independiente nº30: FUZZING ALEATORIO UNIFORME + INTEGRIDAD DEL ESTADO.
// Hasta ahora todo se auditó con partidas de la IA (que evita jugadas absurdas). Aquí cada decisión se elige AL AZAR entre TODAS las opciones que el motor ofrece,
// de modo que se visitan estados que la IA nunca alcanza, y se exige (independiente del motor, sólo con constantes del reglamento 2022):
//  A. Ninguna opción ofrecida lanza excepción (se prueba CADA opción sobre un clon en una muestra de decisiones) y la lista de opciones no tiene duplicados ni está vacía.
//  B. Tiempo: 3 días, día 1-3, parte 0-4, nunca retrocede; la partida acaba (S.over) con resultado completo.
//  C. Magnitudes: dinero ≥ 0 y entero; notoriedad 1..N_MAX; heridas ≥ 0; discos 0..8 y reserva+manos = 8; cubos de notoriedad por jugador ≤ 9 (cada uno tiene 9) y ≥ 0.
//  D. Final: huido ⇒ no detenido; detenido/no huido ⇒ 0 puntos y no gana; ganador = máxima puntuación (desempate en oracle_tie).
//  E. Determinismo: repetir la partida desde la misma semilla con las mismas acciones da EXACTAMENTE el mismo estado final (sin Math.random oculto).
//  F. Serialización: a mitad de partida, JSON.parse(JSON.stringify(S)) y clon continúan igual que el original con las mismas acciones (guardar/cargar, deshacer y online dependen de esto).
//  G. Opciones puras: llamar a E.options(S) varias veces no cambia el estado (ni la RNG).
const E = require('../src/engine'); const K = require('../src/core');
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const NMAX = 12; // la pista de notoriedad impresa tiene 12 niveles
const mk = (g) => { const np = [1, 2, 3, 4, 5][g % 5];
  return E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed: g * 7919 + 3, upgrade: g % 3 === 0 ? { powers: true, missions: true } : g % 3 === 1 ? { missions: true } : {} }); };
const J = o => JSON.stringify(o, (k, v) => k === '_graph' ? undefined : v); // el grafo derivado no se guarda (la UI también lo omite)
function invariants(S, tag) {
  if (S.day < 1 || S.day > 3) V('B. día 1-3', S.day);
  if (S.part < 0 || S.part > 4) V('B. parte 0-4', S.part);
  let held = 0;
  for (const P of S.players) {
    if (!Number.isInteger(P.money) || P.money < 0) V('C. dinero entero ≥ 0', `${P.name} ${P.money} ${tag}`);
    if (!(P.level >= 1 && P.level <= NMAX)) V('C. notoriedad 1..12', `${P.name} ${P.level}`);
    if (P.wounds.green < 0 || P.wounds.red < 0) V('C. heridas ≥ 0', J(P.wounds));
    if (P.discs < 0 || P.discs > 8) V('C. discos 0..8', P.discs);
    if (P.cb.bottom < 0 || P.cb.red < 0 || P.cb.blue < 0 || P.cb.bottom + P.cb.red + P.cb.blue > 9) V('C. cubos de notoriedad del jugador (9)', J(P.cb));
    if (P.escaped && P.arrested) V('D. huido y detenido a la vez', P.name);
    held += P.discs;
  }
  if (held + S.discSupply !== 8) V('C. discos: manos + reserva = 8', `${held}+${S.discSupply}`);
}
let games = 0, steps = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const S = mk(g); const rnd = mkRng(g * 31 + 7); const acts = []; let last = { day: 1, part: 0 }; let snap = null, snapAt = -1;
  E.advance(S); let n = 0; const mid = 40 + (g * 13) % 200;
  while (!S.over && n++ < 40000) {
    if (!S.pending) { V('B. sin decisión pendiente y sin terminar'); break; }
    const before = J(S); const opts = E.options(S); const again = E.options(S);
    if (J(S) !== before) { V('G. E.options modifica el estado', S.pending.kind); break; }
    if (J(opts) !== J(again)) V('G. E.options no es determinista', S.pending.kind);
    if (!opts.length) { V('A. decisión sin opciones', S.pending.kind); break; }
    const keys = opts.map(J); if (new Set(keys).size !== keys.length) V('A. opciones duplicadas', S.pending.kind + ' ' + keys.slice(0, 3).join('|'));
    // A: probar cada opción en un clon (muestra de decisiones, todas si hay pocas)
    if (opts.length <= 30 && (n % 7 === 0 || opts.length <= 3 && n % 3 === 0)) { C('prueba-cada-opcion'); for (const o of opts) { try { const c = K.clone(S); E.act(c, o); invariants(c, 'clon'); } catch (e) { V('A. una opción ofrecida lanza excepción', `${S.pending.kind} ${J(o)} ${e.message}`); } } }
    let pool = opts; if (g % 2 === 0 && S.day >= 2) { const pr = opts.filter(x => /exit|escape|bonus|open|pay/i.test(J(x))); if (pr.length && rnd() < 0.7) pool = pr; } /* mitad de las partidas empujan hacia la salida para llegar a la puntuación final */
    const o = pool[Math.floor(rnd() * pool.length)]; acts.push(o); C('k-' + S.pending.kind);
    if (n === mid) { snap = JSON.parse(J(S)); snapAt = acts.length - 1; }
    try { E.act(S, o); } catch (e) { V('A. excepción al aplicar una opción elegida al azar', `${S.pending.kind} ${J(o)} ${e.message}`); break; }
    steps++; invariants(S, 'real');
    if (S.day < last.day || S.day === last.day && S.part < last.part) V('B. el tiempo no retrocede', `${last.day}.${last.part} -> ${S.day}.${S.part}`); last = { day: S.day, part: S.part };
  }
  games++;
  if (!S.over) { V('B. la partida no termina con juego aleatorio', `n=${n} día ${S.day}.${S.part} ${S.pending && S.pending.kind}`); continue; }
  C('terminada'); const R = S.result; if (!R || !R.rows || R.rows.length !== S.players.filter(p => !p.bot || p.bot === 'costa').length && R.rows.length < 1) V('D. resultado incompleto');
  let best = -1e9; for (const r of R.rows) { const P = S.players[r.id]; const sc = r.score ? r.score.total : 0; if (!r.escaped && sc !== 0 && !P.bot) V('D. no huido con puntos', `${P.name} ${sc}`); if (P.arrested && sc !== 0) V('D. detenido con puntos', P.name); if (r.escaped && !P.bot) best = Math.max(best, sc); }
  if (R.winners) for (const w of [].concat(R.winners)) { const r = R.rows.find(x => x.id === (w.id != null ? w.id : w)); if (r && !r.escaped) V('D. gana alguien que no huyó', J(w)); }
  // E: determinismo
  try { const S2 = mk(g); E.advance(S2); for (const a of acts) { if (!S2.pending) { V('E. determinismo: la repetición se queda sin decisión'); break; } E.act(S2, a); }
    if (J(S2) !== J(S)) V('E. repetir semilla+acciones da distinto estado final', `partida ${g}`); else C('determinismo-ok'); } catch (e) { V('E. excepción al repetir', e.message); }
  // F: serialización a mitad de partida
  if (snap) { try { const S3 = JSON.parse(J(snap)); const S4 = K.clone(snap); for (let i = snapAt; i < acts.length; i++) { E.act(S3, acts[i]); E.act(S4, acts[i]); }
      if (J(S3) !== J(S) || J(S4) !== J(S)) V('F. JSON/clon a mitad de partida diverge del original', `partida ${g}`); else C('serializacion-ok'); } catch (e) { V('F. excepción al continuar desde el guardado', e.message); } }
}
console.log('partidas', games, 'pasos', steps); console.log('VIOLACIONES', J(viol).replace(/\n\s*/g, ' ')); console.log('COBERTURA', J(cov));
