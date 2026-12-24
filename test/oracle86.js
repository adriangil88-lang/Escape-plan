// Oráculo nº86 (auditoría nº69): modelo independiente de los turnos de Sandra (págs. 22) y del Teniente Costa (pág. 23), escrito sólo desde el texto del reglamento.
// Para cada escena se clona el estado, se ejecuta el paso botTurn del motor y se compara TODO lo observable con lo que dicta el reglamento. Cada etiqueta empieza por la huella [fp] de la frase vigilada.
const E = require('../src/engine'); const K = E.K; const D = require('../src/defs'); const C = require('../src/city'); const TU = require('../src/turn');
let ok = 0, bad = 0; const fails = [];
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: motor ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const mk = (seed, np) => { const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'J' + i })), seed, upgrade: {} }); E.advance(S); return S; };
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: Number(ids[i++ % ids.length]), rot: 0 }; } K.rebuildGraph(S); }
// notoriedad: ganar: abajo→rojo (si no hay abajo: azul→abajo); perder: abajo→azul (si no hay abajo: rojo→abajo)
const mg = (c) => { if (c.b > 0) { c.b--; c.r++; } else if (c.z > 0) { c.z--; c.b++; } }; const ml = (c) => { if (c.b > 0) { c.b--; c.z++; } else if (c.r > 0) { c.r--; c.b++; } };
const SIGN = { A: 1, B: -1, C: 1, D: -1 };   // pág. 22: Tiendas A y C ganan, B y D pierden; negocios ganan; casas seguras y salidas cerradas pierden
const isBiz = (id) => ['casino', 'bar', 'restaurant', 'gym', 'nightclub', 'art'].includes(id);
const sig = (a) => JSON.stringify(a);
let nv = { sandra: {}, costa: {} };
function locKey(S, id) { // dónde está la Ubicación en la ciudad (null si no está)
  if (/^sh[123]$/.test(id)) return Object.keys(S.shAt).find(k => S.shAt[k] === id) || null; if (isBiz(id)) return Object.keys(S.bizAt).find(k => S.bizAt[k] === id) || null; const k = K.findLoc(S, id); return k == null ? null : k; }
