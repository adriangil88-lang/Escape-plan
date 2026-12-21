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
ver = hashlib.md5(html.encode()).hexdigest()[:8]
files = ['./', 'index.html'] + sorted('pdf/' + f for f in os.listdir('dist/pdf')) if os.environ.get('EXT') and os.path.isdir('dist/pdf') else ['./', 'index.html']
open('dist/sw.js', 'w').write("""const C='ep-%s';const F=%s;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(x=>{if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put(e.request,y))}return x}).catch(()=>caches.match('index.html'))))});
""" % (ver, json.dumps(files)))
