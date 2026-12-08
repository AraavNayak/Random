// Explore mode ("Berkeley Maps"): walking, scooter, directions, maps.
// ══════════════════════════════════════════════════
//  Explore mode ("Berkeley Maps"): walk the campus on foot, see building names,
//  and get real walking directions along campus paths, with a fly-through preview.
// ══════════════════════════════════════════════════
const EX = {
  pos: new THREE.Vector3(-128, 0, 236), yaw: Math.PI, camYaw: Math.PI, camPitch: 0.28, fp: false,
  model: null, walkPhase: 0, gait: 0, idleT: 0, speed: 0, scooter: false, vel: new THREE.Vector3(), lean: 0, lastYaw: null, landing: 0, lift: 0,
  places: [], graph: null, route: null, routeMesh: null, routeTex: null, dest: null,
  preview: null, auto: null, labels: [], drag: null, bigMap: false, arrived: false,
  intro: true, introT: 0, introCam: null, introLook: null, overlay: null, hit: null, results: [],
};
const EX_LAT0 = 37.871745, EX_LON0 = -122.25796, EX_MLAT = 111320, EX_MLON = 111320 * Math.cos(EX_LAT0 * Math.PI / 180);
const EX_WALK = 4.6, EX_RUN = 12;                    // m/s — a quick campus pace, and a real run
const EX_SCOOT = 24, EX_SCOOT_BOOST = 36;            // e-scooter ≈ 86 km/h, Shift ≈ 130 km/h

// ── places people can search for ──
const EX_LANDMARKS = {
  campanile: ['Sather Tower (The Campanile)', ['campanile', 'sather tower', 'clock tower']],
  doe: ['Doe Memorial Library', ['doe', 'doe library']],
  sproul: ['Sproul Hall', ['sproul']],
  uab: ['Undergraduate Academic Building', ['uab', 'undergrad academic building']],
  gateway: ['The Gateway (Computing, Data Science & Society)', ['gateway', 'cdss', 'data science']],
};
const EX_EXTRA = [
  ['Sather Gate', null, ['gate']], ['Memorial Glade', [-129, -163], ['glade']], ['Sproul Plaza', [-124, 250], ['plaza', 'upper sproul']],
  ['Lower Sproul Plaza', [-200, 290], []], ['Golden Bear Cafe', [-158, 203], ['gbc', 'golden bear', 'golden bear cafe']],
  ['Campanile Esplanade', [10, -10], ['esplanade']], ['Faculty Glade', [140, 30], []],
  ['Eucalyptus Grove', [-560, 40], ['euc grove', 'eucalyptus']], ['North Gate', [-195, -345], []], ['West Gate', [-600, -15], []],
  ['Telegraph & Bancroft', [-104, 345], ['telegraph']], ['Hearst Mining Circle', [60, -220], ['mining circle']],
];
const EX_ALIASES = { 'Martin Luther King Jr. Student Union': ['mlk', 'student union', 'cal student store'], 'Valley Life Sciences Building': ['vlsb'],
  'Moffitt Undergraduate Library': ['moffitt'], 'Dwinelle Hall': ['dwinelle'], 'Wheeler Hall': ['wheeler'], 'Evans Hall': ['evans'],
  'Recreational Sports Facility': ['rsf', 'gym'], 'Haas Pavilion': ['haas pavilion'], 'Soda Hall': ['soda'], 'Cory Hall': ['cory'],
  'Li Ka Shing Center': ['li ka shing', 'lks'], 'Pimentel Hall': ['pimentel'], 'Hearst Memorial Mining Building': ['hearst mining', 'hmmb'],
  'Zellerbach Hall': ['zellerbach'], 'Eshleman Hall': ['eshleman'], 'Barrows Hall': ['barrows'], 'Social Sciences Building': ['ssb', 'barrows'] };

function exBuildPlaces() {
  const D = CAL_DATA, seen = new Set(), P = [];
  const add = (name, ring, pt, aliases = []) => {
    if (seen.has(name)) return; seen.add(name);
    const c = ring ? calCentroid(ring) : pt;
    P.push({ name, ring, c, h: 0, aliases: aliases.concat(EX_ALIASES[name] || []).map(a => a.toLowerCase()) });
  };
  for (const k in EX_LANDMARKS) add(EX_LANDMARKS[k][0], calPairs(D.m[k].o), null, EX_LANDMARKS[k][1]);
  for (const b of D.b) if (b.n) { add(b.n, calPairs(b.o)); P[P.length - 1].h = b.h; }
  for (const [n, pt, al] of EX_EXTRA) add(n, null, pt || [D.gate[0], D.gate[1]], al);
  P.forEach(p => { if (!p.h) p.h = p.ring ? 20 : 4; });
  for (const k in EX_LANDMARKS) { const p = P.find(q => q.name === EX_LANDMARKS[k][0]); p.h = k === 'campanile' ? 96 : D.m[k].h || 20; }
  EX.places = P;
  const dl = document.getElementById('ex-places');
  dl.innerHTML = P.map(p => `<option value="${p.name.replace(/"/g, '&quot;')}">`).join('');
}
function exFind(q) {
  q = (q || '').trim().toLowerCase(); if (!q) return null;
  let best = null, score = 0;
  for (const p of EX.places) {
    const n = p.name.toLowerCase();
    let s = n === q || p.aliases.includes(q) ? 100 : n.startsWith(q) ? 60 : p.aliases.some(a => a.startsWith(q)) ? 55 : n.includes(q) ? 40 : p.aliases.some(a => a.includes(q)) ? 35 : 0;
    if (s > score || (s === score && s && p.name.length < best.name.length)) { score = s; best = p; }
  }
  return best;
}

