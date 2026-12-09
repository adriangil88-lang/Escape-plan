// Oráculo de desempates sintéticos (reglamento: puntos → más dinero → menos notoriedad → menos heridas → victoria compartida)
const E = require('../src/engine'); let bad = 0, n = 0;
function mk(f) { const S = E.SETUP.setup({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], seed: 3, upgrade: {} }); E.advance(S); S.q.length = 0;
  for (const P of S.players) { P.escaped = true; P.money = 10; P.level = 2; P.wounds = { green: 3, red: 0 }; P.cuffs = 0; P.vis.biz = {}; P.vis.sh = {}; P.unlocked = []; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; }
  f(S.players); E.STEP.endGame.run(S, {}); if (process.env.DBG) console.log(JSON.stringify(S.result.rows.map(r=>[r.id,r.score.total,r.escaped]),null,0), S.result.winners); return S.result.winners.slice().sort().join(); }
function t(name, f, exp) { n++; const got = mk(f); if (got !== exp) { bad++; console.log('FALLO', name, 'obtenido', got, 'esperado', exp); } }
const [A, B, C] = [0, 1, 2];
t('empate total => compartida', p => {}, '0,1,2');
t('más puntos gana', p => { p[1].money = 11; }, '1');
t('empate pts: más dinero', p => { p[0].money = 12; p[0].level = 2; p[1].money = 2; p[1].level = 1; p[2].money = 2; p[2].level = 1; }, '0');
t('empate pts y dinero: menos notoriedad', p => { p[0].level = 3; p[1].level = 2; p[1].wounds = { green: 2, red: 1 }; p[2].level = 6; }, '1');
t('sin huidos no hay ganador', p => { p.forEach(q => q.escaped = false); }, '');
console.log('desempates', n, 'fallos', bad);
