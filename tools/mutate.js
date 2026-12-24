// Auditoría nº14: PRUEBA DE MUTACIÓN MASIVA del motor. Genera averías automáticas (>= por >, +1 por +2, && por ||…) y comprueba que ALGÚN oráculo las detecta.
// Cada mutante superviviente = línea de reglas que ningún oráculo verifica (o mutante equivalente). Uso: node tools/mutate.js <n_mutantes> <semilla> [archivos,...]
const fs = require('fs'), cp = require('child_process'), path = require('path');
const ROOT = path.resolve(__dirname, '..'); const NM = Number(process.argv[2] || 100), SEED = Number(process.argv[3] || 1);
const FILES = (process.argv[4] || 'turn,visit,exec,phases,engine,endgame,core,city,powers,bots,setup,defs').split(',').map(f => 'src/' + f + '.js');
const rng = (() => { let a = SEED >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
const OPS = process.env.OPS2 ? [[/===/g, '!=='], [/\btrue\b/g, 'false'], [/\bfalse\b/g, 'true'], [/Math\.min/g, 'Math.max'], [/Math\.max/g, 'Math.min'], [/ \+ (?=[A-Za-z(])/g, ' - '], [/ - (?=[A-Za-z(])/g, ' + '], [/\+= (?=[A-Za-z(])/g, '-= '], [/\bbreak;/g, ';'], [/\bcontinue;/g, ';'], [/\.some\(/g, '.every('], [/\.every\(/g, '.some(']] : [[/>=/g, '>'], [/<=/g, '<'], [/ > /g, ' >= '], [/ < /g, ' <= '], [/!==/g, '==='], [/&&/g, '||'], [/\|\|/g, '&&'], [/ \+ 1\b/g, ' + 2'], [/ - 1\b/g, ' - 2'], [/\+= 1\b/g, '+= 2'], [/-= 1\b/g, '-= 0'], [/\+\+/g, '+= 2'], [/(===|>=|<=|<|>) (\d+)\b/g, null]];
function maskStrings(l) { return l.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/(?:\\.|[^\/\\\n])+\/[gimsuy]*/g, m => 'S'.repeat(m.length)); }
const pts = [];
for (const f of FILES) { const L = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
  L.forEach((line, i) => { const t = line.trim(); if (!t || t.startsWith('//') || t.startsWith('*') || t.startsWith('const D = ') ) return; const m = maskStrings(line);
    OPS.forEach(([re, rep], k) => { re.lastIndex = 0; let x; while ((x = re.exec(m))) { if (m.slice(0, x.index).includes('//')) break; pts.push({ f, i, k, idx: x.index, len: x[0].length, txt: x[0], num: x[2], cmp: x[1] }); if (x[0].length === 0) re.lastIndex++; } }); }); }
// muestreo aleatorio sin repetir
const pick = []; if (process.env.COUNT) { console.log("PUNTOS", pts.length); process.exit(0); } const used = new Set(); while (pick.length < Math.min(NM, pts.length)) { const j = Math.floor(rng() * pts.length); if (!used.has(j)) { used.add(j); pick.push(pts[j]); } }
function mutate(p) { const L = fs.readFileSync(path.join(ROOT, p.f), 'utf8').split('\n'); const line = L[p.i]; const op = OPS[p.k];
  let rep; if (op[1] === null) rep = `${p.cmp} ${Number(p.num) + 1}`; else rep = op[1];
  L[p.i] = line.slice(0, p.idx) + rep + line.slice(p.idx + p.len); return { src: L.join('\n'), desc: `${p.f}:${p.i + 1} «${line.trim().slice(0, 90)}» ${p.txt}→${rep.trim()}` }; }
const BAT = (process.env.BAT ? process.env.BAT.split(',') : ['rules_unit', 'oracle32', 'oracle33', 'oracle34', 'oracle35', 'oracle36', 'oracle37', 'oracle38', 'oracle39', 'oracle40', 'oracle41', 'oracle42', 'oracle43', 'oracle44', 'oracle45', 'oracle46', 'oracle47', 'oracle48', 'oracle49', 'oracle50', 'oracle51', 'oracle52', 'oracle53', 'oracle54', 'oracle55', 'oracle56', 'oracle57', 'oracle58', 'oracle59', 'oracle60', 'oracle61', 'oracle62', 'oracle63', 'oracle64', 'oracle65', 'oracle66', 'oracle67', 'oracle68', 'oracle69', 'oracle70', 'oracle71', 'oracle72', 'oracle73', 'oracle74', 'oracle75', 'oracle76', 'oracle77', 'oracle78', 'oracle79', 'oracle80', 'oracle81', 'oracle82', 'oracle83','oracle84','oracle85', 'oracle86', 'oracle87', 'oracle88', 'oracle89', 'oracle27', 'oracle29', 'oracle28', 'oracle7', 'oracle12', 'oracle13', 'oracle15', 'oracle18', 'oracle20', 'oracle21', 'oracle22', 'oracle23', 'oracle2', 'oracle3', 'oracle30', 'oracle4', 'oracle6', 'oracle17', 'oracle11', 'oracle9', 'audit', 'oracle19', 'oracle_tie', 'oracle10', 'oracle5', 'oracle16', 'oracle8']);
function work(id) { const W = `/tmp/mm${id}`; cp.execSync(`rm -rf ${W}; mkdir -p ${W}; cp -r ${ROOT}/test ${ROOT}/data ${W}/; cp ${ROOT}/tile_analysis.json ${ROOT}/game_data.json ${W}/ 2>/dev/null; true`); return W; }
function runOne(W, m) {
  cp.execSync(`rm -rf ${W}/src; cp -r ${ROOT}/src ${W}/src`); fs.writeFileSync(path.join(W, m.p.f), m.src);
  for (const o of BAT) { let out = '', bad = false; try { out = cp.execSync(`cd ${W} && node test/${o}.js ${process.env.BATN || 6} ${process.env.BATSEED || 1} 2>&1`, { timeout: 90000, encoding: 'utf8', maxBuffer: 1 << 26 }); } catch (e) { bad = true; out = String(e.stdout || ''); }
    if (!bad && (/VIOLACIONES \{\s*"/.test(out.replace(/\n\s*/g, ' ')) || /fallos [1-9]/.test(out) || /✗/.test(out))) bad = true; if (bad) return o; }
  return null; }
const ID = Number(process.env.WORKER || 0), NW = Number(process.env.NWORK || 1); const W = work(ID); const res = [];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map(Number)) : null; let cnt = 0;
pick.forEach((p, n) => { if (ONLY && !ONLY.has(n)) return; if ((cnt++) % NW !== ID) return; const m = mutate(p); m.p = p; const k = runOne(W, m); res.push({ n, desc: m.desc, killedBy: k }); console.log(k ? 'K' : 'S', n, k || '', m.desc); });
fs.writeFileSync(`/tmp/mut_res_${SEED}_${ID}.json`, JSON.stringify(res));
