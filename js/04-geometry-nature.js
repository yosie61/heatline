// ---------------------------------------------------------------- Geometrie-Sammler (wenige Draw-Calls)
function Merger() { this.p = []; this.n = []; this.u = []; this.c = []; }
Merger.prototype.box = function (sx, sy, sz, x, y, z, col, uvFn) {
  const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(), P = g.attributes.position.array, Nn = g.attributes.normal.array, U = g.attributes.uv.array;
  for (let i = 0; i < P.length / 3; i++) {
    this.p.push(P[i * 3] + x, P[i * 3 + 1] + y, P[i * 3 + 2] + z); this.n.push(Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]);
    const face = Math.floor(i / 6); const uv = uvFn ? uvFn(face, U[i * 2], U[i * 2 + 1]) : [0.005, 0.005];
    this.u.push(uv[0], uv[1]); this.c.push(col.r, col.g, col.b);
  }
};
Merger.prototype.quad = function (corners, normal, uvs, col) { // corners: 4 Vector3 (gegen Uhrzeiger)
  for (const k of [0, 1, 2, 0, 2, 3]) { const v = corners[k]; this.p.push(v.x, v.y, v.z); this.n.push(normal.x, normal.y, normal.z); this.u.push(uvs[k][0], uvs[k][1]); this.c.push(col.r, col.g, col.b); }
};
Merger.prototype.mesh = function (mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
  g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
};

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
