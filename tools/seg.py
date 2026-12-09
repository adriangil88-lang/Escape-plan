import cv2,numpy as np,json,sys,math
from scipy import ndimage as ndi
W,H=1573,1359
S=4  # downscale
w,h=W//S,H//S
TILES=[131,133,135,136,137,138,139,141,142,143,145,146,147,149]
# Locations: (kind, shape, params) full-res coordinates. shape: ('c',cx,cy,r) or ('h',cx,cy,w,h) hex flat-top, ('r',cx,cy,w,h)
LOC={
131:[('clinic',('c',775,457,213)),('safehouse',('h',1174,907,521,455))],
133:[('subway',('c',649,457,213)),('exit2',('r',790,1049,438,394))],
135:[('church',('c',910,950,215)),('exit3',('r',782,401,421,386))],
136:[('business',('h',393,906,517,455)),('ganghq',('r',1090,449,340,450))],
137:[('business',('h',783,226,523,455)),('storeB',('c',907,907,215))],
138:[('storeA',('c',916,445,215)),('exit1',('r',790,998,440,417))],
139:[('business',('h',784,225,524,453)),('storeC',('c',580,1072,215))],
141:[('ganghq',('r',511,225,505,450)),('business',('h',1308,683,528,455))],
142:[('business',('h',914,456,524,453)),('subway',('c',553,1081,215))],
143:[('ganghq',('r',290,690,520,520)),('business',('h',1315,685,528,455))],
145:[('subway',('c',646,907,215)),('safehouse',('h',1302,682,520,455))],
146:[('heliport',('c',907,454,216)),('safehouse',('h',391,909,517,454))],
147:[('hospital',('c',768,674,320))],
149:[('storeD',('c',652,448,215)),('ganghq',('r',1180,904,517,483))],
}
def shape_mask(sh,scale=1,grow=0):
    m=np.zeros((h,w),np.uint8)
    k=sh[0]
    if k=='c':
        cv2.circle(m,(int(sh[1]/S),int(sh[2]/S)),int((sh[3]+grow)/S),1,-1)
    elif k=='r':
        cx,cy,ww,hh=sh[1:]
        cv2.rectangle(m,(int((cx-ww/2-grow)/S),int((cy-hh/2-grow)/S)),(int((cx+ww/2+grow)/S),int((cy+hh/2+grow)/S)),1,-1)
    else:
        cx,cy,ww,hh=sh[1:]; ww+=2*grow; hh+=2*grow
        pts=np.array([[cx-ww/2,cy],[cx-ww/4,cy-hh/2],[cx+ww/4,cy-hh/2],[cx+ww/2,cy],[cx+ww/4,cy+hh/2],[cx-ww/4,cy+hh/2]])/S
        cv2.fillPoly(m,[pts.astype(np.int32)],1)
    return m.astype(bool)
def hexmask():
    m=np.zeros((h,w),np.uint8)
    pts=np.array([[0,H/2],[W/4,0],[3*W/4,0],[W,H/2],[3*W/4,H],[W/4,H]])/S
    cv2.fillPoly(m,[pts.astype(np.int32)],1); return m.astype(bool)
HEX=hexmask()
def classify(t):
    im=cv2.imread(f'tiles/t{t}.png',cv2.IMREAD_UNCHANGED)
    im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
    hsv=cv2.cvtColor(im[:,:,:3],cv2.COLOR_BGR2HSV).astype(int)
    Hh,Ss,Vv=hsv[:,:,0]*2,hsv[:,:,1],hsv[:,:,2]
    lab=np.full((h,w),4,np.int8)  # 0 black,1 tan,2 green,3 blue,4 other
    lab[(Hh>=190)&(Hh<=230)&(Ss>120)]=3
    lab[(Hh>=80)&(Hh<=150)&(Ss>110)]=2
    lab[(Vv<110)&(Ss<70)]=0
    lab[(Hh>=25)&(Hh<=55)&(Ss>25)&(Ss<130)&(Vv>140)]=1
    return lab
NAMES=['industrial','commercial','residential','water']
def regions(t):
    lab=classify(t)
    locs=LOC[t]
    locm=np.zeros((h,w),bool)
    for k,sh in locs: locm|=shape_mask(sh,grow=22)
    lab[locm]=4
    # mode filter
    onehot=[(lab==c).astype(np.float32) for c in range(4)]
    sm=[cv2.blur(o,(15,15)) for o in onehot]
    cls=np.argmax(np.stack(sm),0).astype(np.int8)
    unk=(lab==4)&locm
    cls2=cls.copy()
    cls2[~HEX]=-1
    # fill unknown (location masks) by nearest known
    known=(~locm)&HEX
    idx=ndi.distance_transform_edt(~known,return_distances=False,return_indices=True)
    cls2=cls2[idx[0],idx[1]]
    cls2[~HEX]=-1
    # connected comps
    comp=np.full((h,w),-1,np.int32); info=[]; nid=0
    for c in range(4):
        n,l=cv2.connectedComponents(((cls2==c)&HEX).astype(np.uint8),connectivity=4)
        for i in range(1,n):
            m=l==i
            if m.sum()<6000: continue
            comp[m]=nid; info.append({'id':nid,'type':c,'area':int(m.sum())}); nid+=1
    # fill remaining small ones
    known=(comp>=0)
    idx=ndi.distance_transform_edt(~known,return_distances=False,return_indices=True)
    comp=comp[idx[0],idx[1]]; comp[~HEX]=-1
    return comp,info,locs