// ── walking network from every footpath, steps, plaza, campus road and sidewalk ──
function exBuildGraph() {
  const key = (x, z) => x.toFixed(1) + ',' + z.toFixed(1);
  const id = new Map(), X = [], Z = [], adj = [];
  const node = (x, z) => { const k = key(x, z); let i = id.get(k); if (i === undefined) { i = X.length; id.set(k, i); X.push(x); Z.push(z); adj.push([]); } return i; };
  const link = (a, b) => { if (a === b) return; const d = Math.hypot(X[a] - X[b], Z[a] - Z[b]); adj[a].push([b, d]); adj[b].push([a, d]); };
  for (const L of CAL_DATA.lines) {
    let prev = -1;
    for (let i = 2; i < L.length; i += 2) {
      // split long segments so the route can join anywhere along them
      const x = L[i], z = L[i + 1];
      if (prev >= 0) {
        const n = Math.floor(Math.hypot(x - X[prev], z - Z[prev]) / 12);
        for (let k = 1; k <= n; k++) { const t = k / (n + 1), m = node(X[prev] + (x - X[prev]) * t, Z[prev] + (z - Z[prev]) * t); link(prev, m); prev = m; }
      }
      const cur = node(x, z); if (prev >= 0) link(prev, cur); prev = cur;
    }
  }
  // stitch near-misses in the map data (paths that almost touch)
  const cell = new Map(), C = 3;
  X.forEach((x, i) => { const k = Math.floor(x / C) + ',' + Math.floor(Z[i] / C); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
  X.forEach((x, i) => {
    const cx = Math.floor(x / C), cz = Math.floor(Z[i] / C);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of cell.get((cx + a) + ',' + (cz + b)) || [])
      if (j > i && Math.hypot(X[j] - x, Z[j] - Z[i]) < 2.5 && !adj[i].some(e => e[0] === j)) link(i, j);
  });
  // keep the big connected network only
  const comp = new Int32Array(X.length).fill(-1); let best = -1, bestN = 0;
  for (let s = 0, c = 0; s < X.length; s++) {
    if (comp[s] >= 0) continue;
    const st = [s]; comp[s] = c; let n = 0;
    while (st.length) { const u = st.pop(); n++; for (const [v] of adj[u]) if (comp[v] < 0) { comp[v] = c; st.push(v); } }
    if (n > bestN) { bestN = n; best = c; } c++;
  }
  EX.graph = { X, Z, adj, ok: i => comp[i] === best, cell, C };
}
function exNearestNode(x, z, maxR = 400) {
  const G = EX.graph; let bi = -1, bd = Infinity;
  for (let r = 1; r * G.C < maxR && bi < 0; r *= 2) {
    const cx = Math.floor(x / G.C), cz = Math.floor(z / G.C);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const j of G.cell.get((cx + a) + ',' + (cz + b)) || []) {
      if (!G.ok(j)) continue;
      const d = Math.hypot(G.X[j] - x, G.Z[j] - z); if (d < bd) { bd = d; bi = j; }
    }
  }
  return bi;
}
// a place's "door": the path node closest to its outline
function exPlaceNode(p) {
  if (!p.ring) return exNearestNode(p.c[0], p.c[1]);
  let bi = -1, bd = Infinity;
  for (const [x, z] of p.ring) { const j = exNearestNode(x, z, 120); if (j < 0) continue; const d = Math.hypot(EX.graph.X[j] - x, EX.graph.Z[j] - z); if (d < bd) { bd = d; bi = j; } }
  return bi >= 0 ? bi : exNearestNode(p.c[0], p.c[1]);
}
function exAstar(s, t) {
  const G = EX.graph, n = G.X.length, g = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const h = i => Math.hypot(G.X[i] - G.X[t], G.Z[i] - G.Z[t]);
  const heap = [[h(s), s]]; g[s] = 0;
  const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [, u] = pop(); if (done[u]) continue; done[u] = 1;
    if (u === t) break;
    for (const [v, d] of G.adj[u]) { const ng = g[u] + d; if (ng < g[v]) { g[v] = ng; from[v] = u; push([ng + h(v), v]); } }
  }
  if (!isFinite(g[t])) return null;
  const path = []; for (let u = t; u >= 0; u = from[u]) path.push([G.X[u], G.Z[u]]);
  return path.reverse();
}

// ── the route on the ground: a glowing ribbon with arrows flowing toward the destination ──
// tidy a raw graph path: drop zig-zags (Douglas–Peucker), then round the corners (Chaikin)
function exSmoothPath(pts) {
  const dp = (a, eps) => {
    if (a.length < 3) return a;
    const [x0, z0] = a[0], [x1, z1] = a[a.length - 1], L = Math.hypot(x1 - x0, z1 - z0) || 1;
    let bi = 0, bd = 0;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((a[i][0] - x0) * (z1 - z0) - (a[i][1] - z0) * (x1 - x0)) / L; if (d > bd) { bd = d; bi = i; } }
    return bd > eps ? dp(a.slice(0, bi + 1), eps).slice(0, -1).concat(dp(a.slice(bi), eps)) : [a[0], a[a.length - 1]];
  };
  let out = dp(pts, 0.8);
  for (let pass = 0; pass < 3; pass++) {
    const n = [out[0]];
    for (let i = 0; i < out.length - 1; i++) {
      const [ax, az] = out[i], [bx, bz] = out[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 1.2) { n.push(out[i + 1]); continue; }
      const f = Math.min(0.25, 2.5 / L);                       // round corners by at most ~2.5 m
      n.push([ax + (bx - ax) * f, az + (bz - az) * f], [bx - (bx - ax) * f, bz - (bz - az) * f]);
    }
    n.push(out[out.length - 1]); out = n;
  }
  return out;
}
// where along the route is (x, z)? → { s, d } (searching near s0 when given)
function exProject(x, z, s0) {
  const R = EX.route; let best = { s: 0, d: Infinity };
  for (let i = 0; i < R.pts.length - 1; i++) {
    if (s0 != null && (R.cum[i + 1] < s0 - 8 || R.cum[i] > s0 + 40)) continue;
    const [ax, az] = R.pts[i], [bx, bz] = R.pts[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { s: R.cum[i] + Math.sqrt(L2) * t, d };
  }
  return best;
}
function exShowRoute(pts) {
  if (EX.routeMesh) { scene.remove(EX.routeMesh); EX.routeMesh.geometry.dispose(); }
  EX.route = null; if (!pts || pts.length < 2) return;
  pts = exSmoothPath(pts);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  EX.route = { pts, cum, L: cum[cum.length - 1] };
  if (!EX.routeTex) {
    const cv = calCanvas(64, 128), g = cv.getContext('2d');
    g.fillStyle = 'rgba(253,181,21,0.82)'; g.fillRect(0, 0, 64, 128);
    g.fillStyle = '#fff6d8'; g.beginPath(); g.moveTo(10, 90); g.lineTo(32, 40); g.lineTo(54, 90); g.lineTo(32, 72); g.closePath(); g.fill();
    EX.routeTex = new THREE.CanvasTexture(cv); EX.routeTex.wrapS = EX.routeTex.wrapT = THREE.RepeatWrapping;
  }
  const P = [], U = [], I = [], W = 0.9;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const y = exGroundY(pts[i][0], pts[i][1]) + 0.12;
    P.push(pts[i][0] + dz * W, y, pts[i][1] - dx * W, pts[i][0] - dz * W, y, pts[i][1] + dx * W);
    U.push(0, cum[i] / 2.2, 1, cum[i] / 2.2);
    if (i) { const k = (i - 1) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
  EX.routeMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: EX.routeTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  EX.routeMesh.renderOrder = 2; scene.add(EX.routeMesh);
}
function exRouteAt(s) {
  const R = EX.route; s = Math.max(0, Math.min(R.L, s));
  let i = 1; while (i < R.cum.length - 1 && R.cum[i] < s) i++;
  const a = R.pts[i - 1], b = R.pts[i], t = (s - R.cum[i - 1]) / ((R.cum[i] - R.cum[i - 1]) || 1);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0], dz: b[1] - a[1] };
}
function exFmtWalk(m) {
  const min = Math.max(1, Math.round(m / EX_WALK / 60));
  return `${m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(2) + ' km'} · about ${min} min walk`;
}

