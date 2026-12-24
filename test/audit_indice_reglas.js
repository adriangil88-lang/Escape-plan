#!/usr/bin/env node
// ORÁCULO DEL ÍNDICE DE REGLAS (auditoría nº67). Comprueba SIN intervención humana:
//  1. toda frase del reglamento (re-extraída de los PDF por columnas, con huella) tiene estado en data/rules_index.json; una frase nueva o distinta = ERROR;
//  2. el reglamento no ha cambiado (ninguna entrada del índice queda huérfana) — comparación por huella;
//  3. cada prueba citada existe y PASA (se ejecuta con el gancho tools/reg_hook.js) y cada etiqueta citada existe entre las aserciones ejecutadas (o, en pruebas estilo V, entre sus literales);
//  4. el propio índice detecta sus corrupciones (autoprueba con 9 corrupciones);
//  5. mide cuántas frases tienen ancla de aserción propia y cuántas dependen sólo de aserciones amplias o de pruebas enteras;
//  6. verifica que cada duda de interpretación tiene su prueba y que pasa.
//  Uso: node test/audit_indice_reglas.js [--rapido]   (--rapido reutiliza /tmp/rules_run.json si existe)
const fs = require('fs'), path = require('path'); const L = require('../tools/rules_lib');
// ---------------------------------------------------------------- LÍMITES (declarados dentro del oráculo, no sólo en una nota)
const LIMITES = [
  'ANCLAJE HEURÍSTICO: la relación frase↔aserción de las frases no revisadas a mano se decide por vocabulario (glosario concepto EN → etiqueta ES, ponderado por rareza). "cubierta" significa «existe una aserción que habla de los mismos conceptos», NO «la aserción comprueba exactamente esa frase».',
  'REVISIÓN HUMANA: sólo las frases del archivo data/rules_index_manual.json (campo manual:true) tienen la relación revisada; el resto no. Una persona debería revisar al menos las de ancla amplia o de prueba entera.',
  'PRUEBAS ESTILO V: las pruebas que sólo llaman a V(...) al encontrar una violación no registran aserciones superadas; sus anclas se comprueban de forma estática (literal presente en el archivo) y por su resultado global.',
  'EJECUCIÓN CORTA: cada prueba se ejecuta aquí con pocas partidas (6) sólo para verificar que existe, corre y pasa; la batería completa (tools/run_oracles.sh) usa 40+ partidas por semilla.',
  'EXTRACCIÓN: frases troceadas por columnas con PyMuPDF; un cambio de maquetación del PDF cambia huellas aunque el texto sea el mismo (daría falso aviso de «reglamento cambiado», nunca un falso OK).',
  'NO NORMATIVO: la clasificación automática (títulos, créditos, ejemplos, frases sin verbo de regla) puede esconder una regla como no normativa; sólo las manuales están revisadas.',
  'FIXERS DEL UPGRADE PACK: 3 Fixers sin texto en ningún PDF ni en el mod: NO están implementados ni verificados (el usuario debe aportar el texto o una foto).',
  'PARTIDAS REALES: el usuario no ha aportado registros de partidas reales (mesa o TTS): no se ha reproducido ni comparado ninguna. No se inventa.',
  'PRUEBA VISUAL: ver tools/audit_visual.js; no mide dispositivo real, gestos táctiles ni rendimiento 3D en móvil.',
];
// ---------------------------------------------------------------- DUDAS de interpretación resueltas por filosofía de diseño: prueba (debe existir y pasar) + pregunta para una persona
const DUDAS = [
  { id: 'D1', tema: 'Disco de Acción Extra descartado', resuelto: 'vuelve a la reserva general (E.returnDisc). Base textual (pág. 3, 4, 8, 20): los 10 discos son componente limitado; «place all the Extra Action discs next to the board» (la reserva) y «take an Extra Action disc from the supply»; el libro dice «discard» sin destino, mientras que a la caja lo dice siempre expresamente («to the box»). Ninguna frase dice literalmente «vuelve a la reserva»', prueba: 'oracle52', etiqueta: 'noche/alba: el disco gastado vuelve a la reserva', pregunta: '¿Qué página del libro dice dónde va un disco de Acción Extra descartado: a la reserva general o fuera de la partida?' },
  { id: 'D2', tema: 'Colocación de losetas sin ninguna posición legal', resuelto: 'NO está en el reglamento (pág. 7 sólo dice «must»: ≥2 vecinas y 1 terreno que conecte). Medido en 2880 colocaciones de autojuego: sólo 5 veces (0,17 %), siempre con la ÚLTIMA loseta del día 3 y un único hueco. Se relaja primero la coincidencia de terreno y después el 2.º vecino (nunca se salta el turno)', prueba: 'oracle33', etiqueta: 'relajo a ≥# vecina', pregunta: 'Si no existe ninguna colocación que cumpla vecinos + terreno, ¿qué restricción se relaja primero según los autores?' },
  { id: 'D3', tema: 'Médico / Primeros Auxilios / activo «curar» sin heridas rojas', resuelto: 'se ofrecen igualmente y no tienen efecto (regla literal «You may heal 1 Wound»); Clínica/Hospital/Iglesia sí exigen herida', prueba: 'oracle79', etiqueta: 'Primeros Auxilios sin heridas', pregunta: '¿Puede un jugador gastar el Médico o los Primeros Auxilios sin tener heridas rojas (gasta el uso sin efecto)?' },
  { id: 'D4', tema: 'Teniente Costa en una Tienda con 5 pilas de taquilla', resuelto: 'descarta una pila entera al azar cuando no tiene hueco libre (sustituye exactamente una pila)', prueba: 'oracle16', etiqueta: 'costa: sólo reemplaza una pila', pregunta: 'Cuando Costa visita una Tienda sin espacio libre, ¿cuál de sus pilas se sustituye: la más antigua, la de menor valor o una al azar?' },
  { id: 'D5', tema: 'Primer jugador («quien robó un banco más recientemente»)', resuelto: 'se sortea con la semilla de la partida (no es verificable en digital)', prueba: 'oracle12', etiqueta: 'orden de turno', pregunta: '¿Se prefiere un sorteo o que el humano elija quién empieza en la versión digital?' },
  { id: 'D6', tema: 'Teniente Costa y los efectos que evitan «todos los policías de una loseta»', resuelto: 'Pág. 23: «Although Costa is a Police Officer, he is corrupt…» → los efectos de «TODOS los policías de una loseta» (Coche rápido, Fixer/activo «evitar», habilidad de Banda) lo incluyen y no se le paga; los de un tipo concreto (Luchador/Boxeador/Ninja, equipo) no, porque Costa no tiene tipo; Stunt («1 policía de cualquier tipo») sí puede. Si no se evita: $3k o 2 heridas', prueba: 'oracle84', etiqueta: 'conjunto de opciones', pregunta: 'Lectura literal aplicada (Costa es un Police Officer). ¿Confirmas que «Avoid all Police Officers on one tile» lo incluye?' },
  { id: 'D7', tema: 'Escapar sin dinero suficiente (pág. 21)', resuelto: 'Pág. 6 y 21 lo dicen literalmente: «If you do not have enough money to escape the city, you are arrested and out of the game» / «arrested, score no points, and cannot win». Se puede elegir salir sin dinero: tras el paso de Evitar el jugador es arrestado y queda fuera de la partida; no se le cobra nada y no puntúa. La IA nunca lo elige.', prueba: 'oracle87', etiqueta: 'sin dinero suficiente: arrestado', pregunta: 'Resuelta por el texto (pág. 6 y 21); sólo queda confirmar que ofrecer la opción de salir arrestado es lo que quieres.' },
];
// ---------------------------------------------------------------- comprobación PURA (la misma que se autoprueba con corrupciones)
const ESTADOS = ['cubierta', 'no_normativa', 'hueco'];
function check(idx, ext, run, labelsOf) {
  const errs = []; const byFp = new Map(); for (const f of idx.frases) { if (byFp.has(f.fp)) errs.push('E0 huella duplicada en el índice: ' + f.fp); byFp.set(f.fp, f); }
  const extFps = new Set(ext.map(s => s.fp));
  for (const s of ext) if (!byFp.has(s.fp)) errs.push(`E1 frase NUEVA o DISTINTA sin clasificar (p.${s.page} ${s.doc}): «${s.head}…» [${s.fp}]`);
  for (const f of idx.frases) if (!extFps.has(f.fp)) errs.push(`E2 entrada del índice que ya no está en el reglamento (¿cambió el PDF?): ${f.fp} «${f.head}…»`);
  for (const f of idx.frases) {
    if (!ESTADOS.includes(f.estado)) { errs.push(`E3 estado inválido «${f.estado}» en ${f.fp}`); continue; }
    if (f.estado === 'hueco') errs.push(`E3h HUECO: frase normativa sin prueba (p.${f.page}) «${f.head}…» — ${f.motivo || ''}`);
    if (f.estado === 'no_normativa' && !f.motivo) errs.push(`E3n no_normativa sin motivo: ${f.fp}`);
    if (f.estado === 'cubierta' && !(f.anclas && f.anclas.length)) errs.push(`E3c cubierta sin anclas: ${f.fp} «${f.head}…»`);
    for (const a of f.anclas || []) { const [t, lb] = a.split('#'); const r = run[t];
      if (!r) { errs.push(`E4 prueba inexistente «${t}» citada por ${f.fp}`); continue; }
      if (!r.pass) { errs.push(`E4p la prueba «${t}» NO pasa (citada por ${f.fp})`); continue; }
      if (lb !== undefined && !(labelsOf[t] || []).some(x => x.includes(lb))) errs.push(`E5 etiqueta inexistente «${lb.slice(0, 60)}» en ${t} (citada por ${f.fp})`); } }
  return errs;
}
(async () => {
  const t0 = Date.now(); const idx = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'data/rules_index.json'), 'utf8'));
  const ext = L.extract(); const tests = L.listTests(); const CACHE = '/tmp/rules_run.json'; let run;
  if (process.argv.includes('--rapido') && fs.existsSync(CACHE)) run = JSON.parse(fs.readFileSync(CACHE, 'utf8')); else { run = await L.runAll(tests, t => t === 'oracle31' ? ['130', '1', '40'] : ['6', '1']); fs.writeFileSync(CACHE, JSON.stringify(run)); }
  const labelsOf = {}; const dinamicas = []; for (const t of tests) { const dyn = run[t].labels; if (dyn.length) dinamicas.push(t); labelsOf[t] = dyn.length ? dyn : L.staticLabels(t); }
  const errs = check(idx, ext, run, labelsOf);
  // 6. dudas
  for (const d of DUDAS) { const r = run[d.prueba]; if (!r) errs.push(`E6 duda ${d.id}: la prueba «${d.prueba}» no existe`); else if (!r.pass) errs.push(`E6 duda ${d.id}: la prueba «${d.prueba}» no pasa`); else if (d.etiqueta && !(labelsOf[d.prueba] || []).some(x => x.includes(L.normLabel(d.etiqueta.replace(/#/g, '0')).replace(/#/g, '')) || x.includes(d.etiqueta.toLowerCase()))) errs.push(`E6 duda ${d.id}: etiqueta «${d.etiqueta}» no está en ${d.prueba}`); }
  // 4. AUTOPRUEBA del índice: cada corrupción DEBE producir al menos un error
  const clone = (o) => JSON.parse(JSON.stringify(o)); const cor = []; const base = check(idx, ext, run, labelsOf).length;
  const cub = idx.frases.findIndex(f => f.estado === 'cubierta' && f.anclas.some(a => a.includes('#'))), nn = idx.frases.findIndex(f => f.estado === 'no_normativa');
  const C = [
    ['quitar una entrada del índice', (i, e, r) => i.frases.splice(5, 1)],
    ['cambiar una huella del índice', (i) => { i.frases[7].fp = 'deadbeef0000'; }],
    ['estado inválido', (i) => { i.frases[cub].estado = 'quizá'; }],
    ['cubierta sin anclas', (i) => { i.frases[cub].anclas = []; }],
    ['citar una prueba inexistente', (i) => { i.frases[cub].anclas = ['oracle9999#x']; }],
    ['citar una etiqueta inexistente', (i) => { i.frases[cub].anclas = [i.frases[cub].anclas[0].split('#')[0] + '#etiqueta que no existe jamás']; }],
    ['prueba citada que falla', (i, e, r) => { r[i.frases[cub].anclas[0].split('#')[0]] = { ...r[i.frases[cub].anclas[0].split('#')[0]], pass: false }; }],
    ['frase del reglamento modificada (una palabra)', (i, e) => { e[30] = { ...e[30], fp: L.sha(e[30].text + ' extra') }; }],
    ['no_normativa sin motivo', (i) => { i.frases[nn].motivo = ''; }],
    ['frase borrada del reglamento extraído', (i, e) => { e.splice(40, 1); }],
  ];
  const auto = []; for (const [nom, fn] of C) { const i2 = clone(idx), e2 = clone(ext), r2 = clone(run); fn(i2, e2, r2); const n = check(i2, e2, r2, labelsOf).length; auto.push([nom, n > base]); }
  for (const [nom, ok] of auto) if (!ok) errs.push(`E7 AUTOPRUEBA: la corrupción «${nom}» NO fue detectada por el índice`);
  // 5. métricas
  const cited = {}; for (const f of idx.frases) for (const a of f.anclas || []) cited[a] = (cited[a] || 0) + 1;
  const M = { total: idx.frases.length, cubierta: 0, no_normativa: 0, hueco: 0, propia: 0, amplia: 0, pruebaEntera: 0, manual: 0 };
  for (const f of idx.frases) { M[f.estado]++; if (f.manual && f.estado !== 'no_normativa') M.manual++; if (f.estado !== 'cubierta') continue; const as = f.anclas; const asercion = as.filter(a => a.includes('#')); if (!asercion.length) M.pruebaEntera++; else if (asercion.some(a => cited[a] <= 6)) M.propia++; else M.amplia++; }
  const pct = (n, d) => (100 * n / d).toFixed(1) + '%';
  const pruebasUsadas = new Set(idx.frases.flatMap(f => (f.anclas || []).map(a => a.split('#')[0]))); const sinCitar = tests.filter(t => !pruebasUsadas.has(t));
  console.log(`ÍNDICE DE REGLAS: ${M.total} frases únicas (${ext.length} extraídas) · cubierta ${M.cubierta} · no_normativa ${M.no_normativa} · hueco ${M.hueco}`);
  console.log(`  de las cubiertas: ancla de aserción PROPIA (etiqueta citada ≤6 veces) ${M.propia} (${pct(M.propia, M.cubierta)}) · sólo aserciones AMPLIAS ${M.amplia} (${pct(M.amplia, M.cubierta)}) · sólo PRUEBA ENTERA ${M.pruebaEntera} (${pct(M.pruebaEntera, M.cubierta)}) · revisadas a mano ${M.manual}`);
  console.log(`  pruebas ejecutadas ${tests.length} (con aserciones registradas ${dinamicas.length}, estilo V ${tests.length - dinamicas.length}) · fallan ${tests.filter(t => !run[t].pass).length} · pruebas que ninguna frase cita: ${sinCitar.length}${sinCitar.length ? ' (' + sinCitar.slice(0, 12).join(' ') + ')' : ''}`);
  console.log(`  autoprueba del índice: ${auto.filter(a => a[1]).length}/${auto.length} corrupciones detectadas`);
  console.log('LÍMITES declarados:'); LIMITES.forEach((l, i) => console.log(`  L${i + 1}. ${l}`));
  console.log('DUDAS de interpretación (resueltas por filosofía de diseño; prueba + pregunta para una persona):'); DUDAS.forEach(d => console.log(`  ${d.id} ${d.tema}: ${d.resuelto}\n     prueba ${d.prueba}#${d.etiqueta} → PREGUNTA: ${d.pregunta}`));
  console.log(`VIOLACIONES ${JSON.stringify(Object.fromEntries(errs.slice(0, 25).map((e, i) => [i + ':' + e.slice(0, 160), 1])))} (${errs.length} errores) · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (process.argv.includes('--md')) fs.writeFileSync(path.join(L.ROOT, 'tools/INDICE_REGLAS.md'), `# Índice de reglas (auditoría nº67)\n\n${M.total} frases únicas: cubierta ${M.cubierta}, no normativa ${M.no_normativa}, hueco ${M.hueco}. Ancla propia ${M.propia}, amplia ${M.amplia}, prueba entera ${M.pruebaEntera}, revisadas a mano ${M.manual}.\n\n## Límites\n${LIMITES.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\n## Dudas\n${DUDAS.map(d => `- **${d.id} ${d.tema}**: ${d.resuelto}. Prueba \`${d.prueba}\`. Pregunta: ${d.pregunta}`).join('\n')}\n`);
  process.exit(errs.length ? 1 : 0);
})();
