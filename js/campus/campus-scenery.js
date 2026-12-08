// Cal Turismo: trees, lamps, hills, Big C, stadium, start gantry, buildCampus().
// ── trees: trunk plus a rounded or spreading canopy ──
function calMerge(list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
  let o3 = 0, o2 = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o3);
    if (g.attributes.normal) N.set(g.attributes.normal.array, o3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, o2);
    o3 += c * 3; o2 += c * 2;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return out;
}
function calBlob(r, x, y, z, sx, sy, sz) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}
function calRoundParts() {
  const trunk = new THREE.CylinderGeometry(0.34, 0.62, 2.7, 7); trunk.translate(0, 1.35, 0);
  const leaf = calMerge([
    calBlob(3.2, 0.05, 5.05, 0, 1.08, 0.8, 1.02),
    calBlob(2.05, 0.85, 6.05, 0.35, 1.02, 0.82, 0.98),
    calBlob(1.75, -1.15, 4.65, -0.45, 1.08, 0.78, 1.02),
  ]);
  return { bark: trunk, leaf };
}
function calSpreadParts() {
  const trunk = new THREE.CylinderGeometry(0.42, 0.78, 2.35, 7); trunk.translate(0, 1.18, 0);
  const leaf = calMerge([
    calBlob(4.1, 0, 5.15, 0.1, 1.22, 0.7, 1.12),
    calBlob(2.35, 2.2, 5.25, 0.45, 1.05, 0.64, 1.0),
    calBlob(2.2, -2.35, 5.0, -0.3, 1.05, 0.62, 1.02),
    calBlob(1.7, 0.3, 5.85, -1.6, 1.0, 0.58, 0.95),
    calBlob(1.45, -0.45, 5.65, 1.75, 0.98, 0.56, 0.92),
  ]);
  return { bark: trunk, leaf };
}
function calShrubParts() {
  const trunk = new THREE.CylinderGeometry(0.08, 0.16, 0.45, 5); trunk.translate(0, 0.22, 0);
  return { bark: trunk, leaf: calBlob(1.15, 0, 1.15, 0, 1.3, 0.68, 1.15) };
}
function calBarkTex(base, seed) {
  const cv = calCanvas(128, 256), g = cv.getContext('2d'), R = envRng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 34; i++) {
    g.strokeStyle = `rgba(28,18,10,${0.16 + R() * 0.4})`; g.lineWidth = 1 + R() * 3.2;
    const x = R() * 128; g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 256; y += 12) g.lineTo(x + Math.sin(y * 0.06 + i) * 5, y);
    g.stroke();
  }
  return calTex(cv);
}
// Coast redwood: a narrow dark column, not a stacked pine cone. Crown ~50 m at scale 1.
function calRedwoodParts() {
  const trunk = new THREE.CylinderGeometry(0.32, 0.68, 18, 7); trunk.translate(0, 9, 0);
  const shaft = new THREE.CylinderGeometry(1.05, 1.55, 34, 8); shaft.translate(0, 30, 0);
  const tip = new THREE.ConeGeometry(1.05, 7.5, 8); tip.translate(0, 50.5, 0);
  return { bark: trunk, leaf: calMerge([shaft, tip]) };
}
// Gate frame: +local x = west (left when looking north), +local z = north, toward the campanile.
function calGateFrame(gx, gz) {
  const yaw = calWayYaw(gx, gz), c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    world(lx, lz) { return [gx + lx * c + lz * s, gz - lx * s + lz * c]; },
    local(x, z) { const dx = x - gx, dz = z - gz; return [c * dx - s * dz, s * dx + c * dz]; },
  };
}
// Gray Bancroft road, and the brick-then-gray walk north of it.
function calSproulClear(x, z) {
  if (x > -180 && x < -25 && z > 320 && z < 460) return true;
  if (x > -160 && x < -70 && z > 84 && z < 338) return true;
  return false;
}
// Walkway through the arch, and the east redwood bank that calSatherTrees plants itself.
function calSatherReserved(x, z) {
  const g = CAL_DATA.gate; if (!g) return false;
  const [lx, lz] = calGateFrame(g[0], g[1]).local(x, z);
  if (Math.abs(lx) < 7.5 && lz > -14 && lz < 55) return true;
  if (lx < -11 && lx > -48 && lz > -1 && lz < 52) return true;
  return false;
}
// Trees in the Wheeler view of Sather Gate: dark broadleaf west of the approach,
// a bright spreading canopy just southeast, and the redwood stand along the creek.
function calSatherTrees(D, grp) {
  const gx = D.gate[0], gz = D.gate[1], F = calGateFrame(gx, gz);
  const spot = (lx, lz, s, rot) => {
    const [x, z] = F.world(lx, lz);
    if (calHeightAt(x, z) > 0) return null;
    if (Math.abs(lx) < 8 && lz > -8 && lz < 18) return null;
    const p = new THREE.Vector3(x, calTerrainY(x, z), z);
    p._s = s; p._r = rot; return p;
  };
  const darkP = spot(22, -6, [2.7, 2.45, 2.7], 0.4);
  const brightP = spot(-15, -3, [1.75, 2.35, 1.75], 0.8);
  const reds = [
    [-13, 6, [0.7, 1.06, 0.7]],
    [-19, 3, [0.68, 1.12, 0.68]],
    [-17, 16, [0.8, 1.08, 0.8]],
    [-24, 11, [0.76, 1.18, 0.76]],
    [-27, 22, [0.84, 1.24, 0.84]],
    [-33, 15, [0.74, 1.1, 0.74]],
    [-22, 30, [0.82, 1.26, 0.82]],
    [-35, 26, [0.78, 1.16, 0.78]],
    [-15, 24, [0.72, 1.2, 0.72]],
  ].map((r, i) => spot(r[0], r[1], r[2], i * 0.55)).filter(Boolean);
  const round = calRoundParts(), spread = calSpreadParts(), red = calRedwoodParts();
  const bark = new THREE.MeshStandardMaterial({ map: calBarkTex('#5c4636', 11), roughness: 0.94 });
  const redBark = new THREE.MeshStandardMaterial({ map: calBarkTex('#7a4632', 21), roughness: 0.92 });
  const darkLeaf = new THREE.MeshStandardMaterial({ color: srgbCol(0x1e3a24), roughness: 0.9, flatShading: true });
  const brightLeaf = new THREE.MeshStandardMaterial({ color: srgbCol(0x7cb84a), roughness: 0.86, flatShading: true });
  const redLeaf = new THREE.MeshStandardMaterial({ color: srgbCol(0x1b4328), roughness: 0.88 });
  const lay = (geo, mat, spots) => {
    if (!spots.length) return;
    for (const m of calInstTiled(geo, mat, spots, p => ({ s: p._s, rot: p._r }))) grp.add(m);
  };
  if (darkP) { lay(round.bark, bark, [darkP]); lay(round.leaf, darkLeaf, [darkP]); }
  if (brightP) { lay(spread.bark, bark, [brightP]); lay(spread.leaf, brightLeaf, [brightP]); }
  lay(red.bark, redBark, reds); lay(red.leaf, redLeaf, reds);
}
// Keep lidar trees off the south forecourt so the hall, steps, and planted oaks stay visible.
function calDwinelleForecourt(x, z) {
  if (!calDwinelleForecourt.f) {
    const b = CAL_DATA.b.find(q => q.n === 'Dwinelle Hall');
    calDwinelleForecourt.f = b ? calLongFace(calPairs(b.o)) : null;
  }
  const f = calDwinelleForecourt.f;
  if (!f) return false;
  const a = (x - f.mx) * f.dx + (z - f.mz) * f.dz;
  const o = (x - f.mx) * f.nx + (z - f.mz) * f.nz;
  return o > 0.5 && o < 30 && Math.abs(a) < f.L * 0.52;
}
function calTrees(D, grp) {
  const R = envRng(1868);
  const bins = { round: [], spread: [], bush: [] };
  const heroes = [[-118, 214], [-112, 252], [-124, 262]];
  const nearHero = (x, z) => heroes.some(h => (x - h[0]) * (x - h[0]) + (z - h[1]) * (z - h[1]) < 100);
  const openPlaza = (x, z) => x < -98 && x > -158 && z > 198 && z < 292;
  const put = (key, x, z, h, canon, scale) => {
    const p = new THREE.Vector3(x, calTerrainY(x, z), z);
    p._s = scale != null ? scale : Math.max(0.55, Math.min(1.8, h / canon));
    p._r = ((Math.round(x * 10) * 13 + Math.round(z * 10)) % 628) / 100;
    bins[key].push(p);
  };
  const plant = (x, z, h) => {
    if (calHeightAt(x, z) > 0 || calClassAt(x, z).hard || calSatherReserved(x, z) || calDwinelleForecourt(x, z)) return;
    if (openPlaza(x, z) || nearHero(x, z) || calSproulClear(x, z)) return;
    const n = Math.abs((Math.round(x) * 13 + Math.round(z) * 7) | 0);
    if (h < 4.8) put('bush', x, z, h, 2.4);
    else if (n % 3 === 0) put('spread', x, z, Math.min(h, 18), 9.2);
    else put('round', x, z, Math.min(h, 16), 8.4);
  };
  const lidar = typeof CAL_LIDAR !== 'undefined' && CAL_LIDAR && CAL_LIDAR.trees && CAL_LIDAR.trees.length;
  if (lidar) {
    for (const t of CAL_LIDAR.trees) plant(t[0], t[1], t[2]);
  } else {
    const ok = (x, z) => calHeightAt(x, z) === 0 && !calClassAt(x, z).hard && !calSatherReserved(x, z) && !openPlaza(x, z) && !calDwinelleForecourt(x, z) && !calSproulClear(x, z);
    for (const t of D.trees) if (ok(t[0], t[1])) plant(t[0], t[1], 8 + R() * 6);
    for (let k = 0; k < 60000 && bins.round.length + bins.spread.length < 2600; k++) {
      const x = CALG.x0 + R() * CALG.w, z = CALG.z0 + R() * CALG.h;
      if (!ok(x, z) || R() > (calClassAt(x, z).wood ? 0.5 : calClassAt(x, z).lawn ? 0.02 : 0.11)) continue;
      plant(x, z, calClassAt(x, z).wood ? 16 + R() * 10 : 6 + R() * 8);
    }
  }
  put('round', -118, 214, 11, 8.4, 1.28);
  put('spread', -112, 252, 14, 9.2, 1.28);
  const round = calRoundParts(), spread = calSpreadParts(), shrub = calShrubParts();
  const bark = new THREE.MeshStandardMaterial({ map: calBarkTex('#6a4e3a', 4), roughness: 0.94 });
  const roundMat = new THREE.MeshStandardMaterial({ color: srgbCol(0x3e6c32), roughness: 0.92, flatShading: true });
  const oakMat = new THREE.MeshStandardMaterial({ color: srgbCol(0x2c5828), roughness: 0.9, flatShading: true });
  const bushMat = new THREE.MeshStandardMaterial({ color: srgbCol(0x4a7a36), roughness: 0.94, flatShading: true });
  const tints = [0xffffff, 0xe7f0dc, 0xf3f6e6, 0xd7e4c8, 0xeef3e0];
  const woods = [0xffffff, 0xeadcc8, 0xd8c4ae, 0xf3e6d4];
  const lay = (geo, mat, spots, colors) => {
    if (!spots.length) return;
    for (const m of calInstTiled(geo, mat, spots, (p, i) => ({ s: p._s, rot: p._r, color: colors[i % colors.length] }))) grp.add(m);
  };
  lay(round.bark, bark, bins.round, woods); lay(round.leaf, roundMat, bins.round, tints);
  lay(spread.bark, bark, bins.spread, woods); lay(spread.leaf, oakMat, bins.spread, tints);
  lay(shrub.bark, bark, bins.bush, woods); lay(shrub.leaf, bushMat, bins.bush, tints);
}
// Benches and trees on the plaza in front of Dwinelle: green and rust canopies, benches along each side.
function calDwinellePlaza(D, grp) {
  const b = D.b.find(x => x.n && /dwinelle/i.test(x.n));
  if (!b) return;
  const f = calLongFace(calPairs(b.o));
  if (!f) return;
  const spot = (t, dist) => {
    const x = f.a[0] + (f.b[0] - f.a[0]) * t + f.nx * dist;
    const z = f.a[1] + (f.b[1] - f.a[1]) * t + f.nz * dist;
    if (calHeightAt(x, z) > 0) return null;
    const p = new THREE.Vector3(x, calTerrainY(x, z), z);
    p._r = t * 6.2;
    return p;
  };
  const trees = [
    { t: 0.05, d: 20, kind: 'spread', s: 1.75, c: 0x2a5528 },
    { t: 0.14, d: 13, kind: 'round', s: 1.05, c: 0xc47858 },
    { t: 0.20, d: 17, kind: 'round', s: 1.2, c: 0x3d6e34 },
    { t: 0.28, d: 22, kind: 'round', s: 1.35, c: 0x3d6e34 },
    { t: 0.70, d: 12, kind: 'round', s: 0.95, c: 0xd4896a },
    { t: 0.80, d: 16, kind: 'spread', s: 1.55, c: 0xc4623a },
    { t: 0.93, d: 20, kind: 'spread', s: 1.7, c: 0x2f5c30 },
  ];
  const bins = { round: [], spread: [] };
  for (const t of trees) {
    const p = spot(t.t, t.d);
    if (!p) continue;
    p._s = t.s;
    p._c = t.c == null ? 0xffffff : t.c;
    bins[t.kind].push(p);
  }
  const round = calRoundParts(), spread = calSpreadParts();
  const bark = new THREE.MeshStandardMaterial({ map: calBarkTex('#6a4e3a', 8), roughness: 0.94 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const lay = (geo, mat, spots) => {
    if (!spots.length) return;
    for (const m of calInstTiled(geo, mat, spots, p => ({ s: p._s, rot: p._r, color: p._c }))) grp.add(m);
  };
  lay(round.bark, bark, bins.round); lay(round.leaf, leaf, bins.round);
  lay(spread.bark, bark, bins.spread); lay(spread.leaf, leaf, bins.spread);
  const wood = new THREE.MeshStandardMaterial({ color: srgbCol(0xc4a06a), roughness: 0.72 });
  const iron = new THREE.MeshStandardMaterial({ color: srgbCol(0x3a342e), roughness: 0.55 });
  const along = Math.atan2(f.dx, f.dz);
  const benches = [
    [0.10, 9], [0.18, 9], [0.26, 9], [0.12, 12.5], [0.22, 12.5],
    [0.68, 9], [0.76, 9], [0.84, 9], [0.74, 12.5], [0.86, 12.5],
  ];
  for (const [t, dist] of benches) {
    const p = spot(t, dist);
    if (!p) continue;
    const G = new THREE.Group();
    G.position.copy(p);
    G.rotation.y = along + (t < 0.5 ? 0 : Math.PI);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.46), wood);
    seat.position.y = 0.46; seat.castShadow = true; G.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 0.06), wood);
    back.position.set(0, 0.7, -0.2); back.castShadow = true; G.add(back);
    for (const lx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.4), iron);
      leg.position.set(lx, 0.23, 0); G.add(leg);
    }
    grp.add(G);
  }
}
function calLamps(D, grp) {
  const spots = [];
  for (const l of D.lamps) if (calHeightAt(l[0], l[1]) === 0) spots.push(new THREE.Vector3(l[0], calTerrainY(l[0], l[1]), l[1]));
  grp.add(instanced(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 6).translate(0, 2.1, 0), std(0x1f2a24, { metalness: 0.4 }), spots, () => ({ s: 1 })));
  CAL_STATE.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffd9a0, emissiveIntensity: 0.1, roughness: 0.3 });
  const globes = instanced(new THREE.SphereGeometry(0.33, 8, 6), CAL_STATE.lampMat, spots, () => ({ s: 1, y: 4.45 }));
  globes.castShadow = false; grp.add(globes);
}

