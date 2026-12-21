# Genera ui/mod (calidad adecuada) + ui/mod_full (original) y tools/mod_manifest.json con los 162 archivos del mod
import json, os, subprocess, sys
from PIL import Image
R = json.load(open('/tmp/asset_roles.json')) if os.path.exists('/tmp/asset_roles.json') else None
if R is None: R = json.load(open('tools/mod_roles.json'))
else: json.dump(R, open('tools/mod_roles.json', 'w'))
GR = lambda kind, ctx: (
 'Tablero' if kind in ('TableURL',) or ctx in 'ABCDS' and len(ctx) == 1 else None)
man = []
for i, (url, fn, role) in enumerate(R):
    fn = fn or url.replace('/', '_')[:-0 or None].replace('https:__', 'https:__')
    kind, ctx = role[0], role[1]
    p = 'assets/' + fn
    t = subprocess.run(['file', '-b', p], capture_output=True, text=True).stdout
    isimg = 'image' in t
    if kind == 'MeshURL': g = 'Modelo 3D'
    elif kind == 'DiffuseURL': g = 'Textura de modelo' if 'Custom_Model' in ctx or 'Gas' in ctx else 'Ficha'
    elif kind == 'TableURL': g = 'Mesa'
    elif 'Contact' in ctx: g = 'Cartas de contacto'
    elif 'Escape Plan cards' in ctx: g = 'Cartas Escape Plan'
    elif 'Patrol' in ctx: g = 'Cartas de patrulla'
    elif 'Fixer' in ctx: g = 'Fixers'
    elif 'Handcuff' in ctx: g = 'Esposas'
    elif 'Mission' in ctx or 'Sandra' in ctx or 'Costa' in ctx: g = 'Misiones y rivales (Sandra / Costa)'
    elif 'Map Tiles' in ctx or (kind == 'ImageURL' and ctx in 'ABCD' and len(ctx) == 1) or ctx == 'S': g = 'Losetas de ciudad'
    elif 'Keys' in ctx: g = 'Llaves'
    elif 'Custom_Board' in ctx: g = 'Tablero de jugador'
    else: g = 'Fichas, marcadores y hojas'
    d = {'i': i, 'file': fn, 'kind': kind, 'ctx': ctx, 'group': g, 'img': isimg}
    ext = None
    if isimg:
        try: im = Image.open(p)
        except Exception:
            os.system('convert %s -strip PNG32:/tmp/_fix.png' % p); im = Image.open('/tmp/_fix.png'); im.load()
        d['w'], d['h'] = im.size
        alpha = im.mode in ('RGBA', 'LA', 'P') and 'transparency' in im.info or im.mode == 'RGBA'
        full = 'mod_full/%03d.%s' % (i, 'png' if alpha else 'jpg')
        im.convert('RGBA' if alpha else 'RGB').save('ui/' + full, optimize=False) if alpha else im.convert('RGB').save('ui/' + full, quality=92)
        sc = min(1, 640 / max(im.size)); sm = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.LANCZOS)
        small = 'mod/%03d.%s' % (i, 'png' if alpha else 'jpg')
        (sm.convert('RGBA').quantize(256, method=Image.FASTOCTREE).save('ui/' + small) if alpha else sm.convert('RGB').save('ui/' + small, quality=72))
        d['small'] = small; d['full'] = full
    else:
        d['mesh'] = 'mod/%03d.obj' % i
        os.system('cp %s ui/mod/%03d.obj; cp %s ui/mod_full/%03d.obj' % (p, i, p, i))
        d['verts'] = sum(1 for l in open(p, errors='ignore') if l.startswith('v '))
    man.append(d)
# modelos: cada MeshURL lleva los DiffuseURL que le siguen hasta la siguiente malla
for k, d in enumerate(man):
    if d['kind'] == 'MeshURL':
        t = []
        for e in man[k + 1:]:
            if e['kind'] == 'MeshURL': break
            if e['kind'] == 'DiffuseURL': t.append(e['i'])
            elif t: break
        d['tex'] = t
json.dump(man, open('tools/mod_manifest.json', 'w'), indent=0)
print(len(man), sum(1 for d in man if d['img']), 'imgs', sum(1 for d in man if not d['img']), 'mallas')
