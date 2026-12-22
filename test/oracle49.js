// Oráculo independiente nº49 (auditoría nº31): ACCIÓN DESCANSAR (pág. 9) sobre partidas reales IA-vs-IA.
// 1) Girar la ficha de Descanso a la luna (no se puede si ya está). 2) Volver boca arriba TODOS los Contactos y Equipos usados y el Primeros Auxilios.
// 3) Desbloquear 1 Activo bloqueado (al espacio de Activo vacío más caro de la izquierda; si no hay, se descarta). Máx. 1 vez al día (3 en la partida). Los Fixers y las llaves NO se reinician.
const E = require('../src/engine'); const K = E.K;
const n = Number(process.argv[2] || 16), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const lockedIds = (P) => [...P.items, ...P.contacts].filter(x => x && x.t === 'asset').map(x => x.id).sort();
const restsTaken = {};
const FIX = { firstaid: 1, telephone: 2, disguise: 2, helicopter: 1, idcard: 4, energydrink: 2, motorcycle: 2, safe: 3 };
function refreshCheck(C) { const p = C.pending, P = C.players[p.player]; const ds = P.power === 'dasilva' ? 1 : 0; cv('ladyt_refresh');
  const exp = P.items.map((it, i) => it && it.t === 'fixer' && it.used && P.money >= 1 + FIX[it.id] + ds ? 'refresh' + i : null).filter(Boolean).concat('skip').sort(); T('Lady T: opciones de refrescar exactas ($1k + coste del Fixer)', E.options(C).map(o => o.a === 'refresh' ? 'refresh' + o.slot : o.a).sort(), exp);
  for (const o of E.options(C)) { if (o.a !== 'refresh') continue; const D2 = K.clone(C); E.act(D2, o); const Q = D2.players[p.player]; T('Lady T: paga $1k + coste', P.money - Q.money, 1 + FIX[P.items[o.slot].id] + ds); T('Lady T: el Fixer vuelve', Q.items[o.slot].used, false); } }
function turnDecision(S) {
  const p = S.pending, P = S.players[p.player]; const opts = E.options(S); const names = opts.map(o => o.a);
  T('descanso: se ofrece solo si la ficha está por el lado sol', names.includes('rest'), !P.restMoon);
  T('descanso: «pass» solo si no hay nada más', names.includes('pass') ? names.length === 1 : true, true);
  if (!names.includes('rest')) return;
  const C = K.clone(S); const Pc = C.players[p.player]; const pre = JSON.parse(JSON.stringify(P)); const locked = lockedIds(P);
  C.q.length = 0; E.act(C, { a: 'rest' }); cv('rest');
  let g = 0; while (C.pending && C.pending.player === p.player && g++ < 10) { const o = E.options(C); if (!o.length) break; if (C.pending.kind === 'refresh_fixer') refreshCheck(C); E.act(C, C.pending.kind === 'refresh_fixer' ? { a: 'skip' } : o[0]); }
  T('descanso: ficha a la luna', Pc.restMoon, true);
  T('descanso: contactos usados vuelven', Pc.contacts.every(c => !c || c.t !== 'contact' || c.used === false), true);
  T('descanso: equipos usados vuelven', Pc.items.every(it => !it || it.t !== 'equip' || it.used === false), true);
  T('descanso: Primeros Auxilios vuelve', Pc.firstAid, false);
  T('descanso: Fixers no se reinician', JSON.stringify(Pc.items.filter(x => x && x.t === 'fixer').map(x => x.used)), JSON.stringify(pre.items.filter(x => x && x.t === 'fixer').map(x => x.used)));
  T('descanso: llaves no se reinician', JSON.stringify(Pc.keys), JSON.stringify(pre.keys));
  T('descanso: Activos desbloqueados conservan su estado', JSON.stringify(Pc.unlocked.slice(0, pre.unlocked.length).map(x => [x.id, x.used])), JSON.stringify(pre.unlocked.map(x => [x.id, x.used])));
  T('descanso: dinero igual', Pc.money, P.money); T('descanso: heridas iguales', Pc.wounds, P.wounds);
  const after = lockedIds(Pc);
  if (locked.length) { cv('rest_unlock'); T('descanso: se desbloquea exactamente 1 Activo', after.length, locked.length - 1); const gone = locked.filter(x => { const i = after.indexOf(x); if (i >= 0) { after.splice(i, 1); return false; } return true; }); T('descanso: el Activo desbloqueado era uno de los bloqueados', gone.length, 1);
    if (pre.unlocked.length < 6) { T('descanso: va a un espacio de Activo', Pc.unlocked.length, pre.unlocked.length + 1); T('descanso: es el Activo elegido', Pc.unlocked[Pc.unlocked.length - 1].id, gone[0]); } else { cv('rest_discard'); T('descanso: sin espacio se descarta', Pc.unlocked.length, 6); } }
  else { cv('rest_nolocked'); T('descanso sin Activos bloqueados: nada', Pc.unlocked.length, pre.unlocked.length); }
}
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [2, 3, 4, 5][g % 4]; const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } }); E.advance(S); let guard = 0; const rests = {};
  while (!S.over && guard++ < 9000) { if (!S.pending) { E.advance(S); continue; }
    if (S.pending.kind === 'turn' && S.turn && S.turn.stage === 'main') turnDecision(S);
    const o = E.options(S); if (!o.length) break; const a = o[Math.floor(rnd() * o.length)]; if (S.pending.kind === 'turn' && a.a === 'rest') { const k = S.pending.player + ':' + S.day; rests[k] = (rests[k] || 0) + 1; T('descanso: máx. 1 vez al día', rests[k], 1); } E.act(S, a); } }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
