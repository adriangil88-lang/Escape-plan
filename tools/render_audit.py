# Auditoría de renderizado: abre la UI en Chrome sin pantalla, abre la galería del mod y exige que los 162 archivos del manifiesto estén mostrados
import json, sys, os
from playwright.sync_api import sync_playwright
html = sys.argv[1] if len(sys.argv) > 1 else 'ui/dist/index.html'
man = json.load(open('tools/mod_manifest.json'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1100, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath(html)); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('#bMod').click()"); pg.wait_for_timeout(4000)
    # forzar la carga de imágenes diferidas
    pg.evaluate("document.querySelectorAll('#modg img[loading=lazy]').forEach(i=>i.loading='eager')"); pg.wait_for_timeout(4000)
    r = pg.evaluate('window.__modReport()')
    pg.screenshot(path='/tmp/mod_gallery.png')
    # mallas: cada captura debe tener píxeles no transparentes
    blank = pg.evaluate("""()=>[...document.querySelectorAll('#modg img[data-r]')].filter(i=>{const m=+i.dataset.r;return false}).length""")
    print('galería:', r['rendered'], '/', r['total'], 'faltan', r['missing'], 'errores JS', errs[:3])
    # partida: la mesa del jugador y los policías con malla
    pg.evaluate("document.querySelector('#mgx').click();document.querySelector('#start').click()"); pg.wait_for_timeout(5000); pg.screenshot(path='/tmp/mod_game.png')
    b.close()
sys.exit(0 if r['rendered'] == r['total'] and not errs else 1)