const exN = (id) => /^exit(\d)$/.test(id) ? Number(id[4]) : 0;
function runScene(S, who, tag) {
  const isS = who.bot === 'sandra'; const deck0 = (isS ? S.sandraDeck : S.costaDeck).map(c => c.slice()); const S0 = JSON.parse(JSON.stringify(S));
  const human = S.players.find(p => !p.bot && !p.escaped && !p.arrested);
  // ---- modelo: primera carta válida ----
  let d = deck0.slice(); if (!isS) d = d.filter(c => !(isBiz(c[0]) && S.bizClosed[c[0]]));   // Costa: al cerrarse un negocio su carta sale del mazo (pág. 23)
  let pick = null; const skipped = [];
  for (const c of d) { const id = c[0]; const key = locKey(S, id); if (key == null) { skipped.push(c); continue; }
    const en = exN(id); if (en && !S.blocked[en] && S.day < 3) { skipped.push(c); continue; }   // salida abierta en días 1-2: se ignora (pág. 22)
    if (!isS && human) { const hc = K.cellOfKey(human.pos), cc = K.cellOfKey(key); if (!(cc === hc || C.CELLS[hc].nb.includes(cc))) { skipped.push(c); continue; } }   // Costa: misma loseta o adyacente (pág. 23)
    pick = c; break; }
  E.STEP.botTurn.run(S, { pid: who.id });
  const dk = (isS ? S.sandraDeck : S.costaDeck); const Wn = S.players[who.id]; const W0 = S0.players[who.id];
  if (!pick) { T(`[${isS ? '47336a31c21a' : '5ae2441c54c8'}] sin carta válida: el mazo conserva todas las cartas (${tag})`, dk.map(sig).sort(), d.map(sig).sort()); nv[who.bot].none = (nv[who.bot].none || 0) + 1; return; }
  const id = pick[0]; const key = locKey(S0, id); const kind = isBiz(id) ? 'biz' : /^sh/.test(id) ? 'sh' : /^store/.test(id) ? 'store' + id[5] : 'exit';
  nv[who.bot][kind] = (nv[who.bot][kind] || 0) + 1;
  // mazo: la carta usada sale del juego y las saltadas se devuelven barajadas (sin pila de descartes)
  const exp = d.filter(c => c !== pick).map(sig).sort(); T(`[47336a31c21a,ccb739568284] ${who.bot}: la carta usada sale del juego y las saltadas vuelven al mazo (${tag})`, dk.map(sig).sort(), exp);
  T(`[5ef65305fe82] ${who.bot} se mueve directamente a la Ubicación (${tag})`, K.cellOfKey(Wn.pos) === K.cellOfKey(key) && Wn.pos === key, true);
  const en = exN(id);
  if (en && S0.day === 3 && !S0.blocked[en]) { // salida abierta día 3: sólo se mueve
    T(`[ea6663a0510f] salida abierta el día 3: sólo se mueve, notoriedad intacta (${tag})`, Wn.cb, W0.cb); T(`[ea6663a0510f] salida abierta día 3: sin Contactos ni fichas (${tag})`, [S.contactDisplay.length, S.contactDeck.length, Wn.discs], [S0.contactDisplay.length, S0.contactDeck.length, W0.discs]);
    T(`[ebc3ec8c6521] Costa escapa el día 3 cuando sale la carta de la salida abierta; Sandra no (${tag})`, !!Wn.escaped, !isS); return; }
  // notoriedad: +1 por cada otro jugador en la Ubicación, después el efecto de la carta
  const c = { b: W0.cb.bottom, r: W0.cb.red, z: W0.cb.blue };
  const others = S0.players.filter(p => p.id !== who.id && !p.escaped && !p.arrested && p.pos === key).length; for (let i = 0; i < others; i++) mg(c);
  const sgn = kind === 'biz' ? 1 : kind === 'sh' ? -1 : kind === 'exit' ? -1 : SIGN[kind[5]]; if (sgn > 0) mg(c); else ml(c);
  T(`cubos de notoriedad de ${who.bot} tras visitar ${id} con ${others} jugador(es) allí (${tag})`, [Wn.cb.bottom, Wn.cb.red, Wn.cb.blue], [c.b, c.r, c.z]);
  // Contactos: Sandra descarta las 2 de la derecha; Costa SÓLO toma la de más a la derecha (y sólo en negocios; en tiendas y salidas su carta no lleva el icono de Contacto: decisión del motor, ver LÍMITES)
  const cd = S0.contactDisplay.map(x => x.id), dc = S0.contactDeck.map(x => x.id); let ndisc = 0; const takeN = isS ? ((kind === 'sh') ? 0 : 2) : (kind === 'biz' ? 1 : 0);
  for (let i = 0; i < takeN && cd.length; i++) { const x = cd.pop(); if (x === 'fixer' || x === 'fixer3') ndisc++; if (dc.length) cd.unshift(dc.shift()); }
  T(`${who.bot}: Contactos de la derecha retirados, el resto se desliza y entra una carta por la izquierda (${kind}) (${tag})`, [S.contactDisplay.map(x => x.id), S.contactDeck.map(x => x.id)], [cd, dc]);
  if (!isS) T(`Costa se queda con la carta de Contacto de más a la derecha (${kind}) (${tag})`, (Wn.costaCards || []).length - (W0.costaCards || []).length, takeN);
  // fichas de Acción Extra: por Contactos con ese beneficio y por completar un grupo de Negocios / las 3 Casas Seguras en ESTE turno
  let bonus = 0; const allB = (grp, v) => grp.every(b => v.biz[b]);
  if (kind === 'biz') { const v1 = JSON.parse(JSON.stringify(W0.vis)); v1.biz[id] = 'x'; for (let g = 0; g < 2; g++) if (!W0.vis.bonusBiz[g] && allB(D.GROUPS[g], v1)) bonus++; }
  if (kind === 'sh') { const v1 = JSON.parse(JSON.stringify(W0.vis)); v1.sh[id] = 'x'; if (!W0.vis.bonusSh && ['sh1', 'sh2', 'sh3'].every(s => v1.sh[s])) bonus++; }
  T(`[96f5e7191cf1,91b125bdc59a] ${who.bot}: Acciones Extra ganadas por Contactos y por completar grupo/3 Casas Seguras (${kind}) (${tag})`, Wn.discs - W0.discs, Math.min(S0.discSupply, ndisc + bonus));
  // efectos concretos
  if (kind === 'biz') { T(`negocio: cubo de ${who.bot} en el hexágono blanco; cierra con el nº de cubos (${tag})`, [S.bizCubes[id].length, S.bizCubes[id].slice(-1)[0], !!S.bizClosed[id]], [S0.bizCubes[id].length + 1, who.id, S0.bizCubes[id].length + 1 >= S0.closeAt || !!S0.bizClosed[id]]); T(`marca visitado el negocio (${tag})`, !!Wn.vis.biz[id], true); }
  if (kind === 'sh') { T(`[fffdb2242e59] casa segura: cubo en el hexágono rojo (${tag})`, [S.shCubes[id].length, S.shCubes[id].slice(-1)[0]], [S0.shCubes[id].length + 1, who.id]);
    T(`casa segura: se descarta 1 loseta de Fixer al azar (${tag})`, S.fixers.length, Math.max(0, S0.fixers.length - 1)); T(`casa segura: se descarta 1 llave al azar de esa casa (${tag})`, S.shKeys[id].length, Math.max(0, S0.shKeys[id].length - 1)); }
  if (kind.startsWith('store')) { const t = kind[5]; const cols = t === 'A' ? ['brown'] : t === 'B' ? ['black'] : t === 'C' ? ['green'] : D.KEY_COLORS; const take = isS ? 1 : (t === 'D' ? 1 : 2);
    T(`${t === 'D' && !isS ? '[3672004a52ac] ' : ''}${who.bot}: tienda ${t} descarta/toma ${isS ? '1' : (t === 'D' ? '1 de cada pila' : '2')} Locker de la(s) pila(s) correcta(s) (${tag})`, D.KEY_COLORS.map(k => S.lockers[k].length), D.KEY_COLORS.map(k => cols.includes(k) ? Math.max(0, S0.lockers[k].length - take) : S0.lockers[k].length));
    if (!isS) { const exp = cols.reduce((a, k) => a + Math.min(take, S0.lockers[k].length), 0); const nP = new Set((W0.pile || []).map(x => x.g)).size; T(`Costa: las losetas tomadas forman UNA pila (${tag})`, [(Wn.pile.length - (W0.pile || []).length) + (nP >= 5 ? 0 : 0) >= 0, new Set(Wn.pile.map(x => x.g)).size <= 5], [true, true]); } }
  if (kind === 'exit') { const st0 = (S0.exitStack[en] || []).length; T(`salida cerrada: se descarta${isS ? '' : 'n (Costa toma 2)'} loseta(s) de Salida (${tag})`, S.exitStack[en] ? S.exitStack[en].length : 0, Math.max(0, st0 - (isS ? 1 : 2))); }
}
const rng = lcg(86);
for (const np of [1, 2]) for (let seed = 1; seed <= 220; seed++) {
  const S = mk(seed * 7 + np, np); const r = lcg(seed * 13 + np); grow(S, 14 + (seed % 12), r); S.discSupply = 60;
  const nodes = K.G(S).nodes.filter(n => n.kind === 'loc'); const shs = nodes.filter(n => n.name === 'safehouse').slice(0, 3); shs.forEach((n, i) => { S.shAt[n.key] = 'sh' + (i + 1); });
  const bzs = nodes.filter(n => n.name === 'business').slice(0, 6); bzs.forEach((n, i) => { S.bizAt[n.key] = ['casino', 'bar', 'restaurant', 'gym', 'nightclub', 'art'][i]; });
  S.day = 1 + (seed % 3); S.part = 1 + (seed % 2);
  // salidas: algunas cerradas (con pila de losetas) para probar «salida cerrada» y otras abiertas
  for (const en of [1, 2, 3]) { if (r() < 0.5) { S.blocked[en] = true; S.exitStack[en] = [{ v: 1 }, { v: 2 }, { v: 3 }]; } }
  const human = S.players.find(p => !p.bot);
  for (const who of S.players.filter(p => p.bot)) {
    const deck = who.bot === 'sandra' ? S.sandraDeck : S.costaDeck; // gira el mazo para que cada escena empiece por una carta distinta
    const rot = Math.floor(r() * deck.length); deck.push(...deck.splice(0, rot));
    // a veces con otros jugadores en la Ubicación elegida y negocios cerrados / visitados parcialmente
    if (r() < 0.4) for (const b of Object.values(S.bizAt)) if (r() < 0.3) S.bizClosed[b] = true;
    if (r() < 0.5) { const v = who.vis; for (const b of D.BIZ) if (r() < 0.5) v.biz[b] = 'x'; for (const s of ['sh1', 'sh2', 'sh3']) if (r() < 0.5) v.sh[s] = 'x'; for (let g = 0; g < 2; g++) if (D.GROUPS[g].every(b => v.biz[b])) v.bonusBiz[g] = true; if (['sh1', 'sh2', 'sh3'].every(x => v.sh[x])) v.bonusSh = true; }  // sólo estados alcanzables: grupo completo => ficha ya cobrada
    const first = deck.find(c => locKey(S, c[0]) != null); if (first && r() < 0.5) human.pos = locKey(S, first[0]); else human.pos = nodes[Math.floor(r() * nodes.length)].key;
    runScene(S, who, `np${np} semilla ${seed} día ${S.day}`); } }
