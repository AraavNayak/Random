// Terrains (G) and lighting (L): ground, sky, props, weather.
// ══════════════════════════════════════════════════
//  Terrains (G) and lighting (L)
//  Purely cosmetic: they restyle the ground, road, kerbs, barriers, gantries,
//  scatter themed props and weather, and set the sky, sun, shadows and fog.
//  Kart handling and CPU difficulty are untouched.
// ══════════════════════════════════════════════════
const ENV = {
  road: null, ground: null, kerbs: [], barriers: [], gantryBars: [], gantryLights: [], pylons: [], stands: [],
  ambient: null, sun: null, fills: [], sky: null, stars: null, earth: null, props: null, weather: null,
  theme: 'neon', light: 'night', campus: null, sunDir: null,
};
const THEMES = {
  neon:    { name: 'NEON CITY', ground: 0x111622, tex: 'grid',     road: 0x2a1a0a, kerb: [[0.9, 0.1, 0.1], [1, 1, 1]],     barrier: [0xee2222, 0xffffff], stand: 0x223344,
             gantry: [0xff00aa, 0x00ffcc, 0xaa00ff, 0xff8800, 0x00aaff], pylons: true, weather: null, fogMul: 1, tint: null },
  snow:    { name: 'SNOW PEAKS', ground: 0xffffff, tex: 'snow',    road: 0x3c4553, kerb: [[0.12, 0.42, 0.95], [1, 1, 1]],  barrier: [0x2a6fe0, 0xffffff], stand: 0x6b4a32,
             gantry: [0xbfe9ff, 0x7fd4ff, 0xffffff], weather: 'snow', fogMul: 1.6, tint: 0xdfe9f5 },
  desert:  { name: 'DESERT', ground: 0xffffff, tex: 'sand',        road: 0x5c4c3e, kerb: [[0.85, 0.35, 0.1], [1, 0.95, 0.85]], barrier: [0xd2691e, 0xf5deb3], stand: 0x8b5a2b,
             gantry: [0xffb347, 0xffd27f], weather: 'dust', fogMul: 1.3, tint: 0xf0d6a4 },
  volcano: { name: 'VOLCANO', ground: 0xffffff, tex: 'rock',       road: 0x231e1b, kerb: [[1, 0.35, 0], [0.16, 0.13, 0.11]], barrier: [0xff4500, 0x2b2522], stand: 0x2b2522,
             gantry: [0xff3300, 0xff8800], weather: 'embers', fogMul: 1.25, tint: 0x8a2a10 },
  forest:  { name: 'FOREST', ground: 0xffffff, tex: 'grass',       road: 0x3b3d40, kerb: [[0.9, 0.1, 0.1], [1, 1, 1]],     barrier: [0x2e7d32, 0xffffff], stand: 0x5d4037,
             gantry: [0xfff1a8, 0xffd27f], weather: 'leaves', fogMul: 1.25, tint: 0xcfe0c0 },
  moon:    { name: 'MOON BASE', ground: 0xffffff, tex: 'regolith', road: 0x34343a, kerb: [[0.95, 0.95, 0.95], [0.25, 0.25, 0.3]], barrier: [0xdddddd, 0x555560], stand: 0xaaaaaa,
             gantry: [0x00f7ff, 0xffffff], weather: null, fogMul: 0.12, tint: null, space: true },
};
THEMES.campus = { name: 'UC BERKELEY', ground: 0x6b7350, tex: 'grass', road: 0x6a6966, kerb: [[0.0, 0.032, 0.125], [0.98, 0.46, 0.008]],
                  barrier: [0x003262, 0xfdb515], stand: 0x003262, gantry: [0xfdb515], weather: null, fogMul: 0.32, tint: null };
