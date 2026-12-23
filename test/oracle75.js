// Oráculo independiente nº75 (auditoría nº57): lo que dejó sin vigilar la mutación semilla 5701.
//  · Inicio de turno: sin bonus de Metro, sin inmovilidad, sin moto acuática, sin haber movido (pág. 10-11).
//  · Tomar un disco de Acción Extra: devuelve true y +1 disco sólo si queda alguno en la reserva; si no, false y nada cambia.
//  · Anuncios de visita (el motor anuncia ANTES lo que va a pasar): cada tipo de Ubicación anuncia SOLO su texto (Tienda: bidones/Equipos/Taquilla; Iglesia: limosna; Clínica: curar; Hospital: curarte+notoriedad), sin colarse el de otro.
//  · Anuncio de «No logras evitar»: heridas = policías no evitados (sin contar a Costa); Costa aparece si HAY alguno (no sólo si todos lo son).
const E = require('../src/engine'); const K = E.K; const C = K.C;
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
// ---- inicio de turno ----
for (const seed of [1, 2, 3]) { const S = mk(seed); let g = 0; while (!(S.pending && S.pending.kind === 'turn') && g++ < 80) E.act(S, E.options(S)[0]);
  const rest = E.options(S).find(o => o.a === 'move' || o.a === 'travel' || o.a === 'rest'); const Pn = S.pending && S.pending.player;
  E.STEP.startTurn && 0; const tt = S.turn; if (tt) { T('inicio de turno: subwayBonus', tt.subwayBonus === true, false); T('inicio de turno: noMove', tt.noMove === true, false); T('inicio de turno: jetski', tt.jetski === true, false); T('inicio de turno: moved', tt.moved === true, false); } }
{ const fs = require('fs'); const src = fs.readFileSync(__dirname + '/../src/turn.js', 'utf8'); const m = src.match(/S\.turn = \{ pid: a\.pid[^}]*\}/); const S = mk(4); const P = S.players[0];
  // construir un turno nuevo a través del paso real
  const st = E.STEP.beginTurn || E.STEP.turnStart || Object.entries(E.STEP).find(([k, v]) => v.run && /S\.turn = \{ pid/.test(String(v.run)))?.[1];
  T('existe el paso que crea el turno', !!st, true); if (st) { st.run(S, { pid: 0 }); const t = S.turn; T('turno nuevo: banderas apagadas', [t.subwayBonus, t.noMove, t.jetski, t.moved, t.mp, t.steps, t.stage], [false, false, false, false, 0, 0, 'main']); } }
// ---- disco de Acción Extra ----
{ const S = mk(5); const P = S.players[0]; S.discSupply = 2; P.discs = 0; T('takeDisc con reserva devuelve true', E.takeDisc(S, P), true); T('takeDisc: +1 disco, -1 reserva', [P.discs, S.discSupply], [1, 1]);
  S.discSupply = 0; T('takeDisc sin reserva devuelve false', E.takeDisc(S, P), false); T('takeDisc sin reserva: nada cambia', [P.discs, S.discSupply], [1, 0]); }
// ---- anuncios de visita ----
const kinds = {}; const norm = (s) => String(s);
for (const seed of [2, 9, 21, 33, 48, 57, 64, 71]) { const S = mk(seed); grow(S, 12, lcg(seed)); const g = K.G(S); const P = S.players[0];
  for (const n of g.nodes) { if (n.kind !== 'loc') continue; const d = K.locDesc(S, n.key); if (!d) continue; P.pos = n.key; S.turn = S.turn || {}; S.turn.endKey = null; for (const q of S.players) if (q.id !== 0) q.pos = 'x:0';
    for (const withOther of [false, true]) { if (withOther) S.players[1].pos = n.key; else S.players[1].pos = 'x:0'; S.players[1].escaped = false; S.players[1].arrested = false;
      let txt; try { txt = E.STEP.visit.announce(S, { pid: 0 }); } catch (e) { continue; } if (!txt) continue; const k = d.kind; kinds[k] = (kinds[k] || 0) + 1;
      const has = (w) => txt.includes(w);
      if (/^store/.test(k)) { T(`${k}: bidones/Equipos/Taquilla`, [has('bidones'), has('Taquilla')], [true, true]); T(`${k}: nada de otros`, [has('limosna'), has('curar'), has('Contacto')], [false, false, false]); }
      if (k === 'church') { T('Iglesia: limosna + Activo + Contacto', [has('limosna'), has('Activo'), has('Contacto')], [true, true, true]); T('Iglesia: sin bidones ni curar', [has('bidones'), has('curar')], [false, false]); }
      if (k === 'clinic') { T('Clínica: curar + Activo + Contacto', [has('curar 1 herida'), has('Activo'), has('Contacto')], [true, true, true]); T('Clínica: sin limosna ni bidones', [has('limosna'), has('bidones')], [false, false]); }
      if (k === 'hospital') T('Hospital: curarte + notoriedad', [has('curarte'), has('1 de notoriedad')], [true, true]);
      if (/^store|church|clinic/.test(k)) T(`${k}: ${withOther ? 'con' : 'sin'} otro jugador: línea de notoriedad`, has('hay 1 otro'), withOther); } } }
T('cobertura: tienda, iglesia y clínica probadas', ['church', 'clinic'].every(k => kinds[k] > 0) && Object.keys(kinds).some(k => /^store/.test(k)), true);
// ---- anuncio «No logras evitar» ----
{ const S = mk(6); S.turn = S.turn || {}; S.turn.pid = 0; const mkL = (ts) => ts.map((t, i) => ({ cell: i, t, id: i }));
  const cases = [[['F'], 1, false], [['F', 'C'], 2, false], [['$'], 0, true], [['F', '$'], 1, true], [['F', 'C', '$'], 2, true], [['S', '*', '$'], 2, true]];
  for (const [ts, w, costa] of cases) { S.turn.av = { list: mkL(ts) }; const txt = E.STEP.resolveAvoid.announce(S); T(`evitar ${ts}: heridas ${w}`, txt.includes(`${w} policía(s): sufres ${w} herida(s)`), true); T(`evitar ${ts}: Costa ${costa}`, txt.includes('Teniente Costa'), costa); }
  S.turn.av = { list: [] }; T('evitar sin policías: sin anuncio', E.STEP.resolveAvoid.announce(S), null); }
console.log('ok', ok, 'fallos', bad, JSON.stringify(kinds)); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
