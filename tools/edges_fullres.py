# Bordes de las losetas a resolución completa (786 muestras por borde, 1 por píxel) a partir de las imágenes del mod (tiles/tNNN.png).
# Tipo por colores: 0 industrial (negro), 1 comercial (gris/beige), 2 residencial (verde), 3 agua (azul), 4 otro (Lugar, línea, ruido).
# Salida: data/edges_fullres.json = {tile: [6 bordes: [[tipo, ini, fin], ...]]}; huecos de <40 px (marcas de borde, líneas) entre tramos del mismo tipo se rellenan.
import cv2, numpy as np, json, math
W, H = 1573, 1359
TILES = [131,133,135,136,137,138,139,141,142,143,145,146,147,149]
EDGES = [((W/4,0),(3*W/4,0)),((3*W/4,0),(W,H/2)),((W,H/2),(3*W/4,H)),((3*W/4,H),(W/4,H)),((W/4,H),(0,H/2)),((0,H/2),(W/4,0))]
def classify(im):
    hsv = cv2.cvtColor(im[:,:,:3], cv2.COLOR_BGR2HSV).astype(int)
    Hh, Ss, Vv = hsv[:,:,0]*2, hsv[:,:,1], hsv[:,:,2]
    lab = np.full(Hh.shape, 4, np.int8)
    lab[(Hh>=190)&(Hh<=230)&(Ss>120)] = 3
    lab[(Hh>=80)&(Hh<=150)&(Ss>110)] = 2
    lab[(Vv<110)&(Ss<70)] = 0
    lab[(Hh>=25)&(Hh<=55)&(Ss>25)&(Ss<130)&(Vv>140)] = 1
    return lab
import importlib.util
_spec = importlib.util.spec_from_file_location('seg', 'tools/seg.py'); _seg = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_seg)
GROW = 22  # px: el arte de un Lugar (papel rasgado de la Banda, notas de Salida, hexágonos) sobresale de su forma medida
def loc_mask(t):
    # máscara a resolución completa de los Lugares de la loseta t (forma medida + GROW px)
    m = np.zeros((H, W), np.uint8)
    for kind, sh in _seg.LOC[t]:
        if sh[0] == 'c': cv2.circle(m, (sh[1], sh[2]), sh[3]+GROW, 1, -1)
        elif sh[0] == 'r':
            cx, cy, ww, hh = sh[1:]; cv2.rectangle(m, (int(cx-ww/2-GROW), int(cy-hh/2-GROW)), (int(cx+ww/2+GROW), int(cy+hh/2+GROW)), 1, -1)
        else:
            cx, cy, ww, hh = sh[1:]; ww += 2*GROW; hh += 2*GROW
            pts = np.array([[cx-ww/2,cy],[cx-ww/4,cy-hh/2],[cx+ww/4,cy-hh/2],[cx+ww/2,cy],[cx+ww/4,cy+hh/2],[cx-ww/4,cy+hh/2]])
            cv2.fillPoly(m, [pts.astype(np.int32)], 1)
    return m.astype(bool)
def fill(seq, maxgap=40):
    n = len(seq); i = 0
    while i < n:
        if seq[i] == 4:
            j = i
            while j < n and seq[j] == 4: j += 1
            if 0 < i and j < n and seq[i-1] == seq[j] and seq[j] != 4 and j-i < maxgap:
                for k in range(i, j): seq[k] = seq[j]
            i = j
        else: i += 1
    return seq
out = {}
for t in TILES:
    im = cv2.imread(f'tiles/t{t}.png', cv2.IMREAD_UNCHANGED)
    if im.shape[1] != W: im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
    lab = cv2.medianBlur(classify(im).astype(np.uint8), 5).astype(np.int8)
    lab[loc_mask(t)] = 4
    out[str(t)] = []
    for a, b in EDGES:
        N = 786; seq = []
        for i in range(N):
            u = (i+0.5)/N; px = a[0]+(b[0]-a[0])*u; py = a[1]+(b[1]-a[1])*u
            dx, dy = W/2-px, H/2-py; L = math.hypot(dx, dy); vals = []
            for d in (6, 10, 14):
                X = int(min(max(px+dx/L*d, 0), W-1)); Y = int(min(max(py+dy/L*d, 0), H-1)); vals.append(int(lab[Y, X]))
            seq.append(max(set(vals), key=vals.count))
        seq = fill(seq); runs = []; s = 0
        for i in range(1, N+1):
            if i == N or seq[i] != seq[s]: runs.append([seq[s], s, i]); s = i
        out[str(t)].append(runs)
json.dump(out, open('data/edges_fullres.json', 'w'), separators=(',', ':'))
print('ok', sum(len(r) for v in out.values() for r in v), 'tramos')
# Exporta las formas de Lugares que usa el motor (para que el oráculo 25 las contraste con la detección automática)
import json as _j
_j.dump({str(t):[list(sh) for _,sh in _seg.LOC[t]] for t in _seg.LOC},open('data/lugares_motor.json','w'))
