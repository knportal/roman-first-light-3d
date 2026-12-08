/* "Where is Roman, and how does it work?" — three linked 3D views.
   Distances in the orbit view are to scale; Earth and Moon sizes are enlarged.
   The observatory model is built from NASA's published parts list and dimensions;
   proportions that NASA hasn't published are approximate. */
(() => {
  const $ = id => document.getElementById(id);
  const wrap = $('rvWrap'); if (!wrap || !window.THREE) return;
  const canvas = $('rv');
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------- shared helpers ----------------
  function label(text, cls) { const d = document.createElement('div'); d.className = 'rvl ' + (cls || ''); d.textContent = text; $('rvLabels').appendChild(d); return d; }
  const tmp = new THREE.Vector3();
  function placeLabel(el, obj3dOrVec, cam, show = true) {
    if (!show) { el.style.display = 'none'; return; }
    const p = obj3dOrVec.isVector3 ? tmp.copy(obj3dOrVec) : obj3dOrVec.getWorldPosition(tmp);
    p.project(cam);
    const r = canvas.getBoundingClientRect();
    if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.left = ((p.x + 1) / 2 * r.width) + 'px';
    el.style.top = ((1 - p.y) / 2 * r.height) + 'px';
  }
  function lineLoop(points, color, opacity = 1, dashed = false) {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: .25, gapSize: .18, transparent: true, opacity })
                     : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    const l = new THREE.Line(g, m); if (dashed) l.computeLineDistances(); return l;
  }
  // simple orbit controls (drag to rotate, wheel/pinch to zoom)
  function controls(cam, target, state) {
    let down = null, pinch = 0;
    const ptr = new Map();
    canvas.addEventListener('pointerdown', e => { if (active() !== state) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); down = [e.clientX, e.clientY]; state.user = true; });
    addEventListener('pointerup', e => { ptr.delete(e.pointerId); pinch = 0; down = null; });
    canvas.addEventListener('pointermove', e => {
      if (active() !== state || !ptr.has(e.pointerId)) return;
      const prev = ptr.get(e.pointerId); const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) state.dist *= pinch / d; pinch = d; clamp(); return; }
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) return; // let the page scroll
      state.yaw -= dx * .006; state.pitch = Math.max(-1.3, Math.min(1.3, state.pitch + dy * .006));
    });
    canvas.addEventListener('wheel', e => { if (active() !== state || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); state.dist *= Math.exp(e.deltaY * .0015); clamp(); }, { passive: false });
    function clamp() { state.dist = Math.max(state.min, Math.min(state.max, state.dist)); }
    state.apply = () => {
      const cp = Math.cos(state.pitch);
      cam.position.set(target.x + state.dist * cp * Math.sin(state.yaw), target.y + state.dist * Math.sin(state.pitch), target.z + state.dist * cp * Math.cos(state.yaw));
      cam.lookAt(target);
    };
  }

  // ======================================================================
  // VIEW 1: WHERE IT IS  (1 unit = 100,000 km; Sun is along -X)
  // ======================================================================
  const S1 = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(42, 1, .01, 2000), yaw: .55, pitch: .45, dist: 26, min: 6, max: 60, labels: [] };
  {
    const sc = S1.scene;
    sc.add(new THREE.AmbientLight(0x334455, .55));
    const sun = new THREE.DirectionalLight(0xffffff, 1.35); sun.position.set(-100, 0, 0); sc.add(sun);
    // star backdrop
    const sg = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 1500; i++) { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = Math.sqrt(1 - u * u); const v = new THREE.Vector3(rr * Math.cos(th), u, rr * Math.sin(th)).multiplyScalar(400 + Math.random() * 300); sp.push(v.x, v.y, v.z); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sc.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x8899aa, size: 1.2, sizeAttenuation: false })));
    // Earth (enlarged x20: true radius 6,371 km = 0.064 units)
    const EARTH_R = .0637 * 20;
    const earthMat = new THREE.ShaderMaterial({
      uniforms: { sunDir: { value: new THREE.Vector3(-1, 0, 0) } },
      vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 sunDir; varying vec3 vN; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 p = normalize(vP)*2.2; float c = n(p)*.6 + n(p*2.3)*.3 + n(p*5.1)*.1;
          vec3 land = mix(vec3(.18,.42,.2), vec3(.55,.5,.35), smoothstep(.55,.75,c)); vec3 sea = vec3(.05,.2,.5);
          vec3 col = c > .52 ? land : sea; float ice = smoothstep(.8,.95,abs(normalize(vP).y)); col = mix(col, vec3(.92), ice);
          float d = max(dot(normalize(vN), normalize(sunDir)), 0.); vec3 night = vec3(.01,.015,.03);
          gl_FragColor = vec4(mix(night, col, smoothstep(-.05,.25,d)) + vec3(.1,.18,.35)*pow(1.-abs(dot(normalize(vN), vec3(0,0,1))),3.)*.0, 1.); }`
    });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 48), earthMat); sc.add(earth); S1.earth = earth;
    const atm = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.06, 48, 32), new THREE.MeshBasicMaterial({ color: 0x5aa0ff, transparent: true, opacity: .12, side: THREE.BackSide })); sc.add(atm);
    // Moon orbit (384,400 km) and Moon (x20)
    const mo = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; mo.push(new THREE.Vector3(Math.cos(a) * 3.844, 0, Math.sin(a) * 3.844)); }
    sc.add(lineLoop(mo, 0x6b7a90, .5));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(.01737 * 20, 32, 24), new THREE.MeshStandardMaterial({ color: 0xb8b8b0, roughness: 1 })); sc.add(moon); S1.moon = moon;
    // L2: 1.5 million km anti-sunward
    const L2 = new THREE.Vector3(15, 0, 0); S1.L2 = L2;
    const l2m = new THREE.Mesh(new THREE.OctahedronGeometry(.18), new THREE.MeshBasicMaterial({ color: 0xffb547, wireframe: true })); l2m.position.copy(L2); sc.add(l2m); S1.l2m = l2m;
    sc.add(lineLoop([new THREE.Vector3(-30, 0, 0), new THREE.Vector3(18, 0, 0)], 0x3a4660, .7, true));
    // Halo orbit around L2: a loop roughly perpendicular to the Sun–Earth line (illustrative size)
    const halo = []; for (let i = 0; i <= 256; i++) { const a = i / 256 * Math.PI * 2; halo.push(new THREE.Vector3(15 + Math.sin(a) * .9, Math.sin(a) * 3.4, Math.cos(a) * 6.5)); }
    S1.halo = halo; sc.add(lineLoop(halo, 0xffb547, .9));
    // Transfer: ~3-month cruise from Earth to the halo orbit
    const tr = []; for (let i = 0; i <= 200; i++) { const t = i / 200; const x = EARTH_R + (15 - EARTH_R) * (1 - Math.pow(1 - t, 1.6)); tr.push(new THREE.Vector3(x, Math.sin(t * Math.PI) * 1.2 + t * t * 0, -Math.sin(t * Math.PI * .5) * 6.5 + (1 - t) * 0)); }
    S1.transfer = tr; sc.add(lineLoop(tr, 0x9fd8ff, .8, true));
    // Roman marker
    const rm = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); sc.add(rm); S1.roman = rm;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: .25 })); rm.add(glow);
    // Sun direction arrow
    const arr = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-4, 0, 0), 6, 0xffd36b, .6, .35); sc.add(arr);
    S1.labels = [[label('Earth (drawn 20× larger)'), earth], [label('Moon (20× larger)'), moon], [label('L2 · 1.5 million km from Earth', 'gold'), L2],
                 [label('☀ Sun · 150 million km this way', 'sun'), new THREE.Vector3(-10.5, 0, 0)], [label('Roman', 'white'), rm]];
    S1.t = 1; // 0..1 cruise, >1 in halo
  }
  controls(S1.cam, new THREE.Vector3(7, 0, 0), S1);

  // ======================================================================
  // VIEW 2 + 3: THE OBSERVATORY (1 unit = 1 m). Axis of telescope = +Y, Sun on +X side.
  // ======================================================================
  const S2 = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(38, 1, .05, 500), yaw: -.7, pitch: .22, dist: 24, min: 7, max: 45, labels: [] };
  const parts = {}; let deploy = 1, deploying = false;
  {
    const sc = S2.scene;
    sc.add(new THREE.AmbientLight(0x404858, .9));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.4); sun.position.set(30, 6, 4); sc.add(sun);
    const rim = new THREE.DirectionalLight(0x6688cc, .35); rim.position.set(-20, 10, -10); sc.add(rim);
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .6, roughness: .45 });
    const white = new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: .1, roughness: .7 });
    const grey = new THREE.MeshStandardMaterial({ color: 0x8a919c, metalness: .4, roughness: .5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: .3, roughness: .6 });
    const cell = new THREE.MeshStandardMaterial({ color: 0x1b2a55, metalness: .5, roughness: .3, emissive: 0x050a20 });
    const mirror = new THREE.MeshStandardMaterial({ color: 0xdfe8f0, metalness: 1, roughness: .08, side: THREE.DoubleSide });
    const obs = new THREE.Group(); sc.add(obs); S2.obs = obs;
    // Spacecraft bus: NASA gives 4 m wide by 2 m tall
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 2, 6), gold); bus.position.y = 1; obs.add(bus); parts.bus = bus;
    // Instrument carrier + instruments sit on top of the bus, behind the primary mirror
    const carrier = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, .6, 24), grey); carrier.position.y = 2.3; obs.add(carrier); parts.carrier = carrier;
    const wfi = new THREE.Mesh(new THREE.BoxGeometry(1.9, .9, 1.2), white); wfi.position.set(-.35, 2.95, .3); obs.add(wfi); parts.wfi = wfi;
    const cgi = new THREE.Mesh(new THREE.BoxGeometry(.8, .6, .7), new THREE.MeshStandardMaterial({ color: 0x9fb4d8, roughness: .6 })); cgi.position.set(1.05, 2.85, -.6); obs.add(cgi); parts.cgi = cgi;
    // Primary mirror: 2.4 m across, faces up the barrel
    const pmGeo = new THREE.SphereGeometry(6, 64, 8, 0, Math.PI * 2, 0, Math.asin(1.2 / 6));
    const pm = new THREE.Mesh(pmGeo, mirror); pm.rotation.x = Math.PI; pm.position.y = 3.55 + 6; obs.add(pm); parts.pm = pm;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(.28, 24), dark); hole.rotation.x = -Math.PI / 2; hole.position.y = 3.62; obs.add(hole);
    // Outer barrel assembly
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 5.2, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfc5cc, metalness: .3, roughness: .6, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    barrel.position.y = 3.3 + 2.6; obs.add(barrel); parts.barrel = barrel;
    // Secondary mirror on struts
    const sm = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 32), mirror); sm.position.y = 7.4; obs.add(sm); parts.sm = sm;
    const strut = (a, b) => { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, d.length(), 6), grey);
      m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); obs.add(m); };
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5; strut(new THREE.Vector3(Math.cos(a) * 1.6, 5.2, Math.sin(a) * 1.6), new THREE.Vector3(Math.cos(a) * .3, 7.42, Math.sin(a) * .3)); }
    // Solar Array Sun Shield: panels on the Sun-facing side that both power and shade the observatory
    const sass = new THREE.Group(); obs.add(sass); parts.sass = sass; S2.sassPanels = [];
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.Group(); const a = (i - 1) * .62;
      pg.position.set(Math.cos(a) * 1.75, 2.2, Math.sin(a) * 1.75); pg.rotation.y = -a; sass.add(pg);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(.06, 5.4, 1.15), cell); panel.position.y = 2.7; pg.add(panel);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(.07, 5.45, 1.2), new THREE.MeshStandardMaterial({ color: 0x6a5a30, metalness: .5, roughness: .5, wireframe: true })); frame.position.y = 2.7; pg.add(frame);
      S2.sassPanels.push(pg);
    }
    // Deployable aperture cover: a visor hinged on the Sun side of the barrel top
    const visorPivot = new THREE.Group(); visorPivot.position.set(1.65, 8.5, 0); obs.add(visorPivot); parts.visor = visorPivot;
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.8, 40, 1, true, Math.PI / 2 - Math.PI / 2.2, Math.PI / 1.1), new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: .2, roughness: .7, side: THREE.DoubleSide }));
    visor.position.set(-1.65, 1.4, 0); visorPivot.add(visor);
    // High-gain antenna: 1.7 m (5.6 ft) dish on a boom from the bus, on the side away from the Sun
    const hgaPivot = new THREE.Group(); hgaPivot.position.set(-1.8, .9, 0); obs.add(hgaPivot); parts.hga = hgaPivot;
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.6, 8), grey); boom.rotation.z = Math.PI / 2; boom.position.x = -.8; hgaPivot.add(boom);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 6, 0, Math.PI * 2, 0, Math.asin(.85 / 1.4)), new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: .2, roughness: .55, side: THREE.DoubleSide }));
    dish.rotation.z = Math.PI / 2; dish.position.x = -1.6 - 1.4 + .3; hgaPivot.add(dish);
    // Lower instrument sun shade flaps
    const liss = new THREE.Group(); obs.add(liss); parts.liss = liss;
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.1, 1.6), gold); f.position.set(2.05, 2.7, s * .9); f.rotation.y = s * .25; liss.add(f); }
    // Sun direction arrow in model view
    sc.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(6, 4.5, 0), 3, 0xffd36b, .5, .3));
    S2.sunLabel = label('☀ To the Sun', 'sun');
    // -------- light path (view 3) --------
    const rays = new THREE.Group(); obs.add(rays); S2.rays = rays;
    const rayMat = new THREE.LineBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .95 });
    S2.rayPaths = [];
    for (const x of [-1.05, -.6, .6, 1.05]) for (const z of [0]) {
      // star light comes straight down the barrel, hits the primary, converges to the secondary,
      // bounces back down through the hole in the primary, then into the WFI (tertiary + detectors)
      const pts = [new THREE.Vector3(x, 11.5, z), new THREE.Vector3(x, 3.6 + (x * x) / 12, z), new THREE.Vector3(x * .22, 7.35, z), new THREE.Vector3(0, 3.6, 0), new THREE.Vector3(-.15, 2.95, .3), new THREE.Vector3(-.8, 3.2, .3)];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0); // straight segments
      S2.rayPaths.push(pts);
      const geo = new THREE.BufferGeometry().setFromPoints(pts); const ln = new THREE.Line(geo, rayMat); rays.add(ln);
    }
    // photons running along the path
    S2.photons = []; for (let i = 0; i < 12; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); rays.add(p); S2.photons.push({ m: p, k: i % 4, t: i / 12 }); }
    // detector array (18 chips, 6 x 3, shown above the WFI in the light view)
    const fpa = new THREE.Group(); fpa.position.set(-.35, 3.45, .3); obs.add(fpa); S2.fpa = fpa;
    for (let c = 0; c < 6; c++) for (let r = 0; r < 3; r++) { const chip = new THREE.Mesh(new THREE.BoxGeometry(.16, .02, .16), new THREE.MeshStandardMaterial({ color: 0x3a3f6e, emissive: 0x111a44, metalness: .6, roughness: .3 }));
      chip.position.set((c - 2.5) * .19, Math.abs(c - 2.5) * .02, (r - 1) * .19 + (c === 0 || c === 5 ? .05 : c === 1 || c === 4 ? .02 : 0)); fpa.add(chip); }
    rays.visible = false; fpa.visible = false;
    // part labels
    S2.partInfo = {
      visor: ['Deployable aperture cover', 'A visor-like sunshade that swung open after launch. It keeps stray sunlight out of the telescope.'],
      barrel: ['Outer barrel assembly', 'Shields the telescope from stray light and holds it at a steady temperature.'],
      sass: ['Solar Array Sun Shield', 'Solar panels on the Sun-facing side that both power and shade the observatory. They deployed 1 hour 23 minutes after launch.'],
      pm: ['Primary mirror · 2.4 m', 'The same size as Hubble\'s main mirror but under a quarter of its weight: 186 kg. It is one of 10 mirrors in the telescope.'],
      sm: ['Secondary mirror', 'Bounces the light from the primary back down through a hole in the centre of the primary mirror, towards the instruments.'],
      wfi: ['Wide Field Instrument', 'A 300-megapixel near-infrared camera: 18 detectors of 4,096 × 4,096 pixels, 8 filters from 0.48 to 2.3 microns, and a 0.8° × 0.4° view, about 100 times Hubble\'s.'],
      cgi: ['Coronagraph Instrument', 'A technology demonstration that blocks a star\'s glare with flexible mirrors, to test imaging planets around other stars.'],
      carrier: ['Instrument carrier', 'Holds both instruments and joins the telescope to the spacecraft.'],
      bus: ['Spacecraft bus', '4 m wide and 2 m tall, 3,800 kg. It provides power, steering, propulsion, data storage and communications.'],
      hga: ['High-gain antenna', 'A 1.7 m (5.6 ft) dish weighing just 11 kg. It sends home about 1.4 terabytes a day, far more than Webb or Hubble.'],
      liss: ['Lower instrument sun shade', 'Deployable flaps that help shade the instruments from sunlight.']
    };
    S2.labels = Object.keys(S2.partInfo).map(k => { const el = label(S2.partInfo[k][0], 'part'); el.dataset.p = k; el.setAttribute('role', 'button'); el.tabIndex = 0; return [el, parts[k]]; });
    S2.labelAnchors = { visor: new THREE.Vector3(.2, 9.9, 0), barrel: new THREE.Vector3(-1.65, 6.5, .2), sass: new THREE.Vector3(1.9, 6.8, 0), pm: new THREE.Vector3(-1, 3.7, 1), sm: new THREE.Vector3(0, 7.5, 0), wfi: new THREE.Vector3(-.9, 3.1, .9),
      cgi: new THREE.Vector3(1.3, 2.9, -.9), carrier: new THREE.Vector3(1.6, 2.3, 1), bus: new THREE.Vector3(0, .6, 2), hga: new THREE.Vector3(-3.4, .9, 0), liss: new THREE.Vector3(2.1, 2.2, 1.2) };
  }
  controls(S2.cam, new THREE.Vector3(0, 5, 0), S2);
  function setDeploy(t) {
    deploy = t; const e = t; // 0 = launch configuration (folded), 1 = deployed
    S2.sassPanels.forEach((pg, i) => { pg.children.forEach(c => c.position.y = 2.7 * (.35 + .65 * e)); pg.rotation.z = -(1 - e) * .0; pg.scale.y = .35 + .65 * e; });
    parts.visor.rotation.z = (1 - e) * 1.35;
    parts.hga.rotation.z = (1 - e) * -1.4;
    parts.liss.children.forEach((f, i) => f.rotation.y = (i ? 1 : -1) * (.25 + (1 - e) * 1.2));
  }
  setDeploy(1);

  // ---------------- tabs, captions ----------------
  const VIEWS = {
    where: { S: S1, title: 'Where Roman is', text: 'Roman orbits a point in space called L2, 1.5 million km from Earth on the side away from the Sun, about four times farther than the Moon. It took about three months to get there after launch on Aug. 30, 2026. There it loops around L2 while keeping pace with Earth around the Sun, with the Sun, Earth and Moon all on one side so the sunshield can block them. Distances here are to scale; Earth and the Moon are drawn 20 times larger, and the loop is a typical L2 orbit shape since NASA hasn\'t published Roman\'s exact loop size.' },
    build: { S: S2, title: 'How it is built', text: 'About the size of a tour bus. Tap a label to learn what each part does, or replay the deployment: for launch the solar panels, visor and antenna were folded flat, then opened in space. Proportions are approximate where NASA hasn\'t published exact sizes.' },
    light: { S: S2, title: 'How light travels through it', text: 'Starlight enters the barrel and hits the 2.4 m primary mirror, which focuses it onto the small secondary mirror. That bounces it back down through a hole in the primary into the instruments, where more mirrors and a filter wheel deliver it to the 18 detectors of the Wide Field Instrument. Roman can\'t point closer than 54° to the Sun, which keeps the shaded side between the Sun and the optics.' }
  };
  let view = 'where';
  const active = () => VIEWS[view].S;
  function setView(v) {
    view = v; document.querySelectorAll('.rvTab').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
    $('rvT').textContent = VIEWS[v].title; $('rvP').textContent = VIEWS[v].text;
    const light = v === 'light';
    S2.rays.visible = light; S2.fpa.visible = light;
    parts.barrel.material.opacity = light ? .18 : 1; parts.barrel.material.depthWrite = !light;
    parts.visor.children[0].material.transparent = light; parts.visor.children[0].material.opacity = light ? .25 : 1;
    S2.sassPanels.forEach(pg => pg.visible = !light);
    $('rvDeploy').hidden = v !== 'build'; $('rvPlay').hidden = v !== 'where';
    if (v === 'light') { S2.yaw = -.25; S2.pitch = .12; S2.dist = 17 * fit; }
    if (v === 'build') { S2.yaw = -.7; S2.pitch = .22; S2.dist = 24 * fit; }
    $('rvClock').hidden = v !== 'where';
    $('rvInfo').hidden = true;
    S1.labels.forEach(([el]) => el.style.display = 'none'); S2.labels.forEach(([el]) => el.style.display = 'none'); S2.sunLabel.style.display = 'none';
  }
  document.querySelectorAll('.rvTab').forEach(b => b.onclick = () => setView(b.dataset.v));
  $('rvDeploy').onclick = () => { deploying = true; setDeploy(0); S2.dt = 0; };
  $('rvPlay').onclick = () => { S1.t = 0; S1.user = false; };
  $('rvLabels').addEventListener('click', e => { const el = e.target.closest('.part'); if (!el) return; const [t, d] = S2.partInfo[el.dataset.p]; $('rvInfoT').textContent = t; $('rvInfoP').textContent = d; $('rvInfo').hidden = false; });
  $('rvLabels').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.click(); });
  $('rvInfoX').onclick = () => $('rvInfo').hidden = true;

  // ---------------- loop (only while visible) ----------------
  let visible = false, last = performance.now();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(frame); } }).observe(wrap);
  let fit = 1;
  function resize() { const r = canvas.getBoundingClientRect(); ren.setSize(r.width, r.height, false); [S1.cam, S2.cam].forEach(c => { c.aspect = r.width / r.height; c.updateProjectionMatrix(); });
    const nf = Math.max(1, 1.3 / (r.width / r.height)); // pull the camera back on tall, narrow screens
    if (!S1.user) S1.dist = 26 * nf; if (!S2.user) S2.dist *= nf / fit; fit = nf; S1.max = 60 * nf; S2.max = 45 * nf; }
  new ResizeObserver(resize).observe(canvas);
  function frame(now) {
    if (!visible) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const V = VIEWS[view], S = V.S;
    if (S === S1) {
      // cruise for ~3 months (shown in ~8 s), then loop around L2 (a loop takes roughly 6 months, shown in ~16 s)
      S1.t += dt * (reduce ? 10 : 1) / (S1.t < 1 ? 8 : 16);
      let p, day;
      if (S1.t < 1) { const f = S1.t, k = f * (S1.transfer.length - 1), i = Math.floor(k); p = S1.transfer[i].clone().lerp(S1.transfer[Math.min(i + 1, S1.transfer.length - 1)], k - i); day = Math.round(f * 92); $('rvClock').textContent = `Cruise to L2 · day ${day} after launch`; }
      else { const f = (S1.t - 1) % 1, k = f * (S1.halo.length - 1), i = Math.floor(k); p = S1.halo[i].clone().lerp(S1.halo[Math.min(i + 1, S1.halo.length - 1)], k - i); $('rvClock').textContent = 'In its looping orbit around L2'; }
      S1.roman.position.copy(p);
      const ma = now / 1000 * .08; S1.moon.position.set(Math.cos(ma) * 3.844, 0, Math.sin(ma) * 3.844);
      S1.earth.rotation.y += dt * .25; S1.l2m.rotation.y += dt * .6;
      if (!S1.user && !reduce) S1.yaw += dt * .03;
      S1.apply(); ren.render(S1.scene, S1.cam);
      S1.labels.forEach(([el, o]) => placeLabel(el, o, S1.cam));
    } else {
      if (deploying) { S2.dt += dt / 3.5; setDeploy(Math.min(1, Math.max(0, S2.dt))); if (S2.dt >= 1) deploying = false; }
      if (view === 'light') S2.photons.forEach(ph => { ph.t = (ph.t + dt * .22) % 1; const P = S2.rayPaths[ph.k]; const segs = P.length - 1, k = ph.t * segs, i = Math.floor(k); ph.m.position.copy(P[i]).lerp(P[Math.min(i + 1, segs)], k - i); });
      if (!S2.user && !reduce) S2.yaw += dt * .12;
      S2.apply(); ren.render(S2.scene, S2.cam);
      const boxes = [];
      S2.labels.forEach(([el, o]) => { const a = S2.labelAnchors[el.dataset.p]; const show = view === 'build' || ['pm', 'sm', 'wfi', 'cgi'].includes(el.dataset.p);
        placeLabel(el, a.clone().applyMatrix4(S2.obs.matrixWorld), S2.cam, show);
        if (el.style.display === 'block'){ const x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = el.offsetWidth || 120, b = [x - w / 2 - 4, y - 30, x + w / 2 + 4, y - 4];
          if (boxes.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) el.style.display = 'none'; else boxes.push(b); } });
      placeLabel(S2.sunLabel, new THREE.Vector3(8.8, 4.5, 0), S2.cam);
    }
    requestAnimationFrame(frame);
  }
  setView('where');
})();
