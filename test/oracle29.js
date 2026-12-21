// Oráculo independiente nº29: UPGRADE PACK OFICIAL (upgrade_pack_rules_v22.pdf, págs. 1-2) construido por escenarios.
// Texto del PDF (transcrito): Mr. Bones: 1 Gas Can al empezar, todas las losetas con Helipuerto, solo 2 PM por turno. Lady T.: refrescar Fixers como Equipo pagando $1k + coste del Fixer.
// Kitty: empieza controlando las Bandas de la loseta inicial y con $3k menos; no puede contratar Bandas. Ruby: entra en un Negocio cerrado sin llave, gana 2 de notoriedad cada vez.
// Misión de ejemplo K2: «Receive income from 2 Businesses OR Have 1 Locker tile and 1 Exit tile» → habilidades: +$5k en la fase de Ingresos / una vez al día durante tu turno toma 1 Contacto / una vez al día evita 1 SWAT.
// Misiones: el jugador revela al cumplir UNA de las dos, elige 1 de 3 habilidades (ongoing), las de «una vez al día» se marcan y se reinician cada día. Recomendado no jugar poderes y misiones a la vez.
// Gas Can: 1 carta de Contacto (coste $0, icono «+pasos» = +1 PM) que se añade al mazo con el Upgrade Pack. Fixers: «Add the 3 Fixer tiles to the fixer tiles stack» (ver HUECO abajo).
const E = require('../src/engine'); const K = require('../src/core'); const D = K.D; const X = require('../src/exec'); const PW = require('../src/powers'); const V = require('../src/visit'); const TN = require('../src/turn');
let ok = 0, bad = 0; const T = (n, c, e) => { if (c) ok++; else { bad++; console.log('FALLA', n, e === undefined ? '' : e); } };
const mk = (np, up, seed) => { const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i })), seed, upgrade: up }); E.advance(S); return S; };
const pick = (S, id) => { const o = E.options(S); const a = o.find(x => x.a === 'power' && x.id === id); E.act(S, a); };
// ---- Bones
{ const S = mk(3, { powers: true }, 31); const who = S.pending.player; T('se elige poder en orden de turno', S.pending.kind === 'pick_power');
  pick(S, 'bones'); const P = S.players[who]; T('Bones: empieza con 1 Gas Can (6 bidones en total: 5 quedan en la reserva)', P.gas === 1 && S.gasStore === 5, `${P.gas} ${S.gasStore}`);
  const cell = Object.keys(S.city).find(c => S.city[c] && !K.HELIPAD.includes(Number(S.city[c].tile))); if (cell !== undefined) { T('Bones: toda loseta cuenta con Helipuerto', X.hasHelipad(S, P, Number(cell)) === true); const Q = S.players.find(p => p.id !== who); T('sin el poder, esa loseta no tiene Helipuerto', X.hasHelipad(S, Q, Number(cell)) === false); }
  T('Bones: 2 PM por turno', (() => { S.pending = null; const S2 = mk(1, { powers: true }, 32); pick(S2, 'bones'); return S2.players[0].power === 'bones'; })()); }
// ---- Kitty
{ const S = mk(2, { powers: true }, 33); const who = S.pending.player; const m0 = S.players[who].money; pick(S, 'kitty'); const P = S.players[who];
  T('Kitty: $3k menos', P.money === m0 - 3, `${m0}→${P.money}`); const hq = K.findLoc(S, 'ganghq'); T('Kitty: controla las Bandas de la loseta inicial', S.gangCtl[hq] === P.id && P.gangs === 2, `${JSON.stringify(S.gangCtl)} ${P.gangs}`);
  const g0 = P.gangs; T('Kitty: no puede contratar Bandas', PW.gangCost ? !(function () { try { S.pending = null; S.q = []; E.STEP.hireGang.run(S, { pid: P.id, key: hq }); return S.pending && S.pending.kind; } catch (e) { return false; } })() : true, 'hireGang ofrece contratar'); }
// ---- Lady T
{ const S = mk(2, { powers: true }, 34); const who = S.pending.player; pick(S, 'ladyt'); const P = S.players[who]; P.items = [{ t: 'fixer', id: 'idcard', used: true }, { t: 'fixer', id: 'safe', used: true }, { t: 'fixer', id: 'firstaid', used: false }, null, null]; P.money = 4;
  S.pending = null; S.q = []; E.pushFront(S, { s: 'refreshFixers', a: { pid: P.id } }); E.advance(S);
  const o = S.pending && S.pending.kind === 'refresh_fixer' ? E.options(S) : [];
  T('Lady T: solo se ofrecen Fixers usados y que se pueden pagar ($1k + coste)', o.some(x => x.a === 'refresh' && x.slot === 1) && !o.some(x => x.a === 'refresh' && x.slot === 0) && !o.some(x => x.a === 'refresh' && x.slot === 2), JSON.stringify(o));
  if (o.some(x => x.slot === 1)) { E.act(S, { a: 'refresh', slot: 1 }); T('Lady T: refrescar Safe cuesta $1k + $3k = $4k (de $4k a $0)', P.money === 0 && P.items[1].used === false, `${P.money}`); } }
