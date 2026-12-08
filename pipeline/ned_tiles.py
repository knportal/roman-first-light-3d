import sys, json, csv, io, subprocess, math, numpy as np, time, re
sys.path.insert(0,'/home/claude/cat'); from wcs_scenes import mapper
def tap(q):
    out=subprocess.run(['curl','-s','-m','75','https://ned.ipac.caltech.edu/tap/sync','--data-urlencode','REQUEST=doQuery','--data-urlencode','LANG=ADQL','--data-urlencode','FORMAT=csv','--data-urlencode','QUERY='+q],capture_output=True,text=True).stdout
    r=list(csv.DictReader(io.StringIO(out)))
    if r and 'ra' not in r[0]: return None
    return r
sc=sys.argv[1]; minref=int(sys.argv[2]); nx,ny=int(sys.argv[3]),int(sys.argv[4])
to_uv,to_sky=mapper(sc)
seen={}; t0=time.time(); fails=0
for i in range(nx):
    for j in range(ny):
        uc,vc=(i+.5)/nx,(j+.5)/ny
        ra,dec=to_sky([uc,i/nx],[vc,j/ny]); c=(ra[0],dec[0])
        rad=math.hypot((ra[1]-c[0])*math.cos(math.radians(c[1])),dec[1]-c[1])*1.05
        rows=tap(f"SELECT prefname,ra,dec,prefphytype,z,n_crosref,n_spectra FROM NEDTAP.objdir WHERE CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',{c[0]},{c[1]},{rad}))=1 AND n_crosref>={minref}")
        if rows is None: fails+=1; print('tile fail',i,j,flush=True); continue
        for r in rows: seen[r['prefname']]=r
        print(f'tile {i},{j} rows {len(rows)} total {len(seen)} t={time.time()-t0:.0f}s',flush=True)
rows=list(seen.values())
u,v=to_uv(np.array([float(r['ra']) for r in rows]),np.array([float(r['dec']) for r in rows]))
inside=[dict(name=r['prefname'],type=r['prefphytype'] or '',z=float(r['z']) if r['z'] else None,refs=int(r['n_crosref']),spectra=int(r['n_spectra'] or 0),u=round(float(uu),4),v=round(float(vv),4))
        for r,uu,vv in zip(rows,u,v) if 0.01<uu<0.99 and 0.01<vv<0.99]
inside.sort(key=lambda o:-o['refs'])
json.dump(dict(inside=inside,fails=fails),open(f'/home/claude/cat/ned-{sc}.json','w'))
import collections
print(sc,'inside',len(inside),'fails',fails); print(collections.Counter(o['type'] for o in inside).most_common(20))
for o in inside[:25]: print('  ',o['name'],o['type'],o['refs'],o['u'],o['v'])
