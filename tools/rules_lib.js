// Biblioteca común del índice de reglas: extracción por columnas, ejecución de pruebas con registro de aserciones.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..');
const sha = (t) => require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 12);
function extract() { const r = cp.spawnSync('python3', [path.join(ROOT, 'tools/extract_rules.py'), ROOT], { encoding: 'utf8', maxBuffer: 1e9 }); if (r.status !== 0) throw new Error('extract_rules.py: ' + r.stderr.slice(-300)); return JSON.parse(r.stdout); }
const normLabel = (l) => String(l).replace(/-?\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
const FAILRE = /✗|fallos [1-9]|FALLO|VIOLACIONES \{[^}]|^fallos: [1-9]/m;
// Ejecuta una prueba con el gancho; devuelve {test, pass, labels, n, ms}. Argumentos pequeños: es una comprobación de existencia/aprobado, no la batería completa.
function runTest(t, args) { return new Promise((res) => { const out = path.join(os.tmpdir(), `reg_${process.pid}_${t}.json`); const t0 = Date.now(); try { fs.unlinkSync(out); } catch (e) {}
  const c = cp.spawn('node', ['-r', path.join(ROOT, 'tools/reg_hook.js'), path.join(ROOT, 'test', t + '.js'), ...args], { env: { ...process.env, REG_OUT: out }, cwd: ROOT }); let buf = '';
  c.stdout.on('data', d => buf += d); c.stderr.on('data', d => buf += d); const to = setTimeout(() => c.kill('SIGKILL'), 170000);
  c.on('close', (code) => { clearTimeout(to); let r = { labels: [], n: 0 }; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) {} res({ test: t, pass: code === 0 && !FAILRE.test(buf), code, labels: r.labels.map(normLabel), n: r.n, ms: Date.now() - t0, tail: buf.slice(-300) }); }); }); }
async function runAll(tests, argsFor, par = Math.max(2, os.cpus().length)) { const q = tests.slice(), out = {}; await Promise.all(Array.from({ length: par }, async () => { while (q.length) { const t = q.shift(); out[t] = await runTest(t, argsFor(t)); } })); return out; }
// etiquetas ESTÁTICAS (literales dentro de T(/V(/eq( ...) para las pruebas estilo V, que no registran aserciones superadas
function staticLabels(t) { const s = fs.readFileSync(path.join(ROOT, 'test', t + '.js'), 'utf8'); const L = new Set(); const re = /\b(?:T|V|eq|ok)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g; let m; while ((m = re.exec(s))) L.add(normLabel(m[2].replace(/\$\{[^}]*\}/g, '0'))); return [...L]; }
const listTests = () => fs.readdirSync(path.join(ROOT, 'test')).filter(f => /^(oracle\d+|oracle_data|oracle_tie|audit|rules_unit)\.js$/.test(f) && f !== 'oracle90.js').map(f => f.replace(/\.js$/, ''));
module.exports = { ROOT, sha, extract, normLabel, runTest, runAll, staticLabels, listTests, FAILRE };
