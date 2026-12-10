# Roman First Light 3D (roman.plenitudo.ai)

Static site, no build step. GitHub `knportal/roman-first-light-3d`, branch `main`, is connected to Vercel: every push to `main` goes live in about a minute. Do not deploy with `npx vercel --prod`.

## How we ship
1. Build and test the feature: desktop and phone, no console errors.
2. Summarise what changed, then ask Kenneth: "Want me to commit and push this?"
3. Commit and push only after he says yes. Never push without asking.
4. After pushing, confirm it is live on roman.plenitudo.ai.

Kenneth's Mac copy is in `~/Projects/Roman Telescope/roman-first-light-3d`. He runs `git pull` there before editing locally.

## Pages
- `index.html` + `roman3d.js`: the six Roman first-light scenes in 3D.
- `scale.html`: Cosmic Zoom (Earth to the observable universe), the "Where is this?" fly-out (`/scale#from=<scene>`) and the light-birthday finder (`/scale#born=<year>`).
- `data/cz-*.bin`: SDSS DR18 galaxies and quasars (Int16 xyz, galactic frame, comoving distances). `data/cz-stars.json`: HYG stars for the birthday finder (CC BY-SA 4.0, credited on the page).
