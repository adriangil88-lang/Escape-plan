// Oráculo independiente nº83 (auditoría nº65): lo que dejó sin vigilar la mutación semilla 6501.
//  · Reglas de uno y dos jugadores (pág. 3): Sandra la Fugitiva y Teniente Costa son AUTÓMATAS: nunca humanos, siempre con bot, sin IA de aprendizaje, y sólo existen con el nº de jugadores que toca (pág. 5 y 23: 1 jugador → Sandra + Lt. Costa; 2 jugadores → Sandra; 3+ → ninguno).
//  · Un jugador no humano pedido (IA) queda no humano; los humanos no tienen bot ni IA.
const E = require('../src/engine'); const K = E.K;
let ok = 0, bad = 0; const fails = []; const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
for (const [np, humans] of [[1, [true]], [2, [true, true]], [2, [true, false]], [3, [true, false, false]], [4, [true, true, true, true]], [5, [false, false, true, false, true]]]) for (const seed of [1, 2]) {
  const S = E.SETUP.setup({ players: humans.map((h, i) => ({ name: 'J' + i, human: h, ai: h ? undefined : 'normal' })), seed, upgrade: {} }); E.advance(S);
  const bots = S.players.filter(p => p.bot); const real = S.players.filter(p => !p.bot);
  T(`np${np} ${humans}: los autómatas no son humanos`, bots.every(b => b.human === false && !b.ai), true); T(`np${np}: nombres de autómatas`, bots.map(b => b.bot).every(x => x === 'sandra' || x === 'costa'), true);
  T(`np${np} ${humans}: jugadores reales respetan human/ai pedidos`, real.map(p => [p.human, p.ai ? 1 : 0]), humans.map(h => [h, h ? 0 : 1])); T(`np${np}: los humanos no tienen bot`, real.every(p => !p.bot), true);
  T(`np${np}: Sandra con 1 o 2 jugadores (pág. 5 y 23)`, bots.some(b => b.bot === 'sandra'), real.length <= 2); T(`np${np}: Lt. Costa sólo en el juego en solitario (pág. 23)`, bots.some(b => b.bot === 'costa'), real.length === 1); }
console.log('ok', ok, 'fallos', bad); if (fails.length) console.log(fails.join('\n')); process.exit(bad ? 1 : 0);
