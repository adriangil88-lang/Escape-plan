// Oráculo independiente nº39 (auditoría nº22): 7.ª tanda de MUTACIÓN (índices 828-880, semilla 9) → laguna hallada.
// Quién decide por Sandra/Costa (bots) al cruzar: el OTRO humano; si el único humano activo es quien cruza, ese mismo; los bots no deciden nunca; los huidos/detenidos no cuentan.
const PH = require('../src/phases'); let ok = 0, bad = 0;
const T = (n, got, exp) => { if (got === exp) ok++; else { bad++; console.log('FALLO', n, 'obtenido', got, 'esperado', exp); } };
const mkS = (spec) => ({ players: spec.map((s, i) => Object.assign({ id: i, bot: null, escaped: false, arrested: false }, s)) });
{ const S = mkS([{ bot: 'sandra' }, {}, { bot: 'costa' }]); T('único humano = quien cruza', PH.moverFor(S, S.players[0], 1), 1); T('cruza el otro bot', PH.moverFor(S, S.players[2], 1), 1); }
{ const S = mkS([{ bot: 'sandra' }, {}, {}, { bot: 'costa' }]); T('dos humanos: decide el otro (cruza 1)', PH.moverFor(S, S.players[0], 1), 2); T('dos humanos: decide el otro (cruza 2)', PH.moverFor(S, S.players[0], 2), 1); }
{ const S = mkS([{}, { bot: 'sandra' }, {}]); T('un humano que cruza al ser el 2.º', PH.moverFor(S, S.players[1], 2), 0); T('humano Q mueve su propia pieza', PH.moverFor(S, S.players[2], 0), 2); }
{ const S = mkS([{ bot: 'sandra' }, {}, { escaped: true }, { arrested: true }, { bot: 'costa' }]); T('huidos y detenidos no deciden', PH.moverFor(S, S.players[0], 1), 1); }
{ const S = mkS([{ bot: 'sandra' }, { bot: 'costa' }, { escaped: true }]); T('sin humanos activos: el primer jugador', PH.moverFor(S, S.players[0], 2), 0); }
console.log('ok', ok, 'fallos', bad);
