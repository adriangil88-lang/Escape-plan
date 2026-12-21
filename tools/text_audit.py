# Auditoría del TEXTO de las decisiones: en Chrome sin pantalla, con la UI real (función label + títulos KIND + avisos), se juega al azar y se exige que todo texto mostrado sea legible
import json, sys, os
from playwright.sync_api import sync_playwright
html = sys.argv[1] if len(sys.argv) > 1 else 'ui/dist/index.html'
G = int(sys.argv[2]) if len(sys.argv) > 2 else 24
JS = """(G) => {
  const EP = window.__EP, bad = {}, cov = {kinds: {}, opts: 0, ann: 0};
  const BAD = /undefined|NaN|\\[object|\\bnull\\b|\\$-|\\{\\}|\\[\\]/;
  const rep = (id, ex) => { bad[id] = bad[id] || {n: 0, ex: String(ex).slice(0, 200)}; bad[id].n++; };
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 1; g <= G; g++) {
    const np = [1, 2, 3, 4, 5][g % 5];
    const S = EP.E.SETUP.setup({players: Array.from({length: np}, (_, i) => ({name: 'P' + i, human: i === 0})), seed: g * 977 + 5, announce: true, upgrade: g % 3 === 0 ? {powers: true, missions: true} : g % 3 === 1 ? {missions: true} : {}});
    EP.setS(S); EP.E.advance(S); let n = 0;
    while (!S.over && n++ < 30000) {
      const p = S.pending; cov.kinds[p.kind] = (cov.kinds[p.kind] || 0) + 1;
      const opts = EP.E.options(S);
      if (p.kind === 'announce') { cov.ann++; if (!p.text || typeof p.text !== 'string' || p.text.length < 8) rep('aviso vacío o muy corto', p.text); else if (BAD.test(p.text)) rep('aviso con texto roto', p.text); }
      else {
        if (!EP.KIND[p.kind] && !['turn', 'travel', 'avoid', 'place_tile', 'pick_biz', 'pick_sh'].includes(p.kind)) rep('decisión sin título (KIND)', p.kind);
        const seen = {};
        for (const o of opts) { cov.opts++; let t; try { t = EP.label(o, p.kind); } catch (e) { rep('label lanza excepción', p.kind + ' ' + JSON.stringify(o) + ' ' + e.message); continue; }
          if (typeof t !== 'string' || t.trim().length < 2) rep('opción sin texto', p.kind + ' ' + JSON.stringify(o)); else if (BAD.test(t)) rep('opción con texto roto', p.kind + ' ' + t);
          if (opts.length > 1 && p.kind !== 'travel' && p.kind !== 'place_tile') seen[t] = (seen[t] || 0) + 1; }
        for (const t in seen) if (seen[t] > 1 && opts.length <= 12) rep('opciones indistinguibles para el humano', p.kind + ': ' + t);
      }
      EP.E.act(S, opts[Math.floor(rnd() * opts.length)]);
    }
  }
  return {bad, cov};
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath(html)); pg.wait_for_timeout(1500)
    r = pg.evaluate(JS, G); b.close()
print('texto:', 'decisiones', sum(r['cov']['kinds'].values()), 'opciones', r['cov']['opts'], 'avisos', r['cov']['ann'], 'clases', len(r['cov']['kinds']))
print('VIOLACIONES', json.dumps(r['bad'], ensure_ascii=False), 'errores JS', errs[:2])
sys.exit(0 if not r['bad'] and not errs else 1)