EDGES=[((W/4,0),(3*W/4,0)),((3*W/4,0),(W,H/2)),((W,H/2),(3*W/4,H)),((3*W/4,H),(W/4,H)),((W/4,H),(0,H/2)),((0,H/2),(W/4,0))]
# edge index: 0 top,1 upper-right,2 lower-right,3 bottom,4 lower-left,5 upper-left (clockwise); param runs clockwise
def analyse(t):
    comp,info,locs=regions(t)
    cx,cy=w/2,h/2
    out={'tile':t,'regions':info,'locations':[],'edges':[]}
    lm=[(k,sh,shape_mask(sh)) for k,sh in locs]
    for e,(a,b) in enumerate(EDGES):
        N=120; seq=[]
        for i in range(N):
            u=(i+0.5)/N
            px=a[0]+(b[0]-a[0])*u; py=a[1]+(b[1]-a[1])*u
            # inset toward center
            dx,dy=W/2-px,H/2-py; L=math.hypot(dx,dy); ix=px+dx/L*14; iy=py+dy/L*14
            X,Y=int(ix/S),int(iy/S)
            X=min(max(X,0),w-1);Y=min(max(Y,0),h-1)
            r=int(comp[Y,X]); loc=None
            for k,sh,m in lm:
                # location touches edge if its mask (grown a bit) contains the inset point
                mm=shape_mask(sh,grow=18)
                if mm[Y,X]: loc=k
            seq.append((r,loc))
        out['edges'].append(seq)
    adjr={}
    for dx,dy in [(1,0),(0,1)]:
        a=comp[:h-dy,:w-dx]; b=comp[dy:,dx:]
        mk=(a>=0)&(b>=0)&(a!=b)
        for x,y in zip(a[mk],b[mk]):
            k=tuple(sorted((int(x),int(y)))); adjr[k]=adjr.get(k,0)+1
    out['regionAdj']=[[a,b,c] for (a,b),c in adjr.items() if c>=8]
    for k,sh,m in lm:
        ring=shape_mask(sh,grow=45)&~shape_mask(sh,grow=18)&HEX
        ids,cnt=np.unique(comp[ring],return_counts=True)
        tot=cnt.sum()
        adj=[(int(i),int(c)) for i,c in zip(ids,cnt) if i>=0 and c/tot>0.03]
        out['locations'].append({'kind':k,'shape':sh,'adj':adj,'ringpix':int(tot)})
    # location-location touching
    for i,(k1,s1,m1) in enumerate(lm):
        for j,(k2,s2,m2) in enumerate(lm):
            if i<j and (shape_mask(s1,grow=30)&shape_mask(s2,grow=30)).any(): out.setdefault('locTouch',[]).append([k1,k2])
    return out,comp
if __name__=='__main__':
    res={}
    for t in TILES:
        o,comp=analyse(t); res[t]=o
        # debug overlay
        im=cv2.imread(f'tiles/t{t}.png',cv2.IMREAD_UNCHANGED)
        im=cv2.resize(im,(w,h)); bg=np.full((h,w,3),255,np.uint8); a=im[:,:,3:4]/255.0
        vis=(im[:,:,:3]*a+bg*(1-a)).astype(np.uint8)
        pal=[(0,0,0),(0,200,255),(0,255,0),(255,0,0)]
        for r in o['regions']:
            m=(comp==r['id']).astype(np.uint8)
            cnts,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(vis,cnts,-1,(255,0,255),2)
            ys,xs=np.nonzero(m); cv2.putText(vis,f"R{r['id']}",(int(xs.mean())-12,int(ys.mean())),cv2.FONT_HERSHEY_SIMPLEX,0.7,(0,0,255),2)
        for L in o['locations']:
            sh=L['shape']; m=shape_mask(sh).astype(np.uint8)
            cnts,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE); cv2.drawContours(vis,cnts,-1,(0,0,255),2)
        cv2.imwrite(f'tiles/dbg{t}.png',vis)
        print(t,[(r['id'],NAMES[r['type']],r['area']) for r in o['regions']],[(L['kind'],L['adj']) for L in o['locations']],o.get('locTouch'))
    json.dump(res,open('tile_analysis.json','w'))
