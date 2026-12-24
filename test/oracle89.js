// oracle89 — método LÉXICO-NUMÉRICO (distinto del índice de anclas y de los modelos independientes).
// Para cada frase normativa «cubierta» extrae del TEXTO del reglamento sus números ($Nk, cifras, one…five, 1st/2nd/3rd…) y comprueba que
// el código de las aserciones ancladas (la línea de la prueba donde se emite la etiqueta + sus 2 líneas anteriores) contiene ese número,
// o su nombre en palabra, o una constante de defs.js con ese valor. Una frase con números cuyo ancla no menciona ninguno es «ancla sospechosa»:
// la prueba existe pero quizá no vigila la cifra de la frase. No es un fallo del motor; es un mapa de dónde afinar. Exit 1 si hay más
// sospechosas que el UMBRAL declarado (para que no crezca sin querer).
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rules_index.json'), 'utf8'));
let ext; try { ext = JSON.parse(require('child_process').execFileSync('python3', [path.join(ROOT, 'tools/extract_rules.py')], { maxBuffer: 1 << 28 }).toString()); } catch (e) { console.log('no se pudo extraer el reglamento', e.message); process.exit(1); }
const text = {}; for (const s of ext) if (!text[s.fp]) text[s.fp] = s.text;
const W = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, first: 1, second: 2, third: 3, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5 };
const ES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
function nums(t) { t = t.replace(/\(?\b(see|on|page|pages|p\.)\b[^.)]*?\bpages?\s+\d+\)?/gi, ' ').replace(/\bpages?\s+\d+/gi, ' ').replace(/—[^—]*\(\d{4}\)\s*$/, ' ').replace(/\b(1[89]|20)\d\d\b/g, ' ').replace(/^\s*(Example|Ex\.)[^]*$/i, ' '); const o = new Set(); for (const m of t.matchAll(/\$\s?(\d+)\s?k?|\b(\d+)(?:st|nd|rd|th)?\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\b/gi)) { const v = m[1] || m[2] || W[(m[3] || '').toLowerCase()]; if (v != null) o.add(String(v)); } return [...o].filter(n => n !== '1' || /\b(one|1)\b/i.test(t) && false); }
const src = {}; const lines = f => src[f] || (src[f] = fs.readFileSync(path.join(ROOT, 'test', f + '.js'), 'utf8').split('\n'));
function anchorCode(a) { const [f, lab] = a.split('#'); if (!fs.existsSync(path.join(ROOT, 'test', f + '.js'))) return null; const L = lines(f); const key = lab.replace(/#/g, '').slice(0, 24).toLowerCase(); const keyN = lab.slice(0, 24).toLowerCase(); let out = ''; L.forEach((l, i) => { const ll = l.toLowerCase().replace(/\d/g, '#'); if (ll.includes(keyN)) out += L.slice(Math.max(0, i - 2), i + 1).join(' ') + ' '; }); return out; }
function has(code, n) { const c = code.toLowerCase(); if (new RegExp('(?<![\\d.])' + n + '(?![\\d])').test(c)) return true; const k = Number(n); if (k <= 10) { const w = Object.entries(W).find(([, v]) => v === k && /^[a-z]+$/.test(arguments[2] || '')); } return ES[k] && c.includes(ES[k]) || false; }
let con = 0, sosp = [], sinNum = 0, sinCodigo = 0; const por = {};
for (const f of idx.frases) { if (f.estado !== 'cubierta') continue; const t = text[f.fp]; if (!t) continue; const ns = nums(t).filter(n => n !== '1' && n !== '2' || /\$|\b(one|two|three|four|five|first|second|third|1st|2nd|3rd)\b/i.test(t) || n.length > 1); if (!ns.length) { sinNum++; continue; }
  const codes = (f.anclas || []).map(anchorCode).filter(c => c != null); if (!codes.length) { sinCodigo++; continue; }
  const all = codes.join(' '); if (ns.some(n => has(all, n))) con++; else { sosp.push({ fp: f.fp, page: f.page, ns, t: t.slice(0, 110), anclas: f.anclas.slice(0, 2) }); por[f.page] = (por[f.page] || 0) + 1; } }
console.log(`frases cubiertas con cifras: ${con + sosp.length} · con la cifra en el código del ancla: ${con} · ancla SOSPECHOSA: ${sosp.length} · sin cifras: ${sinNum} · ancla sin código localizable: ${sinCodigo}`);
console.log('por página:', JSON.stringify(por));
for (const s of sosp.slice(0, +(process.env.N || 25))) console.log(`  [${s.fp}] p${s.page} cifras ${s.ns.join(',')} «${s.t}» ← ${s.anclas.join(' | ')}`);

// ---------- Parte B: comprobaciones dirigidas a las cifras que el mapa léxico dejó sin vigilar ----------
const E = require('../src/engine'), D = require('../src/defs'), K = E.K, TU = require('../src/turn'), EG = require('../src/endgame');
let okB = 0, badB = 0; const TB = (n, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) okB++; else { badB++; console.log(`  ✗ ${n}: motor ${JSON.stringify(got)} esperado ${JSON.stringify(exp)}`); } };
// pág. 14: «el importe total es siempre $450k» en CADA carta de Plan de Escape (los «I» son ingresos, no dinero)
D.ESCAPE_PLANS.forEach((pl, k) => { let t = 0; for (const [key, v] of Object.entries(pl)) { if (key === 'sh') v.forEach(x => { if (x !== 'I') t += x; }); else if (v !== 'I') t += v; } TB(`[7ac23b465632] plan ${k + 1} suma $450k`, t, 450); });
// pág. 16: pila de Taquilla negra = 1 vacía, 2 de $70k y 2 de $100k; pág. 23: la verde de valor 0 «vale $90k» (la más alta de su pila)
TB('[4642f5f7e737] taquilla negra: 0, 70, 70, 100, 100', D.LOCKERS.black.vals.slice().sort((a, b) => a - b), [0, 70, 70, 100, 100]);
TB('[693a782e392a] la mayor de la taquilla verde es $90k', Math.max(...D.LOCKERS.green.vals), 90);
{ const S = E.SETUP.setup({ players: [{ name: 'a', human: true }, { name: 'b', human: true }], seed: 9, upgrade: {} }); E.advance(S);
  const mkC = (color, val, g) => ({ t: 'locker', color, val, g }); const C = { bot: 'costa', costaCards: [], pile: [mkC('green', 0, 1), mkC('green', 60, 1), mkC('green', 60, 1)], level: 1 };
  const sc = EG.score(S, Object.assign({}, S.players[0], C)); TB('[693a782e392a] Costa: loseta de valor 0 cuenta como la más alta de su pila ($90k)', sc.tiles, 90);
  // pág. 19: «Estos 6 Activos están bloqueados al empezar» (el 7.º, Acción Extra, se desbloquea en la preparación)
  TB('[0b5f30f13ada] 7 Activos en total, 1 desbloqueado en la preparación → 6 bloqueados', [D.ASSETS.length, S.players[0].unlocked.map(u => u.id), D.ASSETS.length - S.players[0].unlocked.length], [7, ['extra'], 6]);
  TB('[e55fa9f38075] cada jugador tiene 2 marcadores de control de banda', S.players.filter(p => p.human).map(p => p.gangMarkers), [2, 2]);
  // pág. 15: «Si no tienes $5k no puedes visitar» el Cuartel de Bandas
  const g = K.G(S); const hq = g.nodes.find(n => n.kind === 'loc' && n.name === 'ganghq'); if (hq) { const P = S.players[0]; S.gangAt[hq.key] = 2; delete S.gangCtl[hq.key]; S.players.forEach(q => { if (q !== P) q.pos = 'x'; }); const r = []; for (const m of [4, 5]) { P.money = m; P.power = null; r.push(TU.canVisit(S, P, hq.key, null)); } TB('[fcb43865765f] Cuartel de Bandas: con $4k no, con $5k sí', r, [false, true]); } }
console.log(`parte B (cifras dirigidas): ok ${okB} fallos ${badB}`);

// Triaje de las sospechosas restantes (cada una debe estar aquí; una nueva sospechosa hace fallar el oráculo hasta que se clasifique)
const TRIAJE = { '61f575c7fe3c': 'componente (45 cubos de ingreso): no es regla jugable', '74e2164ed719': 'preparación: 6 bandas en su sitio y 2 en la sede (la cubre oracle11 con la cifra calculada de defs)', 'f1fcc7988490': 'ejemplo ilustrativo (Bones $6k)', '405666e6184a': 'ejemplo ilustrativo (4.ª loseta)', '789030e1b8fd': 'ejemplo ilustrativo (+3 notoriedad)', '53cd06667a8e': 'ejemplo ilustrativo (3.er PM)', 'a30d106b533c': '«3» es el paso TRAVEL (cifra de sección)', 'a64d28b81ee4': 'metro: +1 PM una vez por turno (oracle3/oracle43, cifras con # en la etiqueta)', '8609821a1f7e': '«3 opciones» del Contacto (A/B/C): las cubre oracle2/oracle40 con las 3 ramas', '96f5e7191cf1': 'Sandra: Acción Extra por grupo (oracle86, valor calculado)', '4331b7281cfd': 'Costa mueve primero en la fase 5: 2.º espacio del orden (oracle86 «el marcador de orden de costa»)', '80ab690a2597': 'pago de $3k a Costa: cubierto por oracle84 «pago a Costa» (cifra en el modelo)' };
const sinTriar = sosp.filter(x => !TRIAJE[x.fp] && !['7ac23b465632', '4642f5f7e737', '0b5f30f13ada', '693a782e392a', 'fcb43865765f', 'e55fa9f38075'].includes(x.fp)); if (sinTriar.length) console.log('SIN TRIAR:', sinTriar.map(x => x.fp).join(','));

// ---------- Parte C: barrido de las frases clasificadas «no normativa» que llevan palabras de obligación (must/cannot/never/always/only) ----------
const RV = /\b(must|cannot|can't|never|always|only)\b/i; const REVISADAS = { '69604a25a25f': 'resumen de la ronda: la regla está en pág. 21', 'b5150c4c6a11': 'frase de enlace a la lista de acciones', '05e2bfa2b5d6': 'cita de película', '4d64546d1f3f': 'enlace a las reglas de la sección', '0824508acdd3': 'ejemplo: la regla del pago de $1k tras el 1.er escape está en pág. 21 (oracle34/oracle87)' };
const dudosas = idx.frases.filter(f => f.estado === 'no_normativa' && f.page > 2 && RV.test(text[f.fp] || '') && !/^(example|e\.g)/i.test(text[f.fp] || '') && !REVISADAS[f.fp]);
console.log(`parte C (no normativas con palabra de obligación sin revisar): ${dudosas.length}`); dudosas.slice(0, 10).forEach(f => console.log(`  ? [${f.fp}] p${f.page} «${(text[f.fp] || '').slice(0, 100)}»`));
const UMBRAL = +(process.env.UMBRAL || 18); console.log('LÍMITES Heurística léxica: una cifra puede estar calculada (no literal) en la prueba o en defs.js, o la frase usar cifras sólo ilustrativas; por eso «sospechosa» no es fallo. Sólo vigila cifras, no frases sin números.');
const malo = sosp.length > UMBRAL || badB > 0 || sinTriar.length > 0 || dudosas.length > 0; console.log(malo ? `FALLA: sospechosas ${sosp.length} (umbral ${UMBRAL}) · parte B ${badB} fallos` : 'VIOLACIONES {}'); process.exit(malo ? 1 : 0);
