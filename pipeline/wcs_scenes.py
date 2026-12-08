"""Sky <-> scene (u,v) mapping for each scene. AVM-based where NASA embedded coordinates."""
import numpy as np, json, math
from astropy.wcs import WCS
M=json.load(open('/home/claude/hr/match.json'))
AVM={
 'fornax-a':dict(ref=[50.6476631048,-37.1624376742],pix=[13275,12243],dim=[30237,19976],cd=[-1.663926593774e-05,-2.562765702053e-05,-2.562765702053e-05,1.663926593774e-05]),
 'abell3128':dict(ref=[52.649679092104215,-52.591604721498385],pix=[15501.92392665285,10499.362564832925],dim=[31000,21000],scale=[-3.0211405771072354e-05,3.020555569838125e-05],rot=75.48144740963062),
 'carina':dict(ref=[159.372494353,-58.2054963096],pix=[35343,13271],dim=[45680,28406],cd=[-5.372322314998e-06,3.007956329890e-05,3.007956329890e-05,5.372322314998e-06]),
 'galactic-center':dict(ref=[269.012781144,-28.4497401326],pix=[91817,95802],dim=[97501,107819],cd=[1.507574706920e-05,2.657750600817e-05,2.657750600817e-05,-1.507574706920e-05]),
}
def avm_mapper(sc):
    a=AVM[sc]; w=WCS(naxis=2); w.wcs.ctype=['RA---TAN','DEC--TAN']; w.wcs.crval=a['ref']; w.wcs.crpix=a['pix']
    if 'cd' in a: w.wcs.cd=np.array(a['cd']).reshape(2,2)
    else:
        s1,s2=a['scale']; r=math.radians(a['rot']); w.wcs.cd=np.array([[s1*math.cos(r),-s2*math.sin(r)],[s1*math.sin(r),s2*math.cos(r)]])
    W,H=a['dim']; big=M[sc]['big']; s=big[0]/W
    bx,by,bw,_=M[sc]['box']; bh=bw*1413/2512
    def to_uv(ra,dec):
        x,y=w.wcs_world2pix(np.column_stack([np.atleast_1d(ra),np.atleast_1d(dec)]),1).T
        return ((x-1)*s-bx)/bw, ((H-y)*s-by)/bh
    def to_sky(u,v):
        u=np.atleast_1d(u); v=np.atleast_1d(v); x=(bx+u*bw)/s+1; y=H-(by+v*bh)/s
        return w.wcs_pix2world(np.column_stack([x,y]),1).T
    return to_uv,to_sky
def fitted_mapper(sc):
    F=json.load(open(f'/home/claude/cat/fit-{sc}.json'))
    w=WCS(naxis=2); w.wcs.ctype=['RA---TAN','DEC--TAN']; w.wcs.crval=F['crval']; w.wcs.crpix=[0,0]; w.wcs.cd=np.array(F['cd'])
    # pixel coords here are (u,v) in units of the scene (u right, v down)
    def to_uv(ra,dec):
        x,y=w.wcs_world2pix(np.column_stack([np.atleast_1d(ra),np.atleast_1d(dec)]),0).T; return x,y
    def to_sky(u,v):
        return w.wcs_pix2world(np.column_stack([np.atleast_1d(u),np.atleast_1d(v)]),0).T
    return to_uv,to_sky
def mapper(sc): return avm_mapper(sc) if sc in AVM else fitted_mapper(sc)