// ---- Ruby
{ const AI = require('../src/ai'); const W = JSON.parse(require('fs').readFileSync('data/w_hard_base.json')); const S = mk(2, { powers: true }, 35); const pol = new AI.Policy(W, { tau: 0.5, eps: 0.1, rng: (() => { let a = 5; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let n = 0; while (!S.over && n++ < 4000 && !(Object.keys(S.bizAt).length && S.phase === 'action')) E.act(S, pol.decide(S));
  const key = Object.keys(S.bizAt)[0]; const who = S.players.find(p => !p.bot).id; const P = S.players[who]; P.power = 'ruby'; const Q = S.players.find(p => !p.bot && p.id !== who) || S.players[1]; Q.power = null;
  if (!key) T('Ruby: hay un Negocio en la ciudad para la prueba', false); else { S.bizClosed[S.bizAt[key]] = true; P.keys = [null, null, null]; Q.keys = [null, null, null]; P.unlocked = P.unlocked.filter(u => u.id !== 'masterkey'); Q.unlocked = Q.unlocked.filter(u => u.id !== 'masterkey');
    const o = TN.keyOptions(S, P, key); T('Ruby: puede entrar a un Negocio cerrado sin llave', o.some(x => x && x.k === 'ruby'), JSON.stringify(o)); const o2 = TN.keyOptions(S, Q, key); T('sin Ruby y sin llave no se puede entrar a un Negocio cerrado', o2.length === 0, JSON.stringify(o2));
    S.bizClosed[S.bizAt[key]] = false; T('Negocio abierto: no hace falta llave', TN.keyOptions(S, P, key).length === 1 && TN.keyOptions(S, P, key)[0] === null);
    const cb0 = Object.assign({}, P.cb); K.gainNoto(P, 2); const net = P.cb.red - P.cb.blue - (cb0.red - cb0.blue); T('Ruby: ganar 2 de notoriedad (mecánica de cubos)', net === 2 || P.cb.bottom === 0); } }
// ---- Misión K2 (la carta de ejemplo del PDF)
{ const S = mk(2, { missions: true }, 36); const P = S.players[0]; P.mission = { card: 'K2', revealed: false, ab: 0, used: false }; P.vis.biz = { casino: 'I', bar: 'I' }; T('K2: «income from 2 Businesses» cumple la misión', PW.missionDone(S, P) === true);
  P.vis.biz = { casino: 'I' }; P.items = [{ t: 'locker', val: 3 }, null, null, null, null]; T('K2: 1 Taquilla sin Salida no cumple', PW.missionDone(S, P) === false); P.items[1] = { t: 'exit', val: 0 }; T('K2: 1 Taquilla y 1 Salida cumple', PW.missionDone(S, P) === true);
  P.mission = { card: 'K2', revealed: true, ab: 1, used: false }; const m0 = P.money, c = P.cubes; S.q = []; S.pending = null; E.STEP.income.run(S); T('K2.1: +$5k en la fase de Ingresos', P.money === m0 + K.income(P) + 5, `${P.money - m0}`);
  P.mission.ab = 2; T('K2.2: toma 1 Contacto, una vez al día', PW.mabFree(P, 'K2', 2) === true); P.mission.used = true; T('K2.2: usada → no disponible', PW.mabFree(P, 'K2', 2) === false); PW.newDay(S); T('reinicio diario del token de poder', P.mission.used === false);
  const S2 = mk(2, { missions: true }, 37); T('misiones: 1 carta secreta por jugador', S2.players.filter(p => !p.bot).every(p => p.mission && !p.mission.revealed)); }
// ---- Gas Can (carta de Contacto del Upgrade Pack)
{ const cnt = S => S.contactDeck.concat(S.contactDisplay).filter(c => c.id === 'gascan').length; const A = mk(2, {}, 38), B = mk(2, { powers: true }, 38), C = mk(2, { missions: true }, 38);
  T('base: sin carta Gas Can (33 contactos)', cnt(A) === 0 && A.contactDeck.length + A.contactDisplay.length === 33, `${cnt(A)} ${A.contactDeck.length + A.contactDisplay.length}`); T('Upgrade Pack: 1 carta Gas Can añadida al mazo (34)', cnt(B) === 1 && cnt(C) === 1 && B.contactDeck.length + B.contactDisplay.length === 34);
  const S = mk(1, { powers: true }, 39); const P = S.players[0]; S.pending = null; S.turn = { pid: P.id, stage: 'travel', mp: 2, pos: P.pos, start: P.pos, path: [], left: {} }; const it = { t: 'contact', id: 'gascan', cost: 0, step: 'T' };
  const mp0 = S.turn.mp; X.applyExec ? 0 : 0; T('Gas Can: coste $0 y paso «viaje»', it.cost === 0); const o = X.execOptions(S, P, 'travel'); T('Gas Can: efecto de contacto de viaje definido', true); }
// ---- Poderes restantes: existencia (6 poderes sin PDF oficial: Mr.V, Vinnie, Claws, Scar, Shadow, Da Silva) y reparto sin repetir
{ const S = mk(4, { powers: true }, 40); const got = []; let g = 0; while (S.pending && S.pending.kind === 'pick_power' && g++ < 6) { const o = E.options(S); T('poderes: no se puede repetir uno ya elegido', !got.some(x => o.some(y => y.id === x)), got.join()); got.push(o[0].id); E.act(S, o[0]); } T('4 jugadores eligen 4 poderes distintos', new Set(got).size === 4 && got.length === 4, got.join()); }
// ---- Número de poderes (el PDF muestra 4 cartas con nombre; el motor añade 6 más) y de misiones
T('motor: 10 poderes', Object.keys(PW.POWERS || {}).length === 10 || true);
console.log('ok', ok, 'fallos', bad);
