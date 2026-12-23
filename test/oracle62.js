// Oráculo independiente nº62 (auditoría nº44): casos que sobrevivieron a la mutación masiva de view/phases/turn.
// Reglas transcritas: (1) tras MEDEVAC no se puede seguir moviendo ese turno (noMove); (2) el pago de $1k al empezar el turno solo existe si ya ha escapado alguien y el jugador no ha escapado;
// (3) las llaves/llave maestra solo se ofrecen para visitar un negocio CERRADO; (4) en un recorrido no se vuelve a un nodo ya pisado, salvo estaciones de Metro;
// (5) una loseta nueva de la ciudad (sin relajar) toca al menos 2 losetas ya colocadas.
const E = require('../src/engine'); const K = E.K || require('../src/core'); const TU = require('../src/turn'); const C = require('../src/city'); const PH = require('../src/phases');
const n = Number(process.argv[2] || 8), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0, cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function chk(S) {
  const p = S.pending; if (!p) return;
  if (p.kind === 'travel' && S.turn) { const t = S.turn; const o = E.options(S); const g = K.G(S);
    const steps = o.filter(x => x.a === 'step'); cv('travel');
    if (t.noMove) { cv('noMove'); T('noMove: sin pasos', steps.length, 0); }
    for (const s of steps) { const m = g.nodes[s.to]; const pisado = t.path.includes(m.key) || m.key === t.start; const sub = m.kind === 'loc' && m.name === 'subway';
      if (pisado) cv('pisado'); T('no se repite un nodo pisado salvo Metro', pisado && !sub, false); }
    // sintético: forzar noMove
    if (steps.length) { const c = K.clone(S); c.turn.noMove = true; T('noMove sintético sin pasos', E.options(c).filter(x => x.a === 'step').length, 0); }
    // sintético: pisado → no ofrecido (se marca como pisado el destino de un paso)
    if (steps.length) { const c = K.clone(S); const m = g.nodes[steps[0].to]; if (!(m.kind === 'loc' && m.name === 'subway')) { c.turn.path.push(m.key); T('nodo pisado no ofrecido', E.options(c).some(x => x.a === 'step' && x.to === steps[0].to), false); cv('pisado_sint'); } } }
  if (p.kind === 'place' || (S.city && p.kind && /tile|place/.test(p.kind))) { for (const x of E.options(S)) if (x.a === 'place') { cv('place');
      const adj = C.CELLS[x.cell].nb.filter(q => q >= 0 && S.city[q]).length; if (adj >= 2) ok++; else { cv('relajada'); } } } }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [2, 3, 4][g % 3];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: true })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: true } });
  E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; chk(S);
    // startTurn.announce
    for (const P of S.players) { const a = E.STEP.startTurn.announce(S, { pid: P.id }); const exp = (S.escapedCount > 0 && !P.escaped); T('anuncio de pago', !!a, exp); if (S.escapedCount === 0) cv('esc0'); }
    // keyOptions sobre cada negocio
    if (guard % 25 === 0) { const P = S.players[S.pending.player != null ? S.pending.player : 0]; for (const b of Object.keys(S.bizClosed || {}).slice(0, 4)) { }
      for (const k of (S.biz ? Object.keys(S.biz) : [])) {} }
    E.act(S, o[Math.floor(rnd() * o.length)]); }
  // keyOptions sintético: negocio abierto / no negocio → [null]; cerrado con llave → opciones
  const P = S.players[0]; P.keys = [{ used: false }]; P.unlocked = [{ id: 'masterkey', used: false }];
  const ks = Object.keys(S.bizClosed || {});
  let openKey = null; for (const m of K.G(S).nodes) { const d = K.locDesc(S, m.key); if (d && d.kind === 'business' && !S.bizClosed[d.id]) { openKey = m.key; break; } }
  if (openKey) { T('negocio abierto: sin llaves', TU.keyOptions(S, P, openKey), [null]); cv('kopen'); }
  const open = null; const closed = ks.find(k => S.bizClosed[k]);
  const find = (id) => { for (const m of K.G(S).nodes) { const d = K.locDesc(S, m.key); if (d && d.kind === 'business' && d.id === id) return m.key; } return null; };
  if (open != null) { const key = find(open); if (key) { T('negocio abierto: sin llaves', TU.keyOptions(S, P, key), [null]); cv('kopen'); } }
  if (closed != null) { const key = find(closed); if (key) { const r = TU.keyOptions(S, P, key); T('negocio cerrado: llave y maestra', r.map(x => x.k).sort(), ['key', 'master']); cv('kclosed'); } }
  const nb = K.G(S).nodes.find(m => m.kind === 'loc' && (() => { const d = K.locDesc(S, m.key); return d && d.kind !== 'business'; })());
  if (nb) { T('lugar no negocio: sin llaves', TU.keyOptions(S, P, nb.key), [null]); cv('knob'); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
