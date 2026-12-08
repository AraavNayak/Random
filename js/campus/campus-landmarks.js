// Cal Turismo landmarks: Campanile, Sather Gate, MLK Union, colonnades, UAB, Gateway.
// ── Sather Tower (the Campanile), 93.6 m ──
function calCampanile(m, grp) {
  const [cx, cz, , , ang] = m.rect;
  const T = new THREE.Group(); T.position.set(cx, calTerrainY(cx, cz), cz); T.rotation.y = -THREE.MathUtils.degToRad(ang);
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xddd6c6), roughness: 0.78 });
  const dark = new THREE.MeshStandardMaterial({ color: srgbCol(0x2d3036), roughness: 0.6 });
  const roofM = new THREE.MeshStandardMaterial({ color: srgbCol(0xb8bfb0), roughness: 0.7 });
  const W = 10.6;
  calBox(W + 2.6, 2.2, W + 2.6, stone, 0, 1.1, 0, T);                 // plinth
  calBox(W + 1.4, 1.2, W + 1.4, stone, 0, 2.8, 0, T);
  calBox(W, 56, W, stone, 0, 3.4 + 28, 0, T);                          // shaft
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) calBox(1.4, 56, 1.4, stone, sx * (W / 2), 31.4, sz * (W / 2), T);   // corner piers
  for (let f = 0; f < 4; f++) {                                       // per face: two slit windows, clock
    const F = new THREE.Group(); F.rotation.y = f * Math.PI / 2; T.add(F);
    for (const sx of [-1.6, 1.6]) calBox(0.55, 34, 0.25, dark, sx, 26, W / 2 + 0.02, F, false);
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40), calGlow(0xf4ecd6)); face.position.set(0, 51.5, W / 2 + 0.08); F.add(face);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.2, 8, 40), new THREE.MeshStandardMaterial({ color: srgbCol(0x5a4a2a), metalness: 0.5, roughness: 0.4 }));
    ring.position.set(0, 51.5, W / 2 + 0.1); F.add(ring);
    const hand = (len, a) => { const hm = calBox(0.18, len, 0.06, dark, 0, 0, 0, F, false); hm.geometry.translate(0, len / 2, 0); hm.position.set(0, 51.5, W / 2 + 0.2); hm.rotation.z = a; };
    hand(1.9, -0.6 - f * 0.3); hand(1.3, 2.1);
    for (let k = 0; k < 12; k++) { const tk = calBox(0.12, 0.35, 0.05, dark, Math.sin(k / 6 * Math.PI) * 2.0, 51.5 + Math.cos(k / 6 * Math.PI) * 2.0, W / 2 + 0.12, F, false); tk.rotation.z = -k / 6 * Math.PI; }
  }
  calBox(W + 1.2, 1.0, W + 1.2, stone, 0, 59.9, 0, T);                // cornice under the belfry
  // belfry: an arcade of three tall arches on every side, bells inside
  const arcade = new THREE.Shape(); arcade.moveTo(-W / 2, 0); arcade.lineTo(W / 2, 0); arcade.lineTo(W / 2, 11); arcade.lineTo(-W / 2, 11); arcade.closePath();
  for (const ox of [-3.2, 0, 3.2]) {
    const h = new THREE.Path(); const r = 1.1;
    h.moveTo(ox - r, 1.2); h.lineTo(ox + r, 1.2); h.lineTo(ox + r, 8.2); h.absarc(ox, 8.2, r, 0, Math.PI, false); h.lineTo(ox - r, 1.2);
    arcade.holes.push(h);
  }
  const arcGeo = new THREE.ExtrudeGeometry(arcade, { depth: 0.9, bevelEnabled: false });
  for (let f = 0; f < 4; f++) {
    const a = new THREE.Mesh(arcGeo, stone); a.rotation.y = f * Math.PI / 2;
    const o = new THREE.Group(); o.rotation.y = f * Math.PI / 2; a.rotation.y = 0; a.position.set(0, 60.4, W / 2 - 0.9); a.castShadow = true; o.add(a); T.add(o);
  }
  const belfryGlow = calGlow(0xffc77a); belfryGlow.color.set(0x3a2a18);
  calBox(W - 2.2, 10.4, W - 2.2, belfryGlow, 0, 65.6, 0, T, false);    // lit interior
  const bronze = new THREE.MeshStandardMaterial({ color: srgbCol(0x8a6a2a), metalness: 0.7, roughness: 0.35 });
  for (const [bx, bz, s] of [[-2, -2, 1], [2, -2, 0.8], [-2, 2, 0.9], [2, 2, 0.7], [0, 0, 1.2]]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s, 0.9 * s, 1.3 * s, 14, 1, true), bronze); bell.position.set(bx, 67 - s, bz); T.add(bell);
  }
  calBox(W + 1.6, 1.4, W + 1.6, stone, 0, 72.1, 0, T);                // cornice + balustrade
  for (let f = 0; f < 4; f++) for (let k = -5; k <= 5; k++) {
    const o = new THREE.Group(); o.rotation.y = f * Math.PI / 2; T.add(o);
    calBox(0.28, 0.9, 0.28, stone, k * 1.0, 73.25, W / 2 + 0.55, o, false);
  }
  calBox(W + 1.6, 0.25, W + 1.6, stone, 0, 73.8, 0, T);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(W * 0.74, 13.5, 4, 1), roofM);   // pyramid roof
  roof.rotation.y = Math.PI / 4; roof.position.y = 73.9 + 6.75; roof.castShadow = true; T.add(roof);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 2.6, 10), stone); lantern.position.y = 88.6; T.add(lantern);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), bronze); ball.position.y = 90.6; T.add(ball);
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.8, 8), bronze); spike.position.y = 92.4; T.add(spike);
  grp.add(calBake(T));
}