const THEME_ORDER = ['neon', 'snow', 'desert', 'volcano', 'forest', 'moon'];
const LIGHTS = {
  day:      { name: 'DAY',      top: 0x2f6fd0, hor: 0xbfd9f2, sun: 0xfff2df, sunI: 1.8, elev: 55, azim: 35,  amb: 0xcfd8e6, ambI: 0.55, fog: 0.0035, exp: 1.0,  neon: 0.45, fill: 0,   gantry: 0.3, stars: false, bright: 1 },
  sunset:   { name: 'SUNSET',   top: 0x2b3a78, hor: 0xff9457, sun: 0xffa060, sunI: 1.5, elev: 7,  azim: 250, amb: 0xffc9a0, ambI: 0.45, fog: 0.006,  exp: 1.05, neon: 0.8,  fill: 0.3, gantry: 1,   stars: false, bright: 0.7 },
  overcast: { name: 'OVERCAST', top: 0x7d8994, hor: 0xc9d0d6, sun: 0xe8eef3, sunI: 0.5, elev: 60, azim: 120, amb: 0xdfe4e8, ambI: 0.9,  fog: 0.008,  exp: 1.0,  neon: 0.55, fill: 0,   gantry: 0.4, stars: false, bright: 0.85 },
  dusk:     { name: 'DUSK',     top: 0x0e1640, hor: 0x7a4a8f, sun: 0xb08cff, sunI: 0.45, elev: 3, azim: 290, amb: 0x6a5a9a, ambI: 0.5,  fog: 0.009,  exp: 1.1,  neon: 1.2,  fill: 1.2, gantry: 2,   stars: true,  bright: 0.35 },
  night:    { name: 'NIGHT',    top: 0x05000c, hor: 0x14062a, sun: 0xffeedd, sunI: 0.6, elev: 50, azim: 30,  amb: 0x221133, ambI: 0.8,  fog: 0.012,  exp: 1.2,  neon: 1.5,  fill: 2,   gantry: 3,   stars: true,  bright: 0.1 },
};
const LIGHT_ORDER = ['day', 'sunset', 'overcast', 'dusk', 'night'];