// ── the Berkeley Hills, the Big C, Memorial Stadium ──
function calHillH(x, z) {
  const ss = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  let h = 260 * ss((x - 560) / 1150) + 150 * Math.exp(-((x - 800) ** 2 + (z + 270) ** 2) / (2 * 230 * 230)) * ss((x - 470) / 260);
  h += 22 * Math.sin(x / 95 + z / 140) * Math.sin(z / 75 - x / 210) * ss((x - 480) / 300);
  const sd = Math.hypot(x - 548, z - 160);                          // flatten under the stadium
  return h * ss((sd - 110) / 90);
}
function calHills(D, grp) {
  const real = typeof CAL_ELEV !== 'undefined' && CAL_ELEV && CAL_ELEV.h;
  if (real) { calHillMarks(D, grp); return; }
  const geo = new THREE.PlaneGeometry(3000, 3600, 100, 120).rotateX(-Math.PI / 2).translate(1820, 0, -150);
  const P = geo.attributes.position, cols = [], R = envRng(55);
  const dry = srgbCol(0xb39a63), oak = srgbCol(0x4e6638), mid = srgbCol(0x8a8a55);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = calHillH(x, z);
    P.setY(i, h - 0.2);
    const n = Math.sin(x / 47 + Math.sin(z / 61)) * Math.cos(z / 53 - x / 90) + (R() - 0.5) * 0.3;
    const c = n > 0.25 ? oak : n > -0.1 ? mid : dry;
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const hills = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  hills.receiveShadow = true; grp.add(hills);
  calHillMarks(D, grp);
}
function calHillMarks(D, grp) {
  // the Big C on Charter Hill, facing campus — seated on the real hillside
  const [bx, bz] = D.bigc, by = calTerrainY(bx, bz), e = 6;
  const nrm = new THREE.Vector3(-(calTerrainY(bx + e, bz) - calTerrainY(bx - e, bz)) / (2 * e), 1, -(calTerrainY(bx, bz + e) - calTerrainY(bx, bz - e)) / (2 * e)).normalize();
  const right = new THREE.Vector3(0, 0, 1).projectOnPlane(nrm).normalize(), up = new THREE.Vector3().crossVectors(nrm, right).normalize();
  if (up.x < 0) up.negate();                                        // uphill (east) = top of the letter
  const right2 = new THREE.Vector3().crossVectors(up, nrm).normalize();
  const cs = new THREE.Shape(); const Ro = 17, Ri = 10, a0 = 0.75, a1 = Math.PI * 2 - 0.75;
  cs.absarc(0, 0, Ro, a0, a1, false); cs.lineTo(Math.cos(a1) * Ri, Math.sin(a1) * Ri); cs.absarc(0, 0, Ri, a1, a0, true); cs.closePath();
  const C = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.8, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: srgbCol(0xf2c230), emissive: 0xf2c230, emissiveIntensity: 0.05, roughness: 0.6 }));
  C.matrixAutoUpdate = false;
  C.matrix.makeBasis(right2, up, nrm).setPosition(bx, by + 0.6, bz);
  CAL_STATE.glowMats.push(C.material);
  grp.add(C);
  // Memorial Stadium: a sloped bowl of stands around the field
  const st = D.stadium.slice().sort((a, b) => b.length - a.length)[0];
  if (st) {
    const outer = calPairs(st), [cx, cz] = calCentroid(outer);
    const inner = outer.map(p => [cx + (p[0] - cx) * 0.62, cz + (p[1] - cz) * 0.62]);
    const B = calBatch(), concrete = srgbCol(0xcfc8bb), seats = srgbCol(0x7d8796);
    calWalls(B, outer, 0, 20, concrete, false, 6, 6);
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const o1 = [outer[i][0], 20, outer[i][1]], o2 = [outer[j][0], 20, outer[j][1]], i1 = [inner[i][0], 1.2, inner[i][1]], i2 = [inner[j][0], 1.2, inner[j][1]];
      calTri(B, o1, o2, i2, seats); calTri(B, o1, i2, i1, seats);
    }
    calCap(B, inner, [], 0.3, srgbCol(0x4f8f3a));
    const bowl = new THREE.Group();
    bowl.position.y = calFootY(outer);
    bowl.add(calMesh(B, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })));
    grp.add(bowl);
  }
}