// ── Sather Gate: granite piers, bronze arch, across the track ──
function calSatherGate(D, grp) {
  // Modelled on the real gate (looking north from Sproul): two tall granite piers with globe lamps,
  // a patinated bronze segmental arch with "SATHER GATE", a star medallion crest, openwork bronze
  // posts, smaller bronze side portals, outer piers, and granite balustrades on the bridge behind.
  // Scaled ~1.4× so the main opening spans the 11 m road.
  const gx = D.gate[0], gz = D.gate[1];
  const G = new THREE.Group(); G.position.set(gx, calTerrainY(gx, gz), gz); G.rotation.y = calWayYaw(gx, gz); // local +z = north, toward the campanile
  const RC = -1.4, RI = 10, RB = 11.0, RO = 11.75;              // arch circle centre y, inner / band / outer radii
  const PX = 8.0, PW = 2.7, PH = 8.9;                             // main piers
  // ── the bronze, painted as one front elevation (x −16…16, y 0…13.5) with see-through openwork ──
  const K = 64, EW = 32, EH = 13.5, cv = calCanvas(EW * K, EH * K), g = cv.getContext('2d');
  const X = x => (x + 16) * K, Y = y => (EH - y) * K;
  const pat = '#4f9488', dk = '#2c5c54', lt = '#8cc4b6';
  const cut = (fn) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fn(); g.restore(); };
  const rect = (x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(X(x0), Y(y1), (x1 - x0) * K, (y1 - y0) * K); };
  const frame = (x0, y0, x1, y1, w = 0.09) => { g.strokeStyle = lt; g.lineWidth = w * K; g.strokeRect(X(x0) + w * K / 2, Y(y1) + w * K / 2, (x1 - x0 - w) * K, (y1 - y0 - w) * K); };
  // openwork scroll panel: solid border, pierced S-scrolls inside
  const openwork = (x0, y0, x1, y1, seed) => {
    rect(x0, y0, x1, y1, pat); frame(x0, y0, x1, y1);
    const R = envRng(seed), w = x1 - x0, h = y1 - y0, cell = Math.min(w * 0.8, 0.75), rows = Math.max(1, Math.floor((h - 0.2) / cell));
    for (let r = 0; r < rows; r++) {
      const cy = y0 + 0.1 + (r + 0.5) * (h - 0.2) / rows, cx = (x0 + x1) / 2, s = Math.min(w * 0.36, cell * 0.42);
      cut(() => {
        for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(X(cx + sx * s * 0.45), Y(cy + sx * s * 0.35), s * 0.32 * K, s * 0.55 * K, sx * 0.6, 0, 7); g.fill(); }
        g.beginPath(); g.ellipse(X(cx), Y(cy - s * 0.95), s * 0.18 * K, s * 0.18 * K, 0, 0, 7); g.fill();
      });
      g.strokeStyle = lt; g.lineWidth = 0.05 * K;
      g.beginPath(); g.arc(X(cx + s * 0.45), Y(cy + s * 0.35), s * 0.55 * K, 2.2, 5.2); g.stroke();
      g.beginPath(); g.arc(X(cx - s * 0.45), Y(cy - s * 0.35), s * 0.55 * K, -0.9, 2.1); g.stroke();
      if (R() < 0.5) { g.fillStyle = dk; g.beginPath(); g.arc(X(cx), Y(cy), 0.06 * K, 0, 7); g.fill(); }
    }
  };
  const rosette = (cx, cy, r) => {
    g.fillStyle = dk; g.beginPath(); g.arc(X(cx), Y(cy), r * K, 0, 7); g.fill();
    g.fillStyle = lt; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.beginPath(); g.ellipse(X(cx + Math.cos(a) * r * 0.5), Y(cy + Math.sin(a) * r * 0.5), r * 0.32 * K, r * 0.14 * K, -a, 0, 7); g.fill(); }
    g.fillStyle = pat; g.beginPath(); g.arc(X(cx), Y(cy), r * 0.22 * K, 0, 7); g.fill();
  };
  // main posts under the arch
  const SPRING = 6.6, SX = Math.sqrt(RI * RI - (SPRING - RC) ** 2);           // ≈ 6.0
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -SX - 1.0 : SX, x1 = x0 + 1.0;
    openwork(x0, 0.75, x1, SPRING - 0.55, 11 + s);
    rect(x0, SPRING - 0.6, x1, SPRING + 0.1, pat); rosette((x0 + x1) / 2, SPRING - 0.25, 0.28);
    rect(x0 - 0.06, 0, x1 + 0.06, 0.75, pat);                                   // shell base
    g.strokeStyle = lt; g.lineWidth = 0.04 * K; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(X((x0 + x1) / 2), Y(0.1)); g.lineTo(X((x0 + x1) / 2 + k * 0.12), Y(0.65)); g.stroke(); }
  }
  // the arch: main band, then a band of pierced circles, then a thin cornice
  const ring = (r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(0), Y(RC), r1 * K, Math.PI, 0); g.arc(X(0), Y(RC), r0 * K, 0, Math.PI, true); g.closePath(); g.fill(); };
  g.save(); g.beginPath(); g.rect(X(-SX - 1.0), 0, (SX + 1.0) * 2 * K, Y(SPRING - 0.05)); g.clip();
  ring(RI, RB, pat); ring(RI, RI + 0.08, lt); ring(RB - 0.08, RB, lt);
  ring(RB, RO, pat); ring(RO - 0.12, RO + 0.05, lt);
  // panels along the main band: rosettes and scrollwork, with the lettering panel at the top
  for (let a = 0.62; a < Math.PI - 0.6; a += 0.105) {
    const rm = (RI + RB) / 2, cx = Math.cos(a) * rm, cy = RC + Math.sin(a) * rm;
    if (Math.abs(cx) < 2.6) continue;
    if (Math.round(a / 0.105) % 3 === 0) rosette(cx, cy, 0.3);
    else { g.strokeStyle = lt; g.lineWidth = 0.05 * K; g.beginPath(); g.arc(X(cx), Y(cy), 0.22 * K, a, a + 4); g.stroke(); }
  }
  g.fillStyle = dk; g.beginPath(); g.arc(X(0), Y(RC), (RB - 0.12) * K, -Math.PI / 2 - 0.25, -Math.PI / 2 + 0.25); g.arc(X(0), Y(RC), (RI + 0.12) * K, -Math.PI / 2 + 0.25, -Math.PI / 2 - 0.25, true); g.fill();
  // pierced circles
  for (let a = 0.55; a < Math.PI - 0.5; a += 0.052) {
    const rm = (RB + RO - 0.1) / 2;
    cut(() => { g.beginPath(); g.arc(X(Math.cos(a) * rm), Y(RC + Math.sin(a) * rm), 0.2 * K, 0, 7); g.fill(); });
    g.strokeStyle = lt; g.lineWidth = 0.035 * K; g.beginPath(); g.arc(X(Math.cos(a) * rm), Y(RC + Math.sin(a) * rm), 0.22 * K, 0, 7); g.stroke();
  }
  g.restore();
  // crest: oval medallion with a star and rays, wreathed in foliage
  const CY = RC + RO + 1.1;
  g.fillStyle = pat;
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const t = k / 8, lx = s * (0.7 + t * 1.9), ly = CY - 0.9 - t * 0.55 + Math.sin(t * 9) * 0.12;
    g.beginPath(); g.ellipse(X(lx), Y(ly), 0.34 * K, 0.17 * K, s * (0.5 + t), 0, 7); g.fill();
    g.strokeStyle = lt; g.lineWidth = 0.03 * K; g.stroke();
  }
  g.fillStyle = pat; g.beginPath(); g.ellipse(X(0), Y(CY), 0.85 * K, 1.3 * K, 0, 0, 7); g.fill();
  g.strokeStyle = lt; g.lineWidth = 0.1 * K; g.stroke();
  g.lineWidth = 0.04 * K; g.beginPath(); g.ellipse(X(0), Y(CY), 0.66 * K, 1.08 * K, 0, 0, 7); g.stroke();
  g.strokeStyle = lt; for (let k = 0; k < 9; k++) { const a = Math.PI * 1.1 + k * 0.1; g.beginPath(); g.moveTo(X(0), Y(CY - 0.05)); g.lineTo(X(Math.cos(a) * 0.6), Y(CY - 0.05 + Math.sin(a) * 0.95)); g.stroke(); }
  g.fillStyle = '#b9e0d4'; g.beginPath();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.17 : 0.42, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(X(Math.cos(a) * r), Y(CY + 0.2 - Math.sin(a) * r)); }
  g.closePath(); g.fill();
  g.fillStyle = pat; for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(X(k * 0.35), Y(CY + 1.35), 0.22 * K, 0.3 * K, 0, 0, 7); g.fill(); }
  // side portals: openwork posts, a lintel with pierced circles and scrolls, little end scrolls on top
  for (const s of [-1, 1]) {
    const xi = s * 9.2, xo = s * 14.0, a = Math.min(xi, xo), b = Math.max(xi, xo);
    openwork(s < 0 ? -10.15 : 9.2, 0.6, s < 0 ? -9.2 : 10.15, 5.5, 31 + s);
    openwork(s < 0 ? -14.0 : 12.95, 0.6, s < 0 ? -12.95 : 14.0, 5.5, 41 + s);
    rect(a, 0, a + 0.95, 0.6, pat); rect(b - 0.95, 0, b, 0.6, pat);
    rect(a, 5.5, b, 7.3, pat); frame(a, 5.5, b, 7.3); frame(a + 0.1, 5.6, b - 0.1, 6.45, 0.05);
    for (let x = a + 0.35; x < b - 0.2; x += 0.42) {
      cut(() => { g.beginPath(); g.arc(X(x), Y(6.9), 0.15 * K, 0, 7); g.fill(); });
      g.strokeStyle = lt; g.lineWidth = 0.03 * K; g.beginPath(); g.arc(X(x), Y(6.9), 0.17 * K, 0, 7); g.stroke();
    }
    for (let x = a + 0.6; x < b - 0.4; x += 0.8) { g.strokeStyle = lt; g.lineWidth = 0.045 * K; g.beginPath(); g.arc(X(x), Y(6.02), 0.25 * K, 0.3, 5.6); g.stroke(); }
    rect(a - 0.1, 7.3, b + 0.1, 7.48, lt);
    for (const ex of [a + 0.25, b - 0.25]) { g.fillStyle = pat; g.beginPath(); g.arc(X(ex), Y(7.75), 0.28 * K, 0, 7); g.fill(); g.strokeStyle = lt; g.lineWidth = 0.04 * K; g.stroke(); }
  }
  // patina streaks
  const R = envRng(9);
  g.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 2500; k++) { g.fillStyle = R() < 0.5 ? 'rgba(20,60,50,0.18)' : 'rgba(170,220,200,0.12)'; g.fillRect(R() * EW * K, R() * EH * K, 2, 3 + R() * 10); }
  g.globalCompositeOperation = 'source-over';
  const bronzeTex = calTex(cv, false);
  const bronze = new THREE.MeshStandardMaterial({ map: bronzeTex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.35, roughness: 0.5 });
  const solidBronze = new THREE.MeshStandardMaterial({ color: srgbCol(0x3f7d72), metalness: 0.35, roughness: 0.5 });
  // two painted layers (front and back faces of the castings)…
  for (const z of [-0.2, 0.2]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), bronze); pl.position.set(0, EH / 2, z); pl.castShadow = true; G.add(pl);
  }
  // …joined by solid edges so it reads as metal, not paper
  const ext = (shape, mat) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: false, curveSegments: 48 }), mat); m.position.z = -0.19; m.castShadow = true; G.add(m); };
  const band = (r0, r1) => { const sh = new THREE.Shape(); const a0 = Math.asin((SPRING - RC) / r1), a1 = Math.asin((SPRING - RC) / r0);
    sh.absarc(0, RC, r1, a0, Math.PI - a0, false); sh.absarc(0, RC, r0, Math.PI - a1, a1, true); sh.closePath(); return sh; };
  ext(band(RI, RI + 0.1), solidBronze); ext(band(RO - 0.12, RO), solidBronze);
  for (const s of [-1, 1]) {
    calBox(0.1, SPRING, 0.38, solidBronze, s * (SX + 0.05), SPRING / 2, 0, G);
    calBox(0.1, 7.3, 0.38, solidBronze, s * 14.0, 3.65, 0, G); calBox(4.9, 0.12, 0.38, solidBronze, s * 11.6, 5.5, 0, G);
  }
  // lettering, readable from both sides
  const letters = calTextTex('SATHER GATE', 768, 96, '#2c5c54', '#bfe3d6', '600 62px Georgia, "Times New Roman", serif');
  const lm = new THREE.MeshStandardMaterial({ map: letters, metalness: 0.3, roughness: 0.5 });
  const apex = RC + (RI + RB) / 2;
  for (const s of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.58), lm); pl.position.set(0, apex - 0.02, s * 0.22); pl.rotation.y = s > 0 ? 0 : Math.PI; G.add(pl); }
  // ── granite piers with relief panels, inscriptions and globe lamps ──
  const granite = new THREE.MeshStandardMaterial({ color: srgbCol(0xc4bfb4), roughness: 0.85 });
  const relief = new THREE.MeshStandardMaterial({ color: srgbCol(0xd9d5cc), roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: srgbCol(0xa9c9c2), emissive: 0xfff0c8, emissiveIntensity: 0.1, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.85 });
  CAL_STATE.glowMats.push(glass);
  const insc = (lines) => {
    const c2 = calCanvas(256, 160), q = c2.getContext('2d');
    q.fillStyle = '#c4bfb4'; q.fillRect(0, 0, 256, 160); q.fillStyle = '#6b665c'; q.textAlign = 'center';
    lines.forEach((l, i) => { q.font = i === 1 ? '600 30px Georgia, serif' : '24px Georgia, serif'; q.fillText(l, 128, 45 + i * 42); });
    return new THREE.MeshStandardMaterial({ map: calTex(c2, false), roughness: 0.85 });
  };
  const lamp = (x, y) => {
    calBox(0.9, 0.35, 0.9, solidBronze, x, y + 0.17, 0, G);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.6, 10), solidBronze); st.position.set(x, y + 0.65, 0); G.add(st);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), glass); gl.position.set(x, y + 1.7, 0); G.add(gl);
    for (const ry of [0, Math.PI / 2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.045, 6, 28), solidBronze); t.position.set(x, y + 1.7, 0); t.rotation.y = ry; G.add(t); }
    const eq = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.06, 6, 28), solidBronze); eq.position.set(x, y + 1.7, 0); eq.rotation.x = Math.PI / 2; G.add(eq);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 8), solidBronze); fin.position.set(x, y + 2.75, 0); G.add(fin);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), solidBronze); kn.position.set(x, y + 2.42, 0); G.add(kn);
  };
  const pier = (x, w, h, text) => {
    calBox(w + 0.5, 0.7, w + 0.5, granite, x, 0.35, 0, G);
    calBox(w, h - 1.6, w, granite, x, 0.7 + (h - 1.6) / 2, 0, G);
    calBox(w + 0.35, 0.35, w + 0.35, granite, x, h - 0.72, 0, G);           // cornice
    calBox(w + 0.15, 0.25, w + 0.15, granite, x, h - 0.42, 0, G);
    calBox(w - 0.3, 0.32, w - 0.3, granite, x, h - 0.14, 0, G);
    for (const s of [-1, 1]) {
      const rp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 1.9, 0.06), relief); rp.position.set(x, h - 2.6, s * (w / 2 + 0.03)); G.add(rp);
      const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.3, 8), relief); fig.position.set(x, h - 2.65, s * (w / 2 + 0.1)); G.add(fig);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), relief); hd.position.set(x, h - 1.88, s * (w / 2 + 0.1)); G.add(hd);
    }
    if (text) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, w * 0.53), insc(text)); m.position.set(x, 3.0, -(w / 2 + 0.01)); m.rotation.y = Math.PI; G.add(m); }
    lamp(x, h);
  };
  // viewer approaching from Sproul looks along +z, so their left is +x
  pier(PX, PW, PH, ['ERECTED BY', 'JANE K SATHER', 'MDCCCCVIII']);
  pier(-PX, PW, PH, ['IN MEMORY OF', 'PEDER SATHER', '1810 - 1886']);
  pier(15.3, 2.4, 8.4); pier(-15.3, 2.4, 8.4);
  // granite balustrades along the bridge over Strawberry Creek, just north of the gate
  for (const s of [-1, 1]) {
    const x = s * 7.4, z0 = 1.6, z1 = 17;
    calBox(0.55, 0.3, z1 - z0, granite, x, 0.15, (z0 + z1) / 2, G);
    calBox(0.6, 0.2, z1 - z0, granite, x, 1.05, (z0 + z1) / 2, G);
    for (let z = z0 + 0.25; z < z1; z += 0.34) {
      const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.65, 8), granite); bl.position.set(x, 0.62, z); G.add(bl);
    }
    calBox(0.75, 1.3, 0.75, granite, x, 0.65, z1, G);
  }
  // herringbone brick plaza at the gate
  const bc = calCanvas(256, 256), bq = bc.getContext('2d'), BR = envRng(3);
  bq.fillStyle = '#7d3e30'; bq.fillRect(0, 0, 256, 256);
  for (let y = -256; y < 512; y += 16) for (let x = -256; x < 512; x += 32) {
    for (const [dx, dy, w, h] of [[0, 0, 30, 14], [16, 16, 14, 30]]) {
      bq.fillStyle = `rgb(${150 + BR() * 30 | 0},${68 + BR() * 18 | 0},${52 + BR() * 14 | 0})`;
      bq.save(); bq.translate(x + dx + (y / 16) * 16 % 32, y + dy); bq.rotate(Math.PI / 4); bq.fillRect(1, 1, w - 2, h - 2); bq.restore();
    }
  }
  const bt = calTex(bc); bt.repeat.set(9, 4);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(34, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  plaza.position.set(0, 0.025, -5.5); plaza.receiveShadow = true; G.add(plaza);
  grp.add(calBake(G));
}

