// Cal Turismo: shared helpers, textures, analysis maps, ground, generic buildings.
// ══════════════════════════════════════════════════
//  Cal Turismo — the UC Berkeley campus, built from OpenStreetMap
//  Every building sits on its real footprint at its real position and
//  (where the map knows it) its real height. The lap follows real campus
//  paths: Sproul Plaza → Sather Gate → Campanile Way → West Circle →
//  past the Gateway → Hearst Ave → North Gate → around Memorial Glade →
//  past the Campanile → Eshleman → Barrow Lane → Bancroft → Sproul.
// ══════════════════════════════════════════════════
const CALG = { x0: -720, z0: -470, w: 1040, h: 940 };   // ground texture / analysis extent (m)
const CAL_STATE = { hmap: null, cls: null, mats: {}, lampMat: null, glowMats: [], winMats: [] };

// USGS 3DEP bare-earth grid (centimeters NAVD88). Missing file → flat ground, old hill fallback.
function calElevInit() {
  const E = (typeof CAL_ELEV !== 'undefined') ? CAL_ELEV : null;
  if (!E || E.h || !E.b64) return;
  const raw = atob(E.b64);
  const u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  E.h = new Uint16Array(u8.buffer);
}
function calTerrainY(x, z) {
  const E = (typeof CAL_ELEV !== 'undefined') ? CAL_ELEV : null;
  if (!E || !E.h) return (typeof calHillH === 'function' && x > 320) ? Math.max(0, calHillH(x, z)) : 0;
  let c = (x - E.x0) / E.cell, r = (z - E.z0) / E.cell;
  c = Math.max(0, Math.min(E.cols - 1.001, c));
  r = Math.max(0, Math.min(E.rows - 1.001, r));
  const c0 = Math.floor(c), r0 = Math.floor(r), tx = c - c0, tz = r - r0;
  const H = E.h, w = E.cols;
  const at = (rr, cc) => H[rr * w + cc] / 100;
  const y0 = at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx;
  const y1 = at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx;
  return y0 * (1 - tz) + y1 * tz;
}
// Sproul path and the cafe plaza are one level. The bare-earth grid dips a few meters toward Lower Sproul.
function calLiftPlaza() {
  const E = (typeof CAL_ELEV !== 'undefined') ? CAL_ELEV : null;
  if (!E || !E.h || E._plaza) return;
  E._plaza = 1;
  const target = Math.round(calTerrainY(-132, 208) * 100);
  const x0 = -198, x1 = -128, z0 = 192, z1 = 230, feather = 12;
  const H = E.h, w = E.cols;
  for (let r = 0; r < E.rows; r++) {
    const z = E.z0 + (r + 0.5) * E.cell;
    for (let c = 0; c < E.cols; c++) {
      const x = E.x0 + (c + 0.5) * E.cell;
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
      const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
      const d = Math.hypot(dx, dz);
      if (d >= feather) continue;
      const u = d <= 0 ? 1 : 1 - d / feather;
      const t = u * u * (3 - 2 * u);
      const i = r * w + c;
      const y = H[i] + (target - H[i]) * t;
      if (y > H[i]) H[i] = y;
    }
  }
}
function calFootY(ring) {
  let m = Infinity;
  const acc = (x, z) => { m = Math.min(m, calTerrainY(x, z)); };
  for (const p of ring) acc(p[0], p[1]);
  if (ring.length) {
    const c = calCentroid(ring); acc(c[0], c[1]);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      acc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
  }
  return m === Infinity ? 0 : m;
}
function calRoofPlane(id) {
  const L = (typeof CAL_LIDAR !== 'undefined') ? CAL_LIDAR : null;
  if (!L) return null;
  const p = typeof id === 'number' ? (L.roofs && L.roofs[id]) : (L.marks && L.marks[id]);
  return p && p.length === 3 ? p : null;
}

function calArea(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function calPip(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function calCentroid(r) { let x = 0, z = 0; r.forEach(p => { x += p[0]; z += p[1]; }); return [x / r.length, z / r.length]; }
// building height (m) at a world point, 0 if open ground
function calHeightAt(x, z) {
  const H = CAL_STATE.hmap; if (!H) return 0;
  const i = Math.floor(x - CALG.x0), j = Math.floor(z - CALG.z0);
  if (i < 0 || j < 0 || i >= CALG.w || j >= CALG.h) return 0;
  return H[(j * CALG.w + i) * 4];
}
function calClassAt(x, z) {   // → { lawn, wood, hard } booleans
  const C = CAL_STATE.cls; const i = Math.floor(x - CALG.x0), j = Math.floor(z - CALG.z0);
  if (!C || i < 0 || j < 0 || i >= CALG.w || j >= CALG.h) return { lawn: false, wood: false, hard: false, out: true };
  const k = (j * CALG.w + i) * 4;
  return { lawn: C[k] > 128, wood: C[k + 1] > 128, hard: C[k + 2] > 100, out: false };
}

// ── geometry batches (one draw call per material per tile) ──
function calBatch() { return { p: [], n: [], uv: [], c: [] }; }
function calV(B, x, y, z, nx, ny, nz, u, v, col) { B.p.push(x, y, z); B.n.push(nx, ny, nz); B.uv.push(u, v); B.c.push(col.r, col.g, col.b); }
function calMesh(B, mat, shadow = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
// vertical walls around a ring (outer: faces out; hole: faces into the courtyard)
function calWalls(B, ring, y0, y1, col, hole = false, tw = 14.4, th = 16.8, vOff = 0) {
  const A = calArea(ring); let s = 0;
  const yAt = (y, x, z) => typeof y === 'function' ? y(x, z) : y;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    let nx = dz / L, nz = -dx / L;
    if ((A > 0) === hole) { nx = -nx; nz = -nz; }
    const y0a = yAt(y0, a[0], a[1]), y0b = yAt(y0, b[0], b[1]);
    const y1a = yAt(y1, a[0], a[1]), y1b = yAt(y1, b[0], b[1]);
    const u0 = s / tw, u1 = (s + L) / tw;
    const A0 = [a[0], y0a, a[1], u0, (y0a - vOff) / th], B0 = [b[0], y0b, b[1], u1, (y0b - vOff) / th];
    const B1 = [b[0], y1b, b[1], u1, (y1b - vOff) / th], A1 = [a[0], y1a, a[1], u0, (y1a - vOff) / th];
    const tris = (-dz * nx + dx * nz) > 0 ? [A0, B0, B1, A0, B1, A1] : [A0, B1, B0, A0, A1, B1];
    for (const t of tris) calV(B, t[0], t[1], t[2], nx, 0, nz, t[3], t[4], col);
    s += L;
  }
}
// flat cap (roof facing up, or soffit facing down)
function calCap(B, ring, holes, y, col, up = true, tw = 10) {
  const yAt = typeof y === 'function' ? y : () => y;
  const contour = ring.map(p => new THREE.Vector2(p[0], p[1]));
  const hv = (holes || []).map(h => h.map(p => new THREE.Vector2(p[0], p[1])));
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, hv); } catch (e) { return; }
  const all = contour.concat(...hv);
  for (const t of tris) {
    const a = all[t[0]], b = all[t[1]], c = all[t[2]];
    if (!a || !b || !c) continue;
    let pa = [a.x, yAt(a.x, a.y), a.y], pb = [b.x, yAt(b.x, b.y), b.y], pc = [c.x, yAt(c.x, c.y), c.y];
    const e1x = pb[0] - pa[0], e1y = pb[1] - pa[1], e1z = pb[2] - pa[2];
    const e2x = pc[0] - pa[0], e2y = pc[1] - pa[1], e2z = pc[2] - pa[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    if ((ny > 0) !== up) { const tmp = pb; pb = pc; pc = tmp; nx = -nx; ny = -ny; nz = -nz; }
    const L = Math.hypot(nx, ny, nz) || 1;
    for (const p of [pa, pb, pc]) calV(B, p[0], p[1], p[2], nx / L, ny / L, nz / L, p[0] / tw, p[2] / tw, col);
  }
}
function calTri(B, a, b, c, col, wantUp = true) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (wantUp && n[1] < 0) { const t = b; b = c; c = t; n = n.map(v => -v); }
  const L = Math.hypot(...n) || 1;
  for (const p of [a, b, c]) calV(B, p[0], p[1], p[2], n[0] / L, n[1] / L, n[2] / L, p[0] / 4, p[2] / 4, col);
}

