"""Query NED for catalogued objects inside a scene and project them onto the scene's 16:9 crop."""
import numpy as np, json, csv, io, sys, urllib.parse, subprocess, math
from astropy.wcs import WCS
M=json.load(open('/home/claude/hr/match.json'))
AVM={
 'fornax-a':dict(ref=[50.6476631048,-37.1624376742],pix=[13275,12243],dim=[30237,19976],cd=[-1.663926593774e-05,-2.562765702053e-05,-2.562765702053e-05,1.663926593774e-05]),
 'abell3128':dict(ref=[52.649679092104215,-52.591604721498385],pix=[15501.92392665285,10499.362564832925],dim=[31000,21000],scale=[-3.0211405771072354e-05,3.020555569838125e-05],rot=75.48144740963062),
}
def make_wcs(a):
    w=WCS(naxis=2); w.wcs.ctype=['RA---TAN','DEC--TAN']; w.wcs.crval=a['ref']; w.wcs.crpix=a['pix']
    if 'cd' in a: w.wcs.cd=np.array(a['cd']).reshape(2,2)
    else:
        s1,s2=a['scale']; r=math.radians(a['rot'])
        w.wcs.cd=np.array([[s1*math.cos(r),-s2*math.sin(r)],[s1*math.sin(r),s2*math.cos(r)]])
    return w
def tap(q):
    out=subprocess.run(['curl','-s','-m','120','https://ned.ipac.caltech.edu/tap/sync','--data-urlencode','REQUEST=doQuery','--data-urlencode','LANG=ADQL','--data-urlencode','FORMAT=csv','--data-urlencode','QUERY='+q],capture_output=True,text=True).stdout
    return list(csv.DictReader(io.StringIO(out)))
res={}
for sc,a in AVM.items():
    w=make_wcs(a); W,H=a['dim']; big=M[sc]['big']; s=big[0]/W
    bx,by,bw,_=M[sc]['box']; bh=bw*1413/2512
    def to_uv(ra,dec):
        x,y=w.wcs_world2pix([[ra,dec]],1)[0]; px,py=(x-1)*s,(H-y)*s
        return (px-bx)/bw,(py-by)/bh
    def to_sky(u,v):
        px,py=bx+u*bw,by+v*bh; x,y=px/s+1,H-py/s
        return w.wcs_pix2world([[x,y]],1)[0]
    c=to_sky(.5,.5); corners=[to_sky(u,v) for u,v in ((0,0),(1,0),(0,1),(1,1))]
    rad=max(math.hypot((ra-c[0])*math.cos(math.radians(c[1])),dec-c[1]) for ra,dec in corners)*1.02
    rows=tap(f"SELECT prefname,ra,dec,prefphytype,z,n_crosref,n_spectra,n_dist FROM NEDTAP.objdir WHERE CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',{c[0]},{c[1]},{rad}))=1 AND n_crosref>=4 ORDER BY n_crosref DESC")
    keep=[]
    for r in rows:
        u,v=to_uv(float(r['ra']),float(r['dec']))
        if not(0.01<u<0.99 and 0.01<v<0.99): continue
        keep.append(dict(name=r['prefname'],type=r['prefphytype'],z=float(r['z']) if r['z'] else None,refs=int(r['n_crosref']),
                         spectra=int(r['n_spectra'] or 0),dists=int(r['n_dist'] or 0),u=round(u,4),v=round(v,4),ra=round(float(r['ra']),5),dec=round(float(r['dec']),5)))
    res[sc]=dict(center=[round(c[0],4),round(c[1],4)],radius=round(rad,4),total=len(rows),inside=keep)
    print(sc,'centre',c.round(4),'radius',round(rad,3),'objects in circle',len(rows),'inside frame',len(keep))
    for k in keep[:12]: print('  ',k['name'],k['type'],k['z'],k['refs'],k['u'],k['v'])
json.dump(res,open('/home/claude/cat/ned_raw.json','w'),indent=1)