// Golden Bear Cafe: white folded-plate roof and glass, on the plaza in front of César Chávez.
// Local +z points out from the building, east into the plaza.
function calBearTex() {
  const S = 256, cv = calCanvas(S, S), g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#FDB515';
  g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#002676'; g.lineWidth = 14;
  g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#002676';
  g.beginPath(); g.ellipse(118, 146, 46, 30, -0.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(158, 118, 26, 22, 0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(168, 92, 11, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(186, 122, 16, 9, 0.4, 0, Math.PI * 2); g.fill();
  g.fillRect(86, 158, 13, 32); g.fillRect(108, 162, 12, 30); g.fillRect(132, 160, 12, 32); g.fillRect(150, 154, 12, 28);
  g.beginPath(); g.ellipse(78, 142, 12, 8, 0.8, 0, Math.PI * 2); g.fill();
  const t = calTex(cv, false); t.encoding = THREE.sRGBEncoding; return t;
}
function calGBC(grpOut) {
  const mx = -170.5, mz = 205.5, nx = 0.98, nz = -0.17;
  const G = new THREE.Group();
  G.position.set(mx + nx * 1.2, calTerrainY(mx + nx * 6, mz + nz * 6), mz + nz * 1.2);
  G.rotation.y = Math.atan2(nx, nz);
  const z0 = 0.4, z1 = 11.4, hw = 9.4, bay = (hw * 2) / 3;
  const yv = 3.2, yp = 5.05;
  const top = calBatch(), soffit = calBatch(), white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < 3; i++) {
    const xL = -hw + i * bay, xR = xL + bay, xm = (xL + xR) / 2;
    const L0 = [xL, yv, z0], L1 = [xL, yv, z1], P0 = [xm, yp, z0], P1 = [xm, yp, z1], R0 = [xR, yv, z0], R1 = [xR, yv, z1];
    calTri(top, L0, P0, P1, white); calTri(top, L0, P1, L1, white);
    calTri(top, R0, R1, P1, white); calTri(top, R0, P1, P0, white);
    const d = 0.16, s = q => [q[0], q[1] - d, q[2]];
    calTri(soffit, s(L0), s(P1), s(P0), white, false); calTri(soffit, s(L0), s(L1), s(P1), white, false);
    calTri(soffit, s(R0), s(P1), s(R1), white, false); calTri(soffit, s(R0), s(P0), s(P1), white, false);
    calTri(soffit, [xL, yv, z1], [xm, yp, z1], [xR, yv, z1], white, false);
  }
  const whiteMat = new THREE.MeshStandardMaterial({ color: srgbCol(0xf6f3ec), vertexColors: true, roughness: 0.58, side: THREE.DoubleSide });
  G.add(calMesh(top, whiteMat));
  G.add(calMesh(soffit, whiteMat));
  const colM = new THREE.MeshStandardMaterial({ color: srgbCol(0xf7f4ee), roughness: 0.48 });
  const glass = new THREE.MeshStandardMaterial({ color: srgbCol(0x7e97a6), roughness: 0.08, metalness: 0.22, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 0.6, 2.65), glass);
  pane.position.set(0, 1.5, z1 - 0.28); G.add(pane);
  for (const x of [-hw, -hw + bay, -hw + 2 * bay, hw]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, yv - 0.12, 10), colM);
    shaft.position.set(x, (yv - 0.12) / 2, z1 - 0.85); shaft.castShadow = true; G.add(shaft);
  }
  const bear = new THREE.Mesh(new THREE.CircleGeometry(0.92, 28), new THREE.MeshBasicMaterial({ map: calBearTex() }));
  bear.position.set(2.4, 2.45, z1 - 0.12); G.add(bear);
  const sc = calCanvas(256, 160), sg = sc.getContext('2d');
  sg.fillStyle = '#e7dcc8'; sg.fillRect(0, 0, 256, 160);
  sg.fillStyle = '#d3c4ac';
  for (let y = 6; y < 160; y += 22) for (let x = 6; x < 256; x += 28) sg.fillRect(x, y, 18, 13);
  sg.strokeStyle = '#b7a690'; sg.lineWidth = 3;
  for (let x = 0; x <= 256; x += 28) { sg.beginPath(); sg.moveTo(x, 0); sg.lineTo(x, 160); sg.stroke(); }
  for (let y = 0; y <= 160; y += 22) { sg.beginPath(); sg.moveTo(0, y); sg.lineTo(256, y); sg.stroke(); }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.7), new THREE.MeshStandardMaterial({ map: calTex(sc, false), roughness: 0.88 }));
  screen.position.set(-hw - 4.1, 1.55, z1 - 1.4); G.add(screen);
  grpOut.add(calBake(G));
}

