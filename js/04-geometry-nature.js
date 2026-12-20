// ---------------------------------------------------------------- Geometrie-Sammler (wenige Draw-Calls)
// Die Welt wird in Kacheln (etwa 7x7 Blöcke) gesammelt: was hinter der Kamera oder im Nebel liegt, wird nicht gezeichnet
const TILE = 280;
function Merger(topOnly = false) { this.t = new Map(); this.top = topOnly; } // topOnly: nur die Oberseite (flache Markierungen, Wiesen)
Merger.prototype.buf = function (x, z) {
  const k = Math.floor(x / TILE) * 1000 + Math.floor(z / TILE); let b = this.t.get(k);
  if (!b) this.t.set(k, b = { p: [], n: [], u: [], c: [] }); return b;
};
const BOX_NI = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
// Gelände folgt den Hügeln nur an den Eckpunkten. Große Flächen (Wiesen, Äcker, Wald, Wall) wurden dazwischen
// gerade durchgezogen und lagen im Bergland bis zu 3 m über oder unter der echten Höhe: Autos versanken im Rasen.
// Darum werden Flächen im Hügelland so fein unterteilt, bis sie höchstens wenige Zentimeter abweichen.
const WQ_TOL = 0.06;
function wqWarp(x, z) { try { return warpAt(x, z); } catch (e) { return null; } } // vor dem Aufbau der Landschaft: keine Hügel
function warpedArea(x0, z0, x1, z1) { // liegt die Fläche (auch nur teilweise) im Hügelland?
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) { const w = wqWarp(x, z); if (!w) return false; if (w[0] || w[1] || w[2]) return true; }
  return false;
}
function warpQuad(b, C, N, UV, col) { // C: 4 Ecken als Ring [x,y,z], UV: 4 Paare
  const L = (s, t) => { const a = (1 - s) * (1 - t), bb = s * (1 - t), c = s * t, d = (1 - s) * t;
    return [C[0][0] * a + C[1][0] * bb + C[2][0] * c + C[3][0] * d, C[0][1] * a + C[1][1] * bb + C[2][1] * c + C[3][1] * d, C[0][2] * a + C[1][2] * bb + C[2][2] * c + C[3][2] * d,
      UV[0][0] * a + UV[1][0] * bb + UV[2][0] * c + UV[3][0] * d, UV[0][1] * a + UV[1][1] * bb + UV[2][1] * c + UV[3][1] * d]; };
  const W = p => { const w = warpAt(p[0], p[2]); return [p[0] + w[0], p[1] + w[1], p[2] + w[2]]; };
  const hs = Math.hypot(C[1][0] - C[0][0], C[1][2] - C[0][2]) + Math.hypot(C[2][0] - C[3][0], C[2][2] - C[3][2]), ht = Math.hypot(C[3][0] - C[0][0], C[3][2] - C[0][2]) + Math.hypot(C[2][0] - C[1][0], C[2][2] - C[1][2]);
  const emit = (s0, t0, s1, t1) => { const q = [L(s0, t0), L(s1, t0), L(s1, t1), L(s0, t1)];
    for (const k of [0, 1, 2, 0, 2, 3]) { const v = q[k]; b.p.push(v[0], v[1], v[2]); b.n.push(N[0], N[1], N[2]); b.u.push(v[3], v[4]); b.c.push(col.r, col.g, col.b); } };
  const rec = (s0, t0, s1, t1, d) => {
    const ss = hs * (s1 - s0) / 2 > 1.2, st = ht * (t1 - t0) / 2 > 1.2; // nur waagerecht unterteilen (senkrecht ändert sich nichts)
    if (d < 9 && (ss || st)) {
      const w = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => W(L(s, t))); let err = 0;
      for (const [u, v] of [[0.5, 0.5], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5], [0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]]) {
        const e = W(L(s0 + (s1 - s0) * u, t0 + (t1 - t0) * v)), a = (1 - u) * (1 - v), bb = u * (1 - v), c = u * v, dd = (1 - u) * v;
        err = Math.max(err, Math.hypot(w[0][0] * a + w[1][0] * bb + w[2][0] * c + w[3][0] * dd - e[0], w[0][1] * a + w[1][1] * bb + w[2][1] * c + w[3][1] * dd - e[1], w[0][2] * a + w[1][2] * bb + w[2][2] * c + w[3][2] * dd - e[2]));
        if (err > WQ_TOL) break; }
      if (err > WQ_TOL) { const sm = ss ? (s0 + s1) / 2 : s1, tm = st ? (t0 + t1) / 2 : t1;
        rec(s0, t0, sm, tm, d + 1); if (ss) rec(sm, t0, s1, tm, d + 1); if (st) rec(s0, tm, sm, t1, d + 1); if (ss && st) rec(sm, tm, s1, t1, d + 1); return; }
    }
    emit(s0, t0, s1, t1);
  };
  rec(0, 0, 1, 1, 0);
}
const BOXLOG = /[?&]audit/.test(location.search) ? [] : null; // nur zum Prüfen: alle Kästen merken
Merger.prototype.box = function (sx, sy, sz, x, y, z, col, uvFn) {
  if (BOXLOG) BOXLOG.push([sx, sy, sz, x, y, z, this]);
  const b = this.buf(x, z), P = BOX_NI.attributes.position.array, Nn = BOX_NI.attributes.normal.array, U = BOX_NI.attributes.uv.array;
  if ((sx > 2.5 || sz > 2.5) && warpedArea(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2)) { // im Hügelland: Seiten fein unterteilen
    for (let f = 0; f < 6; f++) { if (this.top && f !== 2) continue;
      const C = [], UV = []; for (const k of [0, 1, 4, 2]) { const i = f * 6 + k; C.push([P[i * 3] * sx + x, P[i * 3 + 1] * sy + y, P[i * 3 + 2] * sz + z]); UV.push(uvFn ? uvFn(f, U[i * 2], U[i * 2 + 1]) : [0.005, 0.005]); }
      warpQuad(b, C, [Nn[f * 18], Nn[f * 18 + 1], Nn[f * 18 + 2]], UV, col); }
    return;
  }
  for (let i = 0; i < P.length / 3; i++) {
    if (this.top && (i < 12 || i >= 18)) continue;
    b.p.push(P[i * 3] * sx + x, P[i * 3 + 1] * sy + y, P[i * 3 + 2] * sz + z); b.n.push(Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]);
    const face = Math.floor(i / 6); const uv = uvFn ? uvFn(face, U[i * 2], U[i * 2 + 1]) : [0.005, 0.005];
    b.u.push(uv[0], uv[1]); b.c.push(col.r, col.g, col.b);
  }
};
// Abgerundeter Quader (Grundriss mit runden Ecken, glatte Normalen in den Rundungen). r = Eckenradius, bis w/2 = Walze/Kapsel.
// uvFn('side', Länge am Umfang, Höhe 0..1) bzw. uvFn('top', x, z). Nur für flache Stadtgebiete (keine Hügelverbiegung).
Merger.prototype.prism = function (w, d, h, x, y, z, col, r, uvFn, seg = 3) {
  r = Math.max(0.05, Math.min(r, Math.min(w, d) / 2 - 0.001)); const hx = w / 2 - r, hz = d / 2 - r, P = [], Nn = [];
  const cs = [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]];
  for (let k = 0; k < 4; k++) for (let t = 0; t <= seg; t++) { const a = (k + t / seg) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); P.push([cs[k][0] + c * r, cs[k][1] + s * r]); Nn.push([c, s]); }
  const b = this.buf(x, z), y0 = y - h / 2, y1 = y + h / 2, m = P.length, uv = uvFn || (() => [0.005, 0.005]), out = (px, py, pz, nx, ny, nz, u) => { b.p.push(px, py, pz); b.n.push(nx, ny, nz); b.u.push(u[0], u[1]); b.c.push(col.r, col.g, col.b); };
  let len = 0;
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, A = P[i], B = P[j], l = Math.hypot(B[0] - A[0], B[1] - A[1]), u0 = uv('side', len, 0), u1 = uv('side', len + l, 0), t0 = uv('side', len, 1), t1 = uv('side', len + l, 1);
    const V = (Q, N, yy, u) => [x + Q[0], yy, z + Q[1], N[0], 0, N[1], u];
    if (this.top) { len += l; continue; }
    for (const q of [[V(B, Nn[j], y0, u1), V(A, Nn[i], y0, u0), V(A, Nn[i], y1, t0)], [V(B, Nn[j], y0, u1), V(A, Nn[i], y1, t0), V(B, Nn[j], y1, t1)]]) for (const v of q) out(v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
    len += l; }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m;
    for (const [px, pz] of [[0, 0], P[j], P[i]]) out(x + px, y1, z + pz, 0, 1, 0, uv('top', x + px, z + pz)); }
};
Merger.prototype.quad = function (corners, normal, uvs, col) { // corners: 4 Vector3 (gegen Uhrzeiger)
  const b = this.buf((corners[0].x + corners[2].x) / 2, (corners[0].z + corners[2].z) / 2);
  { const xs = corners.map(v => v.x), zs = corners.map(v => v.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    if ((x1 - x0 > 2.5 || z1 - z0 > 2.5) && warpedArea(x0, z0, x1, z1)) { warpQuad(b, corners.map(v => [v.x, v.y, v.z]), [normal.x, normal.y, normal.z], uvs, col); return; } }
  for (const k of [0, 1, 2, 0, 2, 3]) { const v = corners[k]; b.p.push(v.x, v.y, v.z); b.n.push(normal.x, normal.y, normal.z); b.u.push(uvs[k][0], uvs[k][1]); b.c.push(col.r, col.g, col.b); }
};
// Ergebnis: eine Gruppe mit einem Mesh pro Kachel (Three.js lässt Kacheln außerhalb des Blickfelds weg)
const TILE_MESHES = [];
Merger.prototype.mesh = function (mat) {
  const grp = new THREE.Group();
  for (const b of this.t.values()) {
    if (!b.p.length) continue; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); grp.add(m); TILE_MESHES.push(m);
  }
  grp.material = mat; return grp;
};
const eachMesh = (o, f) => o.traverse(m => { if (m.isMesh) f(m); });
// Kacheln, die weiter weg liegen als die Sichtweite im Nebel, gar nicht erst zeichnen
let VIEW_DIST = 900;
function tileCull(cx, cz) {
  const R = VIEW_DIST;
  for (const m of TILE_MESHES) { const sp = m.geometry.boundingSphere; m.visible = Math.hypot(sp.center.x - cx, sp.center.z - cz) - sp.radius < R; }
}

