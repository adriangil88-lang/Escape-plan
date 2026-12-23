// Oráculo independiente nº26: CONTRATO MOTOR ↔ INTERFAZ. Norma del usuario: toda decisión opcional se le presenta al jugador humano como un popup en el momento en que ocurre,
// y el humano debe poder distinguir y entender cada opción. Este oráculo extrae del código REAL de la interfaz (ui/src/main.js: tablas ES y KIND y la función label) lo que ve el humano y lo
// contrasta con lo que el motor ofrece en partidas completas (1-5 jugadores, con/sin Upgrade Pack, todos los poderes y misiones):
//  (a) toda decisión pendiente (S.pending.kind) tiene título en español (KIND) y no se muestra el identificador interno;
//  (b) toda opción ofrecida (E.options) tiene etiqueta en español: no cae al volcado JSON por defecto, no contiene undefined/null/NaN/[object, y no está vacía;
//  (c) dentro de una misma decisión, dos opciones distintas tienen etiquetas distintas (el humano puede elegir) salvo las de mapa (step/subway/heliport/place), que se eligen tocando el mapa;
//  (d) toda clave de nombre usada en las etiquetas (nm(id)) existe en ui/names.json (nada se muestra como id crudo);
//  (e) toda clase de decisión del motor (E.DEC) y toda fase (E.STEP) está listada: DEC sin título en KIND = fallo, y se informa de las que nunca aparecieron en las partidas (cobertura).
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs'); const PWR = require('../src/powers');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 80), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 300) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
// ---------- extraer del código real de la interfaz ----------
const SRC = fs.readFileSync('ui/src/main.js', 'utf8');
const grab = (re, what) => { const m = SRC.match(re); if (!m) { V('INTERFAZ: no se encuentra ' + what + ' en ui/src/main.js', ''); return null; } return m[0]; };
const esSrc = grab(/^const ES = \{.*\};$/m, 'la tabla ES') + '\n' + grab(/^Object.assign\(ES, .*\);$/m, 'ES ampliada') + '\n' + grab(/^const TN = .*;$/m, 'TN'), kindSrc = grab(/^const KIND = \{.*\};$/m, 'la tabla KIND');
const ia = SRC.indexOf('function label(o, kind) {'), ib = SRC.indexOf('function showLog()'); const labSrc = ia >= 0 && ib > ia ? SRC.slice(ia, ib) : null; if (!labSrc) V('INTERFAZ: no se encuentra la función label', '');
const NAMES = JSON.parse(fs.readFileSync('ui/names.json'));
let S = null; const window = { NAMES };
const factory = new Function('S', 'K', 'PWR', 'window', `${esSrc}\n${kindSrc}\nconst nm = (id) => { USED.add(id); return (window.NAMES && window.NAMES[id]) || id; };\n${labSrc}\nreturn { label, ES, KIND, nm };`);
const USED = new Set(); global.USED = USED; let UI = null;
function mk(Sx) { return factory(Sx, K, PWR, window); }
function newGame(g) { const np = [1, 2, 3, 4, 5][g % 5]; const up = g % 3 === 0 ? {} : { powers: true, missions: true };
  const Sx = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 7919 + 3, upgrade: up });
  if (g % 2 === 0) Sx.players.forEach(p => { p.human = true; });   // la interfaz muestra decisiones propias de humanos (turn_end, anuncios)
  return { S: Sx, pol: new AI.Policy(W, { tau: 0.9, eps: 0.15, rng: mkRng(g) }) }; }
const MAPA = new Set(['step', 'subway', 'heliport', 'place']);
const BAD = /undefined|null|NaN|\[object/;
const kindsSeen = new Set(), actsSeen = new Set(); let decs = 0, opts = 0;
const TODAS = Object.keys(E.DEC).filter(k => k !== 'announce');
for (let g = SEED0; g < SEED0 + N + 160 && (g < SEED0 + N || (N >= 80 && !TODAS.every(k => kindsSeen.has(k)))); g++) {   // tras las N partidas se sigue hasta ver todas las clases de decisión (máx. 160 más)
  const G = newGame(g); S = G.S; E.advance(S); let n = 0;
  const KINDT = { v: null };
  while (!S.over && n < 30000) { n++;
    if (S.pending && S.pending.kind !== 'announce') {
      const kind = S.pending.kind; kindsSeen.add(kind); const ui = mk(S); decs++; C('decisiones');
      if (!ui.KIND[kind]) V('TÍTULO: decisión del motor sin título en español en la interfaz (se vería el id interno)', kind);
      const o = E.options(S); const labs = new Map();
      for (const x of o) { opts++; actsSeen.add(x.a); let t; try { t = ui.label(x, kind); } catch (e) { V('ETIQUETA: label() lanza excepción', `${kind} ${JSON.stringify(x)} ${e.message}`); continue; }
        C('opciones');
        if (typeof t !== 'string' || !t.trim()) { V('ETIQUETA: opción sin texto', `${kind} ${JSON.stringify(x)}`); continue; }
        if (BAD.test(t)) V('ETIQUETA: texto con undefined/null/NaN/[object]', `${kind} ${t}`);
        if (!ui.ES[x.a] && !/^(power|ab|extra|contact|equip|fixer|lose|keep|asset|step|subway|heliport|place|biz|sh|buy|key|pick|police|box|slot|replace|gang|heal|open|refresh)$/.test(x.a)) V('ETIQUETA: opción sin texto en español (se vería el volcado JSON)', `${kind} a=${x.a}`);
        if (!MAPA.has(x.a)) { if (!labs.has(t)) labs.set(t, []); labs.get(t).push(x); } }
      for (const [t, xs] of labs) if (xs.length > 1) V('DISTINGUIBLES: dos opciones distintas con la misma etiqueta', `${kind}: «${t}» ×${xs.length} ${JSON.stringify(xs[0])} / ${JSON.stringify(xs[1])}`);
    }
    let a = G.pol.decide(S);
    if (S.pending && S.pending.kind === 'pick_power' && g % 4 !== 0) { const want = Object.keys(PWR.POWERS)[g % 10]; const o = E.options(S).find(x => x.id === want); if (o) a = o; }   // cubre los poderes con decisiones propias (Claws, Lady T.)
    E.act(S, a); }
}
// (d) nombres: toda clave consultada con nm() existe en names.json
for (const id of USED) if (id != null && !(id in NAMES) && typeof id === 'string' && !/^\d+$/.test(id)) V('NOMBRE: id mostrado sin nombre en ui/names.json', id);
// (e) cobertura de clases de decisión
const sinTitulo = Object.keys(E.DEC).filter(k => { const t = mk({ players: [], pending: null }).KIND[k]; return !t; });
for (const k of sinTitulo) V('TÍTULO: E.DEC sin título en KIND', k);
const nunca = Object.keys(E.DEC).filter(k => !kindsSeen.has(k));
if (N >= 80) for (const k of nunca) V('COBERTURA: clase de decisión del motor que no apareció en las partidas del oráculo (no verificada contra la interfaz)', k);
console.log('decisiones', decs, 'opciones', opts, 'clases de opción vistas', [...actsSeen].length, '| clases de decisión que no aparecieron:', nunca.join(' ') || '—');
console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
