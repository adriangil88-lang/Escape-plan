// Oráculo independiente nº61 (auditoría nº43): FICHAS DE LOS BOTS (Sandra y Teniente Costa) visibles en la interfaz (src/view.js mesa/mesaText) frente al estado, tras casi cada acción de partidas de 1 y 2 jugadores.
// Reglamento transcrito (págs. 24-25, modo 1-2 jugadores): Costa «takes the rightmost card and places it next to his Player board» (cartas de Contacto públicas); «Costa scores for visited Businesses and Safe Houses»
// (visitas públicas); «At the end of the game, reveal Costa's Escape Plan» (su Plan es SECRETO hasta el final, también para el jugador humano); su pila de losetas (Taquillas/Salidas) no se enseña, sólo su nº.
// Sandra no conserva Contactos (los descarta) ni tiene Plan de Escape visible. Nadie ve el dinero de un bot (siempre 0: «Costa has no money»).
const E = require('../src/engine'); const V = require('../src/view');
const n = Number(process.argv[2] || 8), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function check(S) { for (const B of S.players.filter(p => p.bot)) { cv(B.bot); const hum = S.players.find(p => !p.bot).id;
  for (const viewer of [hum, -1]) { const m = V.mesa(S, B, viewer); const tx = V.mesaText(S, B, viewer).join('\n');
    T(`${B.bot}: su Plan y su misión nunca se muestran antes del final`, [m.plan, m.mission, tx.includes('Plan de Escape')], [undefined, undefined, false]);
    T(`${B.bot}: visitas = marcas de su tablero`, [m.bizVisited.slice().sort(), m.shVisited.slice().sort()], [Object.keys(B.vis.biz).filter(k => B.vis.biz[k]).sort(), Object.keys(B.vis.sh).filter(k => B.vis.sh[k]).sort()]);
    T(`${B.bot}: notoriedad y cubos`, [m.level, m.cubes], [B.level, { bottom: B.cb.bottom, red: B.cb.red, blue: B.cb.blue }]);
    if (B.bot === 'costa') { cv('costa_cartas_' + Math.min(B.costaCards.length, 3)); T('Costa: contactos a la vista = los que ha tomado, en orden', m.costaContacts, B.costaCards.map(c => c.id)); T('Costa: nº de losetas de su pila', m.costaTiles, B.pile.length); T('Costa: el texto lista sus contactos y su pila', [tx.includes('Contactos de Costa:'), tx.includes('losetas en su pila: ' + B.pile.length)], [true, true]);
      T('Costa: no se muestran los valores de sus losetas (la línea de Costa no contiene importes)', tx.split('\n').filter(l => l.startsWith('Contactos de Costa')).every(l => !l.includes('$')), true); }
    else T('Sandra: no tiene contactos visibles', [m.costaContacts, m.costaTiles], [undefined, undefined]); } } }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2][g % 2];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 4 < 2, missions: g % 3 !== 1 } });
  E.advance(S); let guard = 0; check(S);
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); if (guard % 3 === 0) check(S); }
  check(S); T('la partida termina', S.over, true); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
