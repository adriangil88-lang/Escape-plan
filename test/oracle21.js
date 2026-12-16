// Oráculo independiente nº21: NEGOCIOS, CASAS SEGURAS, BANDAS y bonificaciones de grupo (reglamento 2022, págs. 6 y 14-15). Texto transcrito:
// Plan de Escape (pág. 14): 9 Ubicaciones en 3 grupos (2 de Negocios, 1 de Casas Seguras); en cada grupo 2 importes que suman $150k y 1 símbolo de Ingresos (total $450k).
// Negocio: 1. +1 Notoriedad por cada otro jugador en tu Ubicación. 2. Toma el cubo superior de tu pista de Ingresos y mira el Plan: a) importe → el cubo va al hexágono blanco (dinero sólo al final);
//   b) símbolo de Ingresos → cubo al hexágono de ingresos y recibes Ingresos YA (= el número visible más bajo de la pista = cubos que te quedan antes de quitarlo). 3. Toma un Contacto.
// Cierre: tras 2 visitas (1-3 jugadores) o 3 (4-5 jugadores) el Negocio se gira y sólo se visita con una llave (cualquier llave de Taquilla o la llave maestra), que se gira y no vuelve; el Negocio sigue cerrado para los demás.
// Sólo una visita por Negocio y jugador. Casa Segura: 1. +1 Notoriedad por otro jugador. 2. Cubo + Plan (importe / Ingresos inmediatos). 3. Pierde 1 Notoriedad. 4. Toma una llave de las disponibles sobre ESA Casa
//   y ponla boca arriba en la ranura con su número. 5. Puedes comprar un Fixer. Sólo una visita por Casa Segura y jugador.
// Bonificación (fin del turno en que completas un grupo; una vez por grupo): Negocios: disco de Acción Extra O desbloquear un Activo y perder 1 Notoriedad. Casas Seguras: disco de Acción Extra O desbloquear un Activo y recibir Ingresos.
// Bandas (pág. 15): sólo si no hay otro jugador ni marcador de control; 1. Paga $5k (si no los tienes no puedes visitarla). 2. Toma los 2 miembros de la loseta. 3. Pon 1 marcador de control.
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 30), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 260) }; v.n++; };
const cov = {}; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const mkRng = g => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
const GD = JSON.parse(fs.readFileSync('game_data.json'));
const GRP = [['casino', 'bar', 'restaurant'], ['gym', 'nightclub', 'art']]; const SHS = ['sh1', 'sh2', 'sh3'];
// ---- datos: los 9 Planes de Escape de la fuente del mod (game_data.json) frente al motor ----
{ const D = require('../src/defs'); const pl = GD.escape_plans; if (pl.length !== D.ESCAPE_PLANS.length) V('PLANES: nº de cartas', `${pl.length} vs ${D.ESCAPE_PLANS.length}`);
  pl.forEach((p, i) => { const g = [GRP[0].map(b => p[b]), GRP[1].map(b => p[b]), p.sh]; g.forEach((vals, k) => { const s = vals.filter(v => v !== 'I').reduce((a, b) => a + b, 0), ni = vals.filter(v => v === 'I').length; if (s !== 150 || ni !== 1) V('PLANES: cada grupo = 2 importes que suman 150 + 1 símbolo de Ingresos', `plan ${i} grupo ${k}`); });
    for (const b of [...GRP[0], ...GRP[1]]) if (D.ESCAPE_PLANS[i][b] !== p[b]) V('PLANES: motor = carta', `plan ${i} ${b}`); p.sh.forEach((v, j) => { if (D.ESCAPE_PLANS[i].sh[j] !== v) V('PLANES: motor = carta (Casas Seguras)', `plan ${i} sh${j + 1}`); }); }); C('planes-datos'); }
