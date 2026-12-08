// Serves the map and answers search with PostGIS.
// Words like "gym" or "grass near wheeler" become a fixed SQL query. The database
// never sees a query written by the user.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Pool, Client } = require('pg');

const ROOT = path.join(__dirname, '..');
const PORT = +(process.env.PORT || 4173);
const DB = process.env.PGDATABASE || 'berkeleymaps';
const LAT0 = 37.871745, LON0 = -122.25796;
const MLAT = 111320, MLON = 111320 * Math.cos(LAT0 * Math.PI / 180);

const WORD = {
  library: ['library'], libraries: ['library'],
  study: ['study'], studying: ['study'],
  grass: ['grass'], lawn: ['grass'], lawns: ['grass'],
  gym: ['gym'],
  food: ['food'], eat: ['food'], cafe: ['food'], coffee: ['food'], dining: ['food'],
  park: ['park'], parks: ['park'], grove: ['park'],
};

const ALIASES = {
  'Martin Luther King Jr. Student Union': ['mlk', 'student union'],
  'Valley Life Sciences Building': ['vlsb'],
  'Moffitt Undergraduate Library': ['moffitt'],
  'Doe Memorial Library': ['doe', 'doe library'],
  'Dwinelle Hall': ['dwinelle'],
  'Wheeler Hall': ['wheeler'],
  'Evans Hall': ['evans'],
  'Recreational Sports Facility': ['rsf'],
  'Haas Pavilion': ['haas pavilion'],
  'Soda Hall': ['soda'],
  'Cory Hall': ['cory'],
  'Sather Tower (The Campanile)': ['campanile', 'sather tower', 'clock tower'],
  'Sproul Hall': ['sproul'],
  'Social Sciences Building': ['ssb', 'barrows'],
  'Golden Bear Cafe': ['gbc', 'golden bear', 'cafe'],
  'Memorial Glade': ['glade'],
  'Faculty Glade': ['faculty glade'],
  'Eucalyptus Grove': ['eucalyptus', 'euc grove'],
  'Sproul Plaza': ['plaza', 'upper sproul'],
  'Hearst Memorial Gymnasium': ['hearst gym'],
};

const MARKS = {
  doe: ['Doe Memorial Library', ['library', 'study']],
  campanile: ['Sather Tower (The Campanile)', []],
  sproul: ['Sproul Hall', []],
  gateway: ['The Gateway (Computing, Data Science & Society)', []],
  uab: ['Undergraduate Academic Building', []],
};

function pgConfig(database) {
  return {
    host: process.env.PGHOST || 'localhost',
    port: +(process.env.PGPORT || 5433),
    user: process.env.PGUSER || process.env.USER,
    database,
  };
}

function toLonLat(x, z) {
  return [LON0 + x / MLON, LAT0 - z / MLAT];
}
function fromLonLat(lon, lat) {
  return [(lon - LON0) * MLON, -(lat - LAT0) * MLAT];
}
function ringArea(flat) {
  let a = 0;
  const n = flat.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += flat[i * 2] * flat[j * 2 + 1] - flat[j * 2] * flat[i * 2 + 1];
  }
  return Math.abs(a) / 2;
}
function centroid(flat) {
  let x = 0, z = 0, n = 0;
  for (let i = 0; i < flat.length; i += 2) { x += flat[i]; z += flat[i + 1]; n++; }
  return n ? [x / n, z / n] : [0, 0];
}
function polygonWKT(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) {
    const [lon, lat] = toLonLat(flat[i], flat[i + 1]);
    pts.push(lon.toFixed(7) + ' ' + lat.toFixed(7));
  }
  if (pts.length < 3) return null;
  if (pts[0] !== pts[pts.length - 1]) pts.push(pts[0]);
  return `POLYGON((${pts.join(',')}))`;
}
function pointWKT(x, z) {
  const [lon, lat] = toLonLat(x, z);
  return `POINT(${lon.toFixed(7)} ${lat.toFixed(7)})`;
}
function tagsFor(name, kind) {
  const n = (name || '').toLowerCase();
  const t = new Set();
  if (kind === 'lawn') { t.add('grass'); t.add('lawn'); return [...t]; }
  if (kind === 'park') { t.add('park'); t.add('grass'); return [...t]; }
  if (kind === 'grove') { t.add('park'); t.add('grove'); return [...t]; }
  if (/library/.test(n) || n === 'doe memorial library') { t.add('library'); t.add('study'); }
  if (/recreational sports|hearst memorial gymnasium/.test(n)) t.add('gym');
  if (/cafe|coffee|food court|dining|golden bear/.test(n)) t.add('food');
  return [...t];
}
function aliasesFor(name) {
  return (ALIASES[name] || []).map(a => a.toLowerCase());
}