// ── directions ──
function exDirections() {
  const fromQ = document.getElementById('ex-from').value, toQ = document.getElementById('ex-to').value;
  const res = document.getElementById('ex-result');
  const to = exFind(toQ);
  if (!to) { res.innerHTML = toQ ? `Couldn't find “${toQ}”. Try a building name like <b>Evans</b> or <b>Wheeler</b>.` : 'Type where you want to go.'; return; }
  let from = null, s;
  if (fromQ.trim()) { from = exFind(fromQ); if (!from) { res.innerHTML = `Couldn't find “${fromQ}”.`; return; } s = exPlaceNode(from); }
  else s = exNearestNode(EX.pos.x, EX.pos.z);
  const t = exPlaceNode(to);
  const path = s >= 0 && t >= 0 ? exAstar(s, t) : null;
  if (!path) { res.innerHTML = 'No walking route found between those two.'; return; }
  if (!from) path.unshift([EX.pos.x, EX.pos.z]);
  exShowRoute(path);
  EX.dest = to; EX.destNode = t; EX.arrived = false; EX.offT = 0;
  if (from) {   // jump to the start, with the camera right behind you, so the preview starts from there
    exTeleport(path[0][0], path[0][1], Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]));
    camera.position.set(EX.pos.x, EX.pos.y + 3, EX.pos.z);
    camera.lookAt(EX.pos.x + Math.sin(EX.camYaw) * 10, EX.pos.y + 2, EX.pos.z + Math.cos(EX.camYaw) * 10);
  }
  res.innerHTML = `<b>${from ? from.name : 'You'}</b> → <b>${to.name}</b><br>${exFmtWalk(EX.route.L)}`;
  document.getElementById('ex-actions').style.display = 'flex';
  exStartPreview();
}
function exReroute() {
  const s = exNearestNode(EX.pos.x, EX.pos.z), t = EX.destNode;
  const path = s >= 0 && t >= 0 ? exAstar(s, t) : null; if (!path) return;
  path.unshift([EX.pos.x, EX.pos.z]);
  exShowRoute(path);
  document.getElementById('ex-result').innerHTML = `↻ New route to <b>${EX.dest.name}</b><br>${exFmtWalk(EX.route.L)}`;
}
function exClear() {
  exShowRoute(null); EX.dest = null; EX.auto = null; EX.preview = null;
  if (typeof exClearOverlay === 'function') exClearOverlay();
  document.getElementById('ex-result').textContent = ''; document.getElementById('ex-actions').style.display = 'none';
}
// The preview is a drone flight planned ahead of time: a camera path that trails the route,
// stays above every rooftop it passes, and is smoothed so it never jerks at corners.
function exStartPreview() {
  if (!EX.route) return;
  EX.auto = null;
  const R = EX.route, step = 5, N = Math.max(3, Math.ceil(R.L / step));
  const hmax = (x, z, r) => { let h = 0; for (let a = -r; a <= r; a += 4) for (let b = -r; b <= r; b += 4) h = Math.max(h, calHeightAt(x + a, z + b)); return h; };
  let cam = [], look = [];
  for (let i = 0; i <= N; i++) {
    const s = R.L * i / N, p = exRouteAt(s), q0 = exRouteAt(s - 25), q1 = exRouteAt(s + 45);
    let dx = q1.x - q0.x, dz = q1.z - q0.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const cx = p.x - dx * 32, cz = p.z - dz * 32;
    const gy = exGroundY(cx, cz);
    cam.push([cx, gy + Math.max(22, hmax(cx, cz, 24) + 14, hmax((cx + p.x) / 2, (cz + p.z) / 2, 16) + 10), cz]);
    const la = exRouteAt(s + 30); look.push([la.x, exGroundY(la.x, la.z) + 8, la.z]);
  }
  // keep the height of the tallest thing nearby, then smooth everything
  const H = cam.map(c => c[1]); cam.forEach((c, i) => { for (let k = -6; k <= 6; k++) c[1] = Math.max(c[1], H[Math.max(0, Math.min(N, i + k))]); });
  const smooth = (arr, w, passes) => { for (let p = 0; p < passes; p++) arr = arr.map((_, i) => { const o = [0, 0, 0]; let n = 0;
    for (let k = -w; k <= w; k++) { const q = arr[Math.max(0, Math.min(arr.length - 1, i + k))]; o[0] += q[0]; o[1] += q[1]; o[2] += q[2]; n++; } return o.map(v => v / n); }); return arr; };
  cam = smooth(cam, 5, 3); look = smooth(look, 4, 3);
  const V = a => a.map(q => new THREE.Vector3(q[0], q[1], q[2]));
  EX.preview = { t: 0, dur: Math.min(18, Math.max(6, R.L / 45)), camC: new THREE.CatmullRomCurve3(V(cam), false, 'centripetal'), lookC: new THREE.CatmullRomCurve3(V(look), false, 'centripetal'),
    from: camera.position.clone(), fromLook: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(20)) };
}
function exStartWalk() { if (!EX.route) return; EX.preview = null; if (exProject(EX.pos.x, EX.pos.z).d > 6) exReroute(); EX.auto = { s: exProject(EX.pos.x, EX.pos.z).s }; EX.arrived = false; }