// César Chávez Student Center, seen from Sproul: low glass bar, white folded roof, planter wall, brick plaza.
function calChavez(D, grpOut) {
  const b = D.b.find(x => x.n && x.n.indexOf('Chavez') >= 0);
  if (!b) return;
  const ring = calPairs(b.o);
  const floor = calTerrainY(-150, 208);
  const yv = floor + 4.2, yp = yv + 1.25;
  const G = new THREE.Group();
  const white = new THREE.Color(1, 1, 1);
  const walls = calBatch(), skirt = calBatch();
  calWalls(walls, ring, floor, yv, white, false, 8.5, 4.5, floor);
  calWalls(skirt, ring, (x, z) => Math.min(floor - 0.02, calTerrainY(x, z) - 0.2), floor, white, false, 8, 4, floor);
  const glass = calWinMat(calWindowTex({ bays: 6, floors: 1, px: 280, win: [0.015, 0.05, 0.985, 0.9], glass: ['#6d8796', '#1b2730'], mull: 3, lit: 0.4, seed: 23, band: '#f4f1ea' }), { roughness: 0.14, metalness: 0.06 });
  G.add(calMesh(walls, glass));
  const conc = new THREE.MeshStandardMaterial({ color: srgbCol(0xf3f0e8), roughness: 0.8 });
  G.add(calMesh(skirt, conc));
  const zs = ring.map(p => p[1]);
  const zMin = Math.min.apply(null, zs), zMax = Math.max.apply(null, zs);
  const spanAt = z => {
    const xs = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      if ((a[1] > z) === (c[1] > z)) continue;
      xs.push(a[0] + (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]));
    }
    if (xs.length < 2) return null;
    xs.sort((p, q) => p - q);
    return [xs[0], xs[xs.length - 1]];
  };
  const roof = calBatch(), bay = 4.4;
  for (let z = zMin + 0.4; z < zMax - 0.8; z += bay) {
    const z2 = Math.min(z + bay, zMax - 0.3), zm = (z + z2) / 2;
    const s0 = spanAt(z + 0.15), s1 = spanAt(zm), s2 = spanAt(z2 - 0.15);
    if (!s0 || !s1 || !s2) continue;
    const x0 = Math.max(s0[0], s1[0], s2[0]) + 0.35;
    const x1 = Math.min(s0[1], s1[1], s2[1]) - 0.2;
    if (x1 - x0 < 8) continue;
    const tileC = srgbCol(0xc45c3a);
    calTri(roof, [x0, yv, z], [x0, yp, zm], [x1, yp, zm], tileC);
    calTri(roof, [x0, yv, z], [x1, yp, zm], [x1, yv, z], tileC);
    calTri(roof, [x0, yp, zm], [x0, yv, z2], [x1, yv, z2], tileC);
    calTri(roof, [x0, yp, zm], [x1, yv, z2], [x1, yp, zm], tileC);
    if (x1 < -166) calTri(roof, [x1, yv, z], [x1, yp, zm], [x1, yv, z2], white, false);
  }
  G.add(calMesh(roof, new THREE.MeshStandardMaterial({ color: srgbCol(0xf7f5f1), vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })));
  const A = calArea(ring);
  const hedge = new THREE.MeshStandardMaterial({ color: srgbCol(0x3f6b34), roughness: 0.9 });
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 7) continue;
    let nx = dz / L, nz = -dx / L;
    if (A < 0) { nx = -nx; nz = -nz; }
    if (nx < 0.72) continue;
    const yaw = Math.atan2(dx, dz);
    const mx = (a[0] + c[0]) / 2 + nx * 3.4, mz = (a[1] + c[1]) / 2 + nz * 3.4;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, L - 0.4), conc);
    wall.position.set(mx, floor + 0.58, mz); wall.rotation.y = yaw; G.add(wall);
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, L - 1.2), hedge);
    bush.position.set(mx, floor + 1.35, mz); bush.rotation.y = yaw; G.add(bush);
  }
  const fin = new THREE.MeshStandardMaterial({ color: srgbCol(0xd8d2c4), roughness: 0.84 });
  for (let z = 211; z <= 224; z += 0.9) {
    const s = spanAt(z); if (!s) continue;
    calBox(0.28, yv - floor - 0.15, 0.7, fin, s[1] + 0.45, floor + (yv - floor) / 2, z, G, false);
  }
  grpOut.add(calBake(G));
}
// ── MLK Student Union: concrete frame, terracotta panels, rooftop steel sun-shade grid ──
const MLK_NAME = 'Martin Luther King Jr. Student Union';
function calMLK(D, grpOut) {
  const b = D.b.find(x => x.n === MLK_NAME); if (!b) return;
  const grp = new THREE.Group();
  const [cx, cz, W, L, ang] = [-152.2, 287.2, 54.8, 56, -8.83];      // main block (from the footprint's oriented box)
  const G = new THREE.Group(); G.position.set(cx, calTerrainY(cx, cz), cz); G.rotation.y = -THREE.MathUtils.degToRad(ang); grp.add(G);
  const BASE = 6, MID = 17, TOP = 21.5, BAY = W / 16;
  const hw = W / 2, hl = L / 2, rect = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
  const white = srgbCol(0xffffff);
  // terracotta floors: windows and timber-slat screens between the columns (3 floors per tile, 2 bays wide)
  const cv = calCanvas(512, 512), g = cv.getContext('2d'), lc = calCanvas(512, 512), l = lc.getContext('2d'), R = envRng(31);
  g.fillStyle = '#8d3c34'; g.fillRect(0, 0, 512, 512); l.fillStyle = '#000'; l.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g.fillRect(R() * 512, R() * 512, 2, 2); }
  for (let f = 0; f < 3; f++) for (let bay = 0; bay < 2; bay++) {
    const x0 = bay * 256, y0 = 512 - (f + 1) * 170.7;
    g.strokeStyle = 'rgba(60,20,15,0.35)'; g.lineWidth = 2; g.strokeRect(x0 + 6, y0 + 6, 244, 158);
    const kind = R();
    if (kind < 0.55) {            // tall window pair
      for (const wx of [40, 140]) {
        const gr = g.createLinearGradient(0, y0 + 25, 0, y0 + 150); gr.addColorStop(0, '#7d8f99'); gr.addColorStop(1, '#25303a');
        g.fillStyle = gr; g.fillRect(x0 + wx, y0 + 25, 76, 125); g.strokeStyle = '#d8d2c6'; g.lineWidth = 4; g.strokeRect(x0 + wx, y0 + 25, 76, 125);
        g.beginPath(); g.moveTo(x0 + wx, y0 + 85); g.lineTo(x0 + wx + 76, y0 + 85); g.stroke();
        if (R() < 0.55) { l.fillStyle = '#ffd8a0'; l.fillRect(x0 + wx + 3, y0 + 28, 70, 119); }
      }
    } else if (kind < 0.8) {      // timber slat screen
      g.fillStyle = '#6e4632'; g.fillRect(x0 + 30, y0 + 20, 196, 135);
      for (let x = 30; x < 226; x += 9) { g.fillStyle = x % 18 ? '#8a5a3e' : '#5a3826'; g.fillRect(x0 + x, y0 + 20, 6, 135); }
    } else {                      // small window high in a plain panel
      g.fillStyle = '#2d3a44'; g.fillRect(x0 + 70, y0 + 30, 116, 60); g.strokeStyle = '#d8d2c6'; g.lineWidth = 4; g.strokeRect(x0 + 70, y0 + 30, 116, 60);
      if (R() < 0.5) { l.fillStyle = '#ffd8a0'; l.fillRect(x0 + 73, y0 + 33, 110, 54); }
    }
  }
  const midMat = calWinMat({ map: calTex(cv), lit: calTex(lc) }, { roughness: 0.85 });
  // top floor: ribbed precast concrete
  const tc = calCanvas(256, 256), t = tc.getContext('2d');
  t.fillStyle = '#d3cdc1'; t.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) { t.fillStyle = '#bdb6a9'; t.fillRect(x, 0, 6, 256); t.fillStyle = '#e2ddd3'; t.fillRect(x + 6, 0, 4, 256); }
  t.fillStyle = '#b1aa9d'; t.fillRect(0, 248, 256, 8);
  const topMat = new THREE.MeshStandardMaterial({ map: calTex(tc), vertexColors: true, roughness: 0.9 });
  const glass = calWinMat(calWindowTex({ bays: 4, floors: 1, glass: ['#8296a2', '#26323c'], win: [0.03, 0.03, 0.97, 0.97], mull: 2, lit: 0.8, seed: 41, band: '#bfc2c2' }), { roughness: 0.25 });
  const B1 = calBatch(); calWalls(B1, rect, BASE, MID, white, false, BAY * 2, MID - BASE, BASE); G.add(calMesh(B1, midMat));
  const B2 = calBatch(); calWalls(B2, rect, MID, TOP, white, false, BAY, TOP - MID, MID); G.add(calMesh(B2, topMat));
  const B3 = calBatch(); calCap(B3, rect, [], BASE, srgbCol(0xc9c3b7), false); calCap(B3, rect, [], TOP + 0.9, srgbCol(0x8f8d88));
  calWalls(B3, rect, TOP, TOP + 0.9, srgbCol(0xc9c3b7)); G.add(calMesh(B3, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  // glass ground floor on the real footprint (includes the store pavilion), recessed behind the columns
  const ring = calPairs(b.o);
  const B4 = calBatch(); calWalls(B4, ring, 0, BASE, white, false, 7.2, BASE); calCap(B4, ring, [], BASE + 0.02, srgbCol(0xb7b2a8));
  grp.add(calMesh(B4, glass));
  // the concrete frame: full-height columns and floor-edge bands
  const conc = new THREE.MeshStandardMaterial({ color: srgbCol(0xe7e2d8), roughness: 0.72 });
  for (const [ax, az, bx, bz, nx, nz] of [[-hw, -hl, hw, -hl, 0, -1], [hw, -hl, hw, hl, 1, 0], [hw, hl, -hw, hl, 0, 1], [-hw, hl, -hw, -hl, -1, 0]]) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / BAY);
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n + nx * 0.45, z = az + (bz - az) * k / n + nz * 0.45;
      calBox(nx ? 1.0 : 0.75, TOP + 0.9, nx ? 0.75 : 1.0, conc, x, (TOP + 0.9) / 2, z, G);
    }
    for (const y of [BASE, MID]) calBox(nx ? 0.5 : len + 1, 0.55, nx ? len + 1 : 0.5, conc, (ax + bx) / 2 + nx * 0.3, y, (az + bz) / 2 + nz * 0.3, G);
  }
  // rooftop steel sun-shade grid, overhanging the facades
  const steel = new THREE.MeshStandardMaterial({ color: srgbCol(0xb9bcbf), metalness: 0.6, roughness: 0.4 });
  const GY = TOP + 4.2, OV = 3.5;
  for (let x = -hw - OV; x <= hw + OV + 0.01; x += 1.1) calBox(0.12, 0.22, L + 2 * OV, steel, x, GY, 0, G, false);
  for (let z = -hl - OV; z <= hl + OV + 0.01; z += BAY) calBox(W + 2 * OV, 0.35, 0.18, steel, 0, GY - 0.28, z, G);
  for (let x = -hw; x <= hw + 0.01; x += BAY * 2) for (let z = -hl; z <= hl + 0.01; z += BAY * 2) calBox(0.25, GY - TOP - 0.9, 0.25, steel, x, (GY + TOP + 0.9) / 2, z, G);
  // broad steps up from Sproul Plaza on the east side
  for (let s = 0; s < 5; s++) calBox(2.2 - s * 0.4, 0.18 * (s + 1), 18, conc, hw + 3.2 - s * 0.4, 0.09 * (s + 1), -6, G, false);
  grpOut.add(calBake(grp));
  calMLKApproach(grpOut);
}
// Bancroft, the gray road in front of the plaza. North of it is the brick-then-gray walk.
function calMLKApproach(grpOut) {
  const road = new THREE.MeshStandardMaterial({ color: srgbCol(0x8a8c90), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  grpOut.add(calPlazaSheet(-175, 326, -28, 455, road, 0.22));
  const pole = new THREE.MeshStandardMaterial({ color: srgbCol(0xe7e2d8), roughness: 0.5 });
  const capM = new THREE.MeshStandardMaterial({ color: srgbCol(0xf3efe6), roughness: 0.4 });
  const drop = (x, z) => {
    if (calHeightAt(x, z) > 0) return;
    const y = calTerrainY(x, z);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.7, 10), pole);
    shaft.position.set(x, y + 0.35, z); shaft.castShadow = true; grpOut.add(shaft);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), capM);
    cap.position.set(x, y + 0.74, z); grpOut.add(cap);
  };
  for (const z of [308, 290, 272, 254]) for (let x = -120; x <= -92; x += 6) drop(x, z);
  const bark = new THREE.MeshStandardMaterial({ color: srgbCol(0x6a5344), roughness: 0.9 });
  const leaf = new THREE.MeshStandardMaterial({ color: srgbCol(0xc4a15a), roughness: 0.85, flatShading: true });
  for (const [x, z] of [[-88, 300], [-88, 284], [-88, 268], [-88, 252], [-88, 236], [-88, 220]]) {
    if (calHeightAt(x, z) > 0) continue;
    const y = calTerrainY(x, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 7), bark);
    trunk.position.set(x, y + 1.1, z); trunk.castShadow = true; grpOut.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 0), leaf);
    crown.scale.set(1.8, 0.7, 1.5); crown.position.set(x, y + 2.7, z); crown.castShadow = true; grpOut.add(crown);
  }
  const bush = new THREE.MeshStandardMaterial({ color: srgbCol(0x3f6a34), roughness: 0.9, flatShading: true });
  const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), bush);
  shrub.scale.set(1.5, 0.65, 1.2);
  shrub.position.set(-116, calTerrainY(-116, 300) + 0.65, 300);
  shrub.castShadow = true;
  grpOut.add(shrub);
}