function buildCampus() {
  const D = CAL_DATA, grp = new THREE.Group();
  const chavez = D.b.find(x => x.n && x.n.indexOf('Chavez') >= 0);
  if (chavez && !chavez._moved) {
    chavez._moved = 1;
    for (let i = 0; i < chavez.o.length; i += 2) chavez.o[i] -= 22;
    (chavez.x || []).forEach(h => { for (let i = 0; i < h.length; i += 2) h[i] -= 22; });
  }
  calElevInit();
  calLiftPlaza();
  calAnalysis(D);
  const dem = calDemMesh(); if (dem) grp.add(dem);
  grp.add(calGround(D));
  calBuildings(D, grp);
  calCampanile(D.m.campanile, grp);
  calColonnade(D.m.doe.col, { h: 13.5, off: 3.2, every: 3.6 }, grp);
  calSproulHall(grp);
  calDwinelle(D, grp);
  calWheeler(D, grp);
  calSocialSciences(D, grp);
  calMLK(D, grp);
  calChavez(D, grp);
  calGBC(grp);
  calUAB(D.m.uab, grp);
  calGateway(D.m.gateway, grp);
  calSatherGate(D, grp);
  calTrees(D, grp);
  calSatherTrees(D, grp);
  calDwinellePlaza(D, grp);
  calLamps(D, grp);
  calHills(D, grp);
  scene.add(grp);
  ENV.campus = grp;
}

