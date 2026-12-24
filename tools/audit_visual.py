#!/usr/bin/env python3
# PRUEBA VISUAL (auditoría nº67): abre la build real en Chrome sin pantalla con tamaño de móvil, VERTICAL 390x844 y HORIZONTAL 844x390, juega por la interfaz (clics reales),
# y en cada paso mide: ninguna ventana (#modal .card, #insp .card, #panel, #pick, #hud, #players, #log, #tb) sale de la pantalla; ningún texto desborda su caja; las ventanas
# emergentes se pueden ARRASTRAR; hay errores de consola/JS. Escape Plan NO usa dados: la comprobación de tiradas no aplica (se declara).
# LÍMITES (impresos al final): no es un dispositivo real, los gestos táctiles son los sintéticos de Chrome (clic/puntero), el rendimiento 3D se mide con SwiftShader (CPU) y no es representativo.
import sys, os, json, random
from playwright.sync_api import sync_playwright
html = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'ui/dist/index.html'); STEPS = int(sys.argv[2]) if len(sys.argv) > 2 else 120
VIEWS = [('vertical 390x844', 390, 844), ('horizontal 844x390', 844, 390)]
MEASURE = """() => {
  const W = innerWidth, H = innerHeight, out = [];
  const vis = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  for (const sel of ['#modal .card', '#insp .card', '#panel', '#pick', '#hud', '#players', '#log', '#tb', '#banner']) { const e = document.querySelector(sel); if (!e || !vis(e)) continue; const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push({ id: 'ventana fuera de pantalla: ' + sel, ex: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), W, H].join(',') });
    const sc = getComputedStyle(e); if (!['auto', 'scroll'].includes(sc.overflowY) && e.scrollHeight > e.clientHeight + 2 && sel !== '#hud') out.push({ id: 'contenido recortado (alto): ' + sel, ex: e.scrollHeight + '>' + e.clientHeight });
    if (!['auto', 'scroll'].includes(sc.overflowX) && e.scrollWidth > e.clientWidth + 2) out.push({ id: 'texto desborda (ancho): ' + sel, ex: e.scrollWidth + '>' + e.clientWidth });
    for (const b of e.querySelectorAll('button')) { if (!vis(b)) continue; const q = b.getBoundingClientRect(); if (sel === '#modal .card' && (q.right > W + 1 || q.left < -1)) out.push({ id: 'botón fuera de pantalla en ' + sel, ex: b.textContent.slice(0, 40) }); if (b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') out.push({ id: 'texto de botón recortado', ex: b.textContent.slice(0, 50) }); } }
  const rc = (q) => { const e = document.querySelector(q); return e && vis(e) ? e.getBoundingClientRect() : null; };
  for (const [a, b] of [['#hud', '#players'], ['#hud', '#tb'], ['#players', '#tb'], ['#players', '#rival'], ['#rival', '#tb'], ['#hud', '#rival']]) { const A = rc(a), B = rc(b); if (A && B && A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1) out.push({ id: 'ventanas fijas solapadas: ' + a + ' y ' + b, ex: [a, Math.round(A.left), Math.round(A.top), Math.round(A.right), Math.round(A.bottom), b, Math.round(B.left), Math.round(B.top), Math.round(B.right), Math.round(B.bottom)].join(',') }); }
  return out; }"""