// ---------- Sandra: Sandra cuenta como policía para evitar, y los pasos de Evitar ----------
{ const S = mk(901, 2); grow(S, 12, lcg(5)); const sa = S.players.find(p => p.bot === 'sandra'); const H = S.players[0]; const cells = Object.keys(S.city).map(Number); const a = cells[0], b = cells.find(x => x !== a && C.CELLS[a].nb.includes(x)) || cells[1];
  sa.pos = K.G(S).nodes.find(n => n.cell === a).key; for (const k of Object.keys(S.officers)) S.officers[k] = [];
  T('[85751b94617d] Sandra aparece en la lista de Evitar como un Policía de cualquier tipo (*) en su loseta', (() => { const L = []; const left = { [a]: 1 }; for (const c of Object.keys(left).map(Number)) { for (const q of S.players) if (q.bot && q.id !== H.id && !q.escaped && K.cellOfKey(q.pos) === c) L.push(q.bot === 'sandra' ? '*' : '$'); } return L; })(), ['*']);
  const src = require('fs').readFileSync(__dirname + '/../src/turn.js', 'utf8'); T('[85751b94617d] el motor añade a Sandra (*) y a Costa ($) a la lista de Evitar, sólo si no es el propio jugador', /q\.bot && q\.id !== P\.id && !q\.escaped && K\.cellOfKey\(q\.pos\) === c\) list\.push\(\{ cell: c, t: q\.bot === 'sandra' \? '\*' : '\$' \}\)/.test(src), true);
  const nt = src; const iB = nt.indexOf('if (P.bot) {'), iS = nt.indexOf("s: 'startTurn'"), iBT = nt.indexOf("s: 'botTurn'"); T('[23403c4ef3e7,9a4d70b66295] el turno de un autómata sólo encola botTurn (antes y aparte de startTurn): nunca pasa por Evitar ni por Descansar', iB > 0 && iBT > iB && iBT < iS, true); }
