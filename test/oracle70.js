// Oráculo independiente nº70 (auditoría nº50): aviso de revelar una Misión (pp. 21-22): solo cuando el jugador TIENE una misión SIN revelar y la ha CUMPLIDO.
// Misión K1: «Visitar los 3 edificios de un mismo grupo» o «3 cartas sin estrella» (modelo propio con los 6 Negocios en 2 grupos de 3).
const E = require('../src/engine'); const PW = require('../src/powers');
let ok = 0, bad = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got), JSON.stringify(exp)); } };
const GRP = [['casino', 'bar', 'restaurant'], ['gym', 'nightclub', 'art']];
for (let seed = 1; seed <= 4; seed++) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed, upgrade: { powers: true, missions: true } }); E.advance(S); const P = S.players[0];
  const nobiz = () => { P.vis.biz = {}; };
  for (const [mission, done, expAnn] of [
    [null, false, false],
    [{ card: 'K1', revealed: false, ab: 0, used: false }, false, false],
    [{ card: 'K1', revealed: false, ab: 0, used: false }, true, true],
    [{ card: 'K1', revealed: true, ab: 1, used: false }, true, false],
    [{ card: 'K1', revealed: true, ab: 1, used: false }, false, false]]) {
    P.mission = mission ? JSON.parse(JSON.stringify(mission)) : null; nobiz(); if (done) GRP[seed % 2].forEach(b => P.vis.biz[b] = true);
    const a = E.STEP.missionCheck.announce(S, { pid: 0 });
    T(`aviso de misión (${mission ? (mission.revealed ? 'revelada' : 'oculta') : 'sin misión'}, cumplida=${done})`, a != null, expAnn); }
}
console.log('ok', ok, 'fallos', bad);