const wrapStep = (n, f) => { const o = E.STEP[n].run; E.STEP[n].run = function (S, a) { return f.call(this, S, a, () => o.call(this, S, a)); }; };
let gainC = 0, loseC = 0; const _g = K.gainNoto, _l = K.loseNoto; K.gainNoto = function (P, n = 1) { gainC += n; return _g.call(this, P, n); }; K.loseNoto = function (P, n = 1) { loseC += n; return _l.call(this, P, n); };
const others = (S, P) => S.players.filter(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === P.pos).length;
const plain = P => !P.power || ['bones', 'claws', 'scar', 'shadow', 'ruby', 'vinnie'].includes(P.power); // poderes que no tocan estas reglas
const ledger = {}; // bonificaciones ya concedidas: pid -> {b0,b1,sh}
const L = pid => ledger[pid] = ledger[pid] || { b: [false, false], sh: false };
let VI = null;
wrapStep('visit', (S, a, run) => { const P = S.players[a.pid]; const d = K.locDesc(S, P.pos); const T = S.turn; VI = { pid: P.id, kind: d.kind, id: d.id, o: others(S, P) };
  if (d.kind === 'business') { C('visita-negocio'); if (P.vis.biz[d.id]) V('NEGOCIO: sólo una visita por jugador', d.id);
    if (S.bizClosed[d.id]) { C('negocio-cerrado'); const k = T && T.endKey; if (!k) V('NEGOCIO CERRADO: sólo con llave', d.id); else { const used = k.k === 'master' ? (P.unlocked[k.i] ? P.unlocked[k.i].used : true) : (P.keys[k.i] ? P.keys[k.i].used : true); if (used) V('NEGOCIO CERRADO: la llave no puede estar ya girada', JSON.stringify(k)); } } }
  if (d.kind === 'safehouse') { C('visita-casa'); if (P.vis.sh[d.id]) V('CASA SEGURA: sólo una visita por jugador', d.id); }
  if (d.kind === 'ganghq' && plain(P) && !P.mission) { C('visita-banda'); const pay = 5;
    if (P.money < pay) V('BANDA: sin $5k no se puede visitar', P.money); if (S.gangCtl[P.pos] != null) V('BANDA: no con marcador de control presente', ''); if (others(S, P) > 0) V('BANDA: no con otro jugador presente', ''); if ((S.gangAt[P.pos] || 0) < 2) V('BANDA: debe haber 2 miembros en la loseta', S.gangAt[P.pos]); }
  run();
  // orden de pasos de la visita (págs. 14-17), transcrito a mano
  const mb11 = P.power === 'mrv' ? false : false; let exp = null; const kd = d.kind; const hasKey = d.kind === 'business' && T && T.endKey;
  if (kd === 'business') exp = [...(hasKey ? ['useKey'] : []), 'gainOthers', 'bizCube', 'takeContact', 'turnEnd'];
  else if (kd === 'safehouse' && !(S.players[a.pid].mission && S.players[a.pid].mission.revealed)) exp = ['gainOthers', 'shCube', 'loseNoto', 'takeKey', 'offerFixer', 'turnEnd'];
  else if (kd === 'ganghq') exp = ['hireGang', 'turnEnd'];
  else if (kd === 'clinic') exp = ['gainOthers', 'offerUnlockFree', 'offerHeal1', 'takeContact', 'turnEnd'];
  else if (kd === 'church') exp = ['gainOthers', 'offerChurch', 'offerUnlockFree', 'takeContact', 'turnEnd'];
  else if (kd === 'hospital') exp = ['offerHospital', 'gainNotoSimple', 'turnEnd'];
  else if (/^exit/.test(kd)) exp = ['gainOthers', 'exitVisit', 'takeContact', 'turnEnd'];
  else if (/^store/.test(kd)) exp = ['gainOthers', 'offerGas', 'offerEquip', 'offerLocker', 'turnEnd'];
  if (exp) { const got = S.q.slice(0, exp.length).map(x => x.s); C('orden-' + kd.replace(/\d|[A-D]$/g, '')); if (JSON.stringify(got) !== JSON.stringify(exp)) V('VISITA: orden de los pasos según el reglamento', `${kd}: ${got} vs ${exp}`); } });
wrapStep('gainOthers', (S, a, run) => { const P = S.players[a.pid]; const g0 = gainC, o = others(S, P); run(); const dg = gainC - g0; C('otros');
  if (dg !== o) V('NOTORIEDAD: +1 por cada otro jugador en tu Ubicación', `${dg} vs ${o}`); });