// One storey of punched stone windows. The wall UV repeats this once per floor and once per bay.
function calSproulWinTex() {
  const px = 168, cv = calCanvas(px, px), g = cv.getContext('2d');
  const lc = calCanvas(px, px), l = lc.getContext('2d');
  g.fillStyle = '#e6e2d8'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(90,80,60,0.045)'; g.fillRect((i * 47) % px, (i * 29) % px, 2, 2); }
  g.strokeStyle = 'rgba(140,130,112,0.38)'; g.lineWidth = 1;
  for (let y = 7; y < px; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(px, y); g.stroke(); }
  g.strokeStyle = 'rgba(150,140,122,0.22)';
  for (let x = 0; x < px; x += 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px); g.stroke(); }
  l.fillStyle = '#000'; l.fillRect(0, 0, px, px);
  const x0 = px * 0.30, x1 = px * 0.70, y0 = px * 0.20, y1 = px * 0.66;
  g.fillStyle = '#f3f0e8'; g.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, y1 - y0 + 12);
  const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#8ea0ac'); gr.addColorStop(1, '#243038');
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = 'rgba(255,252,246,0.75)'; g.lineWidth = 2; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = 'rgba(20,26,32,0.45)'; g.lineWidth = 1.5;
  const mid = (y0 + y1) * 0.55, xm = (x0 + x1) / 2;
  g.beginPath(); g.moveTo(x0, mid); g.lineTo(x1, mid); g.stroke();
  g.beginPath(); g.moveTo(xm, y0); g.lineTo(xm, y1); g.stroke();
  g.fillStyle = '#d9d3c6'; g.fillRect(x0 - 8, y1, x1 - x0 + 16, 7);
  l.fillStyle = '#ffd7a4'; l.fillRect(x0 + 3, y0 + 3, xm - x0 - 5, mid - y0 - 4);
  return { map: calTex(cv), lit: calTex(lc) };
}
function calSproulNameTex() {
  const cv = calCanvas(768, 96), g = cv.getContext('2d');
  g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, 768, 96);
  g.fillStyle = '#2c3844'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('SPROUL HALL', 384, 50);
  return calTex(cv, false);
}
// Dwinelle Hall from the south plaza: cream walls, a regular punched-window grid,
// a red clay hip roof, and a short run of steps at the center of the long face.
function calDwinelle(D, grpOut) {
  const b = D.b.find(x => x.n === 'Dwinelle Hall');
  if (!b) return;
  const ring = calPairs(b.o);
  const holes = (b.x || []).map(calPairs);
  const face = calLongFace(ring);
  if (!face) return;
  const foot = calFootY(ring.concat(...holes));
  const grade = Math.max(foot, calTerrainY(face.mx, face.mz));
  const G = new THREE.Group();
  const white = new THREE.Color(1, 1, 1);
  const plinth = 0.85, floors = 3, floorH = 4.0, cornH = 0.55;
  const yWin = grade + plinth, yTop = yWin + floors * floorH, yEave = yTop + cornH;
  const skin = calWinMat(calWindowTex({
    bays: 1, floors: 1, px: 128, win: [0.24, 0.15, 0.76, 0.78],
    glass: ['#6e8798', '#1a242c'], band: '#f7f4ee', mull: 1, lit: 0.16, seed: 29,
  }), { roughness: 0.8 });
  const walls = calBatch();
  calWalls(walls, ring, yWin, yTop, white, false, 3.35, floorH, yWin);
  holes.forEach(h => calWalls(walls, h, yWin, yTop, white, true, 3.35, floorH, yWin));
  G.add(calMesh(walls, skin));
  const cream = srgbCol(0xf4f0e8);
  const trim = calBatch();
  const skirtY = (x, z) => Math.min(yWin, calTerrainY(x, z) - 0.2);
  calWalls(trim, ring, skirtY, yWin, cream, false, 8, 4, grade);
  holes.forEach(h => calWalls(trim, h, skirtY, yWin, cream, true, 8, 4, grade));
  calWalls(trim, ring, yTop, yEave, cream, false, 8, cornH, yTop);
  holes.forEach(h => calWalls(trim, h, yTop, yEave, cream, true, 8, cornH, yTop));
  G.add(calMesh(trim, new THREE.MeshStandardMaterial({ color: srgbCol(0xf7f4ee), vertexColors: true, roughness: 0.82 })));
  const cap = calBatch();
  calCap(cap, ring, holes, yEave, white, true, 4);
  const tile = new THREE.MeshStandardMaterial({ map: calTileTex(), vertexColors: true, roughness: 0.72, flatShading: true, side: THREE.DoubleSide });
  G.add(calMesh(cap, tile));
  const hip = calBatch();
  const ang = Math.atan2(face.dz, face.dx) * 180 / Math.PI;
  const hipAt = (a0, a1, o0, o1, pitch) => {
    const ac = (a0 + a1) / 2, oc = (o0 + o1) / 2;
    const cx = face.mx + face.dx * ac + face.nx * oc;
    const cz = face.mz + face.dz * ac + face.nz * oc;
    calHipRoof(hip, [cx, cz, Math.abs(a1 - a0), Math.abs(o1 - o0), ang], yEave, pitch, 0xffffff);
  };
  hipAt(-face.L / 2, face.L / 2, -16.4, 0, 0.82);
  hipAt(-30, 12, -102, -30, 0.12);
  hipAt(-56, -30, -114, -58, 0.2);
  G.add(calMesh(hip, tile));
  const F = new THREE.Group();
  F.position.set(face.mx, grade, face.mz);
  F.rotation.y = Math.atan2(face.nx, face.nz);
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xe6e1d6), roughness: 0.84 });
  const doorM = new THREE.MeshStandardMaterial({ color: srgbCol(0x2c3840), roughness: 0.42 });
  const clay = new THREE.MeshStandardMaterial({ color: srgbCol(0xc24e38), roughness: 0.68 });
  for (let s = 0; s < 6; s++) {
    const depth = 4.6 - s * 0.55;
    const h = 0.16 * (s + 1);
    calBox(14 - s * 0.35, h, depth, stone, 0, h / 2, 0.15 + depth / 2, F, false);
  }
  calBox(3.6, 3.05, 0.16, doorM, 0, 0.96 + 1.52, 0.14, F, false);
  calBox(4.3, 0.16, 0.22, stone, 0, 0.96 + 3.12, 0.16, F, false);
  calBox(face.L + 1.2, 1.05, 1.5, clay, 0, (yEave - grade) - 0.15, 0.55, F, true);
  G.add(F);
  const drape = (a0, a1, o0, o1, mat, na, no, uv, lift) => {
    const pos = [], nrm = [], uvs = [], idx = [];
    for (let j = 0; j <= no; j++) {
      for (let i = 0; i <= na; i++) {
        const a = a0 + (a1 - a0) * i / na, o = o0 + (o1 - o0) * j / no;
        const x = face.mx + face.dx * a + face.nx * o, z = face.mz + face.dz * a + face.nz * o;
        pos.push(x, calTerrainY(x, z) + lift, z);
        nrm.push(0, 1, 0);
        uvs.push((a - a0) / uv, (o - o0) / uv);
      }
    }
    for (let j = 0; j < no; j++) for (let i = 0; i < na; i++) {
      const k = j * (na + 1) + i;
      idx.push(k, k + na + 1, k + 1, k + na + 1, k + na + 2, k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    G.add(mesh);
  };
  const pav = calPaverTex(); pav.encoding = THREE.sRGBEncoding;
  const brick = new THREE.MeshStandardMaterial({ map: pav, roughness: 0.92 });
  const asphalt = new THREE.MeshStandardMaterial({ color: srgbCol(0x6a6964), roughness: 0.96 });
  drape(-30, 30, 5.3, 16.5, brick, 14, 6, 3.2, 0.22);
  drape(-48, 48, 15.5, 54, asphalt, 16, 8, 8, 0.12);
  const pole = new THREE.MeshStandardMaterial({ color: srgbCol(0x141414), metalness: 0.5, roughness: 0.32 });
  const globe = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffe2a0, emissiveIntensity: 0.45, roughness: 0.28 });
  CAL_STATE.glowMats.push(globe);
  const bannerMat = new THREE.MeshStandardMaterial({ map: calBannerTex(), roughness: 0.55, side: THREE.DoubleSide });
  for (const a of [-24, -14, -6, 6, 14, 24]) {
    const o = 11;
    const x = face.mx + face.dx * a + face.nx * o, z = face.mz + face.dz * a + face.nz * o;
    const y = calTerrainY(x, z);
    calBox(0.13, 4.65, 0.13, pole, x, y + 2.32, z, G, true);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), globe);
    gl.position.set(x, y + 4.82, z); gl.castShadow = false; G.add(gl);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 2.55), bannerMat);
    ban.position.set(x + face.nx * 0.2, y + 3.05, z + face.nz * 0.2);
    ban.rotation.y = Math.atan2(face.nx, face.nz);
    ban.castShadow = false;
    G.add(ban);
  }
  const baked = calBake(G);
  baked.name = 'dwinelle';
  grpOut.add(baked);
}
// Sproul Hall from the plaza: stone wings, punched windows, four-column portico, pediment, red tile roof.
function calSproulHall(grpOut) {
  const cx = -82, cz = 236;
  const G = new THREE.Group();
  G.position.set(cx, calTerrainY(cx, cz), cz);
  G.rotation.y = -Math.PI / 2;                         // local +z faces west, onto Sproul Plaza
  const W = 62, D = 22, hw = W / 2, hd = D / 2;
  const rect = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  const nF = 3, floorH = 3.85, baseH = 1.4;
  const y0 = baseH, y1 = y0 + nF * floorH;
  const stoneC = srgbCol(0xe7e3d9), white = srgbCol(0xffffff);
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xe8e4da), roughness: 0.74 });
  const portico = new THREE.MeshStandardMaterial({ color: srgbCol(0xf7f4ee), roughness: 0.58, side: THREE.DoubleSide });
  const base = calBatch();
  calWalls(base, rect, 0, y0, stoneC, false, 6, y0, 0);
  G.add(calMesh(base, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })));
  const face = calBatch();
  calWalls(face, rect, y0, y1, white, false, 3.55, floorH, y0);
  G.add(calMesh(face, calWinMat(calSproulWinTex(), { roughness: 0.8 })));
  const corn = calBatch();
  calWalls(corn, rect, y1, y1 + 0.72, stoneC, false, 8, 0.72, y1);
  G.add(calMesh(corn, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })));
  calBox(W + 1.4, 0.38, 1.2, stone, 0, y1 + 0.62, hd + 0.28, G, false);
  const pitch = 0.5;
  const hip = calBatch();
  calHipRoof(hip, [0, 0, W, D, 0], y1 + 0.72, pitch, 0xffffff);
  G.add(calMesh(hip, new THREE.MeshStandardMaterial({ map: calTileTex(), vertexColors: true, roughness: 0.74, flatShading: true, side: THREE.DoubleSide })));
  const rh = Math.min(W / 2 + 0.6, D / 2 + 0.6) * pitch, ridge = y1 + 0.72 + rh;
  const ant = new THREE.MeshStandardMaterial({ color: srgbCol(0xb4bac0), metalness: 0.55, roughness: 0.38 });
  const ax = 6.2;
  calCyl([ax, ridge - 0.15, 0.2], [ax, ridge + 6.8, 0.2], 0.065, ant, G, 6);
  calCyl([ax, ridge + 6.6, 0.2], [ax, ridge + 8.1, 0.2], 0.03, ant, G, 4);
  for (const h of [2.2, 3.8, 5.4]) {
    calCyl([ax - 1.25, ridge + h, 0.2], [ax + 1.25, ridge + h, 0.2], 0.032, ant, G, 4);
    calCyl([ax, ridge + h, -0.55], [ax, ridge + h, 0.95], 0.026, ant, G, 4);
  }
  // wide shallow flight across the central front, deepest step lowest
  const nStep = 6, stepW = 40, rise = 0.18, tread = 1.05, run = 6.4 + nStep * tread;
  for (let s = 0; s < nStep; s++) {
    const depth = run - s * tread, yTop = rise * (s + 1);
    calBox(stepW, yTop, depth, stone, 0, yTop / 2, hd + depth / 2 - 0.02, G, false);
  }
  const foot = rise * nStep;
  const door = new THREE.MeshStandardMaterial({ color: srgbCol(0x243038), roughness: 0.35, metalness: 0.08 });
  calBox(4.2, 3.5, 0.18, door, 0, foot + 1.9, hd + 0.16, G, false);
  const xs = [-6.3, -2.1, 2.1, 6.3], r = 0.74, shaft = 9.05, zc = hd + 4.6;
  for (const x of xs) {
    calBox(r * 2.35, 0.4, r * 2.35, portico, x, foot + 0.2, zc, G);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, shaft, 18), portico);
    col.position.set(x, foot + 0.4 + shaft / 2, zc); col.castShadow = true; G.add(col);
    calBox(r * 2.55, 0.5, r * 2.55, portico, x, foot + 0.4 + shaft + 0.26, zc, G);
  }
  const beamY = foot + 0.4 + shaft + 0.78;
  calBox(16.6, 1.4, 3.1, portico, 0, beamY, zc - 0.1, G);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 0.72), new THREE.MeshBasicMaterial({ map: calSproulNameTex() }));
  name.position.set(0, beamY + 0.02, zc + 1.5); G.add(name);
  const ped = calBatch(), wc = new THREE.Color(1, 1, 1);
  const py = beamY + 0.7, pz = zc + 1.35, pw = 9.1, riseP = 3.05;
  calTri(ped, [-pw, py, pz], [pw, py, pz], [0, py + riseP, pz], wc, false);
  calTri(ped, [pw, py, pz - 1.55], [-pw, py, pz - 1.55], [0, py + riseP, pz - 0.5], wc, false);
  calTri(ped, [-pw, py, pz], [0, py + riseP, pz], [0, py + riseP, pz - 0.5], wc, false);
  calTri(ped, [-pw, py, pz], [0, py + riseP, pz - 0.5], [-pw, py, pz - 1.55], wc, false);
  calTri(ped, [pw, py, pz], [pw, py, pz - 1.55], [0, py + riseP, pz - 0.5], wc, false);
  calTri(ped, [pw, py, pz], [0, py + riseP, pz - 0.5], [0, py + riseP, pz], wc, false);
  G.add(calMesh(ped, portico));
  const shrub = new THREE.MeshStandardMaterial({ color: srgbCol(0x3d6830), roughness: 0.92, flatShading: true });
  const grass = new THREE.MeshStandardMaterial({ color: srgbCol(0x5d8a3e), roughness: 1 });
  const spike = new THREE.MeshStandardMaterial({ color: srgbCol(0x6e8f46), roughness: 0.82 });
  for (const side of [-1, 1]) {
    const x = side * 22.5;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 3.6), grass);
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.1, hd + 1.5); G.add(pad);
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 0), shrub);
      sh.scale.set(1.35, 0.5, 1.05);
      sh.position.set(x - 2.6 + i * 1.8, 0.42, hd + 1.15 + (i % 2) * 0.7);
      sh.castShadow = true; G.add(sh);
    }
  }
  for (let i = 0; i < 3; i++) {
    const yuc = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.45, 5), spike);
    yuc.position.set(18.2 + i * 1.15, 0.72, hd + 2.4); G.add(yuc);
  }
  grpOut.add(calBake(G));
  calSproulBrick(grpOut);
}
// Sproul from above: brick plaza, gray from the gate to Wheeler's door, lawn toward the hall.
function calPlazaSheet(x0, z0, x1, z1, mat, lift) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.round((x1 - x0) / 4)), Math.max(1, Math.round((z1 - z0) / 4))).rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) P.setY(i, calTerrainY(P.getX(i), P.getZ(i)) + lift);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}
function calSproulBrick(grpOut) {
  const hv = calCanvas(128, 128), hg = hv.getContext('2d');
  hg.fillStyle = '#6a3830'; hg.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 16; row++) {
    const y = row * 8, shift = (row % 2) * 8;
    for (let col = -1; col < 9; col++) {
      hg.fillStyle = (row + col) % 2 ? '#8a4a3c' : '#734038';
      hg.fillRect(col * 16 + shift + 1, y + 1, 14, 6);
    }
  }
  const brickMap = calTex(hv); brickMap.repeat.set(24, 18);
  const brick = new THREE.MeshStandardMaterial({ map: brickMap, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const gray = new THREE.MeshStandardMaterial({ color: srgbCol(0xb4b0a6), roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  grpOut.add(calPlazaSheet(-155, 88, -74, 296, gray, 0.13));
  grpOut.add(calPlazaSheet(-155, 292, -74, 334, brick, 0.17));
  const S = 512, cv = calCanvas(S, S), g = cv.getContext('2d'), c = S / 2;
  const cols = ['#e7b5a4', '#d98978', '#f0c2b0', '#c96d5c', '#f3d0c2'];
  g.fillStyle = '#e8c3b4'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = cols[i % cols.length];
    g.beginPath(); g.moveTo(c, c);
    g.arc(c, c, c - 2, (i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2);
    g.closePath(); g.fill();
  }
  g.strokeStyle = '#f7e6dc'; g.lineWidth = 10;
  g.beginPath(); g.arc(c, c, 70, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(c, c, 150, 0, Math.PI * 2); g.stroke();
  const pink = new THREE.MeshStandardMaterial({ map: calTex(cv, false), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(18, 40), pink);
  disc.rotation.x = -Math.PI / 2;
  const fx = -132, fz = 224;
  disc.position.set(fx, calTerrainY(fx, fz) + 0.15, fz);
  disc.receiveShadow = true; grpOut.add(disc);
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xd8d2c6), roughness: 0.7 });
  const water = new THREE.MeshStandardMaterial({ color: srgbCol(0x6f93a2), roughness: 0.2, metalness: 0.15 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.38, 8, 36), stone);
  rim.rotation.x = Math.PI / 2; rim.position.set(fx, calTerrainY(fx, fz) + 0.45, fz); grpOut.add(rim);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.9, 32), water);
  pool.rotation.x = -Math.PI / 2; pool.position.set(fx, calTerrainY(fx, fz) + 0.28, fz); grpOut.add(pool);
}
// ── classical colonnade along one facade (Doe Library) ──
function calColonnade(col, opts, grp) {
  const [a, b, n] = col, { h = 13, off = 3, r = 0.72, every = 3.8, base = 1.4 } = opts;
  const granite = new THREE.MeshStandardMaterial({ color: srgbCol(0xf4f0e6), roughness: 0.6 });
  const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L;
  const mx = (a[0] + b[0]) / 2 + n[0] * off, mz = (a[1] + b[1]) / 2 + n[1] * off;
  const G = new THREE.Group(); G.position.set(mx, calTerrainY(mx, mz), mz);
  G.rotation.y = Math.atan2(n[0], n[1]);             // local z = outward, local x along the facade
  // steps + stylobate
  for (let s = 0; s < 4; s++) calBox(L + 2 - s * 0.2, base / 4, off * 2 + 3.2 - s * 0.6, granite, 0, base / 8 + s * base / 4, -0.2 + s * 0.3, G);
  const nCol = Math.max(2, Math.round(L / every));
  for (let i = 0; i < nCol; i++) {
    const x = -L / 2 + 1.2 + (L - 2.4) * i / (nCol - 1);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 16), granite); shaft.position.set(x, base + h / 2, 0); shaft.castShadow = true; G.add(shaft);
    calBox(r * 2.6, 0.45, r * 2.6, granite, x, base + 0.22, 0, G);
    calBox(r * 2.7, 0.6, r * 2.7, granite, x, base + h + 0.3, 0, G);
  }
  calBox(L + 1.2, 2.2, off * 2 + 1.4, granite, 0, base + h + 1.7, -off * 0.5, G);   // entablature back to the wall
  calBox(L + 1.8, 0.5, off * 2 + 2.0, granite, 0, base + h + 3.0, -off * 0.5, G);
  grp.add(calBake(G));
}