function loadRows() {
  const D = new Function(fs.readFileSync(path.join(ROOT, 'data/cal-data.js'), 'utf8') + '\nreturn CAL_DATA;')();
  const buildings = [];
  const rows = [];
  const addPoly = (name, kind, flat, extraTags) => {
    if (!flat || flat.length < 6 || ringArea(flat) < 30) return;
    const wkt = polygonWKT(flat);
    if (!wkt) return;
    const tags = new Set(tagsFor(name, kind));
    (extraTags || []).forEach(t => tags.add(t));
    rows.push({ name, kind, tags: [...tags], aliases: aliasesFor(name), wkt });
    if (kind === 'building') {
      const [x, z] = centroid(flat);
      buildings.push({ name, x, z });
    }
  };
  for (const b of D.b) if (b.n) addPoly(b.n, 'building', b.o);
  for (const k in MARKS) if (D.m[k]) addPoly(MARKS[k][0], 'building', D.m[k].o, MARKS[k][1]);
  const nearest = (x, z) => {
    let best = null, d = 220;
    for (const b of buildings) {
      const dd = Math.hypot(b.x - x, b.z - z);
      if (dd < d) { d = dd; best = b.name; }
    }
    return best;
  };
  D.lawn.forEach(flat => {
    const [x, z] = centroid(flat);
    const by = nearest(x, z);
    addPoly(by ? `Lawn by ${by}` : 'Lawn', 'lawn', flat);
  });
  D.park.forEach(flat => {
    const [x, z] = centroid(flat);
    const by = nearest(x, z);
    addPoly(by ? `Park by ${by}` : 'Park', 'park', flat);
  });
  D.wood.forEach(flat => {
    const [x, z] = centroid(flat);
    const by = nearest(x, z);
    addPoly(by ? `Grove by ${by}` : 'Grove', 'grove', flat);
  });
  const spots = [
    ['Golden Bear Cafe', -158, 203, ['food'], 'food'],
    ['Memorial Glade', -129, -163, ['grass', 'park'], 'park'],
    ['Faculty Glade', 140, 30, ['grass', 'park'], 'park'],
    ['Eucalyptus Grove', -560, 40, ['park'], 'grove'],
    ['Sproul Plaza', -124, 250, [], 'plaza'],
    ['Sather Gate', D.gate[0], D.gate[1], [], 'gate'],
  ];
  for (const [name, x, z, extra, kind] of spots) {
    const tags = new Set([...tagsFor(name, kind), ...extra]);
    rows.push({ name, kind, tags: [...tags], aliases: aliasesFor(name), wkt: pointWKT(x, z) });
  }
  return rows;
}

async function ensureDatabase() {
  const admin = new Client(pgConfig('postgres'));
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE ${DB}`);
  await admin.end();
  const pool = new Pool(pgConfig(DB));
  const client = await pool.connect();
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS postgis');
    await client.query(`
      CREATE TABLE IF NOT EXISTS places (
        id bigserial PRIMARY KEY,
        name text NOT NULL,
        kind text NOT NULL,
        tags text[] NOT NULL DEFAULT '{}',
        aliases text[] NOT NULL DEFAULT '{}',
        geom geometry(Geometry, 4326) NOT NULL
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS places_gix ON places USING gist (geom)');
    await client.query('CREATE INDEX IF NOT EXISTS places_tags ON places USING gin (tags)');
    const rows = loadRows();
    await client.query('BEGIN');
    await client.query('TRUNCATE places RESTART IDENTITY');
    for (const row of rows) {
      try {
        await client.query(
          `INSERT INTO places (name, kind, tags, aliases, geom)
           SELECT $1, $2, $3::text[], $4::text[], ST_MakeValid(ST_GeomFromText($5, 4326))
           WHERE NOT ST_IsEmpty(ST_MakeValid(ST_GeomFromText($5, 4326)))`,
          [row.name, row.kind, row.tags, row.aliases, row.wkt]
        );
      } catch (err) {
        console.warn('skip', row.name, err.message);
      }
    }
    await client.query('COMMIT');
    const n = await client.query('SELECT count(*)::int AS n FROM places');
    const ver = await client.query('SELECT PostGIS_Version() AS v');
    console.log(`PostGIS ${ver.rows[0].v} · ${n.rows[0].n} places in ${DB}`);
  } finally {
    client.release();
  }
  return pool;
}