wrapStep('bizCube', (S, a, run) => { const P = S.players[a.pid]; const c0 = P.cubes, m0 = P.money, n0 = S.bizCubes[a.id].length; const plan = GD.escape_plans[P.plan][a.id]; run(); C('negocio-cubo');
  if (P.cubes !== c0 - 1) V('NEGOCIO: el cubo sale de la pista de Ingresos', `${c0}->${P.cubes}`);
  if (S.bizCubes[a.id].length !== n0 + 1 || !S.bizCubes[a.id].includes(P.id)) V('NEGOCIO: el cubo queda en el Negocio', '');
  if (P.vis.biz[a.id] !== plan) V('NEGOCIO: el Plan de Escape dicta importe o Ingresos', `${P.vis.biz[a.id]} vs ${plan}`);
  if (plan === 'I') { C('negocio-ingresos'); if (P.money - m0 !== c0 - 1 && !P.power) V('NEGOCIO: Ingresos inmediatos = número visible más bajo tras quitar el cubo (primero tomas el cubo, luego recibes)', `${P.money - m0} vs ${c0 - 1}`); }
  else { C('negocio-importe'); if (P.money !== m0) V('NEGOCIO: un importe sólo se cobra al final', `${m0}->${P.money}`); }
  const need = S.players.filter(p => !p.bot).length >= 4 ? 3 : 2; const closed = n0 + 1 >= need; if (!!S.bizClosed[a.id] !== closed) V('NEGOCIO: se cierra con 2 visitas (1-3 jug.) / 3 (4-5)', `${n0 + 1} cubos, cerrado=${!!S.bizClosed[a.id]}`); else if (closed) C('negocio-cierra'); });
wrapStep('shCube', (S, a, run) => { const P = S.players[a.pid]; const c0 = P.cubes, m0 = P.money; const plan = GD.escape_plans[P.plan].sh[Number(a.id[2]) - 1]; run(); C('casa-cubo');
  if (P.cubes !== c0 - 1) V('CASA SEGURA: el cubo sale de la pista', ''); if (P.vis.sh[a.id] !== plan) V('CASA SEGURA: el Plan dicta importe o Ingresos', `${P.vis.sh[a.id]} vs ${plan}`);
  if (plan === 'I') { C('casa-ingresos'); if (P.money - m0 !== c0 - 1 && !P.power) V('CASA SEGURA: Ingresos inmediatos', `${P.money - m0} vs ${c0 - 1}`); } else if (P.money !== m0) V('CASA SEGURA: importe sólo al final', ''); });
wrapStep('loseNoto', (S, a, run) => { const l0 = loseC; run(); if (S.pending && S.pending.kind === 'mrv') return; C('casa-pierde-noto'); if (loseC - l0 !== 1) V('CASA SEGURA: pierde 1 Notoriedad', loseC - l0); });
// ---- llave de la Casa Segura ----
wrapStep('takeKey', (S, a, run) => { const P = S.players[a.pid]; const ks = S.shKeys[a.id].slice(); const slot = Number(a.id[2]) - 1; run(); C('llave');
  if (!ks.length) { if (S.pending) V('LLAVE: sin llaves disponibles no hay elección', ''); return; }
  const colors = [...new Set(ks)];
  if (colors.length === 1) { if (!P.keys[slot] || P.keys[slot].color !== colors[0] || P.keys[slot].used) V('LLAVE: única disponible va boca arriba a la ranura con el nº de la Casa', JSON.stringify(P.keys[slot])); }
  else { C('llave-eleccion'); const p = S.pending; if (!p || p.kind !== 'take_key') { V('LLAVE: con varios colores el jugador elige', ''); return; }
    const o = E.DEC.take_key.options(S, p).map(x => x.color).sort(); if (JSON.stringify(o) !== JSON.stringify(colors.slice().sort())) V('LLAVE: opciones = colores disponibles sobre esa Casa', `${o} vs ${colors}`); } });
const _tk = E.DEC.take_key.apply; E.DEC.take_key.apply = function (S, act, p) { const P = S.players[p.player]; const n0 = S.shKeys[p.id].length, slot = Number(p.id[2]) - 1; _tk.call(this, S, act, p);
  if (S.shKeys[p.id].length !== n0 - 1 || !P.keys[slot] || P.keys[slot].color !== act.color || P.keys[slot].used) V('LLAVE: la elegida pasa a tu ranura (boca arriba)', JSON.stringify(P.keys[slot])); };
