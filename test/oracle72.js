// Oráculo independiente nº72 (auditoría nº52): COLOCACIÓN DE LOSETAS (p. 7): «adjacent to at least 2 existing City tiles, and rotated so that at least one Land type … is connected to the same Land type on another tile».
// Modelo propio de la ADYACENCIA (≥2 vecinas ya colocadas, contando TODAS las celdas incluida la 0, con la geometría hexagonal 4-3-4-3-4 propia) y de la completitud: el conjunto de colocaciones legales del motor
// (phases.placements nivel 0) debe ser EXACTAMENTE {pila × celda vacía con ≥2 vecinas × giro con coincidencia de Terreno (PH.landMatch, ya verificado por oracle25)}.
// Además: ninguna colocación del motor viola la adyacencia, y si existe alguna legal el motor no relaja.
const E = require('../src/engine'); const PH = require('../src/phases'); const C = require('../src/city');
const n = Number(process.argv[2] || 8), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0, nChecks = 0, relax = 0; const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 20) console.log('FALLO', nm, JSON.stringify(got).slice(0, 200), JSON.stringify(exp).slice(0, 200)); } };
const COLN = [4, 3, 4, 3, 4]; const cells = []; COLN.forEach((k, c) => { for (let r = 0; r < k; r++) cells.push({ c, y2: 2 * r + (c % 2) }); });
const at = (c, y2) => cells.findIndex(x => x.c === c && x.y2 === y2);
const NB = (i) => [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([dc, dy]) => at(cells[i].c + dc, cells[i].y2 + dy)).filter(j => j >= 0);
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function check(S) {
  const got = PH.placements(S, 0); nChecks++;
  const exp = []; for (const l of 'ABCD') { const d = S.display[l]; if (!d) continue;
    for (let c = 0; c < 18; c++) { if (S.city[c]) continue; const adj = NB(c).filter(y => S.city[y]).length; if (adj < 2) continue;
      for (let rot = 0; rot < 6; rot++) if (PH.landMatch(S, c, d.tile, rot)) exp.push(`${l}:${c}:${rot}`); } }
  const g = got.map(x => `${x.stack}:${x.cell}:${x.rot}`).sort(); exp.sort();
  T('colocaciones legales = modelo propio (adyacencia ≥2 + coincidencia)', g.join(','), exp.join(','));
  for (const x of got) T('colocación con ≥2 vecinas', NB(x.cell).filter(y => S.city[y]).length >= 2, true);
  const fb = S.pending && S.pending.kind ? E.options(S).filter(o => o.a === 'place') : []; if (fb.length && !exp.length) relax++; }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: true })), seed: seed0 * 100 + g, upgrade: { powers: false, missions: false } }); E.advance(S); let guard = 0;
  while (!S.over && guard++ < 9000) { if (!S.pending) { E.advance(S); continue; } if (S.pending.kind && E.options(S).some(o => o.a === 'place')) check(S);
    const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); } }
// sintético: ciudades parciales aleatorias (incluyen la celda 0 y los bordes) con las losetas visibles de la partida
{ const rnd = lcg(777 + seed0); const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed: 5, upgrade: { powers: false, missions: false } }); E.advance(S);
  const names = Object.keys(require('../data/tiles.json')); let with0 = 0;
  for (let it = 0; it < 150; it++) { S.city = {}; const k = 3 + Math.floor(rnd() * 10); const used = new Set(); S.city[0] = { tile: names[Math.floor(rnd() * names.length)], rot: Math.floor(rnd() * 6) }; used.add(S.city[0].tile);
    for (let j = 0; j < k; j++) { const c = Math.floor(rnd() * 18); if (S.city[c]) continue; const t = names[Math.floor(rnd() * names.length)]; if (used.has(t)) continue; used.add(t); S.city[c] = { tile: t, rot: Math.floor(rnd() * 6) }; }
    for (const l of 'ABCD') if (S.display[l] && used.has(S.display[l].tile)) S.display[l] = Object.assign({}, S.display[l], { tile: names.find(t => !used.has(t)) || S.display[l].tile });
    with0++; check(S); } console.log('ciudades sintéticas con la celda 0:', with0); }
console.log('comprobaciones de colocación', nChecks, 'con relajación', relax); console.log('ok', ok, 'fallos', bad);
