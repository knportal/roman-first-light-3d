# Image pipeline

How the scenes in `data/` are made from NASA's public Roman images.

1. **Source images.** Download each image's ~6000 px "base" JPG from its NASA asset page
   (`https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/...`).
   `crop_boxes.json` records where each scene's 16:9 framing sits inside that file.
2. **Crop.** Cut the box from `crop_boxes.json` (height = width × 1413/2512) and save it as `<scene>-hr.jpg`.
3. **Analyse.** `python3 analyze.py <dir with *-hr.jpg> ../data` builds, per scene:
   star-free background, 4096 px and 2048 px textures, a detected star list (`-stars.json`)
   and the summary numbers in `summary.json`. Depth maps are smoothed from the background.
4. **Close-ups.** `locate_closeups.py` finds where NASA's close-up images sit inside each scene.
   Only use positions that are checked by eye; small matches are unreliable.

Requires Python 3 with numpy, scipy, scikit-image, Pillow and opencv-python.

## Catalogued objects (NED)

NASA embeds sky coordinates (AVM metadata) in most release JPGs. `ned_catalog.py` reads them,
queries NASA/IPAC's NED (TAP service, `NEDTAP.objdir`) for every catalogued object inside each
scene's frame and projects them onto the scene. `curate_catalog.py` picks the best-studied ones,
writes plain-English details (lookback time from redshift via astropy's Planck18 cosmology) and
saves `data/catalog-<scene>.json`. Currently Fornax A and Abell 3128. Carina and the Milky Way
core also carry coordinates but need SIMBAD (objects inside our galaxy); Orion and the LMC
images carry no coordinates and would need plate solving.