// ---- uso de llave en Negocio cerrado ----
wrapStep('useKey', (S, a, run) => { const P = S.players[a.pid]; const k = a.k; const get = () => k.k === 'master' ? P.unlocked[k.i] : P.keys[k.i]; const before = get() && get().used; run(); C('uso-llave');
  if (before) V('LLAVE: no se puede usar una llave ya girada', ''); if (!get() || !get().used) V('LLAVE: se gira boca abajo al usarla', JSON.stringify(k)); });
// ---- Banda ----
wrapStep('hireGang', (S, a, run) => { const P = S.players[a.pid]; if (!plain(P) || P.mission) return run(); const m0 = P.money, g0 = P.gangs, mk0 = P.gangMarkers, pos = P.pos; run(); if (P.money === m0 && P.gangs === g0) return; C('banda-contrata');
  if (m0 - P.money !== 5) V('BANDA: pagas $5k', m0 - P.money); if (P.gangs - g0 !== 2) V('BANDA: tomas los 2 miembros', P.gangs - g0); if (mk0 - P.gangMarkers !== 1) V('BANDA: pones 1 marcador de control', mk0 - P.gangMarkers);
  if (S.gangCtl[pos] !== P.id) V('BANDA: el marcador es tuyo', ''); if ((S.gangAt[pos] || 0) !== 0) V('BANDA: los miembros salen de la loseta', S.gangAt[pos]); });
// ---- Hospital, Clínica, Iglesia (pág. 17) ----
const _ho = E.DEC.hospital.options; E.DEC.hospital.options = function (S, p) { const P = S.players[p.player]; const got = _ho.call(this, S, p); C('hospital-opciones');
  const exp = [{ a: 'skip' }]; [[1, 1], [2, 3], [3, 6]].forEach(([n, c]) => { if (P.wounds.red >= n && P.money >= c) exp.push({ a: 'heal', n }); });
  if (JSON.stringify(got) !== JSON.stringify(exp)) V('HOSPITAL: curar 1/2/3 heridas por $1k/$3k/$6k (si las tienes y puedes pagar)', `${JSON.stringify(got)} vs ${JSON.stringify(exp)}`); return got; };
const _ha = E.DEC.hospital.apply; E.DEC.hospital.apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money, r0 = P.wounds.red, g0 = P.wounds.green; _ha.call(this, S, act, p);
  if (act.a === 'heal') { C('hospital-cura'); if (m0 - P.money !== { 1: 1, 2: 3, 3: 6 }[act.n] && !P.power) V('HOSPITAL: precio', m0 - P.money); if (r0 - P.wounds.red !== act.n || P.wounds.green - g0 !== act.n) V('HOSPITAL: cada herida curada pasa de Rojo a Verde', ''); } };
let SR = mkRng(99);
wrapStep('offerHospital', (S, a, run) => { const P = S.players[a.pid]; if (!P.power && !P.bot && SR() < 0.6) { P.wounds = { green: 0, red: 1 + Math.floor(SR() * 3) }; P.money = Math.floor(SR() * 9); C('estres-hospital'); } run(); const exp = P.wounds.red >= 1 && P.money >= 1; if (!!(S.pending && S.pending.kind === 'hospital') !== exp && !P.power) V('HOSPITAL: se ofrece si tienes heridas Rojas y $1k', `${P.wounds.red} rojas, $${P.money}`); });
wrapStep('gainNotoSimple', (S, a, run) => { const g0 = gainC; run(); C('hospital-noto'); if (gainC - g0 !== 1) V('HOSPITAL: +1 Notoriedad y nada por otros jugadores', gainC - g0); });
wrapStep('offerHeal1', (S, a, run) => { const P = S.players[a.pid]; run(); const exp = P.wounds.red >= 1; if (!!(S.pending && S.pending.what === 'heal1') !== exp) V('CLÍNICA: curar 1 herida si tienes alguna Roja', P.wounds.red); else C('clinica-heal'); });
wrapStep('offerChurch', (S, a, run) => { const P = S.players[a.pid]; run(); const exp = P.money >= 1; if (!!(S.pending && S.pending.what === 'church') !== exp && !P.power) V('IGLESIA: pagar $1k para perder 1 Notoriedad si tienes $1k', P.money); else C('iglesia-oferta'); });
const _oa = E.DEC.opt.apply; E.DEC.opt.apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money, l0 = loseC, r0 = P.wounds.red; _oa.call(this, S, act, p); if (act.a !== 'yes') return;
  if (p.what === 'church') { C('iglesia-paga'); if (m0 - P.money !== 1 && !P.power) V('IGLESIA: pagas $1k', m0 - P.money); if (loseC - l0 !== 1) V('IGLESIA: pierdes 1 Notoriedad', loseC - l0); }
  if (p.what === 'heal1') { C('clinica-cura'); if (r0 - P.wounds.red !== 1) V('CLÍNICA: curas 1 herida', r0 - P.wounds.red); } };
