// Oráculo independiente nº78 (auditoría nº60): lo que dejó sin vigilar la mutación semilla 6001.
//  · Fixer «Bidón de gasolina» (Gas Can): sólo +1 PM; no refresca equipo ni nada más.
//  · Terminar el turno: la acción «endTurn» cierra el turno; ninguna otra acción de fin de turno lo cierra.
//  · Anuncios de colocar el último Negocio / Casa Segura: sólo cuando queda exactamente uno.
//  · Una acción ilegal lanza error que nombra la acción; el orden de turno queda anunciado en el registro con los nombres de los jugadores.
const E = require('../src/engine'); const K = E.K; const X = require('../src/exec');
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
function mk(seed, np) { const S = E.SETUP.setup({ players: Array.from({ length: np || 2 }, (_, i) => ({ name: 'J' + i, human: true })), seed, upgrade: {} }); return S; }
function toPending(S, kind) { E.advance(S); let g = 0; while (!(S.pending && S.pending.kind === kind) && g++ < 400) { const o = E.options(S); if (!o.length) break; const pick = o.find(x => x.a === 'endTurn') || o[Math.floor(Math.random() * 0)]; E.act(S, pick); } return S.pending && S.pending.kind === kind; }
// ---- Gas Can ----
for (const seed of [1, 2, 3]) { const S = mk(seed); E.advance(S); let g = 0; while (!(S.pending && S.pending.kind === 'turn') && g++ < 80) E.act(S, E.options(S)[0]);
  const P = S.players[S.pending.player]; S.turn = S.turn || {}; S.turn.mp = 2; S.turn.stage = 'travel';
  P.items = [{ t: 'fixer', id: 'gascan', used: false }, { t: 'equip', id: 'e1', used: true }, { t: 'fixer', id: 'f2', used: true }, null, null]; P.contacts = [{ t: 'contact', id: 'c1', used: true, cost: 1 }, null, null, null, null];
  const q0 = JSON.stringify(S.q || []); X.applyExec(S, P, { a: 'fixer', slot: 0 }, 'travel');
  T('Gas Can: +1 PM', S.turn.mp, 3); T('Gas Can: el equipo gastado sigue gastado', P.items[1].used, true); T('Gas Can: el Fixer gastado sigue gastado', P.items[2].used, true); T('Gas Can: el contacto gastado sigue gastado', P.contacts[0].used, true); T('Gas Can: no encola pasos', JSON.stringify(S.q || []), q0); }
// ---- endTurn ----
{ let reached = 0; for (const seed of [4, 5, 6, 7, 8, 9]) { const S = mk(seed); E.advance(S); let g = 0, found = false;
    while (g++ < 600 && !S.over) { if (S.pending && S.pending.kind === 'turn_end') { found = true; break; } const o = E.options(S); if (!o.length) break; E.act(S, o[(g * 7) % o.length]); }
    if (!found) continue; reached++; const t0 = S.turn; const pid = S.pending.player; const opts = E.options(S); T('turn_end ofrece endTurn', opts.some(o => o.a === 'endTurn'), true);
    { const S2 = JSON.parse(JSON.stringify(S)); const P2 = S2.players[pid]; P2.wounds.red = 2; P2.wounds.green = 1; P2.items = [{ t: 'fixer', id: 'firstaid', used: false }, { t: 'fixer', id: 'firstaid', used: false }, null, null, null]; P2.firstAid = true;
      const fa = E.options(S2).filter(o => o.a === 'fixer'); T('(sintético) dos Primeros Auxilios ofrecidos al final', fa.length >= 2, true);
      if (fa.length >= 2) { E.act(S2, fa[0]); T('usar un Fixer al final NO cierra el turno si quedan acciones', S2.pending && S2.pending.kind === 'turn_end' && S2.pending.player === pid, true); } }
    const S3 = JSON.parse(JSON.stringify(S)); E.act(S3, { a: 'endTurn' }); E.advance(S3); T('endTurn cierra el turno (no sigue en turn_end del mismo jugador)', !(S3.pending && S3.pending.kind === 'turn_end' && S3.pending.player === pid && S3.turn && S3.turn.pid === pid), true); }
  T('se alcanzó turn_end en alguna partida', reached > 0, true); }
// ---- anuncios último Negocio / Casa Segura ----
for (const [step, free] of [['pickBiz', 'bizFree'], ['pickSh', 'shFree']]) { const S = mk(3); const all = S[free].slice();
  for (const n of [1, 2, 3]) { S[free] = all.slice(0, n); const a = E.STEP[step].announce(S); if (n === 1) T(`${step}: anuncia el último`, typeof a === 'string' && /último|última/.test(a), true); else T(`${step}: con ${n} libres no anuncia`, a, null); } }
// ---- acción ilegal y registro del orden ----
{ const S = mk(2, 3); E.advance(S); let msg = ''; try { E.act(S, { a: 'inexistente', x: 1 }); } catch (e) { msg = e.message; } T('acción ilegal: error con la acción', msg.includes('acción ilegal') && msg.includes('"a":"inexistente"'), true);
  const S2 = mk(5, 3); E.advance(S2); let gg = 0; while (gg++ < 300 && !(S2.log || []).some(l => /Orden de turno/.test(String(l.text || l)))) { const o = E.options(S2); if (!o.length) break; E.act(S2, o[0]); }
  const line = (S2.log || []).map(l => String(l.text || l)).find(l => /Orden de turno/.test(l)); T('registro del orden de turno con nombres', !!line && /Orden de turno: .*J\d/.test(line) && !/NaN/.test(line), true); }
console.log('ok', ok, 'fallos', bad); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