// ── canvas textures ──
function calCanvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
function calTex(cv, rep = true) {
  const t = new THREE.CanvasTexture(cv);
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
// One storey of facade. UV v repeats once per floor, so a 3-storey wall shows three stacked copies.
const CAL_FACADE = {
  stucco:   { wall: '#efe6d6', pier: '#e4d9c6', win: [0.22, 0.13, 0.78, 0.82], frame: '#f7f3ea', glass: ['#7d8d98', '#243038'], sill: '#e7dccb', lit: 0.34, mull: 1, arch: false, seed: 3 },
  brick:    { wall: '#8d4a3a', brick: true, win: [0.24, 0.15, 0.76, 0.78], frame: '#f3ecdf', glass: ['#6a7c88', '#1b242c'], sill: '#efe6d6', lit: 0.42, mull: 1, arch: false, seed: 9 },
  concrete: { wall: '#c8c5bb', pier: '#b7b5ad', win: [0.06, 0.40, 0.94, 0.70], frame: '#8d8b84', glass: ['#3e5160', '#161e26'], sill: '#b4b2aa', lit: 0.62, mull: 3, arch: false, seed: 11 },
  granite:  { wall: '#e6decc', pier: '#d4cbb6', win: [0.28, 0.08, 0.72, 0.92], frame: '#f6f1e6', glass: ['#667884', '#1e262c'], sill: '#f3eadc', lit: 0.4, mull: 1, arch: true, courses: true, seed: 4 },
  civic:    { wall: '#f6f3ec', pier: '#ebe6dc', win: [0.15, 0.11, 0.85, 0.84], frame: '#fbf9f4', glass: ['#617480', '#1a232b'], sill: '#f4f0e8', lit: 0.2, mull: 1, arch: false, seed: 17 },
};
function calBrickCourses(g, W, H, seed) {
  const colors = ['#a35340', '#8c4334', '#b15e48', '#7a3c30', '#c46a52'];
  const R = envRng(seed), bh = 9, bw = 24;
  g.fillStyle = '#d9cfc0'; g.fillRect(0, 0, W, H);
  for (let row = 0, y = 0; y < H; y += bh, row++) {
    const off = (row % 2) ? bw / 2 : 0;
    for (let x = -bw; x < W; x += bw) {
      g.fillStyle = colors[Math.abs((row * 3 + (x / bw | 0))) % colors.length];
      g.globalAlpha = 0.9 + R() * 0.1;
      g.fillRect(x + off + 1, y + 1, bw - 2, bh - 2);
    }
  }
  g.globalAlpha = 1;
}
function calFacadeTex(style) {
  const o = CAL_FACADE[style];
  const px = 168, bays = 4, W = bays * px, H = px, R = envRng(o.seed);
  const cv = calCanvas(W, H), g = cv.getContext('2d');
  const lc = calCanvas(W, H), l = lc.getContext('2d');
  if (o.brick) calBrickCourses(g, W, H, o.seed + 20);
  else {
    g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3500; i++) { g.fillStyle = `rgba(80,60,40,${R() * 0.05})`; g.fillRect(R() * W, R() * H, 2, 2); }
    if (o.courses) {
      g.strokeStyle = 'rgba(120,100,70,0.28)'; g.lineWidth = 2;
      for (let y = 12; y < H; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, 0, W, 5);                 // floor shadow, tiles against the sill below
  l.fillStyle = '#000'; l.fillRect(0, 0, W, H);
  const punch = (ctx, x0, y0, x1, y1, fill) => {
    ctx.beginPath();
    if (o.arch) { const r = (x1 - x0) / 2; ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + r); ctx.arc(x0 + r, y0 + r, r, Math.PI, 0); ctx.lineTo(x1, y1); }
    else ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  };
  for (let b = 0; b < bays; b++) {
    const x0 = b * px + o.win[0] * px, x1 = b * px + o.win[2] * px;
    const y1 = px - o.win[1] * px, y0 = px - o.win[3] * px;
    if (!o.brick && o.pier) { g.fillStyle = o.pier; g.fillRect(b * px, 6, px * 0.08, H - 6); g.fillRect((b + 1) * px - px * 0.08, 6, px * 0.08, H - 6); }
    g.fillStyle = o.frame;
    punch(g, x0 - 5, y0 - 5, x1 + 5, y1 + 4, o.frame);
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, o.glass[0]); gr.addColorStop(1, o.glass[1]);
    punch(g, x0, y0, x1, y1, null); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,250,240,0.55)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(20,24,28,0.45)'; g.lineWidth = 1.5;
    const archTop = o.arch ? (x1 - x0) / 2 : 0;
    for (let m = 1; m <= o.mull; m++) {
      const xm = x0 + (x1 - x0) * m / (o.mull + 1);
      g.beginPath(); g.moveTo(xm, y0 + archTop); g.lineTo(xm, y1); g.stroke();
    }
    const ym = y0 + (y1 - y0) * (o.arch ? 0.55 : 0.58);
    g.beginPath(); g.moveTo(x0, ym); g.lineTo(x1, ym); g.stroke();
    g.fillStyle = o.sill; g.fillRect(x0 - 8, y1 - 1, (x1 - x0) + 16, 8);
    if (R() < o.lit) {
      l.fillStyle = R() < 0.82 ? `rgb(255,${190 + (R() * 40 | 0)},${120 + (R() * 50 | 0)})` : '#c5dcff';
      punch(l, x0 + 3, y0 + 3, x1 - 3, y1 - 3, l.fillStyle);
    }
  }
  return { map: calTex(cv), lit: calTex(lc) };
}
function calStoneTex() {
  const S = 256, cv = calCanvas(S, S), g = cv.getContext('2d'), R = envRng(21);
  g.fillStyle = '#cfc6b6'; g.fillRect(0, 0, S, S);
  const bw = 64, bh = 32;
  for (let row = 0, y = 0; y < S; y += bh, row++) {
    const off = (row % 2) ? bw / 2 : 0;
    for (let x = -bw; x < S; x += bw) {
      const k = 18 + (R() * 30 | 0);
      g.fillStyle = `rgb(${190 + k},${182 + k},${168 + k})`;
      g.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + off + 2, y + 2, bw - 4, 2);
    }
  }
  return calTex(cv);
}
function calTileTex() {
  const S = 128, cv = calCanvas(S, S), g = cv.getContext('2d'), R = envRng(8);
  g.fillStyle = '#9a4034'; g.fillRect(0, 0, S, S);
  const tw = 16, th = 9;
  for (let row = 0, y = 0; y < S + th; y += th, row++) {
    const off = (row % 2) ? tw / 2 : 0;
    for (let x = -tw; x < S + tw; x += tw) {
      g.fillStyle = `rgb(${168 + (R() * 40 | 0)},${62 + (R() * 28 | 0)},${46 + (R() * 18 | 0)})`;
      g.beginPath();
      g.moveTo(x + off + 1, y + th - 1);
      g.quadraticCurveTo(x + off + tw / 2, y - 3, x + off + tw - 1, y + th - 1);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(70,24,16,0.55)'; g.lineWidth = 1; g.stroke();
    }
  }
  return calTex(cv);
}
function calBannerTex() {
  if (calBannerTex.t) return calBannerTex.t;
  const cv = calCanvas(128, 512), g = cv.getContext('2d');
  g.fillStyle = '#002676'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#FDB515'; g.fillRect(0, 0, 128, 16); g.fillRect(0, 496, 128, 16);
  g.save();
  g.translate(64, 256); g.rotate(-Math.PI / 2);
  g.fillStyle = '#ffffff'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('UC Berkeley', 0, 0);
  g.restore();
  return calBannerTex.t = calTex(cv, false);
}
function calGravelTex() {
  const S = 128, cv = calCanvas(S, S), g = cv.getContext('2d'), R = envRng(33);
  g.fillStyle = '#8e8b84'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2200; i++) {
    const x = R() * S, y = R() * S, rad = 1 + R() * 2.2;
    g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.08 + R() * 0.2})` : `rgba(40,36,30,${0.1 + R() * 0.25})`;
    const dot = (px, py) => { g.beginPath(); g.arc(px, py, rad, 0, 7); g.fill(); };
    dot(x, y); dot(x - S, y); dot(x + S, y); dot(x, y - S); dot(x, y + S);
  }
  return calTex(cv);
}
function calDoorTex() {
  const W = 128, H = 256;
  const cv = calCanvas(W, H), g = cv.getContext('2d');
  const lc = calCanvas(W, H), l = lc.getContext('2d');
  g.fillStyle = '#4a3428'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a281e'; g.fillRect(10, 8, W - 20, H - 16);
  g.fillStyle = '#6a8ea0';
  g.fillRect(22, 18, W - 44, 78);
  g.fillRect(22, 108, (W - 52) / 2, 110);
  g.fillRect(22 + (W - 52) / 2 + 8, 108, (W - 52) / 2, 110);
  g.strokeStyle = '#e6d7c0'; g.lineWidth = 4; g.strokeRect(16, 14, W - 32, 86); g.strokeRect(16, 104, W - 32, 122);
  g.fillStyle = '#d9c37a'; g.beginPath(); g.arc(W - 34, 168, 4, 0, 7); g.fill();
  l.fillStyle = '#000'; l.fillRect(0, 0, W, H);
  l.fillStyle = '#ffd09a'; l.fillRect(24, 20, W - 48, 74); l.fillRect(24, 110, W - 48, 112);
  return { map: calTex(cv, false), lit: calTex(lc, false) };
}
// Curtain wall used by the modern landmarks (MLK, UAB, Gateway). One texture covers the whole face.
function calWindowTex(opts) {
  const { bays = 4, floors = 4, px = 128, win = [0.24, 0.16, 0.76, 0.78], glass = ['#566577', '#232b35'], band = '#e9e6e0', lit = 0.45, seed = 7, arch = false, mull = 2 } = opts;
  const W = bays * px, H = floors * px, R = envRng(seed);
  const cv = calCanvas(W, H), g = cv.getContext('2d');
  const lc = calCanvas(W, H), l = lc.getContext('2d');
  g.fillStyle = band; g.fillRect(0, 0, W, H);
  l.fillStyle = '#000'; l.fillRect(0, 0, W, H);
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const x0 = b * px + win[0] * px, x1 = b * px + win[2] * px;
      const y1 = (f + 1) * px - win[1] * px, y0 = (f + 1) * px - win[3] * px;
      const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, glass[0]); gr.addColorStop(1, glass[1]);
      g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 2;
      for (let m = 1; m <= mull; m++) { const xm = x0 + (x1 - x0) * m / (mull + 1); g.beginPath(); g.moveTo(xm, y0); g.lineTo(xm, y1); g.stroke(); }
      if (!arch && R() < lit) { l.fillStyle = '#ffd7a4'; l.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4); }
    }
  }
  return { map: calTex(cv), lit: calTex(lc) };
}
function calWinMat(tex, extra = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: tex.map, emissiveMap: tex.lit, emissive: 0xffffff, emissiveIntensity: 0,
    vertexColors: true, roughness: 0.82, metalness: 0.0 }, extra));
  CAL_STATE.winMats.push(m);
  return m;
}

// ── analysis maps (building heights, ground classes) at 1 m/px ──
function calBldgHeight(ring, osm, plane) {
  if (!plane) return osm || 12;
  const c = calCentroid(ring);
  return Math.max(3, Math.min(120, plane[0] + plane[1] * c[0] + plane[2] * c[1] - calTerrainY(c[0], c[1])));
}
function calAnalysis(D) {
  calElevInit();
  const hc = calCanvas(CALG.w, CALG.h), h = hc.getContext('2d');
  h.fillStyle = '#000'; h.fillRect(0, 0, CALG.w, CALG.h);
  h.setTransform(1, 0, 0, 1, -CALG.x0, -CALG.z0);
  const poly = (ctx, ring) => { ctx.beginPath(); ring.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  const blds = D.b.map((b, i) => ({ ring: calPairs(b.o), h: calBldgHeight(calPairs(b.o), b.h, calRoofPlane(i)) }));
  for (const k in D.m) {
    const ring = calPairs(D.m[k].o);
    const hgt = k === 'campanile' ? 96 : calBldgHeight(ring, D.m[k].h || 24, calRoofPlane(k));
    blds.push({ ring, h: hgt });
  }
  for (const b of blds) { const v = Math.min(255, Math.round(b.h + 1)); h.fillStyle = `rgb(${v},${v},${v})`; poly(h, b.ring); h.fill(); }
  CAL_STATE.hmap = h.getImageData(0, 0, CALG.w, CALG.h).data;

  const cc = calCanvas(CALG.w, CALG.h), c = cc.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, CALG.w, CALG.h);
  c.setTransform(1, 0, 0, 1, -CALG.x0, -CALG.z0);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#ff0000'; D.lawn.forEach(r => { poly(c, calPairs(r)); c.fill(); });
  c.fillStyle = '#00ff00'; D.wood.forEach(r => { poly(c, calPairs(r)); c.fill(); });
  c.fillStyle = '#0000ff'; D.park.forEach(r => { poly(c, calPairs(r)); c.fill(); });
  c.strokeStyle = '#0000ff'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const L of D.lines) { c.lineWidth = L[0] + 1; c.beginPath(); for (let i = 2; i < L.length; i += 2) i === 2 ? c.moveTo(L[i], L[i + 1]) : c.lineTo(L[i], L[i + 1]); c.stroke(); }
  CAL_STATE.cls = c.getImageData(0, 0, CALG.w, CALG.h).data;
}

// Zone colours are keys for the detail shader. Keep them far apart so a filtered edge still picks the right material.
const CAL_GCOL = {
  fill: '#667544', lawn: '#4f8f38', wood: '#2c4624', park: '#4a4b50',
  plaza: '#c45c48', path: '#d4cfc2', pathEdge: '#b9b4a6', road: '#5e5d5b', street: '#3a3a3e',
  water: '#2c6270', pad: '#8b8680',
};
function calLin3(hex) { const c = new THREE.Color(hex).convertSRGBToLinear(); return new THREE.Vector3(c.r, c.g, c.b); }
function calDetailTex(seed, paint) {
  const cv = calCanvas(256, 256);
  paint(cv.getContext('2d'), envRng(seed));
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function calPaintGrass(hex, litter) {
  return (g, R) => {
    const S = 256;
    g.fillStyle = hex; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 520; i++) {
      const x = R() * S, y = R() * S, rw = 10 + R() * 26, rh = 7 + R() * 16, rot = R() * 3;
      g.fillStyle = `rgba(${40 + (R() * 50 | 0)},${90 + (R() * 80 | 0)},${24 + (R() * 30 | 0)},${0.16 + R() * 0.28})`;
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        g.beginPath(); g.ellipse(x + ox, y + oy, rw, rh, rot, 0, 7); g.fill();
      }
    }
    for (let i = 0; i < 2800; i++) {
      const x = R() * S, y = R() * S, dx = (R() - 0.5) * 2, dy = -3 - R() * 8;
      g.strokeStyle = `rgba(${24 + (R() * 40 | 0)},${70 + (R() * 90 | 0)},${16 + (R() * 28 | 0)},${0.4 + R() * 0.45})`;
      g.lineWidth = 1;
      const blade = (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx, py + dy); g.stroke(); };
      blade(x, y);
      if (x < 14) blade(x + S, y); if (x > S - 14) blade(x - S, y);
      if (y < 14) blade(x, y + S); if (y > S - 14) blade(x, y - S);
    }
    if (litter) for (let i = 0; i < 240; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(120,72,36,0.45)' : 'rgba(160,120,48,0.35)';
      g.fillRect(R() * S, R() * S, 2 + R() * 3, 1 + R() * 2);
    }
  };
}
function calPaverTex() {
  const S = 256, L = 32, W = 16, cv = calCanvas(S, S), g = cv.getContext('2d');
  const cols = ['#c4624a', '#b35640', '#cf7458', '#a34c3a', '#d07a62', '#9a4534'];
  g.fillStyle = '#e4d6c8'; g.fillRect(0, 0, S, S);
  let n = 0;
  const hPair = (x, y) => { g.fillStyle = cols[n++ % cols.length]; g.fillRect(x + 1, y + 1, L - 2, W - 2); g.fillStyle = cols[n++ % cols.length]; g.fillRect(x + 1, y + W + 1, L - 2, W - 2); };
  const vPair = (x, y) => { g.fillStyle = cols[n++ % cols.length]; g.fillRect(x + 1, y + 1, W - 2, L - 2); g.fillStyle = cols[n++ % cols.length]; g.fillRect(x + W + 1, y + 1, W - 2, L - 2); };
  for (let uy = 0; uy < S; uy += 64) for (let ux = 0; ux < S; ux += 64) {
    hPair(ux, uy); vPair(ux + L, uy); vPair(ux, uy + L); hPair(ux + L, uy + L);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function calSlabTex() {
  return calDetailTex(121, (g, R) => {
    g.fillStyle = '#b3aa9c'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#d2cbbd';
    g.fillRect(4, 4, 120, 120); g.fillRect(132, 4, 120, 120); g.fillRect(4, 132, 120, 120); g.fillRect(132, 132, 120, 120);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(80,70,55,${R() * 0.15})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 2, 1); }
  });
}
function calAsphaltTex() {
  return calDetailTex(131, (g, R) => {
    g.fillStyle = '#3c3c40'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) {
      const x = R() * 256, y = R() * 256;
      g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${R() * 0.16})` : `rgba(0,0,0,${R() * 0.22})`;
      g.fillRect(x, y, 1 + R() * 2, 1 + R());
      if (x < 4) g.fillRect(x + 256, y, 2, 1);
      if (y < 4) g.fillRect(x, y + 256, 2, 1);
    }
    g.strokeStyle = 'rgba(20,20,22,0.45)'; g.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      g.beginPath(); let x = R() * 256, y = R() * 256; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 24; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function calWaterTex() {
  return calDetailTex(141, (g) => {
    g.fillStyle = '#245868'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(180,220,210,0.28)'; g.lineWidth = 2;
    for (let y = 8; y < 256; y += 18) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x * 0.08 + y) * 3);
      g.stroke();
    }
  });
}
function calGroundTex() {
  if (CAL_STATE.detail) return CAL_STATE.detail;
  CAL_STATE.detail = {
    grass: calDetailTex(101, calPaintGrass('#5d8c3c', false)),
    grove: calDetailTex(107, calPaintGrass('#3c552c', true)),
    dry: calDetailTex(109, calPaintGrass('#a89462', false)),
    brick: calPaverTex(),
    slab: calSlabTex(),
    road: calAsphaltTex(),
    water: calWaterTex(),
  };
  return CAL_STATE.detail;
}
const CAL_SRGB_FN = `vec3 calSrgb(vec3 c){vec3 a=c/12.92; vec3 b=pow((c+0.055)/1.055, vec3(2.4)); return mix(a,b,step(vec3(0.04045),c));}`;
function calBindWorld(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCalWp;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCalWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
}
function calDressGround(mat) {
  const D = calGroundTex(), U = {
    uGrass: { value: D.grass }, uGrove: { value: D.grove }, uBrick: { value: D.brick },
    uSlab: { value: D.slab }, uRoad: { value: D.road }, uWater: { value: D.water },
    cFill: { value: calLin3(CAL_GCOL.fill) }, cLawn: { value: calLin3(CAL_GCOL.lawn) },
    cWood: { value: calLin3(CAL_GCOL.wood) }, cPlaza: { value: calLin3(CAL_GCOL.plaza) },
    cPath: { value: calLin3(CAL_GCOL.path) }, cEdge: { value: calLin3(CAL_GCOL.pathEdge) },
    cRoad: { value: calLin3(CAL_GCOL.road) }, cStreet: { value: calLin3(CAL_GCOL.street) },
    cPark: { value: calLin3(CAL_GCOL.park) }, cWater: { value: calLin3(CAL_GCOL.water) },
    cPad: { value: calLin3(CAL_GCOL.pad) },
  };
  mat.userData.calUniforms = U;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    calBindWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCalWp;
        ${CAL_SRGB_FN}
        uniform sampler2D uGrass,uGrove,uBrick,uSlab,uRoad,uWater;
        uniform vec3 cFill,cLawn,cWood,cPlaza,cPath,cEdge,cRoad,cStreet,cPark,cWater,cPad;`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 texelColor = texture2D(map, vUv);
        texelColor = mapTexelToLinear(texelColor);
        vec3 m = texelColor.rgb;
        vec2 w = vCalWp.xz;
        vec3 dGrass = calSrgb(texture2D(uGrass, w * 0.68).rgb);
        vec3 dGrove = calSrgb(texture2D(uGrove, w * 0.55).rgb);
        vec3 dBrick = calSrgb(texture2D(uBrick, w * 0.64).rgb);
        vec3 dSlab = calSrgb(texture2D(uSlab, w * 0.36).rgb);
        vec3 dRoad = calSrgb(texture2D(uRoad, w * 0.42).rgb);
        vec3 dWater = calSrgb(texture2D(uWater, w * 0.22).rgb);
        float best = dot(m-cFill, m-cFill); vec3 detail = dGrass; float organic = 1.0;
        float kLawn = dot(m-cLawn, m-cLawn); if (kLawn < best) { best = kLawn; detail = dGrass; organic = 1.0; }
        float kWood = dot(m-cWood, m-cWood); if (kWood < best) { best = kWood; detail = dGrove; organic = 1.0; }
        float kPlaza = dot(m-cPlaza, m-cPlaza); if (kPlaza < best) { best = kPlaza; detail = dBrick; organic = 0.0; }
        float kPath = dot(m-cPath, m-cPath); if (kPath < best) { best = kPath; detail = dSlab; organic = 0.0; }
        float kEdge = dot(m-cEdge, m-cEdge); if (kEdge < best) { best = kEdge; detail = dSlab; organic = 0.0; }
        float kRoad = dot(m-cRoad, m-cRoad); if (kRoad < best) { best = kRoad; detail = dRoad; organic = 0.0; }
        float kStreet = dot(m-cStreet, m-cStreet); if (kStreet < best) { best = kStreet; detail = dRoad; organic = 0.0; }
        float kPark = dot(m-cPark, m-cPark); if (kPark < best) { best = kPark; detail = dRoad; organic = 0.0; }
        float kWater = dot(m-cWater, m-cWater); if (kWater < best) { best = kWater; detail = dWater; organic = 0.0; }
        float kPad = dot(m-cPad, m-cPad); if (kPad < best) { best = kPad; detail = dSlab; organic = 0.0; }
        float blotch = mix(1.0, 0.9 + 0.14 * sin(w.x * 0.037) * cos(w.y * 0.031), organic);
        texelColor.rgb = detail * blotch;
        diffuseColor *= texelColor;
      #endif`);
  };
}
function calDressHills(mat) {
  const D = calGroundTex();
  const U = { uGrass: { value: D.grass }, uDry: { value: D.dry } };
  mat.userData.calUniforms = U;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    calBindWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCalWp;
        ${CAL_SRGB_FN}
        uniform sampler2D uGrass,uDry;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 calG = calSrgb(texture2D(uGrass, vCalWp.xz * 0.62).rgb);
        vec3 calD = calSrgb(texture2D(uDry, vCalWp.xz * 0.48).rgb);
        float calGn = smoothstep(-0.01, 0.07, diffuseColor.g - diffuseColor.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(calD, calG, calGn), 0.8);`);
  };
}

// ── painted ground: lawns, groves, plazas, paths, roads, the creek ──
function calGround(D) {
  const S = 3, W = CALG.w * S, H = CALG.h * S;
  const cv = calCanvas(W, H), g = cv.getContext('2d');
  g.setTransform(S, 0, 0, S, -CALG.x0 * S, -CALG.z0 * S);
  const poly = ring => { g.beginPath(); ring.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  const line = L => { g.beginPath(); for (let i = 2; i < L.length; i += 2) i === 2 ? g.moveTo(L[i], L[i + 1]) : g.lineTo(L[i], L[i + 1]); };
  const C = CAL_GCOL;
  g.fillStyle = C.fill; g.fillRect(CALG.x0, CALG.z0, CALG.w, CALG.h);
  g.fillStyle = C.lawn; D.lawn.forEach(r => { poly(calPairs(r)); g.fill(); });
  g.fillStyle = C.wood; D.wood.forEach(r => { poly(calPairs(r)); g.fill(); });
  g.fillStyle = C.park; D.park.forEach(r => { poly(calPairs(r)); g.fill(); });
  g.fillStyle = C.plaza; D.paved.forEach(r => { poly(calPairs(r)); g.fill(); });
  g.lineCap = 'round'; g.lineJoin = 'round';
  const byKind = [[], [], []]; D.lines.forEach(L => byKind[L[1]].push(L));
  g.strokeStyle = C.pathEdge; byKind[0].forEach(L => { g.lineWidth = L[0] + 0.65; line(L); g.stroke(); });
  g.strokeStyle = C.path; byKind[0].forEach(L => { g.lineWidth = L[0]; line(L); g.stroke(); });
  g.strokeStyle = C.road; byKind[1].forEach(L => { g.lineWidth = L[0]; line(L); g.stroke(); });
  g.strokeStyle = C.street; byKind[2].forEach(L => { g.lineWidth = L[0]; line(L); g.stroke(); });
  for (const w of D.water) {
    g.fillStyle = g.strokeStyle = C.water;
    if (w[0] === 'l') { g.lineWidth = w[1]; line(w); g.stroke(); } else { poly(calPairs(w)); g.fill(); }
  }
  g.fillStyle = C.pad;
  D.b.forEach(b => { poly(calPairs(b.o)); g.fill(); });
  for (const k in D.m) { poly(calPairs(D.m[k].o)); g.fill(); }
  const tex = calTex(cv, false);
  CAL_STATE.groundCanvas = cv;
  const real = typeof CAL_ELEV !== 'undefined' && CAL_ELEV && CAL_ELEV.h;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: real ? -2 : 3, polygonOffsetUnits: real ? -2 : 4 });
  calDressGround(mat);
  let mesh;
  if (real) {
    const nx = Math.max(1, Math.round(CALG.w / CAL_ELEV.cell)), nz = Math.max(1, Math.round(CALG.h / CAL_ELEV.cell));
    const geo = new THREE.PlaneGeometry(CALG.w, CALG.h, nx, nz).rotateX(-Math.PI / 2);
    geo.translate(CALG.x0 + CALG.w / 2, 0, CALG.z0 + CALG.h / 2);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, calTerrainY(P.getX(i), P.getZ(i)) + 0.08);
    geo.computeVertexNormals();
    mesh = new THREE.Mesh(geo, mat);
  } else {
    mesh = new THREE.Mesh(new THREE.PlaneGeometry(CALG.w, CALG.h).rotateX(-Math.PI / 2), mat);
    mesh.position.set(CALG.x0 + CALG.w / 2, -0.06, CALG.z0 + CALG.h / 2);
  }
  mesh.receiveShadow = true;
  return mesh;
}
// Bare-earth mesh for the hills around campus. The painted campus drape sits on top of it.
function calDemMesh() {
  const E = (typeof CAL_ELEV !== 'undefined') ? CAL_ELEV : null;
  if (!E || !E.h) return null;
  const step = 2;
  const sx = Math.floor((E.cols - 1) / step), sz = Math.floor((E.rows - 1) / step);
  const w = sx * step * E.cell, h = sz * step * E.cell;
  const geo = new THREE.PlaneGeometry(w, h, sx, sz).rotateX(-Math.PI / 2);
  geo.translate(E.x0 + w / 2, 0, E.z0 + h / 2);
  const P = geo.attributes.position;
  const dry = srgbCol(0xb39a63), oak = srgbCol(0x4e6638), grass = srgbCol(0x6a7a3e), soil = srgbCol(0x8a7a55);
  const cols = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = calTerrainY(x, z);
    P.setY(i, y);
    const sl = Math.hypot(calTerrainY(x + 12, z) - calTerrainY(x - 12, z), calTerrainY(x, z + 12) - calTerrainY(x, z - 12)) / 24;
    const c = sl > 0.42 ? soil : sl > 0.22 ? dry : (y > 160 ? oak : grass);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  calDressHills(mat);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

// ── generic campus buildings ──
function calStyleOf(b, h) {
  const n = (b.n || '').toLowerCase();
  if (/dwinelle/.test(n)) return 'civic';
  if (/evans|barrows|etcheverry|soda|cory|stanley|sutardja|moffitt|davis hall|hearst memorial mining/.test(n) || h >= 38) return 'concrete';
  if (/south hall|wheeler|durant|kroeber|giannini|wellman|mulford|hilgard|california hall|faculty club|hearst gym|minor hall|stephen/.test(n)) return 'brick';
  if (b.hip) return 'granite';
  const k = Math.abs((Math.round((b.o[0] || 0) * 10) * 13 + Math.round((b.o[1] || 0) * 7)) | 0);
  if (h < 7) return (k & 1) ? 'brick' : 'stucco';
  return ['stucco', 'brick', 'stucco', 'brick', 'concrete'][k % 5];
}
function calMeasuredH(ring, floor, osm, plane) {
  if (!plane) return Math.max(3.5, osm || 12);
  const c = calCentroid(ring);
  return Math.max(3.5, Math.min(70, plane[0] + plane[1] * c[0] + plane[2] * c[1] - floor));
}
function calEntry(B, ring, floor) {
  if (!ring.length) return;
  const [cx, cz] = calCentroid(ring);
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 8) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (calTerrainY(mx, mz) > floor + 1.3) continue;
    let nx = dz / L, nz = -dx / L;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    if (!best || L > best.L) best = { mx, mz, dx: dx / L, dz: dz / L, nx, nz, L };
  }
  if (!best) return;
  const hw = 0.78, o = 0.22, y0 = floor + 0.02, y1 = floor + 2.55;
  const ax = best.mx - best.dx * hw + best.nx * o, az = best.mz - best.dz * hw + best.nz * o;
  const bx = best.mx + best.dx * hw + best.nx * o, bz = best.mz + best.dz * hw + best.nz * o;
  const col = new THREE.Color(1, 1, 1);
  const v = (x, y, z, u, vv) => calV(B, x, y, z, best.nx, 0, best.nz, u, vv, col);
  v(ax, y0, az, 0, 0); v(bx, y0, bz, 1, 0); v(bx, y1, bz, 1, 1);
  v(ax, y0, az, 0, 0); v(bx, y1, bz, 1, 1); v(ax, y1, az, 0, 1);
}
function calBuildings(D, grp) {
  const TILE = 170, tiles = {};
  const facades = {};
  for (const s of Object.keys(CAL_FACADE)) facades[s] = calWinMat(calFacadeTex(s));
  const baseMat = new THREE.MeshStandardMaterial({ map: calStoneTex(), vertexColors: true, roughness: 0.84 });
  const roofMat = new THREE.MeshStandardMaterial({ map: calGravelTex(), vertexColors: true, roughness: 0.97 });
  const tileMat = new THREE.MeshStandardMaterial({ map: calTileTex(), vertexColors: true, roughness: 0.74, side: THREE.DoubleSide });
  const hipMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, flatShading: true });
  const doorTex = calDoorTex();
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex.map, emissiveMap: doorTex.lit, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.62, side: THREE.DoubleSide });
  CAL_STATE.winMats.push(doorMat);
  const hipB = calBatch();
  const tile = (x, z) => {
    const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    if (!tiles[k]) {
      const o = { base: calBatch(), roof: calBatch(), tile: calBatch(), door: calBatch() };
      for (const s of Object.keys(CAL_FACADE)) o[s] = calBatch();
      tiles[k] = o;
    }
    return tiles[k];
  };
  // Lidar supplies the height. The roof stays flat: a single tilted plane shears an L-shaped footprint into a wedge.
  const addB = (ring, holes, h, style, parapet) => {
    const [cx, cz] = calCentroid(ring), T = tile(cx, cz);
    const floor = calFootY(ring.concat(...(holes || [])));
    const cornice = h > 8 ? 0.62 : 0.3;
    const baseH = Math.min(1.15, Math.max(0.55, h * 0.07));
    const usable = Math.max(2.3, h - baseH - cornice);
    const target = style === 'granite' ? 5.05 : style === 'civic' ? 4.2 : style === 'concrete' ? 3.4 : 3.65;
    const n = Math.max(1, Math.round(usable / target));
    const floorH = usable / n;
    const y0 = floor + baseH, y1 = y0 + n * floorH, yTop = floor + h;
    const jitter = 0.93 + (Math.abs(Math.round(cx * 9 + cz)) % 6) * 0.012;
    const tint = new THREE.Color(jitter, jitter * 0.988, jitter * 0.96);
    const baseTint = tint.clone().multiplyScalar(style === 'concrete' ? 0.8 : 0.9);
    const skirt = baseTint.clone().multiplyScalar(0.72);
    const lip = new THREE.Color(0.94, 0.91, 0.86);
    const roofC = new THREE.Color(0.98, 0.97, 0.95);
    const bay = 13.6;
    const shell = (hr, hole) => {
      calWalls(T.base, hr, floor, y0, baseTint, hole, 2.4, Math.max(0.2, baseH), floor);
      calWalls(T[style], hr, y0, y1, tint, hole, bay, floorH, y0);
      calWalls(T.base, hr, y1, yTop, lip, hole, 2.4, Math.max(0.15, yTop - y1), y1);
    };
    calWalls(T.base, ring, floor - 1.5, floor, skirt, false, 2.4, 1.5, floor - 1.5);
    shell(ring, false);
    (holes || []).forEach(hr => shell(hr, true));
    const whiteC = new THREE.Color(1, 1, 1);
    if (style === 'civic') {
      calWalls(T.tile, ring, yTop, yTop + 0.55, whiteC, false, 2.2, 0.55, yTop);
      (holes || []).forEach(hr => calWalls(T.tile, hr, yTop, yTop + 0.55, whiteC, true, 2.2, 0.55, yTop));
      calCap(T.tile, ring, holes, yTop + 0.55, whiteC, true, 2.2);
    } else {
      if (parapet) {
        calWalls(T.base, ring, yTop, yTop + 0.48, lip, false, 2.4, 0.48, yTop);
        (holes || []).forEach(hr => calWalls(T.base, hr, yTop, yTop + 0.48, lip, true, 2.4, 0.48, yTop));
      }
      calCap(T.roof, ring, holes, yTop, roofC);
    }
    calEntry(T.door, ring, floor);
    return yTop;
  };
  D.b.forEach((b, i) => {
    if (b.n === MLK_NAME || b.n === 'Dwinelle Hall' || b.n === 'Social Sciences Building' || (b.n && (b.n.indexOf('Chavez') >= 0 || /wheeler/i.test(b.n)))) return;
    const ring = calPairs(b.o), holes = (b.x || []).map(calPairs);
    if (!b.n) {
      const c = calCentroid(ring);
      // Unnamed two-story wing in the notch in front of Social Sciences. The real facade is the white slab, not this brick block.
      if (c[0] > -25 && c[0] < 5 && c[1] > 148 && c[1] < 172 && (b.h || 0) < 9) return;
    }
    const plane = calRoofPlane(i);
    const floor = calFootY(ring.concat(...holes));
    const h = calMeasuredH(ring, floor, b.h, plane);
    const hip = !!(b.hip && !plane);
    const style = calStyleOf(b, h);
    const top = addB(ring, holes, h, style, !hip);
    if (hip) calHipRoof(hipB, b.hip, top);
    if (style === 'civic') calPlazaFront(grp, ring, top + 0.55);
  });
  for (const k of ['doe']) {
    const m = D.m[k]; if (!m) continue;
    const ring = calPairs(m.o);
    const h = calMeasuredH(ring, calFootY(ring), k === 'sproul' ? 19 : m.h, calRoofPlane(k));
    addB(ring, [], h, 'granite', true);
  }
  for (const k in tiles) {
    const T = tiles[k];
    for (const s of Object.keys(CAL_FACADE)) if (T[s].p.length) grp.add(calMesh(T[s], facades[s]));
    if (T.base.p.length) grp.add(calMesh(T.base, baseMat));
    if (T.roof.p.length) grp.add(calMesh(T.roof, roofMat));
    if (T.tile.p.length) grp.add(calMesh(T.tile, tileMat));
    if (T.door.p.length) grp.add(calMesh(T.door, doorMat, false));
  }
  if (hipB.p.length) grp.add(calMesh(hipB, hipMat));
}
// longest outward wall, for a banner row and the entry stair
function calLongFace(ring) {
  const [cx, cz] = calCentroid(ring);
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 12) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = dz / L, nz = -dx / L;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    if (!best || L > best.L) best = { a, b, mx, mz, dx: dx / L, dz: dz / L, nx, nz, L };
  }
  return best;
}
// white-hall frontage: blue banners, entry steps, lamps, and a clay-tile slope over the long wall
function calPlazaFront(grp, ring, roofY) {
  const f = calLongFace(ring); if (!f) return;
  const floor = calFootY(ring);
  const G = new THREE.Group();
  const banner = new THREE.MeshStandardMaterial({ map: calBannerTex(), roughness: 0.55, side: THREE.DoubleSide });
  const nB = Math.max(3, Math.min(5, Math.round(f.L / 16)));
  const bh = Math.min(7.2, Math.max(4.5, (roofY - floor) * 0.38));
  for (let i = 0; i < nB; i++) {
    const t = (i + 0.5) / nB;
    const x = f.a[0] + (f.b[0] - f.a[0]) * t + f.nx * 0.7;
    const z = f.a[1] + (f.b[1] - f.a[1]) * t + f.nz * 0.7;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, bh), banner);
    m.position.set(x, floor + bh * 0.55 + 2.2, z);
    m.rotation.y = Math.atan2(f.nx, f.nz);
    G.add(m);
  }
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xddd6c8), roughness: 0.86 });
  const along = Math.min(18, f.L * 0.32);
  for (let s = 0; s < 5; s++) {
    const reach = 1.15 + (4 - s) * 0.85;
    calBox(along - s * 0.3, 0.16, reach, stone, f.mx + f.nx * reach * 0.45, floor + 0.08 + s * 0.16, f.mz + f.nz * reach * 0.45, G, false);
  }
  const pole = new THREE.MeshStandardMaterial({ color: srgbCol(0x1a1a1a), metalness: 0.4, roughness: 0.35 });
  const globe = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffe2a8, emissiveIntensity: 0.4, roughness: 0.3 });
  CAL_STATE.glowMats.push(globe);
  for (const s of [-1, 1]) {
    const x = f.mx + f.dx * along * 0.55 * s + f.nx * 5.2;
    const z = f.mz + f.dz * along * 0.55 * s + f.nz * 5.2;
    calBox(0.16, 4.4, 0.16, pole, x, floor + 2.2, z, G, false);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), globe);
    gl.position.set(x, floor + 4.55, z); G.add(gl);
  }
  const slope = calBatch(), col = new THREE.Color(1, 1, 1), depth = 12, rise = 6.4;
  const ix = -f.nx, iz = -f.nz;
  const a1 = [f.a[0] + f.nx * 1.3, roofY + 0.15, f.a[1] + f.nz * 1.3];
  const b1 = [f.b[0] + f.nx * 1.3, roofY + 0.15, f.b[1] + f.nz * 1.3];
  const a2 = [f.a[0] + ix * depth, roofY + rise, f.a[1] + iz * depth];
  const b2 = [f.b[0] + ix * depth, roofY + rise, f.b[1] + iz * depth];
  calTri(slope, a1, b1, b2, col); calTri(slope, a1, b2, a2, col);
  G.add(calMesh(slope, new THREE.MeshStandardMaterial({ map: calTileTex(), vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })));
  grp.add(G);
}
// red-tile hipped roof over a (rotated) rectangle: [cx, cz, w, l, angleDeg]
function calHipRoof(B, hip, y, pitch = 0.5, hex = 0xb4583a) {
  const [cx, cz, w, l, ang] = hip, a = THREE.MathUtils.degToRad(ang), ca = Math.cos(a), sa = Math.sin(a);
  const hx = w / 2 + 0.6, hz = l / 2 + 0.6;
  const P = (x, yy, z) => [cx + x * ca - z * sa, yy, cz + x * sa + z * ca];
  const rh = Math.min(hx, hz) * pitch, col = srgbCol(hex);
  const c = [P(-hx, y, -hz), P(hx, y, -hz), P(hx, y, hz), P(-hx, y, hz)];
  let r1, r2;
  if (hx >= hz) { r1 = P(-(hx - hz), y + rh, 0); r2 = P(hx - hz, y + rh, 0); }
  else { r1 = P(0, y + rh, -(hz - hx)); r2 = P(0, y + rh, hz - hx); }
  if (hx >= hz) {
    calTri(B, c[0], c[1], r2, col); calTri(B, c[0], r2, r1, col);   // north slope
    calTri(B, c[3], r2, c[2], col); calTri(B, c[3], r1, r2, col);   // south slope
    calTri(B, c[0], r1, c[3], col); calTri(B, c[1], c[2], r2, col); // hips
  } else {
    calTri(B, c[0], c[3], r2, col); calTri(B, c[0], r2, r1, col);
    calTri(B, c[1], r1, r2, col); calTri(B, c[1], r2, c[2], col);
    calTri(B, c[0], r1, c[1], col); calTri(B, c[3], c[2], r2, col);
  }
}

// ── small mesh helpers ──
function calBox(w, h, d, mat, x, y, z, grp, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; grp.add(m); return m;
}
function calCyl(a, b, r, mat, grp, seg = 8) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true; grp.add(m); return m;
}
function calGlow(hex) { const m = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.2, roughness: 0.4 }); CAL_STATE.glowMats.push(m); return m; }
function calTextTex(text, w, h, bg, fg, font) {
  const cv = calCanvas(w, h), g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = Math.max(2, h * 0.05); g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * 0.03);
  return calTex(cv, false);
}


// merge a static group's meshes into one mesh per material (far fewer draw calls)
function calBake(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map(), keep = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || Array.isArray(o.material) || o.material.vertexColors) { keep.push(o); return; }
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const e = byMat.get(o.material) || { list: [], cast: false };
    e.list.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e);
  });
  const out = new THREE.Group();
  for (const [mat, e] of byMat) {
    let n = 0; for (const g of e.list) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
    let o3 = 0, o2 = 0;
    for (const g of e.list) { P.set(g.attributes.position.array, o3); N.set(g.attributes.normal.array, o3); U.set(g.attributes.uv.array, o2); o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = e.cast; m.receiveShadow = true; out.add(m);
  }
  for (const o of keep) { const c = o.clone(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  return out;
}
// instanced mesh split into map tiles so off-screen trees get culled
function calInstTiled(geo, mat, spots, fn, tile = 160) {
  const buckets = new Map();
  spots.forEach((p, i) => { const k = Math.floor(p.x / tile) + ',' + Math.floor(p.z / tile); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(i); });
  const out = [];
  for (const [k, idx] of buckets) {
    const [tx, tz] = k.split(',').map(Number);
    const g = geo.clone();
    let sy = 0; for (const i of idx) sy += spots[i].y || 0; sy /= idx.length || 1;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((tx + 0.5) * tile, sy + 12, (tz + 0.5) * tile), tile * 0.85 + 60);
    const im = instanced(g, mat, idx.map(i => spots[i]), (p, j) => fn(p, idx[j]));
    im.frustumCulled = true;
    out.push(im);
  }
  return out;
}