// lighting hook: lit windows, lamps, belfry and clock glow after dark
function calApplyLight(L) {
  const night = Math.max(0, Math.min(1, (0.8 - L.bright) / 0.7));
  CAL_STATE.winMats.forEach(m => { m.emissiveIntensity = night * 0.95; });
  if (CAL_STATE.lampMat) CAL_STATE.lampMat.emissiveIntensity = 0.1 + night * 2.2;
  CAL_STATE.glowMats.forEach(m => { m.emissiveIntensity = 0.05 + night * 1.4; });
}

// every frame: shadows follow the camera, and the camera never ends up inside a building
const _calFwd = new THREE.Vector3();
function calFrame(noCamFix) {
  if (ENV.sun && ENV.sunDir) {
    camera.getWorldDirection(_calFwd);
    const cx = Math.round((camera.position.x + _calFwd.x * 45) / 4) * 4, cz = Math.round((camera.position.z + _calFwd.z * 45) / 4) * 4;
    const gy = calTerrainY(cx, cz);
    ENV.sun.target.position.set(cx, gy, cz);
    ENV.sun.position.set(cx, gy, cz).addScaledVector(ENV.sunDir, 320);
    ENV.sun.target.updateMatrixWorld();
  }
  const c = camera.position;
  if (!noCamFix && calHeightAt(c.x, c.z) > c.y - calTerrainY(c.x, c.z) - 0.6) {
    camera.getWorldDirection(_calFwd); _calFwd.y = 0; _calFwd.normalize();
    for (let k = 0; k < 80 && calHeightAt(c.x, c.z) > c.y - calTerrainY(c.x, c.z) - 0.6; k++) c.addScaledVector(_calFwd, 0.75);
  }
}