DRAG = """() => { const c = document.querySelector('#modal .card') || document.querySelector('#insp .card'); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }"""
bad = {}; cov = {}
def rep(v, i, ex): k = v + ' | ' + i; bad.setdefault(k, {'n': 0, 'ex': str(ex)[:140]}); bad[k]['n'] += 1
def cv(k): cov[k] = cov.get(k, 0) + 1
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for name, w, h in VIEWS:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('JS: ' + str(e)[:160])); pg.on('console', lambda m: errs.append('consola ' + m.type + ': ' + m.text[:160]) if m.type == 'error' else None)
        pg.goto('file://' + html); pg.wait_for_timeout(2500)
        for m in pg.evaluate(MEASURE): rep(name, m['id'] + ' (menú)', m['ex'])
        pg.screenshot(path=f"/tmp/vis/menu_{w}x{h}.png")
        start_vis = pg.evaluate("() => { const r = document.querySelector('#start').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; }")
        if not start_vis: rep(name, 'botón Empezar fuera de pantalla en el menú', 'sin hacer scroll')
        menu_fits = pg.evaluate("() => { const m = document.querySelector('#menu'); const s = document.querySelector('#start'); if (!m || !s) return 'sin menú'; const r = s.getBoundingClientRect(); return m.scrollHeight > m.clientHeight ? 'menú con scroll (el botón Empezar ' + (r.bottom <= innerHeight ? 'visible' : 'FUERA de pantalla sin scroll') + ')' : 'menú cabe entero'; }"); cv('menú ' + name + ': ' + menu_fits)
        for t in range(8): # tutorial inicial (#insp): se mide y se cierra con ✕, como haría una persona
            if not pg.evaluate("() => getComputedStyle(document.querySelector('#insp')).display !== 'none'"): break
            for m in pg.evaluate(MEASURE): rep(name, m['id'] + ' (tutorial)', m['ex'])
            cv('tutorial: tarjetas medidas'); x = pg.query_selector('#insp button:has-text("✕")')
            if x: x.click(); pg.wait_for_timeout(200)
        pg.click('#start'); pg.wait_for_timeout(3500); rnd = random.Random(7); dragged = 0; dragtested = 0; shot = 0
        for step in range(STEPS):
            ms = pg.evaluate(MEASURE)
            for m in ms: rep(name, m['id'], m['ex'])
            if pg.evaluate("() => getComputedStyle(document.querySelector('#insp')).display !== 'none'"):
                x = pg.query_selector('#insp button:has-text("✕")')
                if x: x.click(); pg.wait_for_timeout(150); continue
            modal = pg.evaluate("() => { const m = document.querySelector('#modal'); return m && getComputedStyle(m).display !== 'none'; }")
            if modal:
                cv('ventanas emergentes vistas')
                if dragtested < 3:
                    r = pg.evaluate(DRAG)
                    if r:
                        x0, y0 = r[0] + r[2] / 2, r[1] + 12; pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 40, y0 + 30, steps=5); pg.mouse.up(); r2 = pg.evaluate(DRAG); dragtested += 1
                        if r2 and (abs(r2[0] - r[0]) > 5 or abs(r2[1] - r[1]) > 5): dragged += 1
                if shot < 2: pg.screenshot(path=f"/tmp/vis/modal_{w}x{h}_{shot}.png"); shot += 1
                btn = pg.query_selector('#modal .card button')
                if btn:
                    try: btn.click(timeout=2500)
                    except Exception: cv('clic perdido (la UI se redibujó)')
                    pg.wait_for_timeout(120); continue
            bs = [x for x in pg.query_selector_all('#panel button') if x.is_visible()]
            if not bs: pg.wait_for_timeout(300); continue
            cv('pasos jugados')
            try: rnd.choice(bs).click(timeout=2500)
            except Exception: cv('clic perdido (la UI se redibujó)')
            pg.wait_for_timeout(120)
        cv(f'arrastre {name}: {dragged}/{dragtested} ventanas se movieron'); 
        if dragtested and not dragged: rep(name, 'las ventanas emergentes NO se pueden arrastrar', f'{dragged}/{dragtested}')
        pg.screenshot(path=f"/tmp/vis/juego_{w}x{h}.png")
        for e in errs[:6]: rep(name, 'error de consola/JS', e)
        ctx.close()
    b.close()
print('COBERTURA', json.dumps(cov, ensure_ascii=False)); print('DADOS: no aplica (Escape Plan no usa dados).')
print('LÍMITES: no es un dispositivo real; gestos táctiles sintéticos (clic/puntero, sin pellizco ni deslizamiento multitáctil); rendimiento 3D medido con SwiftShader (CPU), no representativo; sólo se juegan', STEPS, 'pasos aleatorios por orientación.')
print('VIOLACIONES', json.dumps(bad, ensure_ascii=False)); sys.exit(0 if not bad else 1)