// ── the walker ──
function exGroundY(x, z) { return calTerrainY(x, z); }
function exBlocked(x, z) {
  const E = (typeof CAL_ELEV !== 'undefined' && CAL_ELEV && CAL_ELEV.h) ? CAL_ELEV : null;
  if (E) {
    if (x < E.x0 + 8 || z < E.z0 + 8 || x > E.x0 + (E.cols - 1) * E.cell - 8 || z > E.z0 + (E.rows - 1) * E.cell - 8) return true;
  } else if (x < CALG.x0 + 5 || z < CALG.z0 + 5 || z > CALG.z0 + CALG.h - 5 || x > 2800 || z < -1900 || z > 1600) return true;
  const r = 0.35;
  return calHeightAt(x + r, z) > 0 || calHeightAt(x - r, z) > 0 || calHeightAt(x, z + r) > 0 || calHeightAt(x, z - r) > 0;
}
function exTeleport(x, z, yaw) {
  // step out of any building the point lands in
  for (let r = 0; r < 80 && exBlocked(x, z); r += 1.5) {
    let ok = false;
    for (let a = 0; a < 16 && !ok; a++) { const tx = x + Math.cos(a / 8 * Math.PI) * r, tz = z + Math.sin(a / 8 * Math.PI) * r; if (!exBlocked(tx, tz)) { x = tx; z = tz; ok = true; } }
    if (ok) break;
  }
  EX.pos.set(x, exGroundY(x, z), z);
  if (yaw != null) { EX.yaw = yaw; EX.camYaw = yaw; }
}
function exBuildWalker() {
  const g = new THREE.Group();
  const hoodie = std(0x003262, { flatShading: false }), jeans = std(0x3a4d68, { flatShading: false }), skin = std(0xd0a888, { flatShading: false });
  const shoe = std(0xf4f4f4, { flatShading: false }), sole = std(0xd8d8d8, { flatShading: false }), pack = std(0xfdb515, { flatShading: false }), hair = std(0x241810, { flatShading: false });
  const part = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const hips = new THREE.Group(); hips.position.y = 0.9; g.add(hips); g.hips = hips;
  part(new THREE.CylinderGeometry(0.15, 0.16, 0.18, 12), jeans, 0, 0.04, 0, hips);
  const torso = new THREE.Group(); hips.add(torso); g.torso = torso;
  part(new THREE.CylinderGeometry(0.2, 0.15, 0.46, 12), hoodie, 0, 0.32, 0, torso);
  part(new THREE.SphereGeometry(0.2, 14, 10), hoodie, 0, 0.52, 0, torso).scale.set(1.15, 0.42, 0.78);
  const head = new THREE.Group(); head.position.set(0, 0.7, 0.02); torso.add(head); g.head = head;
  part(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), skin, 0, -0.06, 0, head);
  part(new THREE.SphereGeometry(0.125, 16, 12), skin, 0, 0.04, 0, head);
  part(new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, 0, 0.07, -0.02, head);
  part(new THREE.SphereGeometry(0.05, 8, 6), hair, 0, 0.02, 0.1, head);
  part(new THREE.BoxGeometry(0.32, 0.4, 0.12), pack, 0, 0.34, -0.18, torso);
  const leg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.12, 0, 0); hips.add(hip);
    const thigh = 0.44;
    part(new THREE.CylinderGeometry(0.085, 0.07, thigh, 10).translate(0, -thigh / 2, 0), jeans, 0, 0, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -thigh; hip.add(knee);
    const shin = 0.4;
    part(new THREE.CylinderGeometry(0.065, 0.05, shin, 10).translate(0, -shin / 2, 0), jeans, 0, 0, 0, knee);
    part(new THREE.BoxGeometry(0.12, 0.06, 0.26), shoe, 0, -shin - 0.015, 0.06, knee);
    part(new THREE.BoxGeometry(0.13, 0.03, 0.28), sole, 0, -shin - 0.05, 0.07, knee);
    return { hip, knee };
  };
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.3, 0.5, 0); torso.add(sh);
    const up = 0.3;
    part(new THREE.CylinderGeometry(0.052, 0.045, up, 8).translate(0, -up / 2, 0), hoodie, 0, 0, 0, sh);
    const elbow = new THREE.Group(); elbow.position.y = -up; sh.add(elbow);
    const fore = 0.26;
    part(new THREE.CylinderGeometry(0.044, 0.038, fore, 8).translate(0, -fore / 2, 0), hoodie, 0, 0, 0, elbow);
    part(new THREE.SphereGeometry(0.042, 8, 6), skin, 0, -fore - 0.01, 0, elbow);
    return { sh, elbow };
  };
  g.legs = [leg(-1), leg(1)];
  g.arms = [arm(-1), arm(1)];
  // electric scooter (hidden until you hop on)
  const sc = new THREE.Group(), body = std(0x1d2228, { flatShading: false, metalness: 0.4, roughness: 0.4 }), accent = std(0xfdb515), tyre = std(0x111111);
  part(new THREE.BoxGeometry(0.19, 0.06, 0.95), body, 0, 0.13, 0, sc);
  part(new THREE.BoxGeometry(0.2, 0.012, 0.8), std(0x3a3f46), 0, 0.166, -0.03, sc);
  for (const z of [-0.47, 0.5]) { const w = part(new THREE.TorusGeometry(0.09, 0.035, 8, 18), tyre, 0, 0.11, z, sc); w.rotation.y = Math.PI / 2; part(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10).rotateZ(Math.PI / 2), accent, 0, 0.11, z, sc); }
  const stem = part(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 8), body, 0, 0.62, 0.55, sc); stem.rotation.x = 0.12;
  part(new THREE.BoxGeometry(0.52, 0.035, 0.035), body, 0, 1.11, 0.61, sc);
  for (const x of [-0.24, 0.24]) part(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8).rotateZ(Math.PI / 2), tyre, x, 1.11, 0.61, sc);
  part(new THREE.BoxGeometry(0.1, 0.04, 0.03), std(0xeaf6ff, { emissive: 0xeaf6ff, emissiveIntensity: 0.8 }), 0, 1.0, 0.63, sc);
  part(new THREE.BoxGeometry(0.06, 0.04, 0.12), std(0xff2a2a, { emissive: 0xff2a2a, emissiveIntensity: 0.6 }), 0, 0.2, -0.5, sc);
  sc.visible = false; g.add(sc); g.scooter = sc;
  return g;
}

function exDamp(obj, axis, target, dt, rate) {
  obj.rotation[axis] += (target - obj.rotation[axis]) * Math.min(1, dt * rate);
}
// Knees and elbows, with a stride length that matches how far the feet actually travel.
function exPose(dt) {
  const m = EX.model;
  const moving = EX.speed > 0.25 && !EX.scooter;
  EX.gait += ((moving ? 1 : 0) - EX.gait) * Math.min(1, dt * 6);
  EX.idleT += dt;
  const run = Math.min(1, Math.max(0, (EX.speed - EX_WALK) / (EX_RUN - EX_WALK)));
  const cadence = 1.7 + EX.speed * 0.1 + run * 0.45;
  if (moving) EX.walkPhase += dt * cadence * Math.PI * 2;
  const step = moving ? EX.speed / (cadence * 2) : 0;
  const amp = Math.min(0.7, step > 0 ? Math.asin(Math.min(0.99, step / 1.72)) : 0);
  const s = Math.sin(EX.walkPhase), c = Math.cos(EX.walkPhase);
  const breathe = Math.sin(EX.idleT * 1.8) * 0.012 * (1 - EX.gait);
  if (EX.scooter) {
    m.hips.position.y = 0.9;
    m.hips.rotation.z = 0; m.hips.rotation.y = 0;
    exDamp(m.torso, 'x', 0.18, dt, 10); exDamp(m.torso, 'y', 0, dt, 10); exDamp(m.torso, 'z', 0, dt, 10);
    exDamp(m.head, 'x', -0.08, dt, 8); exDamp(m.head, 'z', 0, dt, 8);
    const ride = [
      { hip: -0.12, knee: 0.42, z: 0.1 },
      { hip: 0.2, knee: 0.62, z: -0.04 },
    ];
    m.legs.forEach((leg, i) => {
      exDamp(leg.hip, 'x', ride[i].hip, dt, 10);
      exDamp(leg.knee, 'x', ride[i].knee, dt, 10);
      leg.hip.position.z += (ride[i].z - leg.hip.position.z) * Math.min(1, dt * 10);
    });
    m.arms.forEach(a => { exDamp(a.sh, 'x', -1.02, dt, 10); exDamp(a.elbow, 'x', 0.85, dt, 10); });
    return;
  }
  m.legs.forEach(leg => { leg.hip.position.z += (0 - leg.hip.position.z) * Math.min(1, dt * 10); });
  const sway = s * 0.08 * EX.gait;
  m.hips.position.y = 0.9 + Math.sin(EX.walkPhase * 2) * (0.03 + run * 0.045) * EX.gait + breathe;
  m.hips.rotation.z = sway;
  m.hips.rotation.y = s * 0.08 * EX.gait;
  exDamp(m.torso, 'x', 0.03 + run * 0.28 * Math.max(EX.gait, 0.2 * (EX.speed > 0.25 ? 1 : 0)), dt, 8);
  exDamp(m.torso, 'y', -s * 0.14 * EX.gait, dt, 10);
  exDamp(m.torso, 'z', -sway * 0.7, dt, 10);
  exDamp(m.head, 'x', Math.sin(EX.walkPhase * 2) * 0.04 * EX.gait, dt, 8);
  exDamp(m.head, 'z', -sway * 0.35, dt, 8);
  m.legs.forEach((leg, i) => {
    const sign = i ? -1 : 1;
    const ss = s * sign, cc = c * sign;
    const knee = Math.max(0, -cc) * (0.4 + 0.85 * (0.45 + run)) + Math.max(0, -ss) * 0.3 * run + 0.04;
    exDamp(leg.hip, 'x', ss * amp, dt, 16);
    exDamp(leg.knee, 'x', EX.gait > 0.05 ? knee : 0.04, dt, 16);
  });
  m.arms.forEach((a, i) => {
    const sign = i ? -1 : 1;
    const ss = s * sign;
    exDamp(a.sh, 'x', -ss * amp * (0.85 + run * 0.35) + 0.08, dt, 14);
    exDamp(a.elbow, 'x', 0.28 + Math.max(0, ss) * (0.45 + run * 0.4) + run * 0.2, dt, 14);
  });
}

