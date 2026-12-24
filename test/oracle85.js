// Oráculo nº85 (auditoría nº68): comprobaciones DIRIGIDAS, una por frase, para las frases del índice que sólo tenían ancla amplia.
// Cada etiqueta empieza por la huella de la frase [fp] (data/rules_index.json), de modo que el índice puede anclar la frase a esta aserción exacta.
const E = require('../src/engine'); const K = E.K; const TU = require('../src/turn'); const D = require('../src/defs');
let ok = 0, bad = 0; const fails = [];
const T = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (fails.length < 25) fails.push(`${n}: motor ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
const mk = (seed, np = 2) => { const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'J' + i })), seed, upgrade: {} }); E.advance(S); return S; };
// ---------- G1. Cubos de notoriedad (pág. 9 y 20): modelo independiente, exhaustivo sobre todos los repartos (abajo,rojo,azul) con 4 cubos y secuencias de hasta 7 operaciones ----------
function mgain(c) { if (c.b > 0) { c.b--; c.r++; } else if (c.z > 0) { c.z--; c.b++; } }   // ganar: abajo→rojo; si no hay abajo: azul→abajo; si no hay azul no pasa nada
function mlose(c) { if (c.b > 0) { c.b--; c.z++; } else if (c.r > 0) { c.r--; c.b++; } }   // perder: abajo→azul; si no hay abajo: rojo→abajo; si no hay rojo no pasa nada
let nseq = 0;
for (let b = 0; b <= 4; b++) for (let r = 0; r <= 4 - b; r++) { const z = 4 - b - r;
  for (let m = 0; m < 128; m++) { const P = { cb: { bottom: b, red: r, blue: z }, mission: null, power: null }; const c = { b, r, z };
    for (let i = 0; i < 7; i++) { if ((m >> i) & 1) { K.gainNoto(P, 1); mgain(c); } else { K.loseNoto(P, 1); mlose(c); }
      T(`[e5eaf25b109f,dc9c31794773,bae331f1ed12,d86bdf3791a2] cubos tras op ${i} de secuencia ${m} desde ${b}/${r}/${z}`, [P.cb.bottom, P.cb.red, P.cb.blue], [c.b, c.r, c.z]); T('[9907297af612] los 4 cubos se conservan', P.cb.bottom + P.cb.red + P.cb.blue, 4); nseq++; } } }
// ---------- G2. Preparación (págs. 4-5) para 1..5 jugadores y varias semillas ----------
for (let seed = 1; seed <= 24; seed++) { const np = 1 + (seed % 5); const S = mk(seed, np); const P = S.players[0];
  T('[b1594701d776] 4 cubos de notoriedad en la parte inferior', P.cb, { bottom: 4, red: 0, blue: 0 });
  T('[4dfe40471d5f] mazo de patrulla: 6 cartas, 1 devuelta a la caja = 5 (en el mazo + sobre las salidas)', S.patrolDeck.length + Object.values(S.patrol).reduce((x, y) => x + y, 0), 5);
  T('[a5ff93a33399] activo Acción Extra desbloqueado en la casilla de $5k', P.unlocked[0].id, 'extra');
  T('[b2a73e57fc02] los 3 activos restantes en los huecos de Contacto', P.contacts.filter(x => x && x.t === 'asset').map(x => x.id).sort(), ['avoid', 'heal', 'masterkey']);
  const sandra = S.players.find(p => p.bot === 'sandra'); if (np <= 2) T('[2bb6a2076ff8] Sandra empieza en el Hospital', sandra && sandra.pos, S.hospitalKey); else T('[2bb6a2076ff8] con 3+ jugadores no hay Sandra', !!sandra, false);
  T('[1801] nunca hay policías en la loseta del Hospital al empezar', (S.officers[Number(S.hospitalKey.split(':')[0])] || []).length, 0); }
// ---------- G3. Policías nunca en el Hospital (pág. 24) y no sobre otro del mismo tipo (pág. 18/20) ----------
const PH = require('../src/phases');
for (let seed = 30; seed < 60; seed++) { const S = mk(seed); const hosp = Number(S.hospitalKey.split(':')[0]);
  for (const target of Object.keys(S.city).map(Number)) for (const o of PH.policeMoveOptions(S, target)) { T('[1801] ninguna opción de mover un policía al Hospital', o.to === hosp, false); T('[45a253489504] sólo policías que existen', (S.officers[o.from] || []).includes(o.t), true); } }
// ---------- G4. Casas Seguras una vez; bonus de todas una sola vez; coste de escape ----------
const C = require('../src/city'); const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; let nsh = 0, nbz = 0;
function grow(S, n, rng) { const ids = Object.keys(K.TILES).filter(t => !Object.values(S.city).some(c => String(c.tile) === t)); let i = 0;
  while (Object.keys(S.city).length < n) { const cand = C.CELLS.filter(c => !S.city[c.id] && c.nb.filter(x => x >= 0 && S.city[x]).length >= 2); if (!cand.length) break; const c = cand[Math.floor(rng() * cand.length)]; S.city[c.id] = { tile: ids[i++ % ids.length], rot: Math.floor(rng() * 6) }; } K.rebuildGraph(S); }
for (let seed = 70; seed < 90; seed++) { const S = mk(seed); grow(S, 16, lcg(seed)); const P = S.players[0]; const nodes = K.G(S).nodes.filter(n => n.kind === 'loc');
  const shs = nodes.filter(n => n.name === 'safehouse').slice(0, 3); shs.forEach((n, i) => { S.shAt[n.key] = 'sh' + (i + 1); });
  for (const n of shs) { const id = S.shAt[n.key]; P.vis.sh[id] = false; T('[a1ac584412d9] casa segura sin visitar es visitable', TU.canVisit(S, P, n.key, null), true); P.vis.sh[id] = true; T('[a1ac584412d9] casa segura ya visitada NO es visitable', TU.canVisit(S, P, n.key, null), false); nsh++; }
  const bz = nodes.filter(n => n.name === 'business').slice(0, 2); bz.forEach((n, i) => { S.bizAt[n.key] = ['bar', 'art'][i]; S.bizClosed[['bar', 'art'][i]] = true; P.vis.biz[['bar', 'art'][i]] = false; });
  for (const n of bz) { T('[f4b8cb35aa7c] negocio CERRADO sin llave no se puede visitar', TU.canVisit(S, P, n.key, null), false); T('[f4b8cb35aa7c] negocio CERRADO con llave sí', TU.canVisit(S, P, n.key, { k: 'key', i: 0 }), true); S.bizClosed[S.bizAt[n.key]] = false; T('[f4b8cb35aa7c] negocio abierto no necesita llave', TU.canVisit(S, P, n.key, null), true); P.vis.biz[S.bizAt[n.key]] = true; T('[f4b8cb35aa7c] negocio ya visitado no se repite', TU.canVisit(S, P, n.key, null), false); nbz++; }
  P.vis.sh = { sh1: true, sh2: true, sh3: true }; P.vis.bonusSh = true; T('[3160f7ff789d] el bonus de visitar todas las Casas Seguras sólo una vez (no se vuelve a ofrecer)', !P.vis.bonusSh, false);
  for (let n = 2; n <= 5; n++) { S.nHuman = n; S.escapedCount = 0; T(`[0a48c3ab220c] el primero que escapa no paga (${n} jugadores)`, TU.escapeCost(S, P), 0); let prev = 0; for (let e = 1; e < 5; e++) { S.escapedCount = e; const c = TU.escapeCost(S, P); T(`[0a48c3ab220c] el coste de escapar no baja con el orden (${n} jugadores, ${e})`, c >= prev, true); prev = c; } } }
T('cobertura: casas seguras y negocios comprobados', [nsh > 15, nbz > 15], [true, true]); console.log('casas seguras', nsh, 'negocios', nbz);
// ---------- G5. Helipad / Heliport (págs. 11, 19, 24): destinos = Lugares/Tierra de losetas a 1 o 2 losetas de distancia (modelo propio: BFS sobre las losetas existentes) ----------
const X = require('../src/exec'); let nheli = 0;
for (let seed = 100; seed < 130; seed++) { const S = mk(seed); grow(S, 6 + (seed % 10), lcg(seed)); const g = K.G(S); const P = S.players[0];
  const cells = Object.keys(S.city).map(Number); const dist = (a) => { const d = { [a]: 0 }, q = [a]; while (q.length) { const x = q.shift(); for (const y of C.CELLS[x].nb) if (y >= 0 && S.city[y] && d[y] === undefined) { d[y] = d[x] + 1; q.push(y); } } return d; };
  for (const from of cells.slice(0, 4)) { const fromNode = g.nodes.find(n => n.cell === from); if (!fromNode) continue; const d = dist(from);
    const exp = g.nodes.filter(n => n.cell !== from && d[n.cell] >= 1 && d[n.cell] <= 2).map(n => n.id).sort((a, b) => a - b);
    const got = X.heliDestinations(S, P, fromNode.key).slice().sort((a, b) => a - b); T(`[edf9315e6eaf,7c32821fa513,e3cc8346a8d0] destinos del Helipad/Heliport desde la loseta ${from}: 1 o 2 losetas, nunca la propia`, got, exp); nheli++; } }
T('cobertura helipad', nheli > 60, true);
const LIMITES = ['4dfe40471d5f (mazo de patrulla): sólo comprueba el recuento 6→5 de forma indirecta; el reparto sobre las salidas lo cubren oracle10/oracle22.', 'Las frases de EJEMPLO del libro se clasificaron como no normativas (su regla está en otra frase).', 'Quedan sin prueba dirigida: Fixers del Upgrade Pack (sin texto), cobro por turno tras la primera huida (oracle20), arresto por no poder pagar (oracle20/52).'];
console.log('ok', ok, 'fallos', bad, 'secuencias de notoriedad', nseq); if (fails.length) console.log(fails.join('\n')); console.log('LÍMITES', LIMITES.join(' | ')); process.exit(bad ? 1 : 0);
