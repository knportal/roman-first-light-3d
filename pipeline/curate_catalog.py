import json
from astropy.cosmology import Planck18
R=json.load(open('/home/claude/cat/ned_raw.json'))
T={'G':'Galaxy','QSO':'Quasar','SN':'Supernova','GClstr':'Galaxy cluster','GPair':'Galaxy pair','GTrpl':'Galaxy triple','GGroup':'Galaxy group',
   'RadioS':'Radio source','IrS':'Infrared source','UvS':'Ultraviolet source','XrayS':'X-ray source','*':'Star','PofG':'Part of a galaxy','EmLS':'Emission-line source','G_Lens':'Lensed galaxy','Q_Lens':'Lensed quasar','GammaS':'Gamma-ray source'}
def when(z):
    t=Planck18.lookback_time(z).value*1000  # Myr
    return f"light left it about {t/1000:.1f} billion years ago" if t>=1000 else f"light left it about {round(t,-1):.0f} million years ago"
out={}
for sc,d in R.items():
    objs=d['inside']; counts={}
    for o in objs: counts[T.get(o['type'],'Other')]=counts.get(T.get(o['type'],'Other'),0)+1
    sel=[]; seen=set()
    def add(o,detail):
        if o['name'] in seen: return
        seen.add(o['name']); sel.append([o['u'],o['v'],o['name'],T.get(o['type'],'Other'),detail,o['refs'],o['spectra']])
    for o in objs:
        z=o['z']; t=o['type']
        if sc=='fornax-a':
            if t=='SN': add(o,f"An exploding star spotted here in {o['name'][3:7]}. NGC 1316 has hosted several well-studied supernovae; this marks where it appeared, not something visible today."); continue
            if z is not None and z<0.012 and t=='G': add(o,"A galaxy in the Fornax cluster, about 65 million light-years away."); continue
            if t=='QSO' and z: add(o,f"A quasar: a far-off galaxy whose central supermassive black hole is feeding and shining brightly. Redshift {z:.3f}, so {when(z)}."); continue
            if t=='G' and z and o['refs']>=8: add(o,f"A background galaxy far behind Fornax A. Redshift {z:.3f}, so {when(z)}."); continue
        else:
            if t=='GClstr': add(o,"The cluster itself, as catalogued." + (f" Redshift {z:.3f}, so {when(z)}." if z else "")); continue
            if t=='QSO' and z: add(o,f"A quasar: a far-off galaxy whose central supermassive black hole is feeding and shining brightly. Redshift {z:.3f}, so {when(z)}."); continue
            if t=='G' and z:
                if 0.05<=z<=0.072 and o['refs']>=14: add(o,f"A member galaxy of Abell 3128 with a measured redshift of {z:.3f}, so {when(z)}."); continue
                if z<0.05 and o['refs']>=10: add(o,f"A foreground galaxy, closer to us than the cluster. Redshift {z:.3f}, so {when(z)}."); continue
                if z>0.072 and o['refs']>=12: add(o,f"A background galaxy far behind the cluster. Redshift {z:.3f}, so {when(z)}."); continue
    sel=sel[:60]
    out[sc]=dict(total=len(objs),counts=dict(sorted(counts.items(),key=lambda x:-x[1])),objs=sel)
    print(sc,len(objs),out[sc]['counts']); print('  selected',len(sel))
    for s in sel[:8]: print('   ',s[2],s[3],s[4][:80])
    json.dump(out[sc],open(f'/home/claude/roman-first-light-3d/data/catalog-{sc}.json','w'),separators=(',',':'),ensure_ascii=False)