// ---- bonificaciones de grupo ----
wrapStep('turnEnd', (S, a, run) => { const P = S.players[a.pid]; run(); const l = L(P.id); const p = S.pending && S.pending.kind === 'bonus' ? S.pending : null;
  let expect = null; for (let g = 0; g < 2; g++) if (!expect && !l.b[g] && GRP[g].every(b => P.vis.biz[b])) expect = 'b' + g; if (!expect && !l.sh && SHS.every(s => P.vis.sh[s])) expect = 'sh';
  if (expect) { C('bonus-debido'); if (!p) V('BONIFICACIÓN: al completar un grupo se ofrece al final del turno (una vez por grupo)', expect); else { const got = p.which.t === 'biz' ? 'b' + p.which.g : 'sh'; if (got !== expect) V('BONIFICACIÓN: grupo correcto', `${got} vs ${expect}`);
      const o = E.DEC.bonus.options(S, p).map(x => x.a).sort(), e = (E.lockedAssets(P).length ? ['disc', 'unlock'] : ['disc']).sort(); if (JSON.stringify(o) !== JSON.stringify(e)) V('BONIFICACIÓN: Acción Extra, o desbloquear Activo (si tienes uno bloqueado)', `${o} vs ${e}`); } }
  else if (p) V('BONIFICACIÓN: no hay grupo completo nuevo y se ofrece', JSON.stringify(p.which)); });
const _bd = E.DEC.bonus.apply; E.DEC.bonus.apply = function (S, act, p) { const P = S.players[p.player]; const l = L(P.id); const m0 = P.money, d0 = P.discs, l0 = loseC, nl0 = E.lockedAssets(P).length, g0 = gainC;
  if (p.which.t === 'biz') l.b[p.which.g] = true; else l.sh = true; _bd.call(this, S, act, p); C('bonus-' + act.a + '-' + p.which.t);
  if (act.a === 'disc') { if (P.discs - d0 !== 1) V('BONIFICACIÓN: disco de Acción Extra', P.discs - d0); }
  else { if (p.which.t === 'biz') { if (loseC - l0 !== 1) V('BONIFICACIÓN Negocios: desbloquear y perder 1 Notoriedad', loseC - l0); } else { if (!P.power && P.money - m0 !== P.cubes) V('BONIFICACIÓN Casas: desbloquear y recibir Ingresos', `${P.money - m0} vs ${P.cubes}`); } } };
// ---- partidas ----
let games = 0;
for (let g = SEED0; g < SEED0 + N; g++) { const np = [1, 2, 3, 4, 5][g % 5]; for (const k in ledger) delete ledger[k];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed: g * 6577, upgrade: g % 3 ? { missions: true } : {} }); const pol = new AI.Policy(W, { tau: 1.2, eps: 0.25, rng: mkRng(g * 3) }); const rnd = mkRng(g * 7);
  E.advance(S); let n = 0;
  while (!S.over && n++ < 30000) { if (n % 37 === 0 && S.pending && S.pending.kind === 'turn') { const P = S.players[S.pending.player]; if (P && !P.bot) P.money += 8; } // estrés: dinero para Bandas/Fixers
    try { E.act(S, rnd() < 0.15 ? (o => o[Math.floor(rnd() * o.length)])(E.options(S)) : pol.decide(S)); } catch (e) { V('EXCEPCIÓN', e.message); break; } }
  games++; }
console.log('partidas', games); console.log('VIOLACIONES', JSON.stringify(viol, null, 1).replace(/\n\s*/g, ' ')); console.log('COBERTURA', JSON.stringify(cov));
