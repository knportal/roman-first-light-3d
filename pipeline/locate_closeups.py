import numpy as np, cv2, json, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
M=json.load(open('/home/claude/hr/match.json'))
rows=[l.strip().split('|') for l in open('list.txt') if l.strip()]
bigc={}
res={}
for sc,cid,_ in rows:
    if sc not in bigc:
        b=np.asarray(Image.open('/home/claude/hr/'+M[sc]['file']).convert('L'))
        k=3000/b.shape[1]; bigc[sc]=(cv2.resize(b,(3000,int(b.shape[0]*k)),interpolation=cv2.INTER_AREA),k)
    bs,k=bigc[sc]
    t=np.asarray(Image.open(cid+'.img').convert('L'))
    best=(-1,)
    for tw in np.geomspace(20,1800,70):
        tw=int(tw); th=int(tw*t.shape[0]/t.shape[1])
        if th<8 or th>=bs.shape[0] or tw>=bs.shape[1]: continue
        tt=cv2.resize(t,(tw,th),interpolation=cv2.INTER_AREA)
        if tt.std()<1: continue
        r=cv2.matchTemplate(bs,tt,cv2.TM_CCOEFF_NORMED); _,mv,_,ml=cv2.minMaxLoc(r)
        if mv>best[0]: best=(mv,tw,th,ml)
    mv,tw,th,(x,y)=best
    cx,cy=(x+tw/2)/k,(y+th/2)/k; w=tw/k
    bx,by,bw,bh=M[sc]['box']; bh=bw*1413/2512
    u,v=(cx-bx)/bw,(cy-by)/bh; fw=w/bw
    res[cid]=dict(scene=sc,score=round(float(mv),3),u=round(u,4),v=round(v,4),fw=round(fw,4))
    print(cid,res[cid],flush=True)
json.dump(res,open('loc.json','w'),indent=1)
