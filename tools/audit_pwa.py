# Oráculo PWA: sin conexión + actualización automática. Uso: python3 tools/audit_pwa.py ui/dist
import sys, os, shutil, subprocess, time, json
from playwright.sync_api import sync_playwright
src = sys.argv[1] if len(sys.argv) > 1 else 'ui/dist'
D = '/tmp/pwa_dist'; shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
for f in ['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']: shutil.copy(f'{src}/{f}', D)
if os.path.isdir(f'{src}/pdf'): shutil.copytree(f'{src}/pdf', f'{D}/pdf')
srv = subprocess.Popen(['python3','-m','http.server','8765','-d',D], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
V = []; U = 'http://localhost:8765/'
def chk(c, m):
    print(('ok   ' if c else 'FALLO'), m)
    if not c: V.append(m)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        ctx = b.new_context(viewport={'width':844,'height':390}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(U, wait_until='load', timeout=60000)
        pg.wait_for_function("navigator.serviceWorker.controller!==null || false", timeout=60000) if False else None
        pg.evaluate("navigator.serviceWorker.ready.then(()=>1)")
        pg.wait_for_function("document.querySelector('#offl') && /sin conexión/.test(document.querySelector('#offl').textContent) && document.querySelector('#offl').className==='ok'", timeout=90000)
        chk(True, 'instalación completa: ' + pg.inner_text('#offl'))
        mf = pg.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json())")
        chk(mf['display']=='standalone' and len(mf['icons'])==2, 'manifest con iconos y standalone')
        keys = pg.evaluate("caches.keys()"); chk(len(keys)==1, f'una sola caché {keys}')
        n = pg.evaluate("caches.open(%s).then(c=>c.keys()).then(k=>k.length)" % json.dumps(keys[0])); chk(n>=5, f'{n} ficheros precacheados')
        # --- sin conexión: recarga con la red cortada ---
        pg.reload(wait_until='load'); pg.wait_for_selector('#menu', timeout=30000)
        ctx.set_offline(True); pg.reload(wait_until='load', timeout=60000)
        chk(pg.is_visible('#menu') and pg.evaluate("navigator.serviceWorker.controller!==null"), 'recarga SIN red: carga el menú desde la caché')
        chk(pg.is_disabled('#onHost') and pg.is_disabled('#onJoin'), 'sin red: botones Online desactivados (la IA sigue disponible)')
        pg.click('#start', timeout=20000); time.sleep(3)
        chk(pg.evaluate("!!window.__EP || typeof window.__dbg==='function'") and not pg.is_visible('#menu'), 'sin red: se puede empezar una partida contra la IA')
        ctx.set_offline(False)
        # --- actualización: a mitad de partida sale la barra, no recarga sola ---
        old = open(f'{D}/sw.js').read(); open(f'{D}/sw.js','w').write(old.replace("const V='ep-", "const V='ep-NEW", 1))
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
        pg.wait_for_function("getComputedStyle(document.querySelector('#updBar')).display==='flex'", timeout=60000)
        chk(True, 'versión nueva detectada a mitad de partida: aparece #updBar «' + pg.inner_text('#updBar b') + '»')
        chk(pg.evaluate("!!window.__dbg && !!window.__dbg()"), 'la partida NO se recargó sola')
        bb = pg.evaluate("(()=>{const r=document.querySelector('#updBar').getBoundingClientRect();return [r.left>=0,r.right<=innerWidth,r.bottom<=innerHeight]})()"); chk(all(bb), 'la barra cabe en pantalla')
        pg.click('#updX'); chk(not pg.is_visible('#updBar'), '✕ pospone el aviso')
        pg.evaluate("document.querySelector('#updBar').style.display='flex'")
        with pg.expect_navigation(timeout=60000): pg.click('#updGo')
        pg.wait_for_selector('#menu', timeout=30000); time.sleep(1)
        keys = pg.evaluate("caches.keys()"); chk(len(keys)==1 and 'NEW' in keys[0], f'tras Actualizar: carga la versión nueva y borra la antigua {keys}')
        # --- en el menú se actualiza sola ---
        open(f'{D}/sw.js','w').write(old.replace("const V='ep-", "const V='ep-NEW2", 1))
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
        pg.wait_for_function("caches.keys().then(k=>k.some(x=>x.includes('NEW2')))", timeout=60000); time.sleep(5)
        chk(pg.is_visible('#menu') and pg.evaluate("document.querySelector('#updBar').style.display!=='flex'"), 'en el menú la actualización se aplica sola, sin aviso')
        chk(not errs, f'sin errores JS {errs[:2]}')
        b.close()
finally:
    srv.terminate()
LIM = ['No se probó en un iPhone/iPad/escritorio reales ni la instalación desde Safari «Añadir a pantalla de inicio».',
 'iOS solo busca versión al abrir/volver a la app: no actualiza en segundo plano.',
 'GitHub Pages debe estar activado por el usuario (Settings > Pages > main / raíz) y tarda 1-2 min en servir; el modo online (WebRTC) necesita internet.',
 'La primera vez hay que abrir la app con conexión para descargarla (~22 MB + PDFs).']
print('LÍMITES:'); [print(' -', l) for l in LIM]
print('VIOLACIONES', V); sys.exit(1 if V else 0)
