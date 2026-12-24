#!/usr/bin/env node
// Construye data/rules_index.json: índice frase a frase del reglamento (huella + 8 primeras palabras; sin texto completo).
//  estado: cubierta (con anclas test#etiqueta) | no_normativa | hueco.  Las clasificaciones a mano van en data/rules_index_manual.json y mandan sobre la heurística.
//  Uso: node tools/build_indice.js
const fs = require('fs'), path = require('path'); const L = require('./rules_lib'); const { G } = require('./glosario');
const MANUAL_F = path.join(L.ROOT, 'data/rules_index_manual.json'); const manual = fs.existsSync(MANUAL_F) ? JSON.parse(fs.readFileSync(MANUAL_F, 'utf8')) : {};
const CRED = /(designer|illustrat|editing|project manager|playtest|rulebook &|graphic design|official rules video|©|all rights reserved|eagle-gryphon|kickstarter|special thanks|translation|proofread|^www\.|\.com\b)/i;
const RULE = /\b(must|may|cannot|can|can't|do not|does not|don't|only|each|any|never|always|instead|if|when|after|before|gain|gains|lose|loses|pay|pays|place|places|move|moves|take|takes|draw|discard|flip|heal|spend|receive|choose|reveal|remove|return|unless|until|whenever|then|are|is|have|has|will|all)\b/i;
function normativa(s) { const t = s.text; if (s.doc === 'Base' && s.page <= 2) return 'portada y créditos'; if (CRED.test(t)) return 'créditos'; if (/^(example|for example|e\.g\.)/i.test(t)) return 'ejemplo'; if (t.split(' ').length < 5) return 'título o rótulo'; if (t === t.toUpperCase()) return 'título'; if (/^\d+\.?$/.test(t)) return 'numeración'; if (!RULE.test(t)) return 'descriptiva sin verbo de regla'; return null; }
(async () => {
  const ext = L.extract(); const tests = L.listTests();
  const run = await L.runAll(tests, t => t === 'oracle31' ? ['130', '1', '40'] : ['6', '1']);
  const labels = {}; for (const t of tests) { const dyn = run[t].labels, st = L.staticLabels(t); labels[t] = [...new Set(dyn.length ? dyn : st)]; }
  const conceptsOfLabel = {}; for (const t of tests) for (const lb of labels[t]) conceptsOfLabel[t + '#' + lb] = new Set(G.filter(g => g[2].test(lb)).map(g => g[0]));
  const testConcepts = {}; for (const t of tests) { const hdr = fs.readFileSync(path.join(L.ROOT, 'test', t + '.js'), 'utf8').split('\n').filter(l => /^\s*\/\//.test(l)).slice(0, 40).join(' ').toLowerCase(); testConcepts[t] = new Set(G.filter(g => g[2].test(hdr) || labels[t].some(lb => g[2].test(lb))).map(g => g[0])); }
  const df = {}; for (const k in conceptsOfLabel) for (const c of conceptsOfLabel[k]) df[c] = (df[c] || 0) + 1;
  const seen = new Map(), cited = {}; const frases = [];
  for (const s of ext) { if (seen.has(s.fp)) { seen.get(s.fp).n++; continue; } const e = { fp: s.fp, doc: s.doc, page: s.page, head: s.head, estado: '', motivo: '', conceptos: [], anclas: [], manual: false, n: 1 }; seen.set(s.fp, e); frases.push(e);
    const m = manual[s.fp]; const nn = normativa(s);
    if (m) { Object.assign(e, { estado: m.estado, motivo: m.motivo || '', anclas: m.anclas || [], manual: true }); continue; }
    if (nn) { e.estado = 'no_normativa'; e.motivo = nn; continue; }
    e.conceptos = G.filter(g => g[1].test(s.text) || g[1].test(s.text.replace(/\s/g, ''))).map(g => g[0]);
    s.__e = e; }
  // anclado heurístico con reparto de carga
  for (const s of ext) { const e = s.__e; if (!e || e.estado) continue; const C = e.conceptos; if (!C.length) { e.estado = 'hueco'; e.motivo = 'sin concepto del glosario: revisar a mano'; continue; }
    const w = (c) => Math.log(Object.keys(conceptsOfLabel).length / (1 + (df[c] || 0))); const tot = C.reduce((x, c) => x + w(c), 0); const top = C.slice().sort((x, y) => w(y) - w(x))[0]; const cand = [];
    for (const k in conceptsOfLabel) { const cs = conceptsOfLabel[k]; if (!cs.has(top)) continue; const cov = C.reduce((x, c) => x + (cs.has(c) ? w(c) : 0), 0) / tot; if (cov >= 0.55) cand.push([k, cov]); }
    if (!cand.length) { // 2.ª pasada: ancla de PRUEBA ENTERA (unión de los conceptos de todas sus etiquetas): más débil, se marca aparte
      for (const t of tests) { const cs = testConcepts[t]; if (!cs.has(top)) continue; const cov = C.reduce((x, c) => x + (cs.has(c) ? w(c) : 0), 0) / tot; if (cov >= 0.7) cand.push([t, cov]); }
      cand.sort((a, b) => b[1] - a[1] || (cited[a[0]] || 0) - (cited[b[0]] || 0)); if (cand.length) { e.anclas = cand.slice(0, 2).map(c => c[0]); for (const a of e.anclas) cited[a] = (cited[a] || 0) + 1; e.estado = 'cubierta'; continue; } }
    if (!cand.length) { e.estado = 'hueco'; e.motivo = 'ninguna aserción junta sus conceptos (' + C.join(', ') + ')'; continue; }
    cand.sort((a, b) => b[1] - a[1] || (cited[a[0]] || 0) - (cited[b[0]] || 0) || (a[0] < b[0] ? -1 : 1));
    e.anclas = cand.slice(0, 3).map(c => c[0]); for (const a of e.anclas) cited[a] = (cited[a] || 0) + 1; e.estado = 'cubierta'; }
  const idx = { version: 1, generado: new Date().toISOString().slice(0, 10), pdfs: { 'base_rules_2022.pdf': L.sha(fs.readFileSync(path.join(L.ROOT, 'base_rules_2022.pdf')).toString('latin1')), 'upgrade_pack_rules_v22.pdf': L.sha(fs.readFileSync(path.join(L.ROOT, 'upgrade_pack_rules_v22.pdf')).toString('latin1')) }, frases };
  fs.writeFileSync(path.join(L.ROOT, 'data/rules_index.json'), JSON.stringify(idx)); 
  const c = { cubierta: 0, no_normativa: 0, hueco: 0 }; for (const f of frases) c[f.estado]++; console.log('frases únicas', frases.length, c, 'fallan pruebas:', tests.filter(t => !run[t].pass));
  fs.writeFileSync('/tmp/huecos.txt', ext.filter(s => s.__e && s.__e.estado === 'hueco').map(s => `${s.fp} B${s.page} [${s.__e.conceptos}] ${s.text.slice(0, 150)}`).join('\n'));
})();
