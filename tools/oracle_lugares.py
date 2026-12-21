# Segunda medición AUTOMÁTICA de los Lugares (independiente de la tabla hecha a mano LUG de oracle_edges.py y de seg.LOC del motor).
# Un Lugar es papel blanco (hexágonos de negocio / Salida), círculos con borde rojo, o papel amarillo vivo de la Banda: se detectan por color,
# se cierran los iconos interiores (morfología), se rellenan huecos y se toman componentes grandes. Salida: test/oracle_lugares.json = {loseta: [[cx,cy,ancho,alto,area],...]}
import cv2, numpy as np, json
W,H=1573,1359
TILES=[131,133,135,136,137,138,139,141,142,143,145,146,147,149]
out={}
for t in TILES:
    im=cv2.imread(f'tiles/t{t}.png',cv2.IMREAD_UNCHANGED)
    if im.shape[1]!=W: im=cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA)
    bgr=im[:,:,:3]; a=im[:,:,3] if im.shape[2]==4 else np.full((H,W),255,np.uint8)
    b,g,r=[bgr[:,:,i].astype(int) for i in range(3)]
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b)
    papel=(mn>205)&(mx-mn<35)                                   # papel blanco
    rojo=(r>150)&(g<90)&(b<90)                                  # iconos y bordes rojos
    hsv=cv2.cvtColor(bgr,cv2.COLOR_BGR2HSV); banda=(hsv[:,:,0]>=15)&(hsv[:,:,0]<=32)&(hsv[:,:,1]>=72)&(hsv[:,:,2]>=200)   # papel amarillo vivo (el terreno comercial tiene S≈55)
    m=((papel|rojo|banda)&(a>128)).astype(np.uint8)*255
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))   # quita líneas finas (marco blanco, calles)
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
    cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    res=[]
    for c in cs:
        c=cv2.convexHull(c)    # el papel rasgado y los hexágonos son (casi) convexos: la envolvente cierra la silueta del cráneo y los iconos que tocan el borde
        ar=cv2.contourArea(c)
        if ar<40000: continue
        x,y,w,h=cv2.boundingRect(c); res.append([x+w/2,y+h/2,w,h,ar,[[int(q[0][0]),int(q[0][1])] for q in cv2.approxPolyDP(c,6,True)]])
    out[str(t)]=sorted(res)
    # círculos ilustrados (borde claro fino): transformada de Hough sobre el gris suavizado
    gr=cv2.GaussianBlur(cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY),(9,9),2)
    gs=cv2.GaussianBlur(cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY),(5,5),1.2)
    ang=np.linspace(0,2*np.pi,720,endpoint=False); edg=cv2.dilate(cv2.Canny(gr,60,150),np.ones((5,5),np.uint8))
    hc=cv2.HoughCircles(gr,cv2.HOUGH_GRADIENT,dp=2,minDist=300,param1=120,param2=60,minRadius=200,maxRadius=335)
    for cx,cy,rr in (hc[0] if hc is not None else []):
        # el aro del círculo es un borde nítido: >= 60 % de la circunferencia sobre píxeles de borde de Canny (las falsas rondan 35-45 %)
        sc=0
        for d in range(-8,9,2):
            xs=np.clip((cx+(rr+d)*np.cos(ang)).astype(int),0,W-1); ys=np.clip((cy+(rr+d)*np.sin(ang)).astype(int),0,H-1)
            sc=max(sc,float(edg[ys,xs].mean())/255)
        if sc<0.6: continue
        gx=cv2.Sobel(gs,cv2.CV_32F,1,0); gy=cv2.Sobel(gs,cv2.CV_32F,0,1); best=(-1,cx,cy,rr)   # ajuste exacto: aro = máximo del gradiente radial
        a2=np.linspace(0,2*np.pi,360,endpoint=False)
        for dx in range(-30,31,3):
            for dy in range(-30,31,3):
                for dr in range(-5,36,2):
                    xs=(cx+dx+(rr+dr)*np.cos(a2)).astype(int); ys=(cy+dy+(rr+dr)*np.sin(a2)).astype(int)
                    if xs.min()<1 or xs.max()>W-2 or ys.min()<1 or ys.max()>H-2: continue
                    v=float(np.abs(gx[ys,xs]*np.cos(a2)+gy[ys,xs]*np.sin(a2)).mean())
                    if v>best[0]: best=(v,cx+dx,cy+dy,rr+dr)
        _,cx,cy,rr=best
        if not any(abs(cx-q[0])<150 and abs(cy-q[1])<150 for q in res): res.append([float(cx),float(cy),float(2*rr),float(2*rr),float(3.14159*rr*rr),None])
    out[str(t)]=sorted(res)
    dbg=bgr.copy(); 
    for c in cs:
        if cv2.contourArea(c)>=40000: cv2.drawContours(dbg,[c],-1,(255,0,255),6)
    cv2.imwrite(f'/tmp/lug{t}.png',cv2.resize(dbg,(524,453)))

V=[((W/4,0),(3*W/4,0)),((3*W/4,0),(W,H/2)),((W,H/2),(3*W/4,H)),((3*W/4,H),(W/4,H)),((W/4,H),(0,H/2)),((0,H/2),(W/4,0))]
import math
bord={}
for t in TILES:
    k=np.zeros((H,W),np.uint8)
    for a in out[str(t)]:
        if a[5] is None: cv2.circle(k,(int(round(a[0])),int(round(a[1]))),int(round(a[2]/2)),255,-1)
        else: cv2.fillPoly(k,[np.array(a[5],np.int32)],255)
    dist=cv2.distanceTransform(255-k,cv2.DIST_L2,5); bord[str(t)]=[]
    for (p0,p1) in V:
        row=[]
        for i in range(786):
            u=(i+0.5)/786; px=p0[0]+(p1[0]-p0[0])*u; py=p0[1]+(p1[1]-p0[1])*u; dx,dy=W/2-px,H/2-py; L=math.hypot(dx,dy)
            X=int(min(max(px+dx/L*14,0),W-1)); Y=int(min(max(py+dy/L*14,0),H-1)); row.append(min(99,int(dist[Y,X])))
        bord[str(t)].append(row)
json.dump(bord,open('test/oracle_lugares_borde.json','w'),separators=(',',':'))
json.dump(out,open('test/oracle_lugares.json','w'),separators=(',',':'))
for t in out: print(t,[[round(v) for v in x[:5]] for x in out[t]])
