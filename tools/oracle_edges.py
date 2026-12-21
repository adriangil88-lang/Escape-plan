# Extracción INDEPENDIENTE de bordes para los oráculos (no comparte código ni datos con tools/edges_fullres.py ni con el motor).
# Método distinto: clasificación en espacio RGB por reglas de canal (no HSV), franja de 4-24 px bajo el borde con voto por columna (no 3 puntos), sin filtro mediana,
# huecos rellenados si < 20 px, y la fuente son directamente las imágenes tiles/tNNN.png.
# Salida: test/oracle_edges.json = {tile: [6 bordes: lista de 786 tipos (0 industrial,1 comercial,2 residencial,3 agua,4 otro)]}, comprimida como cadenas de dígitos.
import cv2, numpy as np, json, math
W, H = 1573, 1359
TILES = [131,133,135,136,137,138,139,141,142,143,145,146,147,149]
V = [((W/4,0),(3*W/4,0)),((3*W/4,0),(W,H/2)),((W,H/2),(3*W/4,H)),((3*W/4,H),(W/4,H)),((W/4,H),(0,H/2)),((0,H/2),(W/4,0))]
# Lugares (forma medida a mano sobre las imágenes y VERIFICADA visualmente con una hoja de contactos de las 14 losetas): ('c',cx,cy,r) círculo; ('r',cx,cy,ancho,alto) rectángulo; ('h',cx,cy,ancho,alto) hexágono
LUG = {131:[('c',775,457,213),('h',1174,907,521,455)],133:[('c',649,457,213),('r',790,1049,438,394)],135:[('r',782,401,421,386),('c',913,911,216)],136:[('h',393,906,517,455),('r',1161,450,478,456)],
 137:[('h',783,226,523,455),('c',907,907,215)],138:[('c',916,445,215),('r',790,998,440,417)],139:[('h',784,225,524,453),('c',580,1072,215)],141:[('r',511,225,505,450),('h',1308,683,528,455)],
 142:[('h',914,456,524,453),('c',553,1081,215)],143:[('r',290,690,520,520),('h',1315,685,528,455)],145:[('c',646,907,215),('h',1302,682,520,455)],146:[('c',907,454,216),('h',391,909,517,454)],
 147:[('c',768,674,320)],149:[('c',652,448,215),('r',1180,904,517,483)]}
import os
AUTO = os.environ.get('AUTO')   # AUTO=1: en vez de las formas medidas a mano, usa la máscara automática exacta (test/oracle_lugares_borde.json, distancia al Lugar detectado)
BORDE = json.load(open('test/oracle_lugares_borde.json')) if AUTO else None
MARGEN = 22    # el arte del Lugar sobresale de su forma
def en_lugar(t, x, y):
    for f in LUG[t]:
        if f[0] == 'c':
            if (x-f[1])**2 + (y-f[2])**2 <= (f[3]+MARGEN)**2: return True
        elif f[0] == 'r':
            if abs(x-f[1]) <= f[3]/2+MARGEN and abs(y-f[2]) <= f[4]/2+MARGEN: return True
        else:   # hexágono con vértices laterales: |dy| <= h/2 y |dx| <= w/2 - (w/4)*(|dy|/(h/2))
            w, h = f[3]+2*MARGEN, f[4]+2*MARGEN; dx, dy = abs(x-f[1]), abs(y-f[2])
            if dy <= h/2 and dx <= w/2 - (w/4)*(dy/(h/2)): return True
    return False
def classify(rgb):
    r, g, b = [rgb[:,:,i].astype(int) for i in range(3)]
    mx, mn = np.maximum(np.maximum(r,g),b), np.minimum(np.minimum(r,g),b)
    lab = np.full(r.shape, 4, np.uint8)
    lab[(mx < 95) & (mx-mn < 40)] = 0                                   # negro/gris muy oscuro
    lab[(r > 150) & (g > 120) & (b < g-15) & (r >= g-10) & (mx-mn > 25) & (mx-mn < 140)] = 1   # beige/tostado
    lab[(g > r+25) & (g > b+25)] = 2                                    # verde
    lab[(b > r+40) & (b > g+10)] = 3                                    # azul
    return lab
out = {}
for t in TILES:
    im = cv2.imread(f'tiles/t{t}.png', cv2.IMREAD_UNCHANGED)
    if im.shape[1] != W: im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
    lab = classify(im[:,:,2::-1] if im.shape[2] >= 3 else im)            # BGR -> RGB
    out[str(t)] = []
    for kk, (a, b) in enumerate(V):
        seq = []
        for i in range(786):
            u = (i+0.5)/786; px = a[0]+(b[0]-a[0])*u; py = a[1]+(b[1]-a[1])*u
            dx, dy = W/2-px, H/2-py; L = math.hypot(dx, dy); votes = [0]*5
            for d in range(4, 25, 2):
                X = int(min(max(px+dx/L*d, 0), W-1)); Y = int(min(max(py+dy/L*d, 0), H-1)); votes[lab[Y, X]] += 1
            land = votes[:4]; seq.append(int(np.argmax(land)) if max(land) >= 6 and not (BORDE[str(t)][kk][i] <= 6 if AUTO else en_lugar(t, px+dx/L*14, py+dy/L*14)) else 4)   # al menos 6 de 11 puntos del mismo terreno
        i = 0
        while i < 786:                                                   # rellenar huecos < 40 px (marcas del borde) entre el mismo tipo
            if seq[i] == 4:
                j = i
                while j < 786 and seq[j] == 4: j += 1
                if 0 < i and j < 786 and seq[i-1] == seq[j] and j-i < 40: seq[i:j] = [seq[j]]*(j-i)
                i = j
            else: i += 1
        out[str(t)].append(''.join(str(x) for x in seq))
json.dump(out, open('test/oracle_edges_auto.json' if AUTO else 'test/oracle_edges.json', 'w'), separators=(',', ':'))
print('ok')
json.dump({str(t):[list(f) for f in LUG[t]] for t in LUG}, open('test/oracle_lugares_mano.json','w'))
