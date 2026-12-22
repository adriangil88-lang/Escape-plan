// Oráculo independiente nº35 (auditoría nº16): 3ª tanda de MUTACIÓN (índices 165-330 de la semilla 9) → lagunas halladas.
// Cubos de Notoriedad (pág. 9), poderes (Bones/Claws/Kitty), Casa Segura única, Ingresos, contactos (paso A/T/B y habilidades K1), banda (helicóptero y compra), colocación de activos con esposas.
const E = require('../src/engine'); const K = E.K; const C = K.C; const X = require('../src/exec'); const PH = require('../src/phases');
let ok = 0, bad = 0; const fails = [];
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; fails.push(`${n}: obtenido ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const HELI = [131, 141, 143, 145, 147]; const NOHELI = '133';
function mk(seed) { const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: false }], seed, upgrade: {} }); E.advance(S); return S; }
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; }
  K.rebuildGraph(S); }
function dist(S, a, b) { if (a === b) return 0; const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (const y of C.CELLS[x].nb) if (y >= 0 && S.city[y] && d[y] === undefined) { d[y] = d[x] + 1; if (y === b) return d[y]; q.push(y); } } return 99; }
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const PW = require('../src/powers'); const D = require('../src/defs'); const TV = require('../src/turn');
function toTravel(seed, np) { const S = E.SETUP.setup({ players: Array.from({ length: np || 3 }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed, upgrade: { powers: true, missions: true } }); E.advance(S); let n = 0; while (S.pending && S.pending.kind !== 'travel' && n++ < 800) E.act(S, E.options(S)[0]); return S; }
// ---- Cubos de Notoriedad: GANAR (parte inferior → casilla roja; si no hay abajo, azul → abajo; si tampoco, nada); PERDER (abajo → azul; si no, rojo → abajo; si no, nada) ----
{
  const mkP = (b, r, u) => ({ cb: { bottom: b, red: r, blue: u }, mission: null });
  for (const [b, r, u, n, eb, er, eu] of [[2, 0, 7, 1, 1, 1, 7], [1, 1, 7, 2, 1, 2, 6], [0, 1, 8, 1, 1, 1, 7], [0, 0, 9, 1, 1, 0, 8], [0, 0, 0, 1, 0, 0, 0], [1, 0, 8, 3, 0, 2, 7], [0, 3, 6, 2, 0, 4, 5]]) { const P = mkP(b, r, u); K.gainNoto(P, n); T(`ganar ${n} desde ${b}/${r}/${u}`, [P.cb.bottom, P.cb.red, P.cb.blue], [eb, er, eu]); }
  for (const [b, r, u, n, eb, er, eu] of [[2, 0, 7, 1, 1, 0, 8], [0, 2, 7, 1, 1, 1, 7], [0, 1, 8, 1, 1, 0, 8], [0, 0, 9, 1, 0, 0, 9], [1, 1, 7, 2, 1, 0, 8], [0, 3, 6, 3, 1, 1, 7]]) { const P = mkP(b, r, u); K.loseNoto(P, n); T(`perder ${n} desde ${b}/${r}/${u}`, [P.cb.bottom, P.cb.red, P.cb.blue], [eb, er, eu]); }
}
for (const seed of [3, 12, 25]) {
  const S = toTravel(seed); const P = S.players[S.pending.player]; const Tn = S.turn; P.power = null; P.mission = null; P.money = 99; Tn.reserve = 0; Tn.noMove = false; P.cb = { bottom: 3, red: 0, blue: 6 };
  const stageOpts = (stage, f) => X.execOptions(S, P, stage).filter(f);
  // ---- Paso de la carta de contacto: A = Evitar, T = Viaje, B = ambos ----
  for (const [step, tv, av] of [['A', 0, 1], ['T', 1, 0], ['B', 1, 1]]) { P.contacts[0] = { id: 'informer', cost: 0, step, t: 'contact', used: false, star: false };
    T(`contacto paso ${step}: viaje`, stageOpts('travel', o => o.a === 'contact' && o.slot === 0).length > 0 ? 1 : 0, tv); T(`contacto paso ${step}: evitar`, stageOpts('avoid', o => o.a === 'contact' && o.slot === 0).length > 0 ? 1 : 0, av); }
  // ---- Habilidades de misión K1: 1 = contacto gratis (sólo si cuesta algo); 2 = conservar la carta pagando $2k de más ----
  P.contacts[0] = { id: 'informer', cost: 3, step: 'T', t: 'contact', used: false, star: false };
  P.mission = { card: 'K1', revealed: true, ab: 1, used: false }; P.money = 0; T('K1.1: sin dinero, sólo gratis', stageOpts('travel', o => o.a === 'contact' && o.slot === 0).map(o => !!o.free), [true]);
  P.money = 99; T('K1.1: con dinero, pagada y gratis', stageOpts('travel', o => o.a === 'contact' && o.slot === 0).map(o => !!o.free).sort(), [false, true]);
  P.contacts[0].cost = 1; T('K1.1: coste 1 también tiene versión gratis', stageOpts('travel', o => o.a === 'contact' && o.slot === 0 && o.free).length > 0, true);
  P.contacts[0].cost = 0; T('K1.1: un contacto de coste 0 no tiene versión gratis', stageOpts('travel', o => o.a === 'contact' && o.slot === 0 && o.free).length, 0);
  P.contacts[0].cost = 3; P.mission = { card: 'K1', revealed: true, ab: 2, used: false };
  for (const [m, exp] of [[4, 0], [5, 1], [6, 1]]) { P.money = m; T(`K1.2 conservar con $${m}k (cuesta 3+2)`, stageOpts('travel', o => o.a === 'contact' && o.slot === 0 && o.keep).length > 0 ? 1 : 0, exp); }
  P.mission = null; P.contacts[0] = null;
  // ---- Banda: «perder 1 notoriedad» siempre; helicóptero sólo con 1 PM, Helipuerto y no inmóvil ----
  { const S2 = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: false }], seed, upgrade: {} }); E.advance(S2); grow(S2, 9, lcg(seed)); const P2 = S2.players[0]; const T2 = S2.turn = S2.turn || {}; const g2 = K.G(S2); X.viab = undefined; P2.cb = { bottom: 3, red: 0, blue: 6 }; P2.money = 99; T2.reserve = 0; T2.av = { list: [] };
    P2.contacts[0] = { id: 'gang', cost: 0, step: 'B', t: 'contact', used: false }; const hc = Object.keys(S2.city).find(c => HELI.includes(Number(S2.city[c].tile))); const nh = g2.nodes.find(n => String(n.cell) === hc);
    const gh = (mp, nm, stage) => { T2.pos = nh.key; T2.start = nh.key; T2.mp = mp; T2.noMove = nm; return X.execOptions(S2, P2, stage).filter(o => o.a === 'contact' && o.slot === 0 && o.ab === 'heli').length > 0; };
    T('banda: heli con 1 PM', gh(1, false, 'travel'), true); T('banda: heli sin PM', gh(0, false, 'travel'), false); T('banda: heli inmóvil', gh(2, true, 'travel'), false); T('banda: heli en EVITAR', gh(2, false, 'avoid'), false);
    T('banda: perder notoriedad siempre', X.execOptions(S2, P2, 'avoid').some(o => o.a === 'contact' && o.ab === 'noto'), true); X.viab = X.viab; }
}
// ---- Claws (DEC): opciones 0..máx; se paga $2k por loseta; sin dinero para ninguna no pregunta ----
{
  const PWD = require('../src/powers');
  for (const [money, base, len, pend, opts] of [[1, 1, 6, false, null], [2, 1, 6, true, 2], [4, 1, 6, true, 3], [99, 1, 6, true, 3], [99, 1, 2, true, 2], [99, 1, 1, false, null]]) {
    const S = toTravel(5); const P = S.players[S.pending.player]; P.power = 'claws'; P.money = money; const id = Object.keys(S.lockers)[0]; S.lockers[id] = Array.from({ length: len }, (_, i) => ({ val: i + 1 })); S.pending = null; try { PWD.drawWithClaws(S, P, 'locker', id, base); } catch (e) { }
    const isC = !!(S.pending && S.pending.kind === 'claws'); T(`claws $${money} pila ${len}: pregunta`, isC, pend); if (isC) T('claws: opciones 0..máx', E.options(S).map(o => o.n), Array.from({ length: opts }, (_, i) => i)); }
  { const S = toTravel(5); const P = S.players[S.pending.player]; P.power = 'claws'; P.money = 10; const id = Object.keys(S.lockers)[0]; S.lockers[id] = [1, 2, 3, 4, 5].map(v => ({ val: v })); S.pending = null; PWD.drawWithClaws(S, P, 'locker', id, 1); E.act(S, { a: 'extra', n: 2 }); T('claws: paga $2k por loseta extra', P.money, 6); }
  // Bones empieza con 1 Bidón si quedan en la tienda
  for (const [store, gas, st2] of [[3, 1, 2], [0, 0, 0]]) { const S = toTravel(2); const P = S.players[0]; P.gas = 0; S.gasStore = store; S.powerPool = ['bones']; S.pending = { kind: 'pick_power', player: P.id }; E.act(S, { a: 'power', id: 'bones' }); T(`Bones con ${store} bidones en la tienda`, [P.gas, S.gasStore], [gas, st2]); }
}
// ---- Casa Segura: si queda una sola libre se asigna sola; si hay varias se elige; Ingresos no pagan a bots/huidos/arrestados ----
{
  const S = toTravel(7); const P = S.players[0]; const key = Object.keys(S.shAt || {})[0] || '9:l0';
  const sf = S.shFree.slice(); for (const [free, pend] of [[[sf[0]], false], [sf.slice(0, 2), true]]) { S.shFree = free.slice(); S.pending = null; S.q.length = 0; E.STEP.pickSh.run(S, { pid: P.id, key }); T(`Casa Segura libres ${free.length}: se elige`, !!(S.pending && S.pending.kind === 'pick_sh'), pend); }
  const S2 = toTravel(7, 4); const hs = S2.players; const base = hs.map(p => p.money); hs[1].escaped = true; hs[2].arrested = true; S2.players.forEach(p => { p.power = null; p.mission = null; }); S2.side = S2.side; const exp = hs.map(p => p.money + (p.bot || p.escaped || p.arrested ? 0 : K.income(p))); S2.day = 2; S2.q.length = 0; S2.pending = null; E.STEP.income.run(S2); T('ingresos: sólo a quien juega', hs.map(p => p.money), exp);
}
// ---- Banda: comprar el control exige $coste exacto y que la banda tenga ≥2 miembros; sin jugadores presentes... ; playersAt ----
{
  const S = toTravel(9, 4); const P = S.players[S.pending.player]; const hq = K.findLoc(S, 'ganghq'); P.power = null; for (const q of S.players) if (q !== P) { q.pos = null; q.escaped = false; q.arrested = false; }
  const cost = PW.gangCost(P); delete S.gangCtl[hq]; const can = (m, n) => { P.money = m; S.gangAt[hq] = n; return TV.canVisit(S, P, hq); };
  T('banda: coste exacto', can(cost, 2), true); T('banda: $1k menos', can(cost - 1, 2), false); T('banda: sólo 1 miembro', can(cost, 1), false); T('banda: 3 miembros', can(cost, 3), true);
  const [A, B, Cc] = S.players.filter(p => p.id !== P.id); A.pos = hq; B.pos = hq; Cc.pos = '1:l0'; A.arrested = false; B.escaped = true; T('playersAt: sólo presentes en juego y de otros', TV.playersAt(S, hq, P.id).map(p => p.id), [A.id]); P.pos = hq; T('playersAt: no se cuenta a sí mismo', TV.playersAt(S, hq, P.id).map(p => p.id).includes(P.id), false); A.arrested = true; T('playersAt: arrestado no cuenta', TV.playersAt(S, hq, P.id).length, 0);
}
// ---- Activos y esposas: se agrupan a la derecha de los espacios libres, sin tocar los bloqueados ----
for (const cuffs of [0, 1, 2]) {
  const P = { cuffs, items: [null, null, null, null, null], contacts: [null, null, null, null, null] }; const lim = 5 - cuffs;
  P.contacts[0] = { t: 'asset', id: 'A1' }; P.contacts[2] = { t: 'contact', id: 'medic' }; if (lim > 3) P.contacts[3] = { t: 'asset', id: 'A2' }; if (cuffs) P.contacts[lim] = { t: 'cuff', id: 'c' }; if (cuffs > 1) P.contacts[lim + 1] = { t: 'cuff', id: 'c' };
  E.compactRow(P, 'contacts'); const row = P.contacts.map(x => x ? x.id : null);
  const assets = lim > 3 ? ['A1', 'A2'] : ['A1']; const exp = []; for (let i = 0; i < lim; i++) exp.push(null); exp[2] = 'medic'; const free = []; for (let i = 0; i < lim; i++) if (i !== 2) free.push(i); assets.forEach((a, k) => { exp[free[free.length - assets.length + k]] = a; });
  for (let i = lim; i < 5; i++) exp.push('c'); T(`compactar con ${cuffs} esposas`, row, exp);
}

// ---- Agua y recorrido: entrar en agua exige Ferry, Jet Ski (un solo cuerpo de agua por turno) o R2.1; no se vuelve a un nodo ya recorrido (salvo Metro) ----
for (const seed of [3, 11, 27, 40, 52]) {
  const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: false }], seed, upgrade: {} }); E.advance(S); grow(S, 14, lcg(seed)); const P = S.players[0]; const g = K.G(S); const Tn = S.turn = S.turn || {}; X.viab = undefined; P.money = 99; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null];
  let tested = false;
  for (const a of g.nodes) { if (tested) break; if (a.kind !== 'land' || a.ltype === 3) continue; const e = g.adj[a.id].find(x => g.nodes[x.to].kind === 'land' && g.nodes[x.to].ltype === 3 && !g.ferryBodies.has(g.body[x.to])); if (!e) continue; tested = true; const w = g.nodes[e.to];
    const setT = (jet, jb, r21) => { Tn.pos = a.key; Tn.start = a.key; Tn.mp = 9; Tn.noMove = false; Tn.steps = 0; Tn.path = [a.key]; Tn.left = {}; Tn.jetski = jet; Tn.jetskiBody = jb; Tn.reserve = 0; P.mission = r21 ? { card: 'R2', revealed: true, ab: 1, used: false } : null; };
    const canStep = () => TV.travelOptions(S, P).some(o => o.a === 'step' && o.to === w.id);
    setT(false, null, false); T('agua sin Ferry ni Jet Ski', canStep(), false); setT(true, null, false); T('agua con Jet Ski sin cuerpo elegido', canStep(), true); setT(true, g.body[w.id], false); T('agua con Jet Ski de su cuerpo', canStep(), true);
    setT(true, g.body[w.id] + 1000, false); T('agua con Jet Ski de OTRO cuerpo', canStep(), false); setT(false, null, true); T('agua con R2.1', canStep(), true);
    setT(true, null, false); X.applyExec; E.act; const dec = E.DEC.travel; S.pending = { kind: 'travel', player: 0 }; E.act(S, { a: 'step', to: w.id }); T('entrar en agua con Jet Ski fija el cuerpo', Tn.jetskiBody, g.body[w.id]);
    { const lm = g.adj[a.id].map(x => g.nodes[x.to]).find(m => m.kind === 'land' && m.ltype !== 3); if (lm) { setT(true, null, false); S.pending = { kind: 'travel', player: 0 }; E.act(S, { a: 'step', to: lm.id }); T('pisar tierra con Jet Ski no fija cuerpo de agua', Tn.jetskiBody == null, true); } }
    // no volver a un nodo ya recorrido
    setT(false, null, false); const nb = g.adj[a.id].map(x => g.nodes[x.to]).find(m => m.kind === 'land' && m.ltype !== 3 && m.key !== a.key); if (nb) { Tn.path = [a.key, nb.key]; T('no se vuelve a un nodo recorrido', TV.travelOptions(S, P).some(o => o.a === 'step' && o.to === nb.id), false); Tn.path = [a.key]; T('el nodo no recorrido sí se ofrece', TV.travelOptions(S, P).some(o => o.a === 'step' && o.to === nb.id), true); }
  }
  X.viab = undefined;
}

// ---- Anuncios de elecciones automáticas (preferencia del usuario: todo lo que el motor decida solo se anuncia antes) ----
for (const [step, a0] of [['exitChoose', { id: 1, pid: 0 }], ['lockerChoose', { color: 'B', pid: 0 }]]) {
  const an = E.STEP[step].announce; T(`${step}: anuncia si todas son idénticas`, typeof an === 'function' && typeof an(null, { ...a0, drawn: [3, 3] }) === 'string' && an(null, { ...a0, drawn: [3, 3] }).length > 20, true);
  T(`${step}: no anuncia si hay que elegir`, typeof an === 'function' ? an(null, { ...a0, drawn: [3, 4] }) : 'x', null); T(`${step}: una sola loseta robada → anuncia`, typeof an === 'function' && !!an(null, { ...a0, drawn: [5] }), true);
}

// ---- Desbloqueo automático: se anuncia antes y es un paso (nunca dentro de una decisión) ----
{
  const S = toTravel(4); const P = S.players[0]; P.items = [null, null, null, null, null]; P.contacts = [null, null, null, null, null]; P.unlocked = [];
  const an = E.STEP.unlockN.announce;
  T('unlockN sin activos: no anuncia', an(S, { pid: 0, n: 1 }), null);
  P.items[4] = { t: 'asset', id: 'moveS' }; T('unlockN con 1 bloqueado: anuncia', typeof an(S, { pid: 0, n: 1 }) === 'string', true);
  P.contacts[4] = { t: 'asset', id: 'heal' }; T('unlockN con 2 bloqueados: pregunta, no anuncia', an(S, { pid: 0, n: 1 }), null);
  S.q.length = 0; E.requestUnlockRef(S, 0, 1); T('requestUnlockRef siempre encola el paso', S.q.map(x => x.s), ['unlockN']); T('…sin desbloquear aún', E.lockedAssets(P).length, 2);
  // cadena N=2 tras elegir: el segundo desbloqueo automático vuelve a ser un paso anunciado
  S.q.length = 0; S.pending = null; PH.requestUnlock(S, 0, 2); E.advance(S); E.act(S, E.options(S).find(o => o.id === 'heal')); T('tras elegir con N=2 queda un paso unlockN pendiente o ya resuelto', E.lockedAssets(P).length <= 1, true);
}

// ---- Costa: pagar $3k para «escapar» de él; con Da Silva todos los costes +$1k (pág. 22 del reglamento + poder) ----
for (const [power, money, paid, wounds] of [[null, 2, 0, 2], [null, 3, 3, 0], [null, 9, 3, 0], ['dasilva', 3, 0, 2], ['dasilva', 4, 4, 0]]) {
  const S = toTravel(6); const P = S.players[S.pending.player]; const Tn = S.turn; P.power = power; P.money = money; P.wounds = { green: 3, red: 0 }; P.cuffs = 0; Tn.pid = P.id; Tn.av = { list: [{ cell: 1, t: '$', id: 1 }] }; S.pending = null; S.q.length = 0; E.STEP.resolveAvoid.run(S, {});
  let g = 0; while (S.pending && g++ < 5) E.act(S, E.options(S)[0]); T(`Costa ${power || 'normal'} $${money}k`, [money - P.money, P.wounds.red + 2 * P.cuffs], [paid, wounds]);
  const an = E.STEP.resolveAvoid.announce; if (an) { Tn.av = { list: [{ cell: 1, t: '$', id: 1 }] }; T(`aviso Costa ${power || 'normal'}`, an(S).includes('$' + (power === 'dasilva' ? 4 : 3) + 'k'), true); }
}
console.log('ok', ok, 'fallos', bad); for (const f of fails.slice(0, 20)) console.log('  ✗', f);
process.exit(bad ? 1 : 0);