// ---- Natur: Laub- und Nadeltexturen (Alpha-Karten), Hecken, Rasen
const leafTex = canvasTex(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 2600; i++) {
    const a = R() * 6.283, r = Math.pow(R(), 0.6) * 230, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r * 0.9;
    const l = 16 + R() * 26 - r * 0.03, hue = 80 + R() * 40;
    g.fillStyle = `hsl(${hue},${40 + R() * 25}%,${l}%)`; g.save(); g.translate(x, y); g.rotate(R() * 6.283);
    g.beginPath(); g.ellipse(0, 0, 5 + R() * 5, 2.5 + R() * 2.5, 0, 0, 6.283); g.fill(); g.restore();
  }
  g.strokeStyle = 'rgba(60,40,25,0.8)'; g.lineWidth = 3; // kleine Äste
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + (R() - 0.5) * 360, 300 - R() * 240); g.stroke(); }
}, true);
const needleTex = canvasTex(256, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); const R = Math.random;
  g.strokeStyle = '#3b2a1c'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  for (let y = 4; y < h; y += 3) { const half = (y / h) * w * 0.48; // Zweig wird nach unten breiter
    for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, len = half * (0.6 + R() * 0.4);
      g.strokeStyle = `hsl(${120 + R() * 30},${30 + R() * 20}%,${12 + R() * 16}%)`; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * len, y + len * 0.45 + R() * 6); g.stroke(); } }
}, true);
const hedgeTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1d3a17'; g.fillRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 3500; i++) { g.fillStyle = `hsl(${85 + R() * 35},${35 + R() * 25}%,${12 + R() * 30}%)`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6.283);
    g.beginPath(); g.ellipse(0, 0, 3 + R() * 3, 1.5 + R() * 1.5, 0, 0, 6.283); g.fill(); g.restore(); }
});
hedgeTex.wrapS = hedgeTex.wrapT = THREE.RepeatWrapping;
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3d5a24'; g.fillRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, R() < 0.5 ? 'rgba(90,110,40,0.35)' : 'rgba(30,50,20,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 16000; i++) { g.strokeStyle = `hsl(${70 + R() * 40},${35 + R() * 25}%,${18 + R() * 28}%)`; g.lineWidth = 1;
    const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y - 3 - R() * 6); g.stroke(); }
});
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
// Fotos statt gemalter Texturen (die gemalten bleiben als Ersatz, bis die Bilder geladen sind)
photoInto(leafTex, NAT.leaf); photoInto(needleTex, NAT.needle); photoInto(hedgeTex, NAT.hedge); hedgeTex.repeat.set(2, 1);
photoInto(grassTex, NAT.grass_d); grassTex.repeat.set(2, 2);
const grassN = natTex(NAT.grass_n, 2, 2, false), forestD = natTex(NAT.forest_d, 1.6, 1.6), forestN = natTex(NAT.forest_n, 1.6, 1.6, false);
const barkTex = natTex(NAT.bark_d, 2, 3), pbarkTex = natTex(NAT.pbark_d, 2, 4), chainTex = natTex(NAT.chain, 3, 2);
// Großflächige Farbflecken (trockene und satte Stellen), damit sich die Rasenkachel nicht sichtbar wiederholt
const patchTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, r = 8 + R() * 30, v = R() < 0.5 ? 255 : 0;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } }
}, false);
patchTex.wrapS = patchTex.wrapT = THREE.RepeatWrapping;
function patchy(mat, sc, key) {
  mat.customProgramCacheKey = () => 'patchy' + key;
  mat.onBeforeCompile = sh => { sh.uniforms.uPatch = { value: patchTex };
    sh.fragmentShader = 'uniform sampler2D uPatch;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float pv = texture2D(uPatch, vUv * ' + sc.toFixed(4) + ').r; diffuseColor.rgb *= mix(vec3(0.75, 0.8, 0.7), vec3(1.18, 1.12, 0.92), pv);'); };
}
// Krone aus vielen gekreuzten Laubkarten; Normalen zeigen von der Kronenmitte nach außen (weiche Beleuchtung wie echtes Laub)
function foliageGeo(cards, order = 'XYZ') {
  const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [cx, cy, cz, sw, sh, rx, ry, rz, ox, oy, oz, shade] of cards) {
    q.setFromEuler(e.set(rx, ry, rz, order));
    const c = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, -0.5, 0, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
    for (const [x, y, u, w] of c) {
      v.set(x * sw, y * sh, 0).applyQuaternion(q); const px = cx + v.x, py = cy + v.y, pz = cz + v.z; pos.push(px, py, pz);
      const n = new THREE.Vector3(px - ox, (py - oy) * 1.4 + 0.3, pz - oz).normalize(); nor.push(n.x, n.y, n.z); uv.push(u, w);
      const s = shade * (0.75 + 0.25 * Math.min(1, Math.max(0, (py - oy) / 2 + 0.5))); col.push(s, s, s);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
// Lagerhallen: Trapezblech oben, Betonsockel unten, Farbband, Rolltore mit Graffiti (alles selbst erzeugt)
const whTex = canvasTex(1024, 512, (g, w, h) => {
  const R = Math.random; g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, 0, 4, h * 0.66); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 9, 0, 5, h * 0.66); }
  for (let i = 0; i < 30; i++) { const x = R() * w, gr = g.createLinearGradient(0, 0, 0, h * 0.66); gr.addColorStop(0, 'rgba(90,60,30,0)'); gr.addColorStop(1, 'rgba(90,60,30,0.25)'); g.fillStyle = gr; g.fillRect(x, R() * h * 0.3, 4 + R() * 10, h * 0.66); } // Rostläufer
  g.fillStyle = '#2a7d8c'; g.fillRect(0, h * 0.5, w, 26); g.fillStyle = '#e0e4e6'; g.fillRect(0, h * 0.5 + 30, w, 8); // Farbband
  g.fillStyle = '#8b8984'; g.fillRect(0, h * 0.66, w, h * 0.34); // Betonsockel
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.07})`; g.fillRect(R() * w, h * 0.66 + R() * h * 0.34, 3, 3); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = 0; x < w; x += 128) g.fillRect(x, h * 0.66, 3, h * 0.34); g.fillRect(0, h * 0.66, w, 4);
  for (let i = 0; i < 14; i++) { const x = R() * w, gr = g.createLinearGradient(0, h * 0.85, 0, h); gr.addColorStop(0, 'rgba(30,30,25,0)'); gr.addColorStop(1, 'rgba(30,30,25,0.45)'); g.fillStyle = gr; g.fillRect(x, h * 0.85, 40 + R() * 120, h * 0.15); }
});
whTex.wrapS = THREE.RepeatWrapping;
function graffiti(g, x0, y0, w, h) {
  const R = Math.random, cols = ['#e03a3a', '#f2c230', '#3ab0e0', '#9b4de0', '#40d070', '#ff7a1a', '#f5f5f5'];
  for (let t = 0; t < 2 + R() * 3; t++) {
    const cx = x0 + R() * w, cy = y0 + h * (0.3 + R() * 0.5), sw = 60 + R() * 140, c = cols[Math.floor(R() * cols.length)];
    g.lineCap = g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(cx - sw / 2, cy); for (let k = 0; k < 6; k++) { const px = cx - sw / 2 + (k + 1) * sw / 6; g.bezierCurveTo(px - sw / 8, cy - 30 - R() * 30, px - sw / 12, cy + 30 + R() * 20, px, cy + (R() - 0.5) * 20); } };
    g.strokeStyle = '#111'; g.lineWidth = 16; path(); g.stroke(); g.strokeStyle = c; g.lineWidth = 9; path(); g.stroke();
    if (R() < 0.5) { g.fillStyle = c; for (let k = 0; k < 20; k++) g.fillRect(cx + (R() - 0.5) * sw, cy + 20 + R() * 40, 2, 4 + R() * 14); } // Farbnasen
  }
}
const doorTex = canvasTex(1024, 256, (g, w, h) => { // vier verschiedene Tore nebeneinander
  for (let k = 0; k < 4; k++) { const x0 = k * 256; g.fillStyle = ['#5d7d9a', '#8a8f94', '#6b5d4f', '#4f6e5a'][k]; g.fillRect(x0, 0, 256, h);
    for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0, y, 256, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0, y + 5, 256, 3); }
    g.save(); g.beginPath(); g.rect(x0, 0, 256, h); g.clip(); g.scale(0.5, 0.5); if (k !== 1) graffiti(g, x0 * 2 + 20, 60, 470, 380); g.restore();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x0, h - 10, 256, 10); g.fillStyle = '#333'; g.fillRect(x0, 0, 256, 8); g.fillRect(x0, 0, 4, h); g.fillRect(x0 + 252, 0, 4, h); }
});
