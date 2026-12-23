// Oráculo independiente nº69 (auditoría nº49): tras un MEDEVAC (el jugador queda en el Hospital, p. 17) no puede seguir moviéndose ese turno: ni Alcantarilla, ni Helicóptero/Chopper, ni segundo Medevac, ni Fixers de movimiento.
// Sintético: en la fase de VIAJE se activa noMove y se comprueba que no se ofrece ningún Contacto/Fixer de movimiento; con noMove=false y condiciones válidas sí (control positivo).
const E = require('../src/engine'); const K = E.K || require('../src/core'); const X = require('../src/exec');
let ok = 0, bad = 0, pos = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const MOVE = ['sewer', 'sewer1', 'medevac', 'chopper', 'chopper2'];
for (let g = 0; g < (Number(process.argv[2]) || 8); g++) { const rnd = lcg(g * 77 + (Number(process.argv[3]) || 1));
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed: g + 1, upgrade: { powers: false, missions: false } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 6000) { if (!S.pending) { E.advance(S); continue; }
    if (S.pending.kind === 'travel' && S.turn && S.pending.player != null) { const P = S.players[S.pending.player]; if (P && !P.bot && guard % 7 === 0) {
      const all = [...S.contactDeck, ...S.contactDisplay]; const saveC = P.contacts.slice(); const saveN = S.turn.noMove;
      for (const id of MOVE) { const card = all.find(c => c.id === id) || (K.D.CONTACTS || []).find(c => c.id === id); if (!card) continue;
        P.contacts[0] = { ...card, t: 'contact', used: false }; P.money = 60;
        for (const nm of [true, false]) { S.turn.noMove = nm; const n = X.execOptions(S, P, 'travel').filter(o => o.a === 'contact' && o.slot === 0).length; if (nm) T(`noMove: sin ${id}`, n, 0); else if (n) pos++; } }
      P.contacts = saveC; S.turn.noMove = saveN; } }
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
console.log('controles positivos con noMove=false:', pos); console.log('ok', ok, 'fallos', bad);