// ── frame update ──
function updateExplore(dt) {
  const k = keys;
  if (EX.intro && EX.introCam) {
    if (EX.model) EX.model.visible = false;
    EX.introT += dt;
    const u = (EX.introT % 56) / 56;
    camera.position.copy(EX.introCam.getPointAt(u));
    camera.lookAt(EX.introLook.getPointAt(u));
    return;
  }
  const pv = EX.preview;
  if (pv) {                                                   // fly-through preview of the route
    pv.t += dt;
    const RISE = 2.2;                                         // first rise up out of the street, then fly the route
    if (pv.t < RISE) {
      const k = pv.t / RISE, ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
      const e = ss(k), ey = ss(k / 0.5), exz = ss((k - 0.4) / 0.6);   // straight up first, then across
      const start = pv.camC.getPointAt(0), up = Math.max(pv.from.y, start.y);
      camera.position.set(pv.from.x + (start.x - pv.from.x) * exz, pv.from.y + (up - pv.from.y) * ey, pv.from.z + (start.z - pv.from.z) * exz);
      camera.lookAt(new THREE.Vector3().lerpVectors(pv.fromLook, pv.lookC.getPointAt(0), e));
    } else {
      const u = Math.min(1, (pv.t - RISE) / pv.dur), e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      const sm = u * 0.35 + e * 0.65;                          // gentle ease in/out, mostly constant speed
      camera.position.copy(pv.camC.getPointAt(sm));
      camera.lookAt(pv.lookC.getPointAt(sm));
      if (u >= 1) { EX.preview = null; EX.landing = 1.4; }
    }
    exUI(); return;
  }
  // walking: WASD relative to the camera, mouse/arrow keys look around
  if (k.ArrowLeft) EX.camYaw += 1.9 * dt;
  if (k.ArrowRight) EX.camYaw -= 1.9 * dt;
  let mx = 0, mz = 0;
  if (k.KeyW || k.ArrowUp) mz += 1;
  if (k.KeyS || k.ArrowDown) mz -= 1;
  if (k.KeyA) mx += 1;
  if (k.KeyD) mx -= 1;
  const run = k.ShiftLeft || k.ShiftRight;
  let vx = 0, vz = 0;
  const autoSp = EX.scooter ? (run ? EX_SCOOT_BOOST : EX_SCOOT) : (run ? EX_RUN : EX_WALK);
  if (mx || mz) {
    EX.auto = null;
    const l = Math.hypot(mx, mz), sp = EX.scooter ? (run ? EX_SCOOT_BOOST : EX_SCOOT) * (mz < 0 && !mx ? 0.45 : 1)
                                     : run ? EX_RUN : EX_WALK;
    const fx = Math.sin(EX.camYaw), fz = Math.cos(EX.camYaw);
    vx = (fx * mz + fz * mx) / l * sp; vz = (fz * mz - fx * mx) / l * sp;
  } else if (EX.auto && EX.route) {                         // walk me there: steer at a point a little way up the route
    const pr = exProject(EX.pos.x, EX.pos.z, EX.auto.s);
    EX.auto.s = Math.max(EX.auto.s, pr.s);
    const R = EX.route, look = EX.scooter ? 6 + autoSp * 0.35 : 2.5;
    const tg = exRouteAt(EX.auto.s + look);
    let dx = tg.x - EX.pos.x, dz = tg.z - EX.pos.z; const dl = Math.hypot(dx, dz);
    const left = R.L - EX.auto.s, sp = Math.min(autoSp, 1.2 + left * 1.5);   // ease off near the end
    if (dl > 0.05) { vx = dx / dl * sp; vz = dz / dl * sp; }
    if (EX.scooter) { const a = Math.min(1, dt * 4); EX.vel.x += (vx - EX.vel.x) * a; EX.vel.z += (vz - EX.vel.z) * a; vx = EX.vel.x; vz = EX.vel.z; }
    if (left < 0.8) { EX.auto = null; EX.vel.set(0, 0, 0); vx = vz = 0; }
    else {
      const h = exRouteAt(EX.auto.s + (EX.scooter ? 25 : 12));   // camera looks where the route is heading
      const want = Math.atan2(h.x - EX.pos.x, h.z - EX.pos.z);
      EX.camYaw += ((want - EX.camYaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 1.8);
    }
  }
  // wandered off the route? quietly find a new one from where you are
  if (EX.route && EX.dest && !EX.arrived && !EX.auto && (mx || mz)) {
    EX.offT = exProject(EX.pos.x, EX.pos.z).d > 14 ? (EX.offT || 0) + dt : 0;
    if (EX.offT > 1.0) { EX.offT = 0; exReroute(); }
  }
  if (EX.scooter && !EX.auto) {                               // the scooter speeds up and coasts instead of stopping dead
    const a = Math.min(1, dt * (Math.hypot(vx, vz) > Math.hypot(EX.vel.x, EX.vel.z) ? 3.4 : 1.6));
    EX.vel.x += (vx - EX.vel.x) * a; EX.vel.z += (vz - EX.vel.z) * a; vx = EX.vel.x; vz = EX.vel.z;
  } else EX.vel.set(vx, 0, vz);
  const auto = !!EX.auto, steps = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.3));
  for (let st = 0; st < steps; st++) {
    const nx = EX.pos.x + vx * dt / steps, nz = EX.pos.z + vz * dt / steps;
    if (auto || !exBlocked(nx, nz)) { EX.pos.x = nx; EX.pos.z = nz; }
    else if (!exBlocked(nx, EX.pos.z)) { EX.pos.x = nx; EX.vel.z = 0; vz = 0; }
    else if (!exBlocked(EX.pos.x, nz)) { EX.pos.z = nz; EX.vel.x = 0; vx = 0; }
    else { EX.vel.set(0, 0, 0); vx = vz = 0; break; }
  }
  if (k.KeyE || k.PageUp) EX.lift += (run ? 32 : 14) * dt;
  if (k.KeyQ || k.PageDown) EX.lift -= (run ? 32 : 14) * dt;
  EX.lift = Math.max(0, Math.min(140, EX.lift));
  EX.pos.y = exGroundY(EX.pos.x, EX.pos.z) + EX.lift;
  EX.speed = Math.hypot(vx, vz);
  if (EX.speed > 0.1) EX.yaw += ((Math.atan2(vx, vz) - EX.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 14);
  const m = EX.model;
  m.position.copy(EX.pos); m.rotation.y = EX.yaw; m.visible = !EX.fp;
  m.scooter.visible = EX.scooter;
  if (EX.scooter) {
    const turn = ((EX.yaw - (EX.lastYaw ?? EX.yaw) + Math.PI * 3) % (Math.PI * 2) - Math.PI) / Math.max(dt, 1e-3);
    EX.lean += (Math.max(-0.38, Math.min(0.38, -turn * EX.speed * 0.035)) - EX.lean) * Math.min(1, dt * 7);
    m.rotation.z = EX.lean;
    m.scooter.position.y = -0.17; m.position.y += 0.17;
    m.scooter.children.forEach(c => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.rotation.x += EX.speed * dt / 0.12; });
  } else m.rotation.z += (0 - m.rotation.z) * Math.min(1, dt * 8);
  exPose(dt);
  EX.lastYaw = EX.yaw;
  // camera
  const fx = Math.sin(EX.camYaw), fz = Math.cos(EX.camYaw);
  if (EX.fp) {
    camera.position.set(EX.pos.x + fx * 0.15, EX.pos.y + 1.66, EX.pos.z + fz * 0.15);
    camera.lookAt(EX.pos.x + fx * 10, EX.pos.y + 1.66 + Math.tan(-EX.camPitch + 0.28) * 10, EX.pos.z + fz * 10);
  } else {
    const d = 4.8 + EX.camPitch * 3 + (EX.scooter ? 2.2 + EX.speed * 0.06 : EX.speed * 0.1), want = new THREE.Vector3(EX.pos.x - fx * d * Math.cos(EX.camPitch), EX.pos.y + 1.55 + Math.sin(EX.camPitch) * d, EX.pos.z - fz * d * Math.cos(EX.camPitch));
    if (EX.landing > 0) { EX.landing -= dt; want.y = Math.max(want.y, camera.position.y - 30 * dt); camera.position.lerp(want, 1 - Math.pow(0.08, dt)); }
    else camera.position.lerp(want, 1 - Math.pow(0.0005, dt));
    camera.lookAt(EX.pos.x + fx * 2, EX.pos.y + 1.45, EX.pos.z + fz * 2);
  }
  if (EX.routeTex) EX.routeTex.offset.y -= dt * 0.9;
  // arrival
  if (EX.dest && !EX.arrived) {
    const near = EX.dest.ring ? EX.dest.ring.some(p => Math.hypot(p[0] - EX.pos.x, p[1] - EX.pos.z) < 14) || Math.hypot(EX.dest.c[0] - EX.pos.x, EX.dest.c[1] - EX.pos.z) < 20
                              : Math.hypot(EX.dest.c[0] - EX.pos.x, EX.dest.c[1] - EX.pos.z) < 15;
    const endP = EX.route ? exProject(EX.pos.x, EX.pos.z) : null;
    if (near || (endP && endP.d < 6 && EX.route.L - endP.s < 4)) { EX.arrived = true; EX.auto = null; showBanner('📍 ' + EX.dest.name, 2.2); }
  }
  exUI();
}

