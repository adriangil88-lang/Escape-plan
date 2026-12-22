// Oráculo independiente nº13: PASO 2 · EVITAR (AVOID) — reglamento 2022 págs. 12-13 y 22-23.
// Reglas (transcritas): si te mueves entre Ubicaciones de la MISMA loseta, se omite el paso. Si acabas en otra loseta, debes intentar evitar a los policías de cada loseta que DEJASTE
// (la de salida y todas por las que pasaste), no los de la loseta donde terminas. Con Metro/Helipuerto/Chopper solo cuentan las losetas desde las que saltas (no las intermedias).
// Viaje de ida y vuelta (acaba en OTRA Ubicación de la loseta de salida): el texto sólo exige evitar si acabas en una loseta DISTINTA (caso 2); entre Ubicaciones de la misma loseta se omite (caso 1) → no se evita nada.
// Sandra cuenta como un policía más (de cualquier tipo). Por cada policía no evitado, 1 herida. Costa: pagar $3k o 2 heridas. Al ESCAPAR también se evita a los de la loseta de la salida.
// Las losetas dejadas se reconstruyen aquí observando cada acción de viaje (posición antes/después), sin leer T.left.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const cellOf = key => Number(String(key).split(':')[0]);
let rec = null; // seguimiento del turno en curso
const _tr = E.DEC.travel.apply;
E.DEC.travel.apply = function (S, act, p) { const T = S.turn; const before = T.pos; const fromT = T.start;
  if (!rec || rec.turn !== T) rec = { turn: T, start: cellOf(T.start), left: new Set(), jumps: 0 };
  _tr.call(this, S, act, p); if (S.turn !== T) return; // (turno anulado/terminado)
  if (act.a === 'cancel') { rec = null; return; }
  const a = cellOf(before), b = cellOf(T.pos); if (a !== b) { rec.left.add(a); if (['subway', 'heliport'].includes(act.a) || act.ab === 'heli' || act.to !== undefined) rec.jumps++; } };
const _aa = E.STEP.avoidAsk.run;
E.STEP.avoidAsk.run = function (S, a) { const T = S.turn;
  if (T && T.av && !T.av._o13 && rec && rec.turn === T) { T.av._o13 = 1; const P = S.players[T.pid]; const end = cellOf(T.pos); const escaping = !!T.escaping;
    const exp = []; const lefts = new Set(rec.left); if (escaping) lefts.add(end);
    if (true) for (const c of lefts) { if ((c === end || end === rec.start) && !escaping) continue; for (const t of (S.officers[c] || [])) exp.push(c + ':' + t); for (const q of S.players) if (q.bot && q.id !== P.id && !q.escaped && cellOf(q.pos) === c) exp.push(c + ':' + (q.bot === 'sandra' ? '*' : '$')); }
    const got = T.av.list.map(e => e.cell + ':' + e.t).sort(), want = exp.sort(); Cv(escaping ? 'evitar-escape' : exp.length ? 'evitar' : 'evitar-vacio'); if (end === rec.start && !escaping) Cv('misma-loseta-o-vuelta');
    if (JSON.stringify(got) !== JSON.stringify(want)) V(escaping ? 'EVITAR al escapar: policías de las losetas dejadas (incluida la de la salida)' : 'EVITAR: policías de cada loseta que dejaste, no de la de destino; nada si no cambias de loseta', `dejadas ${[...lefts]} fin ${end} inicio ${rec.start} → motor ${got} esperado ${want}`);
    T.av._m = { money: P.money, w: P.wounds.red + 2 * P.cuffs, list: T.av.list.length }; }
  return _aa.call(this, S, a); };
const _rv = E.STEP.resolveAvoid.run;
E.STEP.resolveAvoid.run = function (S, a) { const T = S.turn; const P = S.players[T.pid]; const list = T.av.list.slice(); const m0 = P.money, w0 = P.wounds.red + 2 * P.cuffs, cu0 = P.cuffs; _rv.call(this, S, a); Cv('resolver'); { let gd = 0; while (S.pending && S.pending.kind === 'cuff_asset' && gd++ < 12) { const q = S.pending; S.pending = null; E.DEC.cuff_asset.apply(S, E.DEC.cuff_asset.options(S, q)[0], q); } }
  const costa = list.filter(e => e.t === '$').length, others = list.length - costa; let expW = others, expM = 0; { const pr = P.power === 'dasilva' ? 4 : 3; let mm = m0; for (let i = 0; i < costa; i++) { if (mm >= pr) { mm -= pr; expM += pr; } else expW += 2; } } // Da Silva: todos los costes +$1k (también el pago a Costa)
  const w = P.wounds.red + 2 * P.cuffs - w0; const lleno = P.cuffs >= 5 || S.players.reduce((n, q) => n + q.cuffs, 0) >= 10;
  if (w !== expW && !(lleno && w < expW)) V('EVITAR: 1 herida por cada policía no evitado (Costa: $3k o 2 heridas)', `lista ${list.map(e => e.t)} heridas ${w} esperado ${expW}`);
  if (m0 - P.money !== expM) V('EVITAR: pagar $3k a Costa ($4k con Da Silva)', `${m0 - P.money} vs ${expM}`);
  if (costa) Cv('costa-3k'); if (list.some(e => e.t === '*')) Cv('sandra-cuenta'); };
let games = 0, steps = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 2 ? { missions: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 9157, upgrade: up });
  const rng = (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const pol = new AI.Policy(W, { tau: 0.7, eps: process.env.RAND ? 0.6 : 0.05, rng }); let n = 0; rec = null;
  try { E.advance(S); while (!S.over && n < 30000) { E.act(S, pol.decide(S)); n++; } } catch (e) { V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n; games++;
}
console.log('partidas', games, 'pasos', steps); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