function parseQuery(raw) {
  let q = String(raw || '').trim().toLowerCase().replace(/[?!.]/g, '');
  let near = null;
  const m = q.match(/^(.*?)(?:\s+)(?:near|by|around|next to)\s+(.+)$/);
  if (m) { q = m[1].trim(); near = m[2].trim(); }
  const tags = new Set();
  const name = [];
  for (const w of q.split(/\s+/).filter(Boolean)) {
    if (WORD[w]) WORD[w].forEach(t => tags.add(t));
    else name.push(w);
  }
  return { tags: [...tags], name: name.join(' '), near };
}

function shapeOf(geoText) {
  const g = JSON.parse(geoText);
  const localRing = (ring) => {
    const out = ring.map(([lon, lat]) => fromLonLat(lon, lat));
    if (out.length > 1) {
      const a = out[0], b = out[out.length - 1];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2) out.pop();
    }
    return out.length >= 3 ? out : null;
  };
  if (g.type === 'Point') {
    const c = fromLonLat(g.coordinates[0], g.coordinates[1]);
    return { ring: null, c };
  }
  let rings = [];
  if (g.type === 'Polygon') rings = g.coordinates.map(localRing).filter(Boolean);
  else if (g.type === 'MultiPolygon') {
    for (const poly of g.coordinates) rings.push(...poly.map(localRing).filter(Boolean));
  }
  rings.sort((a, b) => ringArea(a.flat()) - ringArea(b.flat()));
  const ring = rings[rings.length - 1] || null;
  if (!ring) return { ring: null, c: [0, 0] };
  let x = 0, z = 0;
  for (const p of ring) { x += p[0]; z += p[1]; }
  return { ring, c: [x / ring.length, z / ring.length] };
}

async function runSearch(pool, raw) {
  const { tags, name, near } = parseQuery(raw);
  if (!tags.length && !name && !near) return { results: [] };
  if (near) {
    const found = await pool.query(
      `WITH anchor AS (
         SELECT id, geom FROM places
         WHERE name ILIKE $1 OR $2 = ANY(aliases) OR EXISTS (SELECT 1 FROM unnest(aliases) a WHERE a ILIKE $1)
         ORDER BY (kind = 'building') DESC, length(name)
         LIMIT 1
       )
       SELECT p.id, p.name, p.kind, p.tags, ST_AsGeoJSON(p.geom) AS geo,
              round(ST_Distance(p.geom::geography, a.geom::geography))::int AS meters
       FROM places p, anchor a
       WHERE p.id <> a.id
         AND ST_DWithin(p.geom::geography, a.geom::geography, 200)
         AND (cardinality($3::text[]) = 0 OR p.tags && $3::text[])
         AND ($4 = '' OR p.name ILIKE '%' || $4 || '%' OR $4 = ANY(p.aliases))
       ORDER BY meters
       LIMIT 20`,
      ['%' + near + '%', near, tags, name]
    );
    if (!found.rowCount) {
      const anchor = await pool.query(
        `SELECT 1 FROM places WHERE name ILIKE $1 OR $2 = ANY(aliases) LIMIT 1`,
        ['%' + near + '%', near]
      );
      if (!anchor.rowCount) return { error: `Couldn't find “${near}”.`, results: [] };
    }
    return { results: found.rows.map(present) };
  }
  const found = await pool.query(
    `SELECT id, name, kind, tags, ST_AsGeoJSON(geom) AS geo
     FROM places
     WHERE (cardinality($1::text[]) = 0 OR tags && $1::text[])
       AND ($2 = '' OR name ILIKE '%' || $2 || '%' OR $2 = ANY(aliases)
            OR EXISTS (SELECT 1 FROM unnest(aliases) a WHERE a ILIKE '%' || $2 || '%'))
     ORDER BY (lower(name) = lower($2)) DESC, length(name), name
     LIMIT 20`,
    [tags, name]
  );
  return { results: found.rows.map(present) };
}

function present(row) {
  const shape = shapeOf(row.geo);
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    tags: row.tags,
    meters: row.meters == null ? null : row.meters,
    ring: shape.ring,
    c: shape.c,
  };
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.normalize(path.join(ROOT, urlPath));
  if (!file.startsWith(ROOT) || file.includes(path.sep + 'node_modules' + path.sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}

async function main() {
  const pool = await ensureDatabase();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/search') {
      try {
        const body = await runSearch(pool, url.searchParams.get('q') || '');
        res.writeHead(body.error && !body.results.length ? 404 : 200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      } catch (err) {
        console.error(err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Search failed.', results: [] }));
      }
      return;
    }
    if (url.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    serveStatic(req, res);
  });
  server.listen(PORT, () => console.log(`Berkeley Maps  http://localhost:${PORT}`));
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
