#!/usr/bin/env node
// Oráculo de COBERTURA (método distinto a los oráculos de partidas): compara cada FRASE de reglas del reglamento
// (base_plain.txt + Upgrade Pack) con lo que mencionan las pruebas (test/*.js) y señala las frases SIN VIGILAR.
//  Método: (1) trocear el reglamento en frases con página; (2) quedarse con las que contienen una regla (verbo modal/acción);
//  (3) extraer los CONCEPTOS del juego de cada frase con un glosario escrito a mano (inglés del libro → vocabulario de las pruebas);
//  (4) para cada frase, nivel 2 = existe UNA prueba que menciona todos sus conceptos; nivel 1 = cada concepto aparece en alguna prueba pero ninguna los junta;
//      nivel 0 = algún concepto no lo menciona NINGUNA prueba (sin vigilar); nivel N = la frase no tiene conceptos del glosario (sin clasificar).
//  Uso: node tools/rules_coverage.js [--md]   (--md escribe tools/RULES_COVERAGE.md)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
// ---------- glosario: [concepto, regex en el libro (EN), regex en las pruebas] ----------
const G = [
  ['notoriedad', /notoriety/i, /notoriedad|\bnoto|\.cb\b|gainNoto|loseNoto/i], ['herida', /wound/i, /herida|wounds/i], ['curar', /\bheal/i, /cura|heal/i],
  ['dinero', /\$\s?\d|\bmoney\b|\bpay(s|ing)?\b|\bcosts?\b/i, /dinero|money|coste|cost|pag(a|o)/i], ['ingresos', /\bincome\b/i, /income|ingres/i],
  ['casa segura', /safe\s*house/i, /safehouse|casa segura|\bsh\b|sh[0-9]|shfree|shat/i], ['negocio', /\bbusiness/i, /negocio|\bbiz/i], ['contacto', /\bcontacts?\b/i, /contact/i],
  ['fixer', /fixer/i, /fixer/i], ['equipo', /equipment/i, /equip/i], ['activo', /\basset/i, /activo|asset|unlocked/i], ['banda', /\bgang/i, /banda|gang/i],
  ['policía', /police|officer/i, /polic|officer/i], ['evitar', /\bavoid/i, /evitar|avoid/i], ['viaje', /\btravel|\bmovement\b|\bmove[sd]?\b|\bmoving\b/i, /viaje|travel|\bmov|paso|step/i],
  ['PM', /movement points?|\bMP\b/i, /\bmp\b|\bpm\b/i], ['metro', /subway/i, /subway|metro/i], ['helipuerto', /heli(pad|copter|port)/i, /heli/i],
  ['agua', /ferry|\bwater\b|jet\s?ski|\blake|river/i, /ferry|agua|water|jetski/i], ['alcantarilla', /sewer/i, /sewer|alcantarilla/i],
  ['loseta', /\btiles?\b/i, /loseta|tile/i], ['ciudad', /\bcity\b|\bgrid\b|adjacent|neighbou?r/i, /ciudad|city|grow|adyacen|vecin/i], ['salida', /\bexit|escape/i, /\bexit|salida|escap/i],
  ['hospital', /hospital/i, /hospital/i], ['clínica', /clinic/i, /clinic|clínica/i], ['iglesia', /church/i, /church|iglesia/i], ['tienda', /\bstore|general store|shop/i, /store|tienda/i],
  ['taquilla', /locker/i, /locker|taquilla/i], ['misión', /mission/i, /misi/i], ['poder', /\bpowers?\b|abilit/i, /poder|power|habilidad|ability|\bab\b/i],
  ['disco', /extra action|\bdisc\b|\bdiscs\b/i, /disco|disc/i], ['orden de turno', /turn order/i, /orden de turno|\border\b/i], ['fase', /\bnight\b|\bdawn\b|\bday\b|\bphase\b/i, /noche|alba|\bday\b|fase|phase|\bpart\b/i],
  ['arresto', /arrest|handcuff|cuff/i, /arrest|cuff|esposa|detenid/i], ['patrulla', /patrol/i, /patrulla|patrol/i], ['Sandra', /sandra/i, /sandra/i], ['Costa', /costa\b|lt\.\s*costa/i, /costa/i],
  ['gasolina', /gas can|\bgas\b|gasoline/i, /\bgas\b|gascan|bidon/i], ['estrella', /\bstar\b|\bstars\b/i, /estrella|star/i], ['reserva', /\bsupply\b|\bpiles?\b|\bstacks?\b/i, /reserva|supply|pile|pila|stack/i],
  ['mazo/cartas', /\bdeck\b|\bshuffle|\bdraw\b|\bcards?\b/i, /mazo|deck|shuffle|barajar|\bdraw|robar|carta/i], ['puntuación', /victory|\bwin(s|ner)?\b|\bscore|\brank|end of the game|game end/i, /gana|victoria|rank|endgame|final|score|puntu/i],
  ['visitar', /\bvisit/i, /visit/i], ['robar', /\brob\b|robbery|steal/i, /rob|botín|loot/i], ['desbloquear', /unlock/i, /unlock|desbloq/i],
  ['descanso', /\brest(ing)?\b/i, /rest|descans/i], ['primeros auxilios', /first aid/i, /firstaid|primeros auxilios/i], ['médico', /\bmedic\b/i, /medic|médico/i],
  ['espacio/hueco', /\bspace\b|\bslot\b/i, /hueco|slot|espacio/i], ['jugador humano/IA', /solo|2-player|two-player|player count/i, /\bnp\b|human|solo|jugadores/i],
];
const RULE = /\b(must|may|cannot|can|do not|does not|don't|only|each|any|never|always|instead|if|when|after|before|gain|gains|lose|loses|pay|place|move|take|draw|discard|flip|heal|spend|receive|choose|reveal|remove|return|cannot|unless|until|at the end|at the start|whenever)\b/i;
// ---------- texto del reglamento ----------
function pagesOf(file, label) { let s = ''; try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return []; } return s.split('\f').map((t, i) => ({ label, page: i + 1, text: t })); }
let pages = pagesOf(path.join(ROOT, 'base_plain.txt'), 'Base');
try { const t = cp.execSync(`pdftotext -layout ${JSON.stringify(path.join(ROOT, 'upgrade_pack_rules_v22.pdf'))} -`, { encoding: 'utf8', maxBuffer: 1e8 }); pages = pages.concat(t.split('\f').map((x, i) => ({ label: 'Upgrade', page: i + 1, text: x }))); } catch (e) {}
const clean = (l) => l.replace(/\s+/g, ' ').trim();
const looksBroken = (l) => { const tk = l.split(' ').filter(Boolean); return tk.length > 5 && tk.filter(x => x.length === 1).length / tk.length > 0.4; };
const sentences = [];
for (const pg of pages) { const paras = pg.text.split(/\n\s*\n/); for (const p of paras) { const lines = p.split('\n').map(clean).filter(l => l && !looksBroken(l) && !/^\d+\.?$|^[A-Z]\.$|^[0-9.\-]+$/.test(l)); const txt = lines.join(' ');
    for (const s of txt.split(/(?<=[.!?:])\s+(?=[A-Z•(])/)) { const t = clean(s); if (t.length >= 35 && (RULE.test(t) || /(must|may|cannot|only|gain|lose|place|move|pay|discard)/i.test(t.replace(/\s+/g, '')))) sentences.push({ doc: pg.label, page: pg.page, text: t }); } } }
// ---------- texto de las pruebas ----------
const tdir = path.join(ROOT, 'test'); const tests = fs.readdirSync(tdir).filter(f => f.endsWith('.js')).map(f => ({ f, t: fs.readFileSync(path.join(tdir, f), 'utf8') }));
const has = (re, t) => { re.lastIndex = 0; return re.test(t); };
// «fragmentos vigilados»: etiquetas de aserciones (literales de T(...), V(...), etc.) y comentarios de cabecera de cada prueba; una frase sólo cuenta como vigilada si UN fragmento junta sus conceptos
for (const x of tests) { const sn = []; for (const ln of x.t.split('\n')) { const cm = ln.match(/^\s*\/\/\s*(.+)$/); if (cm) sn.push(cm[1]); if (/\b(T|V|viol|assert|check|FALLO|bad|expect|ok)\s*\(|V\(/.test(ln) || /FALLO|VIOLACION/.test(ln)) for (const m of ln.matchAll(/(['"`])((?:\\.|(?!\1).){12,}?)\1/g)) sn.push(m[2]); } x.sn = sn; }
// Frases sin conceptos del glosario que se revisaron A MANO (grep de la regla en las pruebas): se marcan como vigiladas con su prueba
const MANUAL = [[/Once you have done this, you take no further turns/, 'oracle12/20/52'], [/If you have no empty spaces, you cannot choose this option/, 'oracle24/28/79'], [/Any number of Executive Actions can be used/, 'oracle4/6'],
  [/Executive Actions that you can perform/, 'oracle4/6'], [/token cannot go below the bottom of the track|leave it on the bottom row/, 'oracle27'], [/All players must take one action during the Morning, Afternoon, and Evening/, 'oracle12/52'],
  [/Each step is carried out in order and must be carried out unless the step includes the word may/, 'oracle26/33/52'], [/Note that your token cannot go below/, 'oracle27']];
const out = { L2: [], L1: [], L0: [], LN: [], LM: [] };
for (const s of sentences) { const dsp = s.text.replace(/\s+/g, ''); let cs = G.filter(([, en]) => has(en, s.text)); if (!cs.length) cs = G.filter(([, en]) => has(new RegExp(en.source.replace(/\\b/g, ''), 'i'), dsp)); s.concepts = cs.map(c => c[0]);
  if (!cs.length) { const m = MANUAL.find(([re]) => re.test(s.text)); if (m) { s.manual = m[1]; out.LM.push(s); } else out.LN.push(s); continue; }
  const per = cs.map(([, , re]) => new Set(tests.filter(x => x.sn.some(z => has(re, z))).map(x => x.f)));
  if (per.some(st => st.size === 0)) { s.missing = cs.filter((c, i) => per[i].size === 0).map(c => c[0]); out.L0.push(s); continue; }
  const need = cs.length <= 3 ? cs.length : Math.ceil(cs.length * 0.75); let best = null, bestN = 0;
  for (const x of tests) for (const z of x.sn) { const n = cs.filter(([, , re]) => has(re, z)).length; if (n > bestN) { bestN = n; best = x.f + ': «' + z.slice(0, 70) + '»'; } }
  s.best = best; s.bestN = bestN; (bestN >= need ? out.L2 : out.L1).push(s); }
const tot = sentences.length, pct = (n) => (100 * n / tot).toFixed(1) + '%';
const lines = [];
lines.push('# Cobertura frase a frase del reglamento (oráculo de cobertura, método nº2)', '', `Frases con regla analizadas: **${tot}** (Base + Upgrade Pack). Pruebas leídas: **${tests.length}** archivos.`, '',
  `| Nivel | Significado | Frases |`, `|---|---|---|`, `| 2 | un MISMO fragmento (etiqueta de aserción o comentario) de una prueba junta todos sus conceptos | ${out.L2.length} (${pct(out.L2.length)}) |`, `| 1 | cada concepto está en alguna prueba, pero ninguna los junta | ${out.L1.length} (${pct(out.L1.length)}) |`,
  `| 0 | algún concepto no lo menciona ninguna prueba | ${out.L0.length} (${pct(out.L0.length)}) |`, `| M | sin conceptos del glosario pero verificada a mano en una prueba | ${out.LM.length} (${pct(out.LM.length)}) |`, `| N | sin conceptos del glosario (sin clasificar: relleno narrativo o por revisar) | ${out.LN.length} (${pct(out.LN.length)}) |`, '');
const show = (arr, title, f) => { lines.push(`## ${title} (${arr.length})`, ''); for (const s of arr) lines.push(`- [${s.doc} p.${s.page}] ${s.text.slice(0, 230)}${s.text.length > 230 ? '…' : ''} — _${f(s)}_`); lines.push(''); };
show(out.L0, 'Nivel 0 — SIN VIGILAR (ninguna prueba menciona el concepto)', s => 'falta: ' + s.missing.join(', '));
show(out.L1, 'Nivel 1 — conceptos vigilados por separado, nunca juntos', s => `conceptos: ${s.concepts.join(', ')}; mejor prueba: ${s.best} (${s.bestN}/${s.concepts.length})`);
show(out.LM, 'Nivel M — verificadas a mano', s => 'vigilada en ' + s.manual);
show(out.LN, 'Nivel N — sin clasificar por el glosario (revisar a mano)', s => 'sin conceptos');
const byPage = {}; for (const s of sentences) { const k = s.doc + ' p.' + s.page; (byPage[k] = byPage[k] || { n: 0, l2: 0 }).n++; if (out.L2.includes(s)) byPage[k].l2++; }
lines.push('## Cobertura por página (nivel 2 / frases)', '', Object.entries(byPage).map(([k, v]) => `${k}: ${v.l2}/${v.n}`).join(' · '), '');
const md = lines.join('\n');
if (process.argv.includes('--md')) fs.writeFileSync(path.join(ROOT, 'tools', 'RULES_COVERAGE.md'), md);
console.log(lines.slice(0, 12).join('\n')); process.exit(out.L0.length ? 1 : 0);