// ── Undergraduate Academic Building: cream box cantilevered on steel V-struts ──
function calUAB(m, grpOut) {
  const grp = new THREE.Group();
  const ring = calPairs(m.o), inner = calPairs(m.inset[0]);
  grp.position.y = calFootY(ring);
  const LIFT = 8.2, TOP = 23.5;
  // skin: cream panels with continuous ribbon windows (2 floors per tile)
  const cv = calCanvas(256, 512), g = cv.getContext('2d'), lc = calCanvas(256, 512), l = lc.getContext('2d');
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 256, 512); l.fillStyle = '#000'; l.fillRect(0, 0, 256, 512);
  const R = envRng(5);
  for (let f = 0; f < 2; f++) {
    const y0 = 512 - (f + 1) * 256 + 256 * 0.24, y1 = 512 - f * 256 - 256 * 0.30;
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#6f8394'); gr.addColorStop(1, '#25303c');
    g.fillStyle = gr; g.fillRect(0, y0, 256, y1 - y0);
    g.fillStyle = '#d9d6cf'; for (let x = 0; x < 256; x += 64) g.fillRect(x, y0, 3, y1 - y0);
    for (let x = 0; x < 256; x += 64) if (R() < 0.6) { l.fillStyle = '#ffd9a0'; l.fillRect(x + 3, y0, 61, y1 - y0); }
  }
  const skin = calWinMat({ map: calTex(cv), lit: calTex(lc) }, { roughness: 0.6 });
  const base = calWinMat(calWindowTex({ bays: 4, floors: 2, glass: ['#7d93a3', '#2a3540'], win: [0.03, 0.04, 0.97, 0.96], mull: 1, lit: 0.7, seed: 12 }), { roughness: 0.3 });
  // wood-slat soffit
  const wc = calCanvas(128, 128), w = wc.getContext('2d');
  w.fillStyle = '#b07a46'; w.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) { w.fillStyle = y % 16 ? '#9a6638' : '#c28a52'; w.fillRect(0, y, 128, 5); }
  const wood = new THREE.MeshStandardMaterial({ map: calTex(wc), roughness: 0.7, vertexColors: true, side: THREE.DoubleSide });
  const white = srgbCol(0xffffff);
  const B1 = calBatch(); calWalls(B1, ring, LIFT, TOP, white, false, 4, 8.4, LIFT); grp.add(calMesh(B1, skin));
  const B2 = calBatch(); calWalls(B2, inner, 0, LIFT, white, false, 7.2, 8.4); grp.add(calMesh(B2, base));
  const B3 = calBatch(); calCap(B3, ring, [], LIFT - 0.02, white, false, 3); grp.add(calMesh(B3, wood));
  const B4 = calBatch(); calWalls(B4, ring, TOP, TOP + 1.1, srgbCol(0xe6e0d3)); calCap(B4, ring, [], TOP + 1.1, srgbCol(0x9c9b96));
  grp.add(calMesh(B4, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  // giant diagonal V-struts under the cantilever
  const steel = new THREE.MeshStandardMaterial({ color: srgbCol(0xeceae6), metalness: 0.3, roughness: 0.4 });
  const A = calArea(ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    if (L < 10) continue;
    const ux = ex / L, uz = ez / L; let nx = uz, nz = -ux; if (A < 0) { nx = -nx; nz = -nz; }
    const at = (s, inw, y) => [a[0] + ux * s - nx * inw, y, a[1] + uz * s - nz * inw];
    const n = Math.floor(L / 9);
    for (let k = 0; k < n; k++) {
      const s = (L / n) * (k + 0.5);
      const foot = at(s, 2.2, 0);
      calCyl(foot, at(Math.max(0.8, s - 4.2), 0.7, LIFT), 0.32, steel, grp);
      calCyl(foot, at(Math.min(L - 0.8, s + 4.2), 0.7, LIFT), 0.32, steel, grp);
    }
  }
  // courtyard side: white vertical fins + wood columns
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nz = -(b[0] - a[0]) / L; if (A < 0) nz = -nz;
    if (nz > 0.6 && (!best || L > best.L)) best = { a, b, L };
  }
  if (best) {
    const { a, b, L } = best, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let nx = uz, nz = -ux; if (A < 0) { nx = -nx; nz = -nz; }
    const fin = new THREE.MeshStandardMaterial({ color: srgbCol(0xf6f5f1), roughness: 0.5 });
    const woodCol = new THREE.MeshStandardMaterial({ color: srgbCol(0xa8713f), roughness: 0.7 });
    for (let s = 1; s < L - 0.5; s += 1.3) {
      const f = calBox(0.22, TOP - LIFT, 1.0, fin, a[0] + ux * s + nx * 0.5, (LIFT + TOP) / 2, a[1] + uz * s + nz * 0.5, grp, false);
      f.rotation.y = Math.atan2(ux, uz);
    }
    for (let s = 3; s < L - 2; s += 5) calCyl([a[0] + ux * s - nx * 1.2, 0, a[1] + uz * s - nz * 1.2], [a[0] + ux * s - nx * 1.2, LIFT, a[1] + uz * s - nz * 1.2], 0.45, woodCol, grp, 10);
    const planter = new THREE.MeshStandardMaterial({ color: srgbCol(0xd8d2c4), roughness: 0.8 });
    const shrub = new THREE.MeshStandardMaterial({ color: srgbCol(0x4f7a35), roughness: 0.9, flatShading: true });
    for (let s = 6; s < L - 4; s += 9) {
      const px = a[0] + ux * s + nx * 9, pz = a[1] + uz * s + nz * 9;
      const pc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.8, 24), planter); pc.position.set(px, 0.4, pz); grp.add(pc);
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), shrub); sh.scale.y = 0.6; sh.position.set(px, 1.2, pz); sh.castShadow = true; grp.add(sh);
    }
  }
  grpOut.add(calBake(grp));
}