function envRng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function srgbCol(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
// Neon keeps the game's original raw colours; the new terrains use true sRGB colours
function themeCol(hex) { return ENV.theme === 'neon' ? new THREE.Color(hex) : srgbCol(hex); }

// ── ground textures (drawn once per terrain) ──
const groundTexCache = {};
function groundTexture(kind) {
  if (groundTexCache[kind]) return groundTexCache[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), R = envRng(kind.length * 977);
  const noise = (base, amp, n, size = 2) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { const v = (R() - 0.5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(R() * 256, R() * 256, size, size); }
  };
  let emissive = null;
  if (kind === 'grid') {
    noise('#e6e6ee', 0.1, 4000);        // near-white so the original dark neon ground colour shows through unchanged
    g.strokeStyle = 'rgba(120,255,255,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  } else if (kind === 'snow') {
    noise('#eef3fa', 0.12, 9000);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(170,200,235,${0.15 + R() * 0.2})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 6 + R() * 18, 2 + R() * 5, R() * 3, 0, 7); g.fill(); }
  } else if (kind === 'sand') {
    noise('#d6b077', 0.16, 9000);
    g.strokeStyle = 'rgba(150,105,55,0.22)'; g.lineWidth = 2;
    for (let y = 0; y < 256; y += 12) { g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 20 + y) * 3); g.stroke(); }
  } else if (kind === 'rock') {
    noise('#1e1916', 0.22, 9000);
    const ecv = document.createElement('canvas'); ecv.width = ecv.height = 256; const e = ecv.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, 256, 256);
    for (const ctx of [g, e]) {                     // glowing cracks
      ctx.strokeStyle = ctx === g ? 'rgba(255,90,0,0.7)' : 'rgba(255,120,20,1)'; ctx.lineWidth = 3.5;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); let x = R() * 256, y = R() * 256; ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; ctx.lineTo(x, y); } ctx.stroke(); }
    }
    emissive = new THREE.CanvasTexture(ecv); emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping; emissive.encoding = THREE.sRGBEncoding;
  } else if (kind === 'grass') {
    noise('#4a7431', 0.15, 6000);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${50 + R() * 60},${100 + R() * 70},${25 + R() * 30},0.4)`; g.fillRect(R() * 256, R() * 256, 1, 2 + R() * 4); }
  } else if (kind === 'regolith') {
    noise('#8a8a8c', 0.2, 9000);
    for (let i = 0; i < 25; i++) { const x = R() * 256, y = R() * 256, r = 3 + R() * 10; g.strokeStyle = 'rgba(40,40,45,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(50, 50); t.encoding = THREE.sRGBEncoding;
  if (emissive) { t.repeat.set(30, 30); emissive.repeat.set(30, 30); }
  groundTexCache[kind] = { map: t, emissive };
  return groundTexCache[kind];
}

// ── sky dome with sun glow, stars, the Earth (moon terrain) ──
function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
                sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, sunAmt: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, hor, bot, sunCol, sunDir; uniform float sunAmt; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h * 1.4, 0.0, 1.0), 0.7)) : mix(hor, bot, clamp(-h * 5.0, 0.0, 1.0));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunCol * (pow(s, 900.0) * 2.5 + pow(s, 12.0) * 0.28) * sunAmt;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  ENV.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat);
  ENV.sky.renderOrder = -1;
  scene.add(ENV.sky);
  const pts = [], R = envRng(4242);
  for (let i = 0; i < 1800; i++) {
    const th = R() * Math.PI * 2, ph = Math.acos(R() * 0.97);
    pts.push(Math.sin(ph) * Math.cos(th) * 480, Math.cos(ph) * 480, Math.sin(ph) * Math.sin(th) * 480);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  ENV.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
  scene.add(ENV.stars);
  // the Earth, for the moon terrain
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'), Rg = envRng(3);
  g.fillStyle = '#1d5fb8'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 14; i++) { g.fillStyle = Rg() < 0.5 ? '#3f8f3a' : '#a08a52'; g.beginPath(); g.ellipse(Rg() * 256, 20 + Rg() * 88, 10 + Rg() * 30, 6 + Rg() * 16, Rg() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(Rg() * 256, Rg() * 128, 8 + Rg() * 26, 2 + Rg() * 5, 0, 0, 7); g.fill(); }
  ENV.earth = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), fog: false }));
  ENV.earth.visible = false;
  scene.add(ENV.earth);
}
function updateSky() {
  // the dome, stars and Earth ride along with the camera so they always look infinitely far away
  if (!ENV.sky) return;
  ENV.sky.position.copy(camera.position);
  ENV.stars.position.copy(camera.position);
  ENV.earth.position.set(camera.position.x - 260, camera.position.y + 210, camera.position.z - 300);
  ENV.earth.rotation.y += 0.0005;
}

// ── props for each terrain (instanced, kept off the track) ──
function scatterSpots(n, clear, spread, rng, farOnly = false) {
  const out = []; let tries = 0;
  const C = new THREE.Vector3(20, 0, 40);
  while (out.length < n && tries++ < n * 12) {
    let p;
    if (!farOnly && rng() < 0.7) {
      const t = rng(), pt = trackCurve.getPointAt(t), tn = trackCurve.getTangentAt(t);
      const side = rng() < 0.5 ? -1 : 1, off = TRACK_WIDTH / 2 + clear + rng() * spread;
      p = new THREE.Vector3(pt.x - tn.z * side * off, 0, pt.z + tn.x * side * off);
    } else {
      const a = rng() * Math.PI * 2, r = farOnly ? 230 + rng() * 120 : rng() * 260;
      p = new THREE.Vector3(C.x + Math.cos(a) * r, 0, C.z + Math.sin(a) * r);
    }
    if (getTrackInfo(p).dist < TRACK_WIDTH / 2 + clear) continue;
    out.push(p);
  }
  return out;
}
function instanced(geo, mat, spots, fn) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  spots.forEach((p, i) => {
    const o = fn(p, i);                                   // → { s: [x,y,z] or number, rot, y, color }
    const sc = Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    q.setFromAxisAngle(up, o.rot || 0);
    m.compose(new THREE.Vector3(p.x, (o.y || 0) + (p.y || 0), p.z), q, s.set(sc[0], sc[1], sc[2]));
    im.setMatrixAt(i, m);
    if (o.color != null) im.setColorAt(i, col.set(o.color).convertSRGBToLinear());
  });
  im.count = spots.length;
  im.castShadow = true; im.receiveShadow = true;
  return im;
}
function mergeGeos(list) {
  // list: [geometry, ...] already positioned; merged into one non-indexed geometry
  const P = [], N = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return out;
}
function std(color, extra = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: srgbCol(color), roughness: 0.85, flatShading: true }, extra)); }

function buildProps(key) {
  const grp = new THREE.Group();
  if (key === 'campus') return grp;           // the campus brings its own trees
  const rng = envRng((TRACK_SEED || 1) * 31 + key.length * 7);
  const R = (a, b) => a + rng() * (b - a);
  if (key === 'snow') {
    const pine = mergeGeos([new THREE.CylinderGeometry(0.25, 0.35, 2, 6).translate(0, 1, 0),
      new THREE.ConeGeometry(2.2, 3.2, 8).translate(0, 3.2, 0), new THREE.ConeGeometry(1.7, 2.8, 8).translate(0, 4.8, 0), new THREE.ConeGeometry(1.1, 2.3, 8).translate(0, 6.3, 0)]);
    const caps = mergeGeos([new THREE.ConeGeometry(1.25, 1.5, 8).translate(0, 4.15, 0), new THREE.ConeGeometry(0.95, 1.3, 8).translate(0, 5.6, 0), new THREE.ConeGeometry(0.62, 1.1, 8).translate(0, 7.0, 0)]);
    const spots = scatterSpots(260, 5, 50, rng);
    const sz = spots.map(() => R(0.8, 1.6)), rot = spots.map(() => R(0, 6.3));
    grp.add(instanced(pine, std(0x1f4d2e), spots, (p, i) => ({ s: sz[i], rot: rot[i] })));
    grp.add(instanced(caps, std(0xffffff, { roughness: 0.6 }), spots, (p, i) => ({ s: sz[i], rot: rot[i] })));
    grp.add(instanced(new THREE.SphereGeometry(1, 10, 6, 0, 6.29, 0, 1.6), std(0xf4f8ff, { flatShading: false }), scatterSpots(120, 4, 30, rng), () => ({ s: [R(1.5, 4), R(0.6, 1.4), R(1.5, 4)], rot: R(0, 6) })));
    // a few snowmen watching the race
    for (const p of scatterSpots(8, 4.5, 6, rng)) {
      const sm = new THREE.Group(), white = std(0xffffff, { flatShading: false, roughness: 0.6 });
      [[0.9, 0.8], [0.65, 2.0], [0.45, 2.95]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), white); b.position.y = y; b.castShadow = true; sm.add(b); });
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 8), std(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.95, 0.6); sm.add(nose);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 12), std(0x111111)); hat.position.y = 3.55; sm.add(hat);
      sm.position.copy(p); sm.lookAt(getTrackInfo(p).point.x, 0, getTrackInfo(p).point.z); grp.add(sm);
    }
  } else if (key === 'desert') {
    const cactus = mergeGeos([new THREE.CylinderGeometry(0.45, 0.5, 5, 8).translate(0, 2.5, 0), new THREE.SphereGeometry(0.45, 8, 6).translate(0, 5, 0),
      new THREE.CylinderGeometry(0.3, 0.3, 1.4, 8).rotateZ(Math.PI / 2).translate(0.85, 2.2, 0), new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8).translate(1.5, 3.0, 0),
      new THREE.CylinderGeometry(0.3, 0.3, 1.0, 8).rotateZ(Math.PI / 2).translate(-0.7, 2.8, 0), new THREE.CylinderGeometry(0.3, 0.3, 1.4, 8).translate(-1.2, 3.4, 0)]);
    grp.add(instanced(cactus, std(0x3f7d3a), scatterSpots(130, 5, 45, rng), () => ({ s: R(0.7, 1.3), rot: R(0, 6.3) })));
    grp.add(instanced(new THREE.DodecahedronGeometry(1, 0), std(0xa0714a), scatterSpots(140, 4, 50, rng), () => ({ s: [R(0.6, 2.4), R(0.4, 1.4), R(0.6, 2.2)], rot: R(0, 6) })));
    // big mesas on the horizon
    const mesas = scatterSpots(18, 60, 0, rng, true);
    grp.add(instanced(new THREE.CylinderGeometry(1, 1.15, 1, 7), std(0xc06a3c), mesas, () => ({ s: [R(25, 55), R(18, 45), R(25, 55)], y: 10, rot: R(0, 6) })));
  } else if (key === 'volcano') {
    grp.add(instanced(new THREE.DodecahedronGeometry(1, 0), std(0x2a2422), scatterSpots(200, 4, 55, rng), () => ({ s: [R(0.7, 3), R(0.5, 2.2), R(0.7, 2.8)], rot: R(0, 6) })));
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff3c00, emissiveIntensity: 1.6, roughness: 0.4,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const pools = scatterSpots(45, 6, 45, rng);
    grp.add(instanced(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), lavaMat, pools, () => ({ s: [R(2, 7), 1, R(2, 5)], y: 0.03, rot: R(0, 6) })));
    // a smoking volcano on the skyline
    const vp = scatterSpots(1, 120, 0, rng, true)[0] || new THREE.Vector3(260, 0, -200);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(110, 120, 18, 1, true), std(0x2b2320)); cone.position.set(vp.x, 58, vp.z); grp.add(cone);
    const crater = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 6, 18), new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff4400, emissiveIntensity: 2.2 })); crater.position.set(vp.x, 117, vp.z); grp.add(crater);
    grp.userData.volcano = new THREE.Vector3(vp.x, 120, vp.z);
  } else if (key === 'forest') {
    const leafy = mergeGeos([new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0)]);
    const canopy = new THREE.IcosahedronGeometry(2.4, 1).translate(0, 4.6, 0);
    const pine = mergeGeos([new THREE.CylinderGeometry(0.25, 0.35, 2, 6).translate(0, 1, 0), new THREE.ConeGeometry(2, 4.5, 8).translate(0, 4, 0), new THREE.ConeGeometry(1.4, 3.6, 8).translate(0, 6.2, 0)]);
    const a = scatterSpots(220, 5, 55, rng), b = scatterSpots(200, 5, 55, rng);
    const sa = a.map(() => R(0.8, 1.5));
    grp.add(instanced(leafy, std(0x5a4030), a, (p, i) => ({ s: sa[i], rot: R(0, 6) })));
    const greens = [0x4f7f34, 0x3e6b2c, 0x6a8f3c, 0x58803a];
    grp.add(instanced(canopy, std(0xffffff), a, (p, i) => ({ s: sa[i], rot: R(0, 6), color: greens[i % 4] })));
    grp.add(instanced(pine, std(0x24502f), b, () => ({ s: R(0.8, 1.7), rot: R(0, 6) })));
    grp.add(instanced(new THREE.IcosahedronGeometry(1, 0), std(0x3f6f2a), scatterSpots(160, 4, 30, rng), () => ({ s: [R(0.8, 1.6), R(0.6, 1.1), R(0.8, 1.6)], y: 0.4, rot: R(0, 6) })));
  } else if (key === 'moon') {
    const craters = scatterSpots(70, 6, 60, rng);
    const cs = craters.map(() => R(2.5, 9));
    grp.add(instanced(new THREE.TorusGeometry(1, 0.18, 6, 20).rotateX(Math.PI / 2), std(0x9a9a9e), craters, (p, i) => ({ s: [cs[i], cs[i] * 1.6, cs[i]], y: 0.05 })));
    grp.add(instanced(new THREE.CircleGeometry(0.95, 18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5c5c62, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      craters, (p, i) => ({ s: [cs[i], 1, cs[i]], y: 0.02 })));
    grp.add(instanced(new THREE.DodecahedronGeometry(1, 0), std(0x7d7d82), scatterSpots(160, 4, 50, rng), () => ({ s: [R(0.5, 2), R(0.4, 1.3), R(0.5, 2)], rot: R(0, 6) })));
    // a little moon base
    for (const p of scatterSpots(5, 10, 10, rng)) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R(4, 7), 20, 10, 0, 6.29, 0, 1.57), std(0xe8eef2, { flatShading: false, metalness: 0.4, roughness: 0.3 }));
      dome.position.copy(p); dome.castShadow = true; grp.add(dome);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(dome.geometry.parameters.radius, 0.15, 6, 32), new THREE.MeshBasicMaterial({ color: 0x00f7ff }));
      ring.rotation.x = Math.PI / 2; ring.position.set(p.x, 0.3, p.z); grp.add(ring);
    }
  }
  return grp;
}

// ── weather (snow, dust, embers, leaves) that follows the camera ──
const WEATHER_N = 1600;
function buildWeather(kind) {
  if (!kind) return null;
  const pos = new Float32Array(WEATHER_N * 3), R = envRng(99);
  for (let i = 0; i < WEATHER_N; i++) { pos[i * 3] = (R() - 0.5) * 140; pos[i * 3 + 1] = R() * 35; pos[i * 3 + 2] = (R() - 0.5) * 140; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const look = { snow: [0xffffff, 0.28, 0.9, false], dust: [0xe8cfa0, 0.16, 0.45, false], embers: [0xff7a1a, 0.22, 0.95, true], leaves: [0xb5d36a, 0.24, 0.8, false] }[kind];
  if (!buildWeather.dot) {            // soft round particle instead of square pixels
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    buildWeather.dot = new THREE.CanvasTexture(cv);
  }
  const mat = new THREE.PointsMaterial({ color: look[0], size: look[1], map: buildWeather.dot, transparent: true, opacity: look[2], depthWrite: false,
    alphaTest: 0.02, blending: look[3] ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.userData.kind = kind;
  scene.add(pts);
  return pts;
}
function updateWeather(dt) {
  const w = ENV.weather;
  if (!w) return;
  const p = w.geometry.attributes.position.array, k = w.userData.kind, t = performance.now() / 1000;
  const cx = camera.position.x, cz = camera.position.z;
  for (let i = 0; i < WEATHER_N; i++) {
    const o = i * 3;
    if (k === 'snow') { p[o + 1] -= (3 + (i % 7) * 0.3) * dt; p[o] += Math.sin(t * 0.8 + i) * 0.6 * dt; }
    else if (k === 'embers') { p[o + 1] += (2 + (i % 5) * 0.6) * dt; p[o] += Math.sin(t * 2 + i) * 0.8 * dt; }
    else if (k === 'dust') { p[o] += (5 + (i % 4)) * dt; p[o + 1] += Math.sin(t + i) * 0.3 * dt; }
    else if (k === 'leaves') { p[o + 1] -= (1.2 + (i % 3) * 0.3) * dt; p[o] += Math.sin(t * 1.5 + i) * 1.4 * dt; p[o + 2] += Math.cos(t + i) * 0.8 * dt; }
    // keep every particle in a box around the camera
    if (p[o] - cx > 70) p[o] -= 140; else if (p[o] - cx < -70) p[o] += 140;
    if (p[o + 2] - cz > 70) p[o + 2] -= 140; else if (p[o + 2] - cz < -70) p[o + 2] += 140;
    if (p[o + 1] < 0) p[o + 1] += 35; else if (p[o + 1] > 35) p[o + 1] -= 35;
  }
  w.geometry.attributes.position.needsUpdate = true;
}

// ── applying a terrain / lighting ──
function disposeTree(o) {
  o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) [].concat(n.material).forEach(m => m.dispose()); });
}
function applyTheme(key) {
  if (!THEMES[key]) key = 'neon';
  if (CAL) key = 'campus';
  const T = THEMES[key];
  ENV.theme = key;
  if (ENV.ground) {
    const gt = groundTexture(T.tex);
    const gm = ENV.ground.material;
    gm.color.copy(themeCol(T.ground)); gm.map = gt.map;
    gm.emissive.set(gt.emissive ? 0xffffff : 0x000000); gm.emissiveMap = gt.emissive; gm.emissiveIntensity = gt.emissive ? 2.2 : 0;
    gm.needsUpdate = true;
  }
  if (ENV.road) ENV.road.material.color.copy(themeCol(T.road));
  // kerbs + barriers
  for (const kg of ENV.kerbs) {
    const c = kg.attributes.color;
    for (let i = 0; i < c.count; i++) { const stripe = Math.floor(Math.floor(i / 2) / 3) % 2 === 0; const v = stripe ? T.kerb[0] : T.kerb[1]; c.setXYZ(i, v[0], v[1], v[2]); }
    c.needsUpdate = true;
  }
  for (const b of ENV.barriers) {
    b.mesh.material.color.copy(themeCol(b.stripe ? T.barrier[0] : T.barrier[1]));
    b.mesh.material.emissive.set(key === 'neon' ? (b.stripe ? 0x330000 : 0x111111) : 0x000000);
  }
  ENV.gantryBars.forEach((bar, i) => { const c = T.gantry[i % T.gantry.length]; bar.material.color.set(c); bar.material.emissive.set(c); });
  ENV.gantryLights.forEach((l, i) => l.color.set(T.gantry[i % T.gantry.length]));
  ENV.pylons.forEach(p => { p.visible = !!T.pylons; });
  ENV.stands.forEach(s => s.material.color.copy(themeCol(T.stand)));
  // props + weather
  if (ENV.props) { scene.remove(ENV.props); disposeTree(ENV.props); }
  ENV.props = buildProps(key); scene.add(ENV.props);
  if (ENV.weather) { scene.remove(ENV.weather); disposeTree(ENV.weather); }
  ENV.weather = buildWeather(T.weather);
  applyLighting(ENV.light);          // sky + fog depend on both
  updateEnvLine();
}
function applyLighting(key) {
  if (!LIGHTS[key]) key = 'night';
  ENV.light = key;
  const L = LIGHTS[key], T = THEMES[ENV.theme];
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - L.elev), THREE.MathUtils.degToRad(L.azim));
  // sky colours (the moon has no atmosphere: always black)
  let top = new THREE.Color(L.top), hor = new THREE.Color(L.hor);
  if (T.tint) hor.lerp(new THREE.Color(T.tint), 0.35 * L.bright);
  if (ENV.theme === 'volcano') { hor.lerp(new THREE.Color(0x7a1e08), 0.55); top.lerp(new THREE.Color(0x2a0804), 0.4); }
  if (T.space) { top.set(0x000003); hor.set(0x05060c); }
  const u = ENV.sky.material.uniforms;
  u.top.value.copy(top); u.hor.value.copy(hor); u.bot.value.copy(hor).multiplyScalar(0.6);
  u.sunDir.value.copy(sunDir); u.sunCol.value.set(L.sun); u.sunAmt.value = L.elev > 0 && !L.stars ? 1 : 0.15;
  ENV.stars.visible = L.stars || !!T.space;
  ENV.earth.visible = !!T.space;
  scene.background = hor.clone();
  scene.fog.color.copy(hor).convertSRGBToLinear();
  scene.fog.density = L.fog * T.fogMul;
  // lights
  ENV.ambient.color.set(T.space ? 0x8890a0 : L.amb); ENV.ambient.intensity = T.space ? 0.35 : L.ambI;
  ENV.sun.color.set(L.sun); ENV.sun.intensity = T.space ? Math.max(1.6, L.sunI * 1.4) : L.sunI;
  const C = new THREE.Vector3(20, 0, 40);
  ENV.sun.position.copy(C).addScaledVector(sunDir, 220);
  ENV.sun.target.position.copy(C);
  ENV.sunDir = sunDir;
  if (CAL) calApplyLight(L);
  ENV.fills.forEach(f => { f.intensity = ENV.theme === 'neon' ? L.fill : L.fill * 0.4; });
  ENV.gantryLights.forEach(l => { l.intensity = L.gantry; });
  ENV.gantryBars.forEach(b => { b.material.emissiveIntensity = 2 * Math.max(0.5, L.neon); });
  ENV.pylons.forEach(p => { p.material.emissiveIntensity = 1.5 * L.neon; });
  renderer.toneMappingExposure = L.exp;
  updateEnvLine();
}
function updateEnvLine() {
  const el = document.getElementById('env-line');
  if (el) el.innerHTML = `TERRAIN: <b>${THEMES[ENV.theme].name}</b> (G) · LIGHTING: <b>${LIGHTS[ENV.light].name}</b> (L)`;
}
function buildLighting() {
  const ambient = new THREE.AmbientLight(0x221133, 0.8);
  scene.add(ambient);
  ENV.ambient = ambient;

  const dir = new THREE.DirectionalLight(0xffeedd, 0.6);
  dir.position.set(80, 80, 40);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 0.5;
  dir.shadow.camera.far = 800;
  const S = 130;
  Object.assign(dir.shadow.camera, { left: -S, right: S, top: S, bottom: -S });
  dir.shadow.bias = -0.0003;
  scene.add(dir); scene.add(dir.target);
  ENV.sun = dir;

  const fill1 = new THREE.PointLight(0xff00aa, 2, 80);
  fill1.position.set(-40, 20, 40);
  scene.add(fill1);
  const fill2 = new THREE.PointLight(0x00aaff, 2, 80);
  fill2.position.set(80, 20, 60);
  scene.add(fill2);
  ENV.fills.push(fill1, fill2);
}
function cycleTheme() {
  if (CAL) { showBanner('BERKELEY', 1.2); return; }
  const k = THEME_ORDER[(THEME_ORDER.indexOf(ENV.theme) + 1) % THEME_ORDER.length];
  applyTheme(k); store('terrain', k);
  showBanner('🌍 ' + THEMES[k].name, 1.2);
}
function cycleLighting() {
  const k = LIGHT_ORDER[(LIGHT_ORDER.indexOf(ENV.light) + 1) % LIGHT_ORDER.length];
  applyLighting(k);
  showBanner('💡 ' + LIGHTS[k].name, 1.2);
}
function initEnvironment() {
  buildSky();
  // a random sky every race; your terrain choice is remembered
  ENV.light = LIGHT_ORDER[Math.floor(Math.random() * LIGHT_ORDER.length)];
  applyTheme(recall('terrain', 'neon'));
}
