import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.feature import peak_local_max, blob_log

SRC = sys.argv[1]; OUT = sys.argv[2]
SCENES = ['carina', 'orion', 'galactic-center', 'lmc', 'fornax-a', 'abell3128']
GALAXY_SCENES = {'fornax-a', 'abell3128'}
summary = {}

for s in SCENES:
    im = Image.open(f'{SRC}/{s}-hr.jpg').convert('RGB')
    W, H = im.size
    a = np.asarray(im).astype(np.float32) / 255
    lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)

    # Starless layer: grey opening removes small bright points, keeps gas, dust and big galaxies
    sc = W / 2512; k = int(round(7 * sc)) | 1
    op = np.stack([ndi.grey_opening(a[..., c], size=(k, k)) for c in range(3)], -1)
    op = ndi.gaussian_filter(op, (1.2 * sc, 1.2 * sc, 0))
    bgim = Image.fromarray((np.clip(op, 0, 1) * 255).astype(np.uint8)); orim = Image.fromarray((a * 255).astype(np.uint8))
    for tw, suf in ((4096, '-hd'), (2048, '')):
        tw2 = min(tw, W); th2 = round(tw2 * 9 / 16)
        bgim.resize((tw2, th2), Image.LANCZOS).save(f'{OUT}/{s}-bg{suf}.jpg', quality=86)
        orim.resize((tw2, th2), Image.LANCZOS).save(f'{OUT}/{s}{suf}.jpg', quality=86)
    del bgim, orim

    oplum = op @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    resid = np.clip(lum - oplum, 0, None)
    r1 = ndi.gaussian_filter(resid, 0.8 * sc)
    med = np.median(r1); mad = np.median(np.abs(r1 - med)) * 1.4826 + 1e-4
    pk = peak_local_max(r1, min_distance=2, threshold_abs=min(med + 5 * mad, 0.035), exclude_border=3)
    flux = r1[pk[:, 0], pk[:, 1]]
    # colour from original pixels (3x3 mean)
    am = ndi.uniform_filter(a, (3, 3, 1))
    col = am[pk[:, 0], pk[:, 1]]
    br = (col[:, 2] + 1e-3) / (col[:, 0] + 1e-3)
    cats = np.digitize(br, [0.75, 0.95, 1.15])  # 0 red,1 yellow,2 white,3 blue
    names = ['Red / cool', 'Yellow-orange', 'White', 'Blue / hot']
    colour_mix = {names[i]: int((cats == i).sum()) for i in range(4)}
    bright = {'Bright': int((flux > 0.3).sum()), 'Medium': int(((flux > 0.1) & (flux <= 0.3)).sum()),
              'Faint': int((flux <= 0.1).sum())}

    order = np.argsort(-flux)[:16000]
    stars = []
    for i in order:
        y, x = pk[i]; c = col[i]
        m = c.max() + 1e-6
        stars.append([round(x / W, 4), round(y / H, 4), round(float(flux[i]), 3),
                      int(c[0] / m * 255), int(c[1] / m * 255), int(c[2] / m * 255)])

    # Extended sources (galaxies) in galaxy fields
    galaxies = []
    if False:
        half = ndi.zoom(lum, 0.5, order=1)
        bl = blob_log(half, min_sigma=2.5, max_sigma=40, num_sigma=12, threshold=0.04, overlap=0.3)
        for y, x, sg in bl:
            if sg >= 3.0:
                galaxies.append([round(float(x) * 2 / W, 4), round(float(y) * 2 / H, 4), round(float(sg) * 2 * 1.414, 1)])

    # Gas & dust maps
    big = ndi.gaussian_filter(oplum, 60)
    dust = float(((oplum < 0.55 * big) & (big > 0.08)).mean())
    sat = op.max(-1) - op.min(-1)
    gas = sat > 0.12
    redgas = float((gas & (op[..., 0] > op[..., 2] * 1.15)).mean())
    bluegas = float((gas & (op[..., 2] > op[..., 0] * 1.15)).mean())

    # depth map: smooth gas brightness
    d = ndi.gaussian_filter(oplum, 8)
    d = (d - d.min()) / (np.ptp(d) + 1e-6)
    pass

    json.dump(stars, open(f'{OUT}/{s}-stars.json', 'w'), separators=(',', ':'))
    summary[s] = dict(points=int(len(pk)), colour_mix=colour_mix, brightness=bright,
                      extended=len(json.load(open(f'{OUT}/{s}-galaxies.json'))), dust=round(dust * 100, 1),
                      red_gas=round(redgas * 100, 1), blue_gas=round(bluegas * 100, 1),
                      bg_mean=round(float(oplum.mean()), 3))
    print(s, summary[s], flush=True)

json.dump(summary, open(f'{OUT}/summary.json', 'w'), indent=1)
