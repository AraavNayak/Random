// Sample USGS 3DEP bare-earth elevation and Alameda County QL0 lidar (2021)
// into compact files the explorer can load. Public data, no API key.
//   node tools/build-usgs.mjs
import { createRequire } from 'module';
import { writeFileSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const { createLazPerf } = require('laz-perf');
const { fromArrayBuffer } = require('geotiff');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EX_LAT0 = 37.871745, EX_LON0 = -122.25796;
const EX_MLAT = 111320, EX_MLON = 111320 * Math.cos(EX_LAT0 * Math.PI / 180);
const R = 6378137;

// Terrain grid (meters, world x east, z south) and the tighter lidar window over campus.
const X0 = -1000, Z0 = -1000, X1 = 2000, Z1 = 900, CELL = 4;
const LX0 = -860, LZ0 = -720, LX1 = 980, LZ1 = 680, LCELL = 2;
const EPT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_AlamedaCo_3_2021';
const EPT_BOUNDS = [-13619047, 4505380, -37059, -13542821, 4581606, 39167];
const EPT_SIZE = EPT_BOUNDS[3] - EPT_BOUNDS[0];
const SPAN = 128;
const TARGET_DEPTH = 9; // ~1.2 m voxels
const XSC = 0.01, YSC = 0.01, ZSC = 0.01, XOFF = -13580934, YOFF = 4543493, ZOFF = 1054;

const cols = Math.round((X1 - X0) / CELL);
const rows = Math.round((Z1 - Z0) / CELL);
const lcols = Math.ceil((LX1 - LX0) / LCELL);
const lrows = Math.ceil((LZ1 - LZ0) / LCELL);

function worldToLL(x, z) {
  return [EX_LAT0 - z / EX_MLAT, EX_LON0 + x / EX_MLON];
}
function llToMerc(lon, lat) {
  return [lon * Math.PI / 180 * R, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R];
}
function mercToWorld(mx, my) {
  const lon = mx / R * 180 / Math.PI;
  const lat = (2 * Math.atan(Math.exp(my / R)) - Math.PI / 2) * 180 / Math.PI;
  return [(lon - EX_LON0) * EX_MLON, -(lat - EX_LAT0) * EX_MLAT];
}
function pairs(a) {
  const r = [];
  for (let i = 0; i + 1 < a.length; i += 2) r.push([a[i], a[i + 1]]);
  return r;
}
function pip(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function nodeBox(key) {
  const [d, x, y, z] = key.split('-').map(Number);
  const s = EPT_SIZE / (1 << d);
  return {
    d, x, y, z, s,
    xmin: EPT_BOUNDS[0] + x * s, xmax: EPT_BOUNDS[0] + (x + 1) * s,
    ymin: EPT_BOUNDS[1] + y * s, ymax: EPT_BOUNDS[1] + (y + 1) * s,
    zmin: EPT_BOUNDS[2] + z * s, zmax: EPT_BOUNDS[2] + (z + 1) * s,
  };
}

const qMerc = (() => {
  const pts = [[LX0, LZ0], [LX1, LZ0], [LX0, LZ1], [LX1, LZ1]].map(([x, z]) => {
    const [lat, lon] = worldToLL(x, z);
    return llToMerc(lon, lat);
  });
  return {
    xmin: Math.min(...pts.map(p => p[0])), xmax: Math.max(...pts.map(p => p[0])),
    ymin: Math.min(...pts.map(p => p[1])), ymax: Math.max(...pts.map(p => p[1])),
    zmin: -30, zmax: 900,
  };
})();

function overlaps(box) {
  return box.xmax >= qMerc.xmin && box.xmin <= qMerc.xmax && box.ymax >= qMerc.ymin && box.ymin <= qMerc.ymax
    && box.zmax >= qMerc.zmin && box.zmin <= qMerc.zmax;
}

async function getBuf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

function sampleBilinear(raster, w, h, col, row) {
  const c = Math.max(0, Math.min(w - 1.001, col));
  const r = Math.max(0, Math.min(h - 1.001, row));
  const c0 = Math.floor(c), r0 = Math.floor(r), tx = c - c0, ty = r - r0;
  const at = (rr, cc) => raster[rr * w + cc];
  const y0 = at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx;
  const y1 = at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx;
  return y0 * (1 - ty) + y1 * ty;
}

async function fetchDem() {
  const [latS, lonW] = worldToLL(X0, Z1); // south-west (z max is south)
  const [latN, lonE] = worldToLL(X1, Z0);
  const west = lonW, east = lonE, south = latS, north = latN;
  const pw = Math.round((X1 - X0) / 3), ph = Math.round((Z1 - Z0) / 3);
  const url = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
    + `?bbox=${west},${south},${east},${north}&bboxSR=4326&imageSR=4326&size=${pw},${ph}`
    + '&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image';
  process.stdout.write(`DEM ${pw}x${ph} … `);
  const buf = await getBuf(url);
  if (buf[0] !== 0x49 || buf[1] !== 0x49) {
    throw new Error('3DEP did not return a TIFF: ' + buf.slice(0, 180).toString());
  }
  const tiff = await fromArrayBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const img = await tiff.getImage();
  const raster = (await img.readRasters({ interleave: true }));
  const iw = img.getWidth(), ih = img.getHeight();
  const [bw, bs, be, bn] = img.getBoundingBox();
  const H = new Uint16Array(cols * rows);
  let lo = Infinity, hi = -Infinity;
  for (let r = 0; r < rows; r++) {
    const z = Z0 + r * CELL;
    for (let c = 0; c < cols; c++) {
      const x = X0 + c * CELL;
      const [lat, lon] = worldToLL(x, z);
      const col = (lon - bw) / (be - bw) * (iw - 1);
      const row = (bn - lat) / (bn - bs) * (ih - 1);
      let v = sampleBilinear(raster, iw, ih, col, row);
      if (!Number.isFinite(v) || v < -100 || v > 2500) v = lo === Infinity ? 60 : lo;
      lo = Math.min(lo, v); hi = Math.max(hi, v);
      H[r * cols + c] = Math.max(0, Math.min(65535, Math.round(v * 100)));
    }
  }
  console.log(`elev ${lo.toFixed(1)}–${hi.toFixed(1)} m, ${cols}x${rows}`);
  return H;
}

function demAt(H, x, z) {
  const c = (x - X0) / CELL, r = (z - Z0) / CELL;
  if (c < 0 || r < 0 || c >= cols - 1 || r >= rows - 1) return null;
  const c0 = Math.floor(c), r0 = Math.floor(r), tx = c - c0, tz = r - r0;
  const at = (rr, cc) => H[rr * cols + cc] / 100;
  const y0 = at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx;
  const y1 = at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx;
  return y0 * (1 - tz) + y1 * tz;
}

async function lidarFiles() {
  const counts = new Map();
  async function expand(key) {
    const buf = await getBuf(`${EPT}/ept-hierarchy/${key}.json`);
    const json = JSON.parse(buf.toString());
    const nested = [];
    for (const [k, v] of Object.entries(json)) {
      if (!overlaps(nodeBox(k))) continue;
      if (v === -1) nested.push(k);
      else counts.set(k, v);
    }
    for (const k of nested) await expand(k);
  }
  await expand('0-0-0-0');
  const parents = new Set();
  for (const k of counts.keys()) {
    const [d, x, y, z] = k.split('-').map(Number);
    if (d > 0) parents.add(`${d - 1}-${x >> 1}-${y >> 1}-${z >> 1}`);
  }
  const files = [];
  for (const [k, n] of counts) {
    if (n <= 0) continue;
    const box = nodeBox(k);
    if (box.d > TARGET_DEPTH) continue;
    if (box.d < TARGET_DEPTH && parents.has(k)) continue;
    files.push([k, n]);
  }
  const pts = files.reduce((s, f) => s + f[1], 0);
  console.log(`lidar nodes ${files.length} (~${(pts / 1e6).toFixed(2)} M points, voxel ~${(EPT_SIZE / (1 << TARGET_DEPTH) / SPAN).toFixed(2)} m)`);
  return files.map(f => f[0]);
}

function classOffset(fmt) {
  if (fmt >= 6) return 16;
  return 15;
}

async function decodeFile(Laz, u8, surf, stats) {
  const ptr = Laz._malloc(u8.length);
  Laz.HEAPU8.set(u8, ptr);
  const las = new Laz.LASZip();
  try {
    las.open(ptr, u8.length);
    const count = las.getCount();
    const len = las.getPointLength();
    const fmt = las.getPointFormat();
    const coff = classOffset(fmt);
    if (!stats.fmt) stats.fmt = { fmt, len, count };
    const pptr = Laz._malloc(len);
    for (let i = 0; i < count; i++) {
      las.getPoint(pptr);
      // This EPT keeps ground as class 2 and everything else (roofs, canopy) as class 1.
      // Class 7 / 18 are noise. Low 5 bits are the ASPRS class.
      const cls = Laz.HEAPU8[pptr + coff] & 31;
      if (cls === 7 || cls === 18) continue;
      const iv = new Int32Array(Laz.HEAP32.buffer, pptr, 3);
      const mz = iv[2] * ZSC + ZOFF;
      if (mz < -20 || mz > 1200) continue;
      const [wx, wz] = mercToWorld(iv[0] * XSC + XOFF, iv[1] * YSC + YOFF);
      const c = Math.floor((wx - LX0) / LCELL), r = Math.floor((wz - LZ0) / LCELL);
      if (c < 0 || r < 0 || c >= lcols || r >= lrows) continue;
      const k = r * lcols + c;
      if (!(surf[k] >= mz)) surf[k] = mz;
    }
    Laz._free(pptr);
    stats.points += count;
    stats.files++;
  } finally {
    if (las.delete) las.delete();
    Laz._free(ptr);
  }
}

function fitRoof(cells) {
  // cells: [{x,z,zup}] absolute NAVD88. Fit Z = a + bx*x + bz*z on the upper surface.
  const zs = cells.map(p => p.zup).sort((a, b) => a - b);
  const q = (t) => zs[Math.min(zs.length - 1, Math.max(0, Math.round((zs.length - 1) * t)))];
  const lo = q(0.2), hi = q(0.9);
  let use = cells.filter(p => p.zup >= lo - 0.4 && p.zup <= hi + 1.5);
  if (use.length < 6) use = cells;
  let sx = 0, sz = 0, sw = 0;
  for (const p of use) { sx += p.x; sz += p.z; sw++; }
  const cx = sx / sw, cz = sz / sw;
  // normal equations for [a, bx, bz] with x,z relative to centroid, then expand
  let sxx = 0, sxz = 0, szz = 0, sxzup = 0, szzup = 0, szup = 0;
  for (const p of use) {
    const x = p.x - cx, z = p.z - cz;
    sxx += x * x; sxz += x * z; szz += z * z;
    sxzup += x * p.zup; szzup += z * p.zup; szup += p.zup;
  }
  // | n    0    0 |   because x,z are centered, cross terms with 1 are ~0
  // | 0   sxx  sxz |
  // | 0   sxz  szz |
  const det = sxx * szz - sxz * sxz;
  let bx = 0, bz = 0, a = szup / sw;
  if (Math.abs(det) > 1) {
    bx = (szz * sxzup - sxz * szzup) / det;
    bz = (sxx * szzup - sxz * sxzup) / det;
  }
  if (Math.hypot(bx, bz) > 1.4) { bx = 0; bz = 0; a = q(0.75); }
  // a was the mean at the centroid; absolute plane is a + bx*(x-cx) + bz*(z-cz)
  // = (a - bx*cx - bz*cz) + bx*x + bz*z
  const a0 = (Math.hypot(bx, bz) > 1.4) ? a : (a - bx * cx - bz * cz);
  const slope = Math.hypot(bx, bz);
  const flatA = slope > 1.4 ? q(0.75) : a0;
  const flatBx = slope > 1.4 ? 0 : bx;
  const flatBz = slope > 1.4 ? 0 : bz;
  return [round(flatA), round(flatBx), round(flatBz)];
}
function round(v) { return Math.round(v * 1000) / 1000; }

function insideBuilding(b, x, z) {
  if (!pip(b.ring, x, z)) return false;
  for (const h of b.holes) if (pip(h, x, z)) return false;
  return true;
}

async function main() {
  const src = readFileSync(join(ROOT, 'data/cal-data.js'), 'utf8');
  const CAL_DATA = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
  const buildings = CAL_DATA.b.map((b, i) => ({
    id: i, kind: 'b', ring: pairs(b.o), holes: (b.x || []).map(pairs), osm: b.h,
  }));
  for (const k of ['doe', 'sproul']) {
    if (CAL_DATA.m[k]) buildings.push({ id: k, kind: 'm', ring: pairs(CAL_DATA.m[k].o), holes: [], osm: CAL_DATA.m[k].h });
  }
  // wood polygons for tall-tree tagging, kept only as a mask via runtime class map — trees store height only.

  const demP = fetchDem();
  const files = await lidarFiles();
  const H = await demP;

  const surf = new Float32Array(lcols * lrows);
  surf.fill(NaN);
  const Laz = await createLazPerf();
  const stats = { points: 0, files: 0, fmt: null };
  const queue = files.slice();
  let done = 0;
  async function worker() {
    while (queue.length) {
      const key = queue.pop();
      try {
        const u8 = await getBuf(`${EPT}/ept-data/${key}.laz`);
        await decodeFile(Laz, u8, surf, stats);
      } catch (e) {
        console.warn('skip', key, e.message);
      }
      done++;
      if (done % 40 === 0 || done === files.length) process.stdout.write(`\rlidar ${done}/${files.length}  `);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(`\ndecoded ${stats.files} files, ${stats.points} points, format ${JSON.stringify(stats.fmt)}`);

  let sCells = 0;
  for (let i = 0; i < surf.length; i++) if (surf[i] === surf[i]) sCells++;
  console.log(`surface cells ${sCells}`);

  const roofs = CAL_DATA.b.map(() => null);
  const marks = {};
  let fitted = 0;
  for (const b of buildings) {
    const cells = [];
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (const p of b.ring) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
    const c0 = Math.max(0, Math.floor((minx - LX0) / LCELL));
    const c1 = Math.min(lcols - 1, Math.ceil((maxx - LX0) / LCELL));
    const r0 = Math.max(0, Math.floor((minz - LZ0) / LCELL));
    const r1 = Math.min(lrows - 1, Math.ceil((maxz - LZ0) / LCELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const zup = surf[r * lcols + c];
      if (zup !== zup) continue;
      const x = LX0 + (c + 0.5) * LCELL, z = LZ0 + (r + 0.5) * LCELL;
      if (!insideBuilding(b, x, z)) continue;
      const g = demAt(H, x, z);
      if (g == null || zup < g + 2) continue;
      cells.push({ x, z, zup });
    }
    if (cells.length < 6) continue;
    const plane = fitRoof(cells);
    const [cx, cz] = [0, 0];
    let sx = 0, sz = 0; b.ring.forEach(p => { sx += p[0]; sz += p[1]; });
    const mx = sx / b.ring.length, mz = sz / b.ring.length;
    const roofZ = plane[0] + plane[1] * mx + plane[2] * mz;
    const ground = demAt(H, mx, mz) || 0;
    const height = roofZ - ground;
    if (height < 2.5 || height > 80) continue;
    if (b.kind === 'b') roofs[b.id] = plane;
    else marks[b.id] = plane;
    fitted++;
    void cx; void cz;
  }
  console.log(`roof planes ${fitted}`);

  // Canopy: local maxima of the lidar surface above bare earth, outside building footprints.
  // This scan's public EPT labels roofs and trees as unclassified (class 1), not as building/veg classes.
  const mask = new Uint8Array(lcols * lrows);
  for (const b of buildings) {
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (const p of b.ring) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
    const c0 = Math.max(0, Math.floor((minx - LX0) / LCELL) - 1);
    const c1 = Math.min(lcols - 1, Math.ceil((maxx - LX0) / LCELL) + 1);
    const r0 = Math.max(0, Math.floor((minz - LZ0) / LCELL) - 1);
    const r1 = Math.min(lrows - 1, Math.ceil((maxz - LZ0) / LCELL) + 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = LX0 + (c + 0.5) * LCELL, z = LZ0 + (r + 0.5) * LCELL;
      if (insideBuilding(b, x, z)) mask[r * lcols + c] = 1;
    }
  }
  const cands = [];
  for (let r = 1; r < lrows - 1; r++) for (let c = 1; c < lcols - 1; c++) {
    if (mask[r * lcols + c]) continue;
    const zup = surf[r * lcols + c];
    if (zup !== zup) continue;
    const x = LX0 + (c + 0.5) * LCELL, z = LZ0 + (r + 0.5) * LCELL;
    const g = demAt(H, x, z);
    if (g == null) continue;
    const h = zup - g;
    if (h < 4 || h > 55) continue;
    let max = true;
    for (let dr = -1; dr <= 1 && max; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const o = surf[(r + dr) * lcols + c + dc];
      if (o === o && o > zup) { max = false; break; }
    }
    if (max) cands.push({ x: round(x), z: round(z), h: round(h) });
  }
  cands.sort((a, b) => b.h - a.h);
  const kept = [];
  const stamp = new Uint8Array(lcols * lrows);
  const rad = Math.ceil(6 / LCELL);
  for (const t of cands) {
    const c = Math.floor((t.x - LX0) / LCELL), r = Math.floor((t.z - LZ0) / LCELL);
    let blocked = false;
    for (let dr = -rad; dr <= rad && !blocked; dr++) for (let dc = -rad; dc <= rad; dc++) {
      if (dr * dr + dc * dc > rad * rad) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= lrows || cc >= lcols) continue;
      if (stamp[rr * lcols + cc]) blocked = true;
    }
    if (blocked) continue;
    stamp[r * lcols + c] = 1;
    kept.push([t.x, t.z, t.h]);
    if (kept.length >= 3400) break;
  }
  console.log(`trees ${kept.length} (from ${cands.length} canopy peaks)`);

  const b64 = Buffer.from(H.buffer, H.byteOffset, H.byteLength).toString('base64');
  const elevJs = `// Generated by tools/build-usgs.mjs — USGS 3DEP bare-earth elevation (lidar DEM).\n// Heights are centimeters NAVD88, uint16 little-endian, row-major, cell ${CELL} m.\nconst CAL_ELEV = ${JSON.stringify({
    source: 'USGS 3DEP bare-earth DEM, Alameda County lidar 2021',
    x0: X0, z0: Z0, cell: CELL, cols, rows,
  })};\nCAL_ELEV.b64 = ${JSON.stringify(b64)};\n`;
  // JSON.stringify on the object won't include b64 if we add it after — we inlined b64 separately. Good.
  writeFileSync(join(ROOT, 'data/cal-elev.js'), elevJs);
  const lidarJs = `// Generated by tools/build-usgs.mjs — roof planes and canopy from USGS QL0 lidar.\n// roofs[i] aligns with CAL_DATA.b[i]: [a, bx, bz] where roof NAVD88 = a + bx*x + bz*z, or null.\nconst CAL_LIDAR = ${JSON.stringify({
    source: 'USGS 3DEP Alameda County QL0 lidar, collected 2021 (CA_AlamedaCo_3_2021)',
    roofs, marks, trees: kept,
  })};\n`;
  writeFileSync(join(ROOT, 'data/cal-lidar.js'), lidarJs);
  console.log('wrote data/cal-elev.js', (elevJs.length / 1e6).toFixed(2), 'MB and data/cal-lidar.js', (lidarJs.length / 1e3).toFixed(0), 'KB');
}

main().catch(e => { console.error(e); process.exit(1); });
