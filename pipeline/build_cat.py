import json, sys
from astropy.cosmology import Planck18
sc=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 50
d=json.load(open(f'ned-{sc}.json'))['inside']
allv=[]
for o in d:
    z=o['z']; lb=round(float(Planck18.lookback_time(z).value)*1000) if (z and z>0.0005) else None
    allv.append([o['u'],o['v'],o['name'],o['type'],round(z,5) if z is not None else None,lb,o['refs'],o['spectra']])
# curated: everything with a real type first (named objects), then most-referenced
order=sorted(range(len(allv)),key=lambda i:(allv[i][3]=='',-allv[i][6]))
cur=[]
for i in order[:N]:
    o=allv[i]; cur.append([o[0],o[1],o[2],o[3],None,o[6],o[7],i])
out=dict(total=len(allv),counts={},objs=cur,all=allv)
p=f'/home/claude/roman-first-light-3d/data/catalog-{sc}.json'; json.dump(out,open(p,'w'),separators=(',',':'),ensure_ascii=False)
print(sc,len(allv),'curated',len(cur))
