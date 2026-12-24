import sys, base64, glob, os, json
tex = sys.argv[1]
assets = []


def tag(attr, key, val, extra=''):
    assets.append('<script type="text/plain" data-%s="%s"%s>%s</script>' % (attr, key, extra, val.replace('</script', '<\\/script')))


for f in glob.glob(tex + '/t*.png'):
    tag('tex', os.path.basename(f)[1:-4], 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
for f in glob.glob('cards/*.jpg'):
    tag('card', os.path.basename(f)[:-4], 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
MD = 'mod_full' if tex == 'tex_full' else 'mod'
for f in sorted(glob.glob(MD + '/*')):
    b = os.path.basename(f); ext = b.split('.')[-1]
    mime = {'png': 'image/png', 'jpg': 'image/jpeg'}.get(ext)
    tag('mod', b.split('.')[0], ('data:%s;base64,' % mime + base64.b64encode(open(f, 'rb').read()).decode()) if mime else open(f).read())
ORDER = ['reglamento_2022', 'upgrade_pack', 'hojas_ayuda', 'reglamento_mod_EN', 'reglamento_mod_KR', 'kickstarter_KR']
NM = {'reglamento_2022': 'Reglamento base 2022 (EN)', 'reglamento_mod_EN': 'Reglamento del mod (EN)', 'reglamento_mod_KR': 'Reglamento coreano', 'upgrade_pack': 'Upgrade Pack: poderes y misiones', 'hojas_ayuda': 'Hojas de ayuda y cartas (imágenes)', 'kickstarter_KR': 'Kickstarter (coreano)'}
for f in sorted(glob.glob('pdf/*.pdf'), key=lambda f: ORDER.index(os.path.basename(f)[:-4])):
    n = os.path.basename(f)[:-4]
    if n.endswith('_KR') and tex != 'tex_full':
        continue
    if os.environ.get('EXT'):
        os.makedirs('dist/pdf', exist_ok=True); open('dist/pdf/%s.pdf' % n, 'wb').write(open(f, 'rb').read())
        tag('pdf', n, '', ' data-name="%s" data-url="pdf/%s.pdf"' % (NM.get(n, n), n))
    else:
        tag('pdf', n, base64.b64encode(open(f, 'rb').read()).decode(), ' data-name="%s"' % NM.get(n, n))
tag('worker', 'w', open('node_modules/pdfjs-dist/build/pdf.worker.min.mjs').read())
names = json.load(open('names.json')) if os.path.exists('names.json') else {}
boot = """function lazyMap(a){var o={};document.querySelectorAll('script[data-'+a+']').forEach(function(e){Object.defineProperty(o,e.getAttribute('data-'+a),{enumerable:true,get:function(){return e.textContent}})});return o}
window.__TEX__=lazyMap('tex');window.__MOD__=lazyMap('mod');window.__CARDS__=lazyMap('card');
window.__PDFS__=(function(){var o={};document.querySelectorAll('script[data-pdf]').forEach(function(e){Object.defineProperty(o,e.getAttribute('data-pdf'),{enumerable:true,get:function(){return {name:e.getAttribute('data-name'),url:e.getAttribute('data-url'),get b64(){return e.textContent}}}})});return o})();
Object.defineProperty(window,'__PDFWORKER__',{get:function(){return document.querySelector('script[data-worker]').textContent}});
window.NAMES=%s;""" % json.dumps(names)
html = open('index.tpl.html').read().replace('<!--ASSETS-->', '\n'.join(assets)).replace('/*TEX*/', boot).replace('/*APP*/', open('dist/app.js').read().replace('</script>', '<\\/script>'))
open('dist/index.html', 'w').write(html)
print(len(html) // 1024, 'KB')
import hashlib
from PIL import Image, ImageDraw, ImageFont
def icon(n):
    im = Image.new('RGB', (n, n), '#10151c'); d = ImageDraw.Draw(im); d.ellipse([n*0.12, n*0.12, n*0.88, n*0.88], fill='#1f6feb')
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(n*0.36))
    except Exception: f = ImageFont.load_default()
    d.text((n/2, n/2), 'EP', fill='white', font=f, anchor='mm'); return im
icon(192).save('dist/icon-192.png'); icon(512).save('dist/icon-512.png')
open('dist/manifest.webmanifest', 'w').write(json.dumps({'name': 'Escape Plan', 'short_name': 'Escape Plan', 'description': 'Escape Plan digital: partidas contra la IA, sin conexión', 'start_url': './', 'scope': './', 'display': 'standalone', 'display_override': ['standalone', 'fullscreen'], 'orientation': 'any', 'background_color': '#10151c', 'theme_color': '#10151c', 'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any maskable'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}]}))
pdfs = sorted('pdf/' + f for f in os.listdir('dist/pdf')) if os.environ.get('EXT') and os.path.isdir('dist/pdf') else []
files = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'] + pdfs
h = hashlib.md5(html.encode())
for f in files[2:]:
    if os.path.exists('dist/' + f): h.update(open('dist/' + f, 'rb').read())
ver = h.hexdigest()[:8]
# sw.js: la versión V cambia con el contenido (sin cambio en sw.js el navegador no detecta versión nueva). Instalación ATÓMICA (si falla un fichero no se activa a medias),
# con cache:'reload' para saltarse la caché HTTP de GitHub Pages (max-age=600), skipWaiting + clients.claim, y borrado de cachés antiguas. Avisa a la página del progreso.
open('dist/sw.js', 'w').write("""const V='ep-%s';const F=%s;
const say=async m=>{for(const c of await self.clients.matchAll({includeUncontrolled:true}))c.postMessage(m)};
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);let n=0;await Promise.all(F.map(async u=>{const r=await fetch(new Request(u,{cache:'reload'}));if(!r.ok)throw new Error(u+' '+r.status);await c.put(u,r);say({t:'prog',n:++n,of:F.length})}));await say({t:'ready',v:V});await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(()=>say({t:'active',v:V})))});
self.addEventListener('message',e=>{if(e.data==='ver')e.source.postMessage({t:'ver',v:V})});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(x=>{if(x.ok&&new URL(e.request.url).origin===location.origin){const y=x.clone();caches.open(V).then(c=>c.put(e.request,y))}return x}).catch(()=>caches.match('index.html'))))});
""" % (ver, json.dumps(files)))
print('sw', ver, len(files), 'ficheros')
