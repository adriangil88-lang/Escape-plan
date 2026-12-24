// Gancho (node -r tools/reg_hook.js test/oracleNN.js): instrumenta, SIN tocar el archivo, las funciones de aserción T(...)/eq(...) de una prueba para
// REGISTRAR la etiqueta de cada aserción ejecutada. Salida: JSON en $REG_OUT = {labels:[...], n:nº de aserciones ejecutadas}.
// Las pruebas con estilo V(...) (sólo se llama si hay violación) no registran aserciones superadas: ver LÍMITES en audit_indice_reglas.js.
const Module = require('module'), fs = require('fs'); const labels = new Set(); let n = 0;
global.__R = (l) => { n++; if (labels.size < 20000) labels.add(String(l)); };
function endOfBody(s, i) { // i = posición justo tras '=>' ; devuelve índice tras el final de la sentencia
  while (/\s/.test(s[i])) i++; let d = 0, q = null;
  for (; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '\\') { i++; continue; } if (q === '`' && c === '$' && s[i + 1] === '{') { let dd = 1; i += 2; while (dd && i < s.length) { if (s[i] === '{') dd++; else if (s[i] === '}') dd--; i++; } i--; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{' || c === '(' || c === '[') d++; else if (c === '}' || c === ')' || c === ']') { d--; if (d === 0 && c === '}') { let j = i + 1; while (s[j] === ' ') j++; if (s[j] === ';') j++; return j; } }
    else if (c === ';' && d === 0) return i + 1; }
  return -1; }
function inst(src) { let out = src, from = 0; const re = /const (T|eq) = (\([^)]*\)) =>/g; let m;
  while ((m = re.exec(src))) { const end = endOfBody(src, m.index + m[0].length); if (end < 0) continue;
    const orig = `const __${m[1]} = ${m[2]} =>` + src.slice(m.index + m[0].length, end); const wrap = `const ${m[1]} = (...__a) => { __R(__a[0]); return __${m[1]}(...__a); };`;
    out = out.replace(src.slice(m.index, end), orig + ' ' + wrap); }
  return out; }
const orig = Module._extensions['.js'];
Module._extensions['.js'] = function (m, fn) { if (/[\\/]test[\\/][^\\/]+\.js$/.test(fn)) { const src = inst(fs.readFileSync(fn, 'utf8')); return m._compile(src, fn); } return orig(m, fn); };
process.on('exit', () => { if (process.env.REG_OUT) fs.writeFileSync(process.env.REG_OUT, JSON.stringify({ labels: [...labels], n })); });