// ── labels, "you are near", maps ──
const _exV = new THREE.Vector3();
function exUI() {
  // floating names over nearby buildings
  const list = [];
  for (const p of EX.places) {
    const d = Math.hypot(p.c[0] - camera.position.x, p.c[1] - camera.position.z);
    if (d < (p.h > 60 ? 600 : 170)) list.push([d, p]);
  }
  list.sort((a, b) => a[0] - b[0]);
  let used = 0;
  for (const [d, p] of list) {
    if (used >= EX.labels.length) break;
    _exV.set(p.c[0], Math.min(p.h, 40) + 3, p.c[1]).project(camera);
    if (_exV.z > 1 || Math.abs(_exV.x) > 0.95 || Math.abs(_exV.y) > 0.95) continue;
    const el = EX.labels[used++];
    el.style.display = 'block';
    el.style.left = ((_exV.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - _exV.y) / 2 * innerHeight) + 'px';
    el.style.opacity = Math.max(0.35, 1 - d / 220).toFixed(2);
    el.classList.toggle('dest', EX.dest === p);
    if (el.textContent !== p.name) el.textContent = p.name;
  }
  for (let i = used; i < EX.labels.length; i++) EX.labels[i].style.display = 'none';
  // where am I
  let near = null, nd = 45;
  for (const p of EX.places) {
    const d = p.ring ? Math.min(...p.ring.map(q => Math.hypot(q[0] - EX.pos.x, q[1] - EX.pos.z))) : Math.hypot(p.c[0] - EX.pos.x, p.c[1] - EX.pos.z);
    if (d < nd) { nd = d; near = p; }
  }
  let txt = (EX.scooter ? `🛴 <b>${Math.round(EX.speed * 3.6)}</b> km/h · ` : '') + (near ? `📍 Near <b>${near.name}</b>` : '📍 UC Berkeley campus');
  if (EX.route && EX.dest) {
    const left = EX.route.L - exProject(EX.pos.x, EX.pos.z).s;
    txt += EX.arrived ? ` · arrived at <b>${EX.dest.name}</b>` : ` · <b>${EX.dest.name}</b> in ${exFmtWalk(left)}`;
  }
  const here = document.getElementById('ex-here'); if (here.innerHTML !== txt) here.innerHTML = txt;
  exDrawMap(document.getElementById('ex-map'), false);
  if (EX.bigMap) exDrawMap(document.getElementById('ex-bigmap'), true);
}
function exDrawMap(cv, big) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, src = CAL_STATE.groundCanvas, S = 3;
  // small map: 260 m around you; big map: the whole campus
  const span = big ? CALG.w : 260, sc = W / span;
  const ox = big ? CALG.x0 : EX.pos.x - span / 2, oz = big ? CALG.z0 + (CALG.h - H / sc) / 2 : EX.pos.z - (H / sc) / 2;
  g.fillStyle = '#56603c'; g.fillRect(0, 0, W, H);
  g.drawImage(src, (ox - CALG.x0) * S, (oz - CALG.z0) * S, span * S, H / sc * S, 0, 0, W, H);
  const P = (x, z) => [(x - ox) * sc, (z - oz) * sc];
  if (EX.route) {
    g.strokeStyle = '#fdb515'; g.lineWidth = big ? 4 : 5; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    EX.route.pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  if (EX.hit && EX.hit.ring) {
    g.fillStyle = 'rgba(253,181,21,0.55)'; g.beginPath();
    EX.hit.ring.forEach((q, i) => { const [x, y] = P(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath(); g.fill();
  } else if (EX.hit) { const [x, y] = P(EX.hit.c[0], EX.hit.c[1]); g.fillStyle = '#fdb515'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  if (EX.dest) { const [x, y] = P(EX.dest.c[0], EX.dest.c[1]); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(x, y - 8, 7, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x, y + 3); g.lineTo(x + 5, y - 5); g.fill(); }
  if (big) {
    g.font = '600 11px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#10223a';
    for (const p of EX.places) if (p.h > 14 || !p.ring) { const [x, y] = P(p.c[0], p.c[1]); g.fillText(p.name.length > 24 ? p.name.slice(0, 22) + '…' : p.name, x, y); }
  }
  const [px, py] = P(EX.pos.x, EX.pos.z);
  g.save(); g.translate(px, py); g.rotate(-EX.yaw + Math.PI);
  g.fillStyle = '#00b4ff'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  if (!big) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText('N', W / 2 - 4, 14); }
}

// ── locate me (browser location; only accurate on a phone / good Wi-Fi) ──
function exLocate() {
  const res = document.getElementById('ex-result');
  if (!navigator.geolocation) { res.textContent = 'This browser can’t share its location.'; return; }
  res.textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => {
    const x = (p.coords.longitude - EX_LON0) * EX_MLON, z = -(p.coords.latitude - EX_LAT0) * EX_MLAT, acc = Math.round(p.coords.accuracy);
    if (x < CALG.x0 || x > CALG.x0 + CALG.w || z < CALG.z0 || z > CALG.z0 + CALG.h) {
      res.innerHTML = `You're about <b>${(Math.hypot(x, z) / 1000).toFixed(1)} km</b> from campus, so I can't place you on the map.`; return;
    }
    exTeleport(x, z, null); EX.preview = null; EX.auto = null;
    res.innerHTML = `Placed you where your browser thinks you are (±${acc} m${acc > 40 ? ' — laptops guess from Wi-Fi, so this may be off' : ''}).`;
  }, e => { res.textContent = e.code === 1 ? 'Location permission was denied.' : 'Couldn’t get your location.'; }, { enableHighAccuracy: true, timeout: 12000 });
}

// ── setup ──
function startExplore() {
  gameState = 'explore';
  document.body.classList.add('intro');
  document.body.classList.add('explore');
  applyLighting('day');
  EX.model = exBuildWalker(); scene.add(EX.model);
  const ui = document.createElement('div');
  ui.innerHTML = `
  <div id="ex-panel">
    <div class="ex-title"><span>BERKELEY</span> MAPS</div>
    <div class="ex-sub">USGS lidar terrain · walk the real hills</div>
    <input id="ex-find" class="ex-in" placeholder="Find: gym, library, grass near Wheeler" autocomplete="off">
    <div id="ex-hits"></div>
    <input id="ex-from" class="ex-in" list="ex-places" placeholder="From: where you're standing" autocomplete="off">
    <input id="ex-to" class="ex-in" list="ex-places" placeholder="To: e.g. Evans, Wheeler, MLK…" autocomplete="off">
    <div class="ex-row"><button id="ex-go" class="ex-btn primary">DIRECTIONS</button><button id="ex-loc" class="ex-btn">📍 LOCATE ME</button></div>
    <div class="ex-row"><button id="ex-scoot" class="ex-btn">🛴 HOP ON A SCOOTER (F)</button></div>
    <div id="ex-result"></div>
    <div class="ex-row" id="ex-actions" style="display:none"><button id="ex-preview" class="ex-btn">▶ PREVIEW</button><button id="ex-walk" class="ex-btn">🚶 WALK ME THERE</button><button id="ex-clear" class="ex-btn">✕</button></div>
    <datalist id="ex-places"></datalist>
  </div>
  <div id="ex-here"></div>
  <canvas id="ex-map" width="230" height="230"></canvas>
  <div id="ex-big"><canvas id="ex-bigmap" width="1040" height="780"></canvas><div class="ex-hint">Click anywhere to get directions there · M to close</div></div>
  <div id="ex-help">WASD walk · SHIFT run · <b style="color:#fdb515">Q/E elevation</b> · F scooter · drag mouse to look · V first person · M campus map · L lighting</div>
  <div id="ex-labels"></div>
  <div id="ex-start"><div class="ex-start-card">
    <div class="ex-kicker">UC BERKELEY</div>
    <div class="ex-title"><span>BERKELEY</span> MAPS</div>
    <button id="ex-begin" class="ex-btn primary">BEGIN</button>
  </div></div>`;
  document.body.appendChild(ui);
  const lab = document.getElementById('ex-labels');
  for (let i = 0; i < 14; i++) { const d = document.createElement('div'); d.className = 'ex-label'; lab.appendChild(d); EX.labels.push(d); }
  exBuildPlaces(); exBuildGraph();
  document.getElementById('ex-go').onclick = exDirections;
  document.getElementById('ex-loc').onclick = exLocate;
  document.getElementById('ex-scoot').onclick = e => { exToggleScooter(); e.target.blur(); };
  document.getElementById('ex-preview').onclick = exStartPreview;
  document.getElementById('ex-walk').onclick = exStartWalk;
  document.getElementById('ex-clear').onclick = exClear;
  for (const id of ['ex-from', 'ex-to']) document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') { exDirections(); e.target.blur(); } });
  const find = document.getElementById('ex-find');
  let findWait = 0;
  find.addEventListener('input', () => { clearTimeout(findWait); findWait = setTimeout(() => exSearch(find.value), 220); });
  find.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); exSearch(find.value, true); } });
  document.getElementById('ex-hits').onclick = e => {
    const b = e.target.closest('.ex-hit'); if (!b) return;
    document.querySelectorAll('.ex-hit').forEach(el => el.classList.toggle('on', el === b));
    exFocusHit(EX.results[+b.dataset.i]);
  };
  document.getElementById('ex-begin').onclick = exBegin;
  document.getElementById('ex-bigmap').addEventListener('click', e => {
    const cv = e.target, r = cv.getBoundingClientRect(), sc = cv.width / CALG.w;
    const x = CALG.x0 + (e.clientX - r.left) * (cv.width / r.width) / sc, z = CALG.z0 + (CALG.h - cv.height / sc) / 2 + (e.clientY - r.top) * (cv.height / r.height) / sc;
    let best = EX.places.find(p => p.ring && calPip(p.ring, x, z));
    if (!best) { let bd = 30; for (const p of EX.places) { const d = Math.hypot(p.c[0] - x, p.c[1] - z); if (d < bd) { bd = d; best = p; } } }
    if (!best) { best = { name: 'Dropped pin', ring: null, c: [x, z], h: 2, aliases: [] }; EX.places.push(best); }
    document.getElementById('ex-from').value = ''; document.getElementById('ex-to').value = best.name;
    exToggleMap(false); exDirections();
  });
  // mouse look: drag anywhere on the 3D view
  canvas.addEventListener('mousedown', e => { if (!EX.intro) EX.drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', () => { EX.drag = null; });
  window.addEventListener('mousemove', e => {
    if (!EX.drag || EX.intro) return;
    EX.camYaw -= (e.clientX - EX.drag.x) * 0.006; EX.camPitch = Math.max(-0.35, Math.min(1.25, EX.camPitch + (e.clientY - EX.drag.y) * 0.004));
    EX.drag = { x: e.clientX, y: e.clientY };
  });
  exTeleport(EX.pos.x, EX.pos.z, Math.PI);
  exBuildIntro();
  document.body.classList.add('intro');
  camera.position.copy(EX.introCam.getPointAt(0));
  camera.lookAt(EX.introLook.getPointAt(0.02));
  history.replaceState(null, '', '#explore-s0');
}
function exBuildIntro() {
  const r = CAL_DATA.route, cam = [], look = [];
  for (let i = 0; i < r.length; i += 16) {
    const x = r[i], z = r[i + 1];
    const j = (i + 40) % (r.length - (r.length % 2));
    const lx = r[j], lz = r[j + 1];
    cam.push(new THREE.Vector3(x + 40, calTerrainY(x, z) + 115, z));
    look.push(new THREE.Vector3(lx, calTerrainY(lx, lz) + 8, lz));
  }
  EX.introCam = new THREE.CatmullRomCurve3(cam, true, 'centripetal');
  EX.introLook = new THREE.CatmullRomCurve3(look, true, 'centripetal');
}
function exBegin() {
  if (!EX.intro) return;
  EX.intro = false;
  document.body.classList.remove('intro');
  EX.landing = 5.5;
  if (EX.model) EX.model.visible = !EX.fp;
}
function exClearOverlay() {
  if (EX.overlay) {
    scene.remove(EX.overlay);
    EX.overlay.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    EX.overlay = null;
  }
  EX.hit = null;
}
function exShowOverlay(hit) {
  exClearOverlay();
  if (!hit) return;
  EX.hit = hit;
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xfdb515, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  if (hit.ring && hit.ring.length >= 3) {
    const shape = hit.ring.map(p => new THREE.Vector2(p[0], p[1]));
    let tris = [];
    try { tris = THREE.ShapeUtils.triangulateShape(shape, []); } catch (e) { tris = []; }
    if (tris.length) {
      const pos = [];
      for (const t of tris) for (const ix of t) {
        const p = shape[ix];
        pos.push(p.x, calTerrainY(p.x, p.y) + 0.45, p.y);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      g.add(mesh);
    }
  } else if (hit.c) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(8, 28), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(hit.c[0], calTerrainY(hit.c[0], hit.c[1]) + 0.45, hit.c[1]);
    mesh.renderOrder = 4;
    g.add(mesh);
  }
  EX.overlay = g;
  scene.add(g);
}
function exFocusHit(hit) {
  if (!hit) return;
  const place = { name: hit.name, ring: hit.ring, c: hit.c, h: 16, aliases: [] };
  const res = document.getElementById('ex-result');
  exShowOverlay(hit);
  const s = exNearestNode(EX.pos.x, EX.pos.z);
  const t = exPlaceNode(place);
  const path = s >= 0 && t >= 0 ? exAstar(s, t) : null;
  if (!path) {
    res.innerHTML = `No walking route to <b>${hit.name}</b>.`;
    document.getElementById('ex-actions').style.display = 'none';
    return;
  }
  path.unshift([EX.pos.x, EX.pos.z]);
  exShowRoute(path);
  EX.dest = place; EX.destNode = t; EX.arrived = false; EX.offT = 0;
  res.innerHTML = `<b>You</b> → <b>${hit.name}</b><br>${exFmtWalk(EX.route.L)}`;
  document.getElementById('ex-actions').style.display = 'flex';
  exStartPreview();
}
async function exSearch(q, pickFirst) {
  const box = document.getElementById('ex-hits');
  q = (q || '').trim();
  if (!q) { box.innerHTML = ''; EX.results = []; exClear(); return; }
  box.innerHTML = '<div class="ex-wait">Searching…</div>';
  try {
    const r = await fetch('/api/search?q=' + encodeURIComponent(q));
    const data = await r.json();
    EX.results = data.results || [];
    if (data.error && !EX.results.length) { box.textContent = data.error; exClearOverlay(); return; }
    if (!EX.results.length) { box.innerHTML = '<div class="ex-wait">Nothing matched.</div>'; exClearOverlay(); return; }
    box.innerHTML = EX.results.map((h, i) => `<button type="button" class="ex-hit" data-i="${i}">${h.name}<small>${h.kind}${h.meters != null ? ' · ' + h.meters + ' m' : ''}</small></button>`).join('');
    if (pickFirst) {
      box.querySelector('.ex-hit').classList.add('on');
      exFocusHit(EX.results[0]);
    }
  } catch (e) {
    box.textContent = 'Start the map server so search can reach PostGIS.';
  }
}
function exToggleScooter() {
  EX.scooter = !EX.scooter; EX.vel.set(0, 0, 0); EX.lean = 0;
  showBanner(EX.scooter ? '🛴 SCOOTER' : '🚶 WALKING', 1.0);
  const b = document.getElementById('ex-scoot'); if (b) b.classList.toggle('primary', EX.scooter);
}
function exToggleMap(on) {
  EX.bigMap = on == null ? !EX.bigMap : on;
  document.getElementById('ex-big').style.display = EX.bigMap ? 'flex' : 'none';
}
function exploreKey(e) {
  if (EX.intro) {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); exBegin(); }
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyF') exToggleScooter();
  if (e.code === 'KeyV') { EX.fp = !EX.fp; showBanner(EX.fp ? 'FIRST PERSON' : 'THIRD PERSON', 0.8); }
  if (e.code === 'KeyM') exToggleMap();
  if (e.code === 'KeyL') cycleLighting();
  if (e.code === 'Escape') { if (EX.bigMap) exToggleMap(false); else if (EX.preview) EX.preview = null; }
  if (e.code === 'Slash' || e.code === 'Enter') { e.preventDefault(); document.getElementById('ex-to').focus(); }
}