// ── The Gateway: stepped glass terraces with green roofs ──
function calGateway(m, grpOut) {
  const grp = new THREE.Group();
  const rings = [calPairs(m.o), ...m.tiers.map(t => calPairs(t[0]))];
  grp.position.y = calFootY(rings[0]);
  const H = [0, 14, 24, 32];
  const glass = calWinMat(calWindowTex({ bays: 4, floors: 2, px: 128, glass: ['#a6c3c9', '#3f5f68'], win: [0.02, 0.12, 0.98, 0.98], band: '#f4f4f0', mull: 2, lit: 0.6, seed: 21 }), { roughness: 0.25, metalness: 0.1 });
  const white = srgbCol(0xffffff), green = srgbCol(0x5e8d3b), rail = srgbCol(0xf1f1ec);
  const Bg = calBatch(), Br = calBatch(), Bc = calBatch();
  for (let t = 0; t < 3; t++) {
    calWalls(Bg, rings[t], H[t], H[t + 1], white, false, 6, 8.4);
    calWalls(Bc, rings[t], H[t + 1], H[t + 1] + 1.1, rail);          // white edge / balustrade
    calCap(Br, rings[t], [], H[t + 1] + 0.25, green);                  // green roof
  }
  grp.add(calMesh(Bg, glass));
  grp.add(calMesh(Br, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  grp.add(calMesh(Bc, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })));
  // planting on each terrace
  const R = envRng(77), spots = [], ys = [];
  for (let t = 0; t < 3; t++) {
    const r = rings[t], next = rings[t + 1];
    const xs = r.map(p => p[0]), zs = r.map(p => p[1]);
    for (let k = 0; k < 220; k++) {
      const x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs));
      if (!calPip(r, x, z) || (next && calPip(next, x, z))) continue;
      spots.push(new THREE.Vector3(x, 0, z)); ys.push(H[t + 1] + 0.6);
    }
  }
  grp.add(instanced(new THREE.IcosahedronGeometry(1, 0), std(0x47712f), spots, (p, i) => ({ s: [0.7 + R(), 0.6 + R() * 0.6, 0.7 + R()], y: ys[i], color: R() < 0.3 ? 0x6c8f3a : 0x3f6a2c })));
  grpOut.add(grp);
}
function calWayYaw(x, z) {
  let best = Infinity, yaw = Math.PI;
  for (const L of CAL_DATA.lines || []) {
    for (let i = 2; i + 3 < L.length; i += 2) {
      const ax = L[i], az = L[i + 1], bx = L[i + 2], bz = L[i + 3];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const px = ax + dx * t, pz = az + dz * t, d = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d < best) { best = d; yaw = Math.atan2(dx, dz); }
    }
  }
  if (Math.cos(yaw) > 0) yaw += Math.PI;
  return yaw;
}
// Wheeler Hall: stone colonnade and arched ground floor. The spire in the photo is the Campanile behind it.
function calWheelerArchGeo(w, h) {
  const s = new THREE.Shape(), r = w / 2, spring = Math.max(r + 0.05, h - r);
  s.moveTo(-r, 0);
  s.lineTo(-r, spring);
  s.absarc(0, spring, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
  g.translate(0, 0, -0.11);
  return g;
}
function calWheeler(D, grpOut) {
  const b = D.b.find(x => x.n && /wheeler/i.test(x.n));
  if (!b) return;
  const ring = calPairs(b.o);
  const floor = calFootY(ring);
  const H = 16.4;
  const G = new THREE.Group();
  const beige = srgbCol(0xd8d0bb);
  const walls = calBatch(), skirt = calBatch(), corn = calBatch();
  calWalls(walls, ring, floor, floor + H, beige, false, 12, H, floor);
  calWalls(skirt, ring, (x, z) => Math.min(floor - 0.02, calTerrainY(x, z) - 0.15), floor, beige, false, 8, 4, floor);
  calWalls(corn, ring, floor + H, floor + H + 1.05, beige, false, 6, 1.05, floor + H);
  calCap(corn, ring, [], floor + H + 1.05, beige);
  const stone = new THREE.MeshStandardMaterial({ color: srgbCol(0xd8d0bb), roughness: 0.78 });
  const stoneLite = new THREE.MeshStandardMaterial({ color: srgbCol(0xe2d9c4), roughness: 0.62 });
  const dark = new THREE.MeshStandardMaterial({ color: srgbCol(0x243038), roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: srgbCol(0xc17a3a), roughness: 0.62 });
  G.add(calMesh(walls, stone));
  G.add(calMesh(skirt, stone));
  G.add(calMesh(corn, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })));
  const archGeo = calWheelerArchGeo(1.7, 4.15);
  const face = (mx, mz, ox, oz, len, bayW) => {
    const ax = oz, az = -ox;
    const yaw = Math.atan2(ox, oz);
    const along = Math.atan2(ax, az);
    const bays = Math.max(5, Math.round(len / bayW));
    const span = len - 1.4;
    const put = (w, h, t, mat, alongOff, y, out) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, h, w), mat);
      m.rotation.y = along;
      m.position.set(mx + ax * alongOff + ox * out, y, mz + az * alongOff + oz * out);
      m.castShadow = true;
      G.add(m);
      return m;
    };
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) / bays - 0.5;
      const alongOff = t * span;
      const x = mx + ax * alongOff + ox * 0.55;
      const z = mz + az * alongOff + oz * 0.55;
      const arch = new THREE.Mesh(archGeo, dark);
      arch.position.set(x, floor + 0.15, z);
      arch.rotation.y = yaw;
      G.add(arch);
      put(1.15, 2.55, 0.12, wood, alongOff, floor + 1.45, 0.78);
      put(0.08, 2.55, 0.16, stoneLite, alongOff, floor + 1.45, 0.86);
      put(1.35, 1.35, 0.1, dark, alongOff, floor + 7.55, 0.42);
      put(1.35, 1.45, 0.1, dark, alongOff, floor + 11.15, 0.42);
    }
    const colH = 11.2;
    for (let i = 0; i <= bays; i++) {
      const alongOff = (i / bays - 0.5) * span;
      const x = mx + ax * alongOff + ox * 1.15;
      const z = mz + az * alongOff + oz * 1.15;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, colH, 14), stoneLite);
      shaft.position.set(x, floor + 1.05 + colH / 2, z);
      shaft.castShadow = true;
      G.add(shaft);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.95), stoneLite);
      base.position.set(x, floor + 0.85, z);
      base.rotation.y = yaw;
      G.add(base);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 1.05), stoneLite);
      cap.position.set(x, floor + 1.05 + colH + 0.2, z);
      cap.rotation.y = yaw;
      G.add(cap);
    }
    put(span + 1.6, 1.15, 1.35, stoneLite, 0, floor + 13.15, 1.2);
    put(span + 2.4, 0.62, 1.7, stone, 0, floor + H + 0.28, 1.45);
  };
  face(-97.2, 75.5, 0.28, 0.96, 32, 4.5);
  face(-121.3, 23.6, -0.28, -0.96, 46, 4.3);
  const ox = 0.28, oz = 0.96, ax = 0.96, az = -0.28;
  const yaw = Math.atan2(ax, az);
  for (let s = 0; s < 8; s++) {
    const dist = 1.5 + s * 0.62;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 28 - s * 0.7), stone);
    step.position.set(-97.2 + ox * dist, floor + 0.12 * (s + 1), 75.5 + oz * dist);
    step.rotation.y = yaw;
    G.add(step);
  }
  grpOut.add(calBake(G));
}
// Social Sciences Building. White banded slab on columns, red top floor between white piers, blue roof edge.
function calSocialSciences(D, grpOut) {
  const b = D.b.find(x => x.n === 'Social Sciences Building');
  if (!b) return;
  const ring = calPairs(b.o);
  const floor = calFootY(ring);
  const n2 = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  let [AX, AZ] = n2(0.99, -0.15), [OX, OZ] = n2(0.15, 0.99);
  let minA = 1e9, maxA = -1e9, minO = 1e9, maxO = -1e9;
  for (const p of ring) {
    const a = p[0] * AX + p[1] * AZ, o = p[0] * OX + p[1] * OZ;
    if (a < minA) minA = a; if (a > maxA) maxA = a;
    if (o < minO) minO = o; if (o > maxO) maxO = o;
  }
  const len = Math.min(82, maxA - minA - 6);
  const dep = 24;
  const ca = (minA + maxA) / 2, co = (minO + maxO) / 2;
  const cx = ca * AX + co * OX, cz = ca * AZ + co * OZ;
  const groundH = 4.2, officeN = 4, officeH = 3.15, topH = 3.55;
  const H = groundH + officeN * officeH + topH;
  const topY = floor + H;
  const G = new THREE.Group();
  const wallM = new THREE.MeshStandardMaterial({ color: srgbCol(0xe6e1d4), roughness: 0.7 });
  const bandM = new THREE.MeshStandardMaterial({ color: srgbCol(0xfbf8f2), roughness: 0.5 });
  const winM = new THREE.MeshStandardMaterial({ color: srgbCol(0x1a2b35), roughness: 0.25, metalness: 0.06 });
  const redM = new THREE.MeshStandardMaterial({ color: srgbCol(0xa75d64), roughness: 0.72 });
  const whiteM = new THREE.MeshStandardMaterial({ color: srgbCol(0xf7f4ee), roughness: 0.45 });
  const blueM = new THREE.MeshStandardMaterial({ color: srgbCol(0x1472e6), roughness: 0.38 });
  const recessM = new THREE.MeshStandardMaterial({ color: srgbCol(0x242b31), roughness: 0.82 });
  const roofM = new THREE.MeshStandardMaterial({ color: srgbCol(0xddd6c8), roughness: 0.68 });
  const yawAlong = Math.atan2(AX, AZ);
  const half = dep / 2;
  const upperH = H - groundH;
  const body = new THREE.Mesh(new THREE.BoxGeometry(dep, upperH, len), wallM);
  body.position.set(cx, floor + groundH + upperH / 2, cz);
  body.rotation.y = yawAlong;
  body.castShadow = true;
  G.add(body);
  const core = new THREE.Mesh(new THREE.BoxGeometry(dep - 3.4, groundH - 0.12, len - 1.4), recessM);
  core.position.set(cx, floor + (groundH - 0.12) / 2, cz);
  core.rotation.y = yawAlong;
  G.add(core);
  const bays = Math.max(10, Math.round((len - 2) / 6.4));
  const span = len - 2.2;
  const porchW = 16, porchD = 3.8;
  const face = (sign) => {
    const nx = OX * sign, nz = OZ * sign, yaw = Math.atan2(nx, nz);
    const fx = cx + nx * half, fz = cz + nz * half;
    const put = (w, h, t, mat, along, y, out) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
      m.rotation.y = yaw;
      m.position.set(fx + AX * along + nx * out, y, fz + AZ * along + nz * out);
      m.castShadow = true;
      G.add(m);
    };
    put(len + 0.3, 0.5, 0.55, bandM, 0, floor + groundH + 0.08, 0.22);
    for (let i = 0; i < officeN; i++) {
      const yb = floor + groundH + i * officeH;
      put(len - 0.5, 1.7, 0.1, winM, 0, yb + 1.12, 0.08);
      put(len + 0.2, 1.22, 0.36, bandM, 0, yb + 2.5, 0.2);
    }
    const yTop = floor + groundH + officeN * officeH;
    put(len - 0.6, topH - 0.15, 0.45, redM, 0, yTop + topH / 2, 0.18);
    for (let i = 0; i <= bays; i++) {
      const along = (i / bays - 0.5) * span;
      if (!(sign < 0 && Math.abs(along) < porchW / 2 + 0.6)) put(1.05, groundH, 1.05, whiteM, along, floor + groundH / 2, -0.7);
      put(0.38, officeN * officeH, 0.48, whiteM, along, floor + groundH + officeN * officeH / 2, 0.32);
      put(0.72, topH + 0.15, 0.72, whiteM, along, yTop + topH / 2, 0.85);
    }
  };
  face(1);
  face(-1);
  // North entrance from the photo: glass porch under a blue overhang, thick concrete columns, a door in the middle.
  {
    const sign = -1;
    const nx = OX * sign, nz = OZ * sign, yaw = Math.atan2(nx, nz);
    const fx = cx + nx * half, fz = cz + nz * half;
    const putE = (w, h, t, mat, along, y, out) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
      m.rotation.y = yaw;
      m.position.set(fx + AX * along + nx * out, y, fz + AZ * along + nz * out);
      m.castShadow = true;
      G.add(m);
    };
    const glassM = new THREE.MeshStandardMaterial({ color: srgbCol(0x9ec0cf), roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.5 });
    const doorM = new THREE.MeshStandardMaterial({ color: srgbCol(0xd5e6ee), roughness: 0.08, metalness: 0.22, transparent: true, opacity: 0.72 });
    putE(len + 0.8, 0.78, 1.8, blueM, 0, floor + groundH - 0.02, 0.9);
    putE(porchW + 1.6, 0.62, porchD + 1.1, blueM, 0, floor + groundH + 0.2, (porchD + 1.1) / 2);
    putE(porchW + 0.6, 0.14, porchD + 0.4, bandM, 0, floor + 0.1, (porchD + 0.4) / 2);
    putE(porchW - 1.8, groundH - 1.05, 0.1, glassM, 0, floor + (groundH - 0.7) / 2, porchD - 0.85);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, groundH - 1.05, porchD - 0.5), glassM);
      side.rotation.y = yaw;
      side.position.set(fx + AX * s * (porchW / 2 - 0.15) + nx * (porchD / 2 - 0.15), floor + (groundH - 0.7) / 2, fz + AZ * s * (porchW / 2 - 0.15) + nz * (porchD / 2 - 0.15));
      G.add(side);
    }
    for (const along of [-porchW / 2 + 0.55, -1.55, 1.55, porchW / 2 - 0.55]) {
      putE(1.05, groundH - 0.15, 1.05, whiteM, along, floor + (groundH - 0.15) / 2, porchD - 0.5);
    }
    putE(0.14, 2.7, 0.2, whiteM, -0.95, floor + 1.4, porchD - 0.55);
    putE(0.14, 2.7, 0.2, whiteM, 0.95, floor + 1.4, porchD - 0.55);
    putE(2.1, 0.16, 0.2, whiteM, 0, floor + 2.7, porchD - 0.55);
    putE(1.65, 2.45, 0.1, doorM, 0, floor + 1.28, porchD - 0.42);
  }
  const over = 2.8;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(dep + over * 2, 0.46, len + 1.8), roofM);
  roof.position.set(cx, topY + 0.24, cz);
  roof.rotation.y = yawAlong;
  roof.castShadow = true;
  G.add(roof);
  const lip = (sign, alongAxis) => {
    const nx = alongAxis ? AX * sign : OX * sign;
    const nz = alongAxis ? AZ * sign : OZ * sign;
    const reach = (alongAxis ? len / 2 + 0.9 : half + over) + 0.08;
    const width = alongAxis ? dep + over * 2 + 0.4 : len + 2.1;
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, 0.5), blueM);
    m.rotation.y = Math.atan2(nx, nz);
    m.position.set(cx + nx * reach, topY - 0.28, cz + nz * reach);
    m.castShadow = true;
    G.add(m);
  };
  lip(1, false); lip(-1, false); lip(1, true); lip(-1, true);
  const endWin = (sign) => {
    const nx = AX * sign, nz = AZ * sign, yaw = Math.atan2(nx, nz);
    const fx = cx + nx * (len / 2), fz = cz + nz * (len / 2);
    const ux = AZ, uz = -AX;
    for (let i = 0; i < officeN; i++) {
      for (const k of [-1, 0, 1]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 0.1), winM);
        m.rotation.y = yaw;
        m.position.set(fx + ux * k * 6 + nx * 0.08, floor + groundH + i * officeH + 1.12, fz + uz * k * 6 + nz * 0.08);
        G.add(m);
      }
    }
    const yTop = floor + groundH + officeN * officeH;
    const red = new THREE.Mesh(new THREE.BoxGeometry(dep - 2.4, topH - 0.2, 0.35), redM);
    red.rotation.y = yaw;
    red.position.set(fx + nx * 0.16, yTop + topH / 2, fz + nz * 0.16);
    G.add(red);
  };
  endWin(1);
  endWin(-1);
  const corner = (sa, so) => [cx + AX * sa * len / 2 + OX * so * half, cz + AZ * sa * len / 2 + OZ * so * half];
  const skirt = calBatch();
  calWalls(skirt, [corner(1, 1), corner(-1, 1), corner(-1, -1), corner(1, -1)], (x, z) => Math.min(floor - 0.02, calTerrainY(x, z) - 0.2), floor, new THREE.Color(1, 1, 1), false, 12, 6, floor);
  G.add(calMesh(skirt, wallM));
  grpOut.add(calBake(G));
}