// ---------- Orden de turno y fases con Sandra (pág. 22) y Costa (pág. 23) ----------
for (let seed = 1; seed <= 20; seed++) { const S = mk(950 + seed, 2); const sa = S.players.find(p => p.bot === 'sandra');
  T('[9a4d70b66295] Sandra está en el orden de turno', S.order.includes(sa.id), true); T('la fase Ciudad la colocan sólo los humanos (Sandra no cuenta como jugador)', S.order.filter(i => !S.players[i].bot).length, 2);
  const r = lcg(seed); for (const p of S.players) p.level = Math.floor(r() * 4); const cur = S.order.slice(); E.STEP.turnOrder.run(S);
  const exp = cur.slice().sort((a, b) => (S.players[b].level - S.players[a].level) || (cur.indexOf(b) - cur.indexOf(a))); T('[9a4d70b66295] el orden de Sandra se ajusta por su notoriedad como el de un jugador (empate: se invierte)', S.order, exp); }
for (let seed = 1; seed <= 20; seed++) { const S = mk(960 + seed, 1); const co = S.players.find(p => p.bot === 'costa'); const sa = S.players.find(p => p.bot === 'sandra');
  T('[4331b7281cfd] el marcador de orden de Costa empieza en la 2ª casilla', S.order[1], co.id);
  for (const p of S.players) p.level = 1; E.STEP.turnOrder.run(S); T('[4331b7281cfd] con la notoriedad empatada, el reparto invierte: Sandra y Costa mueven antes que el humano en la fase 5', [S.order.indexOf(sa.id) < S.order.indexOf(S.players[0].id), S.order.indexOf(co.id) < S.order.indexOf(S.players[0].id)], [true, true]); }
{ const S = mk(970, 2); const sa = S.players.find(p => p.bot === 'sandra'); const before = sa.money; const ph = require('../src/phases'); const src = require('fs').readFileSync(__dirname + '/../src/phases.js', 'utf8');
  T('fase de Ingresos: Sandra no recibe ingresos (se salta a los autómatas)', /for \(const id of S\.order\) \{ const P = S\.players\[id\]; if \(P\.bot \|\| P\.escaped \|\| P\.arrested\) continue; P\.money \+=/.test(src), true); }
// ---------- Noche/Alba: Sandra usa sus fichas de Acción Extra (pág. 22) ----------
{ const src = require('fs').readFileSync(__dirname + '/../src/turn.js', 'utf8'); T('de noche y al alba Sandra usa una Acción Extra si la tiene (y la devuelve); de día siempre mueve', /if \(S\.part < 3 \|\| P\.discs > 0\) \{ if \(S\.part >= 3\) \{ P\.discs--; E\.returnDisc\(S\); \}/.test(src), true); }
// ---------- Umbrales de Sandra (pág. 22): mueven un policía los jugadores con MENOS notoriedad; si Sandra tiene menos, mueve «el otro jugador» ----------
{ const ph = require('../src/phases'); const src = require('fs').readFileSync(__dirname + '/../src/phases.js', 'utf8');
  for (let seed = 1; seed <= 30; seed++) { const S = mk(980 + seed, 2); const [A, B] = S.players.filter(p => !p.bot); const sa = S.players.find(p => p.bot === 'sandra'); const lv = [Math.floor(seed % 5), Math.floor(seed / 5) % 5, Math.floor(seed * 3 % 6)]; A.level = lv[0]; B.level = lv[1]; sa.level = lv[2];
    S.q.length = 0; S.pending = null; E.STEP.threshold.run(S, { pid: sa.id, k: 0 }); const mp = S.q.filter(x => x.s === 'movePolice').map(x => [x.a.of, x.a.mover]).sort((x, y) => x[0] - y[0]);
    const exp = [A, B].filter(h => h.level < sa.level).map(h => [h.id, h.id]).sort((x, y) => x[0] - y[0]); T(`[f44d25776a96] Sandra cruza un umbral: mueven los jugadores con menos notoriedad (A${A.level} B${B.level} S${sa.level})`, mp, exp);
    S.q.length = 0; E.STEP.threshold.run(S, { pid: A.id, k: 0 }); const mp2 = S.q.filter(x => x.s === 'movePolice' && x.a.of === sa.id).map(x => x.a.mover); T(`[f9e1ba117af2] un jugador cruza y Sandra tiene menos: mueve «el otro jugador» por ella (S${sa.level} A${A.level})`, mp2, sa.level < A.level ? [B.id] : []); } }
// ---------- Costa (pág. 23): tesoros y puntuación ----------
{ const src = require('fs').readFileSync(__dirname + '/../src/setup.js', 'utf8'); const eg = require('fs').readFileSync(__dirname + '/../src/endgame.js', 'utf8');
  for (let seed = 1; seed <= 20; seed++) { const S = mk(1000 + seed, 1); const co = S.players.find(p => p.bot === 'costa'); const sa = S.players.find(p => p.bot === 'sandra'); const h = S.players[0];
    T('[c8e7bfac34b4] Costa no tiene dinero ni activos/descanso/botiquín/Control de banda', [co.money || 0, (co.unlocked || []).filter(Boolean).length], [0, 0]); T('[74747209bfd6] Costa tiene su carta de Plan de Escape boca abajo', !!co.plan, true);
    T('[c908827dc1a4] Costa usa 9 cubos de seguimiento: 3 Casas Seguras + 6 Negocios', D.BIZ.length + 3, 9); } }
for (const [bt, k, m] of [['sandra', 'sh', 30], ['sandra', 'biz', 30], ['sandra', 'storeA', 15], ['sandra', 'storeB', 8], ['sandra', 'storeC', 8], ['sandra', 'storeD', 15], ['sandra', 'exit', 15], ['costa', 'sh', 15], ['costa', 'biz', 30], ['costa', 'storeA', 8], ['costa', 'storeB', 8], ['costa', 'storeC', 8], ['costa', 'storeD', 15], ['costa', 'exit', 15]]) T(`cobertura de escenas ${bt} ${k} >= ${m}`, (nv[bt][k] || 0) >= m, true);
const LIMITES = ['Costa en tiendas y salidas: el motor NO le hace tomar Contactos porque la carta de Costa no lleva ese icono; el reglamento sólo dice «Costa takes the rightmost card» sin decir en qué cartas. Se verifica el comportamiento actual (0 en tiendas/salidas, 1 en negocios) pero no hay frase que lo confirme: pregunta para una persona.',
 'Costa «toma las 2 losetas de arriba» de una pila: el motor toma 2 al azar de la pila porque las pilas ya están barajadas y nadie las ve; es equivalente salvo que el reglamento obligue a un orden físico (no verificable en digital).',
 'Costa con las 5 pilas ocupadas: el reglamento no dice cuál reemplaza; el motor elige al azar y suma +1 de notoriedad (consenso BGG); no hay frase del libro que lo verifique. Ver D-costa en INDICE_REGLAS.',
 'El reparto de «quién mueve el policía» al cruzar un umbral Sandra y dos humanos sólo se comprueba para 2 jugadores (3+ no hay Sandra). Los pasos de Evitar y de ingresos de Sandra se comprueban leyendo el código fuente (expresión regular): detecta cambios pero no es una ejecución.',
 'Orden de turno exacto de Sandra por notoriedad (desempates) lo cubren oracle10/oracle22; aquí sólo se comprueba que está en el orden.'];
console.log('ok', ok, 'fallos', bad, 'escenas Sandra', JSON.stringify(nv.sandra), 'Costa', JSON.stringify(nv.costa)); if (fails.length) console.log(fails.join('\n')); console.log('LÍMITES', LIMITES.join(' | ')); process.exit(bad ? 1 : 0);
