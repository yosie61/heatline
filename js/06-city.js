// ---------------------------------------------------------------- Stadt
// Drei Viertel: Innenstadt (Nordwest), Ostviertel (hinter dem Kanal), Hafen (südlich des Flusses).
const NX = 19, NZ = 21, BLOCK = 30, ROAD = 12, CELL = BLOCK + ROAD, EXTX = NX * CELL, EXTZ = NZ * CELL, EXT = Math.max(EXTX, EXTZ);
const RIVER_J = 12, CANAL_I = 12;
const BR_V = new Set([2, 6, 10, 15, 17]);   // Brücken über den Fluss (Spalte i)
const BR_H = new Set([2, 6, 10]);           // Brücken über den Kanal (Zeile j)
const NEON = [[0.2, 0.9, 1.0], [1.0, 0.2, 0.65], [0.65, 0.3, 1.0], [1.0, 0.6, 0.15]];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = a => a[Math.floor(rnd() * a.length)];
const FACADE_MATS = [0, 1, 2, 3].map(facadeTex);
// Ladenzeile im Erdgeschoss: Schaufenster, Türen, Markisen, Schilderband (12 m breit, 4.4 m hoch)
const SHOP_LIT = [];
const shopBase = canvasTex(1024, 512, (g, w, h) => {
  const R = Math.random; g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, w, h);
  for (let s = 0; s < 3; s++) {
    const x0 = s * w / 3, sw = w / 3;
    g.fillStyle = ['#3b2f2a', '#23272e', '#4a4038'][s]; g.fillRect(x0 + 6, 0, sw - 12, 120); // Schilderband
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x0 + 6, 116, sw - 12, 4);
    const aw = pick(['#7a1f1f', '#1f4a3a', '#2a3550', '#6b5a20', '#333']); // Markise mit Streifen
    for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? aw : '#d9d2c4'; g.fillRect(x0 + 10 + k * (sw - 20) / 10, 122, (sw - 20) / 10, 40); }
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x0 + 10, 162, sw - 20, 10);
    const gx = x0 + 18, gy = 178, gw = sw - 36, gh = h - 200;
    g.fillStyle = '#111'; g.fillRect(gx - 6, gy - 6, gw + 12, gh + 12);
    const gr = g.createLinearGradient(gx, gy, gx + 80, gy + gh); gr.addColorStop(0, '#6f8597'); gr.addColorStop(0.5, '#2b3642'); gr.addColorStop(1, '#14181d'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
    g.fillStyle = '#1a1a1c'; const dx = gx + (s === 1 ? 10 : gw - 90); g.fillRect(dx, gy, 80, gh); g.fillStyle = '#5c6670'; g.fillRect(dx + 8, gy + 8, 64, gh - 8); // Tür
    g.fillStyle = '#1a1a1c'; g.fillRect(gx + gw / 2 - 3, gy, 6, gh);
    SHOP_LIT.push([gx, gy, gw, gh, dx, pick(['#ffe1b0', '#fff4e0', '#d8f0ff', '#ffd090']), R()]);
    g.fillStyle = '#ddd'; g.fillRect(gx, h - 22, gw, 4); // Sockel
  }
  g.fillStyle = '#18181a'; g.fillRect(0, h - 18, w, 18);
});
const shopEmis = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const k = 0.5;
  for (const [gx, gy, gw, gh, dx, tone, r] of SHOP_LIT) {
    if (r < 0.2) continue; // geschlossen
    const gr = g.createLinearGradient(0, gy * k, 0, (gy + gh) * k); gr.addColorStop(0, tone); gr.addColorStop(1, '#6a4a28');
    g.fillStyle = gr; g.fillRect(gx * k, gy * k, gw * k, gh * k);
    g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 5; i++) g.fillRect((gx + 20 + i * gw / 5) * k, (gy + gh * 0.6) * k, gw / 9 * k, gh * 0.4 * k); // Regale
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect((gx + gw / 2 - 3) * k, gy * k, 6 * k, gh * k);
  }
});
const shopMat = new THREE.MeshStandardMaterial({ map: shopBase, emissiveMap: shopEmis, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.8 });
shopBase.wrapS = shopEmis.wrapS = THREE.RepeatWrapping;
const shops = new Merger();
const facades = FACADE_MATS.map(() => new Merger());
const whs = new Merger(), doors = new Merger(), grass = new Merger(), under = new Merger(), walks = new Merger(), treeList = [], plain = new Merger(), signs = new Merger(), glows = [], pools = [], cones = [], solids = [];
const addGlow = (sx, sy, sz, x, y, z, r, g, b, k = 1) => glows.push([sx, sy, sz, x, y, z, r * k, g * k, b * k]);
const addPool = (sx, sz, x, z, r, g, b) => pools.push([sx, sz, x, z, r, g, b]);
const solid = (sx, sz, x, z, small = false) => solids.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, small });
const tint = () => new THREE.Color().setHSL(rr(0, 1), 0.08, rr(0.75, 1));

function district(bi, bj) {
  if (bi < 0 || bj < 0 || bi >= NX || bj >= NZ) return 'out';
  if (bj === RIVER_J || (bi === CANAL_I && bj < RIVER_J)) return 'water';
  if (bj > RIVER_J) return 'harbor';
  return bi > CANAL_I ? 'east' : 'down';
}
const wet = (bi, bj) => { const d = district(bi, bj); return d === 'water' || d === 'out'; };
// Straßenabschnitte zwischen Kreuzungen: liegt einer im Wasser, gibt es ihn nicht (außer Brücken)
const segH = (i, j) => i < 0 || i >= NX || j < 0 || j > NZ ? 'none' : (wet(i, j - 1) && wet(i, j)) ? (i === CANAL_I && BR_H.has(j) ? 'bridge' : 'none') : 'road';
const segV = (i, j) => j < 0 || j >= NZ || i < 0 || i > NX ? 'none' : (wet(i - 1, j) && wet(i, j)) ? (j === RIVER_J && BR_V.has(i) ? 'bridge' : 'none') : 'road';
const edgesOf = (i, j) => [[i + 1, j, segH(i, j)], [i - 1, j, segH(i - 1, j)], [i, j + 1, segV(i, j)], [i, j - 1, segV(i, j - 1)]].filter(e => e[2] !== 'none');
const validNode = (i, j) => i >= 0 && j >= 0 && i <= NX && j <= NZ && edgesOf(i, j).length > 0;
function districtAt(x, z) { const d = district(Math.floor(x / CELL), Math.floor(z / CELL)); return d; }

function facadeUV(sx, sy, sz, ou, ov) {
  return (face, u, v) => {
    if (face === 2 || face === 3) return [0.005, 0.005];          // Dach/Boden: Wandfläche
    const w = face < 2 ? sz : sx;
    return [u * w / (3 * WIN_COLS) + ou, v * (sy - 1) / (3.5 * WIN_ROWS) + ov];
  };
}
function balconies(x, z, fx, fz, h) {
  const sides = rnd() < 0.5 ? [[0, 1]] : [[0, 1], [1, 0]], floors = Math.min(7, Math.floor((h - 4) / 3.5)), rail = lin(pick([0x2a2a30, 0xb8b8c0, 0x5a3a2a]));
  for (const [sx, sz] of sides) for (let f = 1; f <= floors; f++) for (const a of [-0.25, 0.25]) {
    const along = (sz ? fx : fz) * a, y = 0.5 + f * 3.5, ox = x + sx * (fx / 2 + 0.55) + sz * along, oz = z + sz * (fz / 2 + 0.55) + sx * along;
    plain.box(sz ? 2.6 : 1.1, 0.15, sz ? 1.1 : 2.6, ox, y, oz, lin(0x6a6870));
    plain.box(sz ? 2.6 : 0.05, 0.9, sz ? 0.05 : 2.6, ox + sx * 0.52, y + 0.5, oz + sz * 0.52, rail);
  }
}
function sign(x, z, fx, fz, h, side, n) {
  const hx = fx / 2, hz = fz / 2;
  const s = Math.floor(rnd() * SIGNS.length), u0 = (s % 2) * 0.5, v1 = 1 - Math.floor(s / 2) / 8, v0 = v1 - 1 / 8;
  const w = Math.min(7, (side[0] ? fz : fx) * 0.6), hh = w / 4, y = rr(Math.min(5, h - 2), Math.max(5, Math.min(h - 3, 14)));
  const off = 0.25, cx = x + side[0] * (hx + off), cz = z + side[1] * (hz + off);
  const t = new THREE.Vector3(side[1], 0, -side[0]);
  const P = (a, b) => new THREE.Vector3(cx + t.x * a, y + b, cz + t.z * a);
  signs.quad([P(-w / 2, -hh / 2), P(w / 2, -hh / 2), P(w / 2, hh / 2), P(-w / 2, hh / 2)], new THREE.Vector3(side[0], 0, side[1]),
    [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v1], [u0, v1]], new THREE.Color(1, 1, 1));
  addPool(w * 1.4, 6, cx + side[0] * 3, cz + side[1] * 3, ...n);
}
function building(x, z, fx, fz, h, onSkyline, signChance = 0.45) {
  const k = Math.floor(rnd() * 4), ou = Math.floor(rnd() * 8) / 8, ov = Math.floor(rnd() * 8) / 8;
  facades[k].box(fx, h, fz, x, h / 2, z, tint(), facadeUV(fx, h, fz, ou, ov));
  if (!onSkyline) {
    const so = Math.floor(rnd() * 3) / 3; shops.box(fx + 0.3, 4.4, fz + 0.3, x, 2.2, z, W1, (face, u, v) => face === 2 || face === 3 ? [0.01, 0.98] : [u * (face < 2 ? fz : fx) / 12 + so, v]);
    plain.box(fx + 0.7, 0.35, fz + 0.7, x, 4.55, z, lin(0x6c6a66)); // Gesims über den Läden
    if (h > 12) plain.box(fx + 0.5, 0.25, fz + 0.5, x, h - 3.4, z, lin(0x55534f));
  }
  if (rnd() < 0.6) plain.box(fx * rr(0.3, 0.6), rr(1.5, 4), fz * rr(0.3, 0.6), x + rr(-2, 2), h + 1.2, z + rr(-2, 2), lin(0x1c1b22));
  plain.box(fx + 0.4, 0.5, fz + 0.4, x, h + 0.25, z, lin(0x121118));
  if (onSkyline) { if (rnd() < 0.5) addGlow(0.5, 0.5, 0.5, x, h + 5, z, 1, 0.1, 0.1, 3); return; }
  solid(fx, fz, x, z);
  for (let k = 0, n = Math.floor(rnd() * 4); k < n; k++) addProp('ac', x + rr(-fx / 2 + 1.2, fx / 2 - 1.2), h + 0.5, z + rr(-fz / 2 + 1.2, fz / 2 - 1.2), rnd() < 0.5 ? 0 : Math.PI / 2);
  if (h < 40 && rnd() < 0.25) addProp('tank', x + rr(-2, 2), h + 0.5, z + rr(-2, 2), 0, 0.9);
  if (h < 34 && rnd() < 0.45) balconies(x, z, fx, fz, h);
  const ds = rnd() < 0.5 ? 1 : -1; plain.box(1.8, 2.5, 0.12, x + rr(-fx / 4, fx / 4), 1.25, z + ds * (fz / 2 + 0.05), lin(0x3a2a20));
  const n = pick(NEON), hx = fx / 2, hz = fz / 2;
  if (h > 14 && rnd() < 0.12) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addGlow(0.16, h, 0.16, x + sx * (hx + 0.06), h / 2, z + sz * (hz + 0.06), ...n, 2.2);
    addPool(3.5, 3.5, x + sx * (hx + 1.2), z + sz * (hz + 1.2), ...n);
  }
  if (rnd() < 0.3) { addGlow(fx + 0.5, 0.18, 0.18, x, h + 0.5, z + hz + 0.2, ...n, 2.2); addGlow(fx + 0.5, 0.18, 0.18, x, h + 0.5, z - hz - 0.2, ...n, 2.2); }
  for (const side of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (rnd() < signChance) sign(x, z, fx, fz, h, side, n);
}
function trees(cx, cz, count, spread) {
  for (let t = 0; t < count; t++) { const px = cx + rr(-spread, spread), pz = cz + rr(-spread, spread), s = rr(2.2, 3.4);
    treeList.push([px, pz, rnd() < 0.5 ? 1 : 0, s / 2.8, rnd()]); solid(0.8, 0.8, px, pz, true); }
}
function park(cx, cz) {
  grass.box(BLOCK - 3, 0.25, BLOCK - 3, cx, 0.12, cz, W1, (f, u, v) => [(cx + (u - 0.5) * BLOCK) / 5, (cz + (v - 0.5) * BLOCK) / 5]); trees(cx, cz, 6, 11);
  for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) { if (k === 0) continue; addProp('hedge', cx + k * 4.2, 0.2, cz + s * (BLOCK / 2 - 2.2), 0); addProp('hedge', cx + s * (BLOCK / 2 - 2.2), 0.2, cz + k * 4.2, Math.PI / 2); }
  const n = pick(NEON); addGlow(0.3, 4, 0.3, cx, 2, cz, ...n, 2.5); addPool(10, 10, cx, cz, ...n);
}
function house(x, z) { // Ostviertel: kleine Häuser mit warmem Licht
  const w = rr(8, 10), d = rr(8, 10), h = rr(5, 8);
  facades[Math.floor(rnd() * 4)].box(w, h, d, x, h / 2, z, new THREE.Color().setHSL(rr(0.02, 0.12), 0.35, rr(0.7, 1)), facadeUV(w, h, d, Math.floor(rnd() * 8) / 8, Math.floor(rnd() * 8) / 8));
  plain.box(w + 0.8, 0.6, d + 0.8, x, h + 0.3, z, lin(0x3a1f1a)); plain.box(w * 0.6, 1.2, d * 0.6, x, h + 1.2, z, lin(0x2c1714));
  solid(w, d, x, z);
  if (rnd() < 0.4) balconies(x, z, w, d, h + 2);
  plain.box(1.4, 2.3, 0.1, x, 1.15, z + d / 2 + 0.04, lin(0x4a2e1e));
  addGlow(1.2, 2.0, 0.1, x + 1.5, 1.0, z + d / 2 + 0.05, 1, 0.7, 0.35, 1.4); addPool(4, 4, x, z + d / 2 + 2, 1, 0.6, 0.25);
}
const CONT = [0xb03a2e, 0x1f5fa8, 0x2e8b57, 0xd98a1c, 0x6d6d78, 0x8a2be2, 0xc9c9c9];
function containers(cx, cz, yard = true) {
  for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
    if (rnd() < 0.18) { if (rnd() < 0.5) addProp('pallets', cx + c * 8.5 + rr(-2, 2), 0, cz + r * 7 + 1, rr(0, 3)); continue; }
    const x = cx + c * 8.5, z = cz + r * 7, stack = 1 + Math.floor(rnd() * 3);
    for (let s = 0; s < stack; s++) addProp('cont', x + (s % 2 ? 0.08 : 0), s * 2.6, z, rnd() < 0.5 ? 0 : Math.PI, 1, pick(CONT));
    for (let s = 0; s < stack; s++) if (rnd() < 0.6) addProp('cont', x, s * 2.6, z + 2.5, rnd() < 0.5 ? 0 : Math.PI, 1, pick(CONT));
    solid(6.4, 5.4, x, z + 1.25);
  }
  if (yard) {
    addProp('forklift', cx + rr(-10, 10), 0, cz + 11.5, rr(0, 6.28));
    for (let k = 0; k < 2; k++) addProp('pallets', cx + rr(-11, 11), 0, cz - 12.5, rr(0, 3));
    for (const s of [-1, 1]) for (let t = -13.5; t <= 13.5; t += 3) { addProp('fence', cx + t, 0, cz + s * 14.3, 0); addProp('fence', cx + s * 14.3, 0, cz + t, Math.PI / 2); }
    for (const s of [-1, 1]) { solid(BLOCK - 1, 0.3, cx, cz + s * 14.3); solid(0.3, BLOCK - 1, cx + s * 14.3, cz); }
  }
  addGlow(0.4, 0.4, 0.4, cx, 9, cz, 1, 0.55, 0.15, 3); addPool(16, 16, cx, cz, 1, 0.5, 0.15);
}
function warehouse(cx, cz) {
  const w = BLOCK - 4, d = rr(16, 24), h = rr(8, 13), col = lin(pick([0x3b4250, 0x4a3b36, 0x2f3d3a, 0x45404f]));
  const tc = new THREE.Color().setHSL(rr(0, 1), rr(0, 0.12), rr(0.75, 1));
  whs.box(w, h, d, cx, h / 2, cz, tc, (f, u, v) => f === 2 || f === 3 ? [0.5, 0.2] : [u * (f < 2 ? d : w) / 24, v * h / 12 * 1.0 + (1 - h / 12)]); solid(w, d, cx, cz);
  for (let s = -1; s <= 1; s += 2) { // Rolltore und Beleuchtung
    for (let k = -1; k <= 1; k++) { const o = Math.floor(rnd() * 4) / 4; doors.box(5, 5, 0.2, cx + k * 8, 2.5, cz + s * (d / 2 + 0.06), W1, (f, u, v) => [o + u * 0.25, v]); }
    addGlow(w * 0.9, 0.2, 0.15, cx, h - 0.6, cz + s * (d / 2 + 0.1), 1, 0.55, 0.18, 2.2);
    addPool(w, 8, cx, cz + s * (d / 2 + 3), 1, 0.5, 0.15);
  }
  plain.box(w + 0.6, 0.5, d + 0.6, cx, h + 0.25, cz, lin(0x1b1b20));
  if (rnd() < 0.35) sign(cx, cz, w, d, h, [0, rnd() < 0.5 ? 1 : -1], NEON[3]);
}
function crane(cx, cz) { // Hafenkran mit Stahlgitter am Flussufer
  addProp('crane', cx, 0, cz);
  for (const sx of [-5, 5]) for (const sz of [-4, 4]) solid(1, 1, cx + sx, cz + sz);
  addGlow(0.5, 0.5, 0.5, cx, 26.2, cz - 26.5, 3, 0.1, 0.1); addGlow(0.5, 0.5, 0.5, cx + 5, 23.5, cz + 4, 3, 0.1, 0.1);
}

// --- Blöcke
const waterQuads = [], landQuads = [];
for (let bi = 0; bi < NX; bi++) for (let bj = 0; bj < NZ; bj++) {
  const cx = (bi + 0.5) * CELL, cz = (bj + 0.5) * CELL, d = district(bi, bj);
  if (d === 'water') {
    waterQuads.push([cx - BLOCK / 2, cz - BLOCK / 2, cx + BLOCK / 2, cz + BLOCK / 2]); solid(BLOCK, BLOCK, cx, cz);
    // Kaimauer mit Geländer und Lichtern
    // Kaimauer: nur unter Straßenniveau (wird nicht gespiegelt) plus niedrige Brüstung
    under.box(BLOCK, 1.9, 0.5, cx, -0.95, cz - BLOCK / 2 + 0.25, lin(0x6a6672)); under.box(BLOCK, 1.9, 0.5, cx, -0.95, cz + BLOCK / 2 - 0.25, lin(0x6a6672));
    under.box(0.5, 1.9, BLOCK, cx - BLOCK / 2 + 0.25, -0.95, cz, lin(0x6a6672)); under.box(0.5, 1.9, BLOCK, cx + BLOCK / 2 - 0.25, -0.95, cz, lin(0x6a6672));
    plain.box(BLOCK, 0.5, 0.4, cx, 0.25, cz - BLOCK / 2 + 0.2, lin(0x8a8794)); plain.box(BLOCK, 0.5, 0.4, cx, 0.25, cz + BLOCK / 2 - 0.2, lin(0x8a8794));
    plain.box(0.4, 0.5, BLOCK, cx - BLOCK / 2 + 0.2, 0.25, cz, lin(0x8a8794)); plain.box(0.4, 0.5, BLOCK, cx + BLOCK / 2 - 0.2, 0.25, cz, lin(0x8a8794));
    for (const [ox, oz, lx, lz] of [[0, -1, BLOCK, 0.12], [0, 1, BLOCK, 0.12], [-1, 0, 0.12, BLOCK], [1, 0, 0.12, BLOCK]]) {
      plain.box(lx, 0.08, lz, cx + ox * (BLOCK / 2 - 0.2), 1.0, cz + oz * (BLOCK / 2 - 0.2), lin(0x9a96a6));
      addGlow(lx === BLOCK ? BLOCK : 0.1, 0.06, lz === BLOCK ? BLOCK : 0.1, cx + ox * (BLOCK / 2 - 0.2), 0.55, cz + oz * (BLOCK / 2 - 0.2), 0.2, 0.9, 1.0, 1.4);
    }
    if (bj === RIVER_J && bi % 4 === 1) addProp('ship', cx, -1.75, cz, rnd() < 0.5 ? 0 : Math.PI);
    continue;
  }
  landQuads.push([cx - BLOCK / 2, cz - BLOCK / 2, cx + BLOCK / 2, cz + BLOCK / 2]);
  if (d === 'harbor' && bj === RIVER_J + 1) for (let t = -12; t <= 12; t += 6) addProp('bollard', cx + t, 0.18, cz - BLOCK / 2 + 0.7);
  if (d === 'down' || d === 'east') for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { // Straßenmöbel auf dem Gehweg
    const ry = Math.atan2(-sx, -sz), o = 14.2, along = rr(-9, 9), px = cx + sx * o + sz * along, pz = cz + sz * o + sx * along;
    const k = rnd();
    if (k < 0.12) { addProp('busstop', cx + sx * 14.1, 0.18, cz + sz * 14.1, ry); solid(sz ? 4 : 1.6, sz ? 1.6 : 4, cx + sx * 14.1, cz + sz * 14.1, true); }
    else if (k < 0.45) addProp('bench', px, 0.18, pz, ry);
    if (rnd() < 0.5) addProp('bin', cx + sx * 14.3 + sz * rr(-12, 12), 0.18, cz + sz * 14.3 + sx * rr(-12, 12));
    if (rnd() < 0.3) addProp('hydrant', cx + sx * 14.4 + sz * rr(-12, 12), 0.18, cz + sz * 14.4 + sx * rr(-12, 12));
  }
  const walk = d === 'harbor' ? new THREE.Color(0.55, 0.53, 0.5) : new THREE.Color(0.78, 0.77, 0.76), curb = lin(0x9c9a98);
  walks.box(BLOCK, 0.18, BLOCK, cx, 0.09, cz, walk, (face, u, v) => [(cx - BLOCK / 2 + u * BLOCK) / 2, (cz - BLOCK / 2 + v * BLOCK) / 2]);
  plain.box(BLOCK + 0.3, 0.2, 0.3, cx, 0.1, cz + BLOCK / 2, curb); plain.box(BLOCK + 0.3, 0.2, 0.3, cx, 0.1, cz - BLOCK / 2, curb);
  plain.box(0.3, 0.2, BLOCK + 0.3, cx + BLOCK / 2, 0.1, cz, curb); plain.box(0.3, 0.2, BLOCK + 0.3, cx - BLOCK / 2, 0.1, cz, curb);
  if (d === 'down') {
    const f = Math.max(0, 1 - Math.hypot(cx - 6 * CELL, cz - 6 * CELL) / (12 * CELL * 0.62)), hm = 0.55 + 1.25 * f * f;
    if (rnd() < 0.05 + 0.14 * (1 - f)) park(cx, cz);
    else if (rnd() < 0.3) building(cx, cz, BLOCK - 4, BLOCK - 4, rr(28, 64) * hm);
    else for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.88) building(cx + ox * 7.25, cz + oz * 7.25, 12, 12, Math.max(6, rr(9, 40) * hm));
  } else if (d === 'east') {
    if (rnd() < 0.2) park(cx, cz);
    else if (rnd() < 0.25) building(cx, cz, BLOCK - 6, BLOCK - 10, rr(7, 12), false, 0.7); // Läden / Diner
    else { for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.85) house(cx + ox * 7.5, cz + oz * 7.5);
      for (const s of [-1, 1]) { plain.box(BLOCK - 4, 1.0, 0.8, cx, 0.6, cz + s * (BLOCK / 2 - 1.6), lin(0x1d4a24)); solid(BLOCK - 4, 0.8, cx, cz + s * (BLOCK / 2 - 1.6)); }
      for (const ox of [-1, 1]) { const px = cx + ox * (BLOCK / 2 - 1.2), pz = cz + rr(-6, 6); treeList.push([px, pz, 0, rr(0.8, 1.1), rnd()]); solid(0.8, 0.8, px, pz, true); } }
  } else {
    if (bj === RIVER_J + 1 && bi % 3 === 1) { crane(cx, cz + 2); containers(cx, cz + 6, false); }
    else if (rnd() < 0.45) warehouse(cx, cz);
    else if (rnd() < 0.8) containers(cx, cz);
    else { plain.box(BLOCK - 2, 0.1, BLOCK - 2, cx, 0.2, cz, lin(0x26252b)); trees(cx, cz, 3, 12); }
  }
}
// Skyline
for (let k = 0; k < 110; k++) {
  const a = k / 110 * Math.PI * 2, r = EXT * 0.72 + rr(40, 180), s = rr(14, 30);
  building(EXTX / 2 + Math.cos(a) * r, EXTZ / 2 + Math.sin(a) * r, s, s, rr(30, 110), true);
}

// --- Straßen, Brücken, Wasserflächen
const marks = new Merger(), roadSegs = [];
const YEL = lin(0xffd24a), WHT = lin(0xf2f2f2);
function bridge(x0, z0, x1, z1, alongX) {
  // Fahrbahn exakt auf Straßenhöhe; Bögen, Geländer und Laternen stehen außerhalb der Fahrspur
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = alongX ? x1 - x0 : z1 - z0, W = ROAD + 2;
  const put = (M, along, up, across, a, y, c, col) => alongX ? M.box(along, up, across, cx + a, y, cz + c, col) : M.box(across, up, along, cx + c, y, cz + a, col);
  const glow = (along, up, across, a, y, c, r, g, b, k) => alongX ? addGlow(along, up, across, cx + a, y, cz + c, r, g, b, k) : addGlow(across, up, along, cx + c, y, cz + a, r, g, b, k);
  const concrete = lin(0x7a7682), steel = lin(0xd8d8e4), dark = lin(0x2c2b33);
  put(under, L + 0.6, 0.7, W + 1.2, 0, -0.35, 0, lin(0x4a4852));                 // Fahrbahnplatte (Oberkante = Straße)
  for (const s of [-1, 1]) put(under, L + 0.6, 0.9, 0.5, 0, -0.55, s * (W / 2 + 0.4), concrete); // Randbalken
  for (const a of [-L / 2 + 1, 0, L / 2 - 1]) {                                   // Pfeiler im Wasser
    put(under, 1.4, 1.6, W - 2, a, -1.4, 0, concrete); put(under, 2.0, 0.3, W, a, -0.75, 0, concrete);
  }
  const col = pick([[0.2, 0.9, 1.0], [1.0, 0.25, 0.65], [1.0, 0.7, 0.3]]);
  for (const s of [-1, 1]) {
    const e = s * (W / 2 + 0.1);
    put(plain, L, 0.25, 0.5, 0, 0.12, e, concrete);                               // Bordstein der Brücke
    for (let a = -L / 2; a <= L / 2 + 0.01; a += 2) put(plain, 0.1, 1.05, 0.1, a, 0.75, e, steel); // Geländerpfosten
    put(plain, L, 0.1, 0.16, 0, 1.25, e, steel); put(plain, L, 0.06, 0.08, 0, 0.75, e, steel);
    glow(L, 0.05, 0.05, 0, 1.18, e - s * 0.1, ...col, 1.8);
    // Stahlbogen außerhalb des Geländers
    const ea = s * (W / 2 + 0.9);
    for (let k = 0; k <= 36; k++) {
      const t = k / 36 * 2 - 1, y = 1.2 + 8.5 * (1 - t * t), A = L / 2 - 0.8;
      put(plain, 0.9, 0.5, 0.5, t * A, y, ea, steel);
      if (k % 2 === 0) glow(0.35, 0.12, 0.12, t * A, y - 0.3, ea - s * 0.3, ...col, 2.2);
      if (k % 4 === 2) put(plain, 0.07, y - 1.25, 0.07, t * A, (y + 1.25) / 2, ea - s * 0.2, steel); // Hänger
    }
    put(plain, 1.2, 2.2, 1.2, -L / 2 + 0.8, 1.1, ea, dark); put(plain, 1.2, 2.2, 1.2, L / 2 - 0.8, 1.1, ea, dark);   // Widerlager
    // Laternen auf der Brücke
    for (const a of [-L / 4, L / 4]) {
      put(plain, 0.16, 6.5, 0.16, a, 3.25, s * (W / 2 + 0.25), lin(0x26252c));
      put(plain, 0.16, 0.12, 1.8, a, 6.5, s * (W / 2 - 0.6), lin(0x26252c));
      glow(0.5, 0.1, 0.9, a, 6.42, s * (W / 2 - 1.3), 1, 0.85, 0.6, 3.5);
      addPool(10, 10, cx + (alongX ? a : s * (W / 2 - 3)), cz + (alongX ? s * (W / 2 - 3) : a), 1, 0.7, 0.4);
    }
  }
}
for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
  for (const [kind, x0, z0, x1, z1, alongX] of [[segH(i, j), i * CELL, j * CELL, (i + 1) * CELL, j * CELL, true], [segV(i, j), i * CELL, j * CELL, i * CELL, (j + 1) * CELL, false]]) {
    if (kind === 'none') {
      if ((alongX ? i < NX && j <= NZ : j < NZ && i <= NX)) { // Wasserabschnitt
        const a = alongX ? [x0 + ROAD / 2, z0 - ROAD / 2, x1 - ROAD / 2, z0 + ROAD / 2] : [x0 - ROAD / 2, z0 + ROAD / 2, x0 + ROAD / 2, z1 - ROAD / 2];
        waterQuads.push(a); solids.push({ x0: a[0], z0: a[1], x1: a[2], z1: a[3] });
        if (alongX) for (const ex of [a[0], a[2]]) under.box(0.5, 1.9, ROAD, ex, -0.95, z0, lin(0x6a6672));
        else for (const ez of [a[1], a[3]]) under.box(ROAD, 1.9, 0.5, x0, -0.95, ez, lin(0x6a6672));
      }
      continue;
    }
    roadSegs.push([x0, z0, x1, z1, kind === 'bridge']);
    if (kind === 'road') for (const sd of [-1, 1]) for (let t = 15; t <= 28; t += 6.5) {
      const bx = alongX ? Math.floor((x0 + t) / CELL) : Math.floor((x0 + sd * 8) / CELL), bz = alongX ? Math.floor((z0 + sd * 8) / CELL) : Math.floor((z0 + t) / CELL), dd = district(bx, bz);
      if (dd === 'water' || dd === 'out' || rnd() > (dd === 'harbor' ? 0.12 : 0.3)) continue;
      const px = alongX ? x0 + t : x0 + sd * 4.4, pz = alongX ? z0 + sd * 4.4 : z0 + t, ry = (alongX ? Math.PI / 2 : 0) + (sd > 0 ? Math.PI : 0);
      const type = dd === 'harbor' ? 'van' : rnd() < 0.55 ? 'sedan' : rnd() < 0.7 ? 'hatch' : 'van';
      addProp(type, px, 0, pz, ry, 1, pick([0xb8bcc4, 0x1d1d22, 0xf2f2f2, 0x7a1d1d, 0x1d3f7a, 0x5c6b4a, 0xc9a227, 0x6a6a72]));
      solid(alongX ? 5.2 : 2.2, alongX ? 2.2 : 5.2, px, pz, true); const sl = solids[solids.length - 1];
      sl.car = { it: PROPS[type].list[PROPS[type].list.length - 1], type, ry, hx: (sl.x1 - sl.x0) / 2, hz: (sl.z1 - sl.z0) / 2, vx: 0, vz: 0, spin: 0, roll: 0, rv: 0, dmg: 0 };
    }
    const rect = alongX ? [x0 + ROAD / 2, z0 - ROAD / 2, x1 - ROAD / 2, z0 + ROAD / 2] : [x0 - ROAD / 2, z0 + ROAD / 2, x0 + ROAD / 2, z1 - ROAD / 2];
    if (kind === 'bridge') { waterQuads.push(rect); bridge(rect[0], rect[1], rect[2], rect[3], alongX); } else landQuads.push(rect);
    const start = alongX ? x0 : z0;
    for (let t = ROAD / 2 + 2; t < CELL - ROAD / 2 - 2; t += 5) { const al = start + t + 1.25;
      alongX ? marks.box(2.8, 0.02, 0.3, al, 0.02, z0, YEL) : marks.box(0.3, 0.02, 2.8, x0, 0.02, al, YEL); }
    for (const o of [-ROAD / 2 + 0.7, ROAD / 2 - 0.7]) alongX ? marks.box(BLOCK - 1, 0.02, 0.18, (x0 + x1) / 2, 0.02, z0 + o, WHT) : marks.box(0.18, 0.02, BLOCK - 1, x0 + o, 0.02, (z0 + z1) / 2, WHT);
  }
}
// Kreuzungen: Fläche, Zebrastreifen, Laternen
for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
  const x = i * CELL, z = j * CELL;
  if (!validNode(i, j)) { if (i < NX + 1 && j < NZ + 1) { const a = [x - ROAD / 2, z - ROAD / 2, x + ROAD / 2, z + ROAD / 2]; waterQuads.push(a); solids.push({ x0: a[0], z0: a[1], x1: a[2], z1: a[3] }); } continue; }
  landQuads.push([x - ROAD / 2, z - ROAD / 2, x + ROAD / 2, z + ROAD / 2]);
  for (let s = 0; s < 6; s++) { const o = -2.5 + s;
    if (segV(i, j) === 'road') marks.box(0.5, 0.02, 2.2, x + o, 0.021, z + ROAD / 2 + 1.6, WHT);
    if (segH(i, j) === 'road') marks.box(2.2, 0.02, 0.5, x + ROAD / 2 + 1.6, 0.021, z + o, WHT); }
  if (district(i, j) === 'water' && district(i - 1, j - 1) === 'water') continue;
  const harbor = j > RIVER_J, east = i > CANAL_I && j <= RIVER_J;
  const lc = harbor ? [1, 0.5, 0.15] : east ? [1, 0.75, 0.45] : [1, 0.72, 0.42];
  let px = x + ROAD / 2 + 0.8, pz = z + ROAD / 2 + 0.8;
  if (wet(i, j)) { px = x - ROAD / 2 - 0.8; pz = z - ROAD / 2 - 0.8; if (wet(i - 1, j - 1)) continue; }
  plain.box(0.22, 7, 0.22, px, 3.5, pz, lin(0x222229)); plain.box(2.6, 0.18, 0.22, px - Math.sign(px - x) * 1.2, 7, pz, lin(0x222229));
  const hx = px - Math.sign(px - x) * 2.2;
  addGlow(0.9, 0.12, 0.5, hx, 6.88, pz, ...lc, 4);
  cones.push([hx, pz]); addPool(12, 12, hx, pz, lc[0], lc[1] * 0.85, lc[2] * 0.7);
}
// Ampeln an Kreuzungen mit mindestens drei Straßen
for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
  if (!validNode(i, j) || edgesOf(i, j).length < 3 || j > RIVER_J || wet(i - 1, j - 1)) continue;
  const px = i * CELL - ROAD / 2 - 0.7, pz = j * CELL - ROAD / 2 - 0.7, k = (i * 7 + j * 3) % 3;
  plain.box(0.2, 5.2, 0.2, px, 2.6, pz, lin(0x1a1a1f)); plain.box(4.2, 0.16, 0.16, px + 2.1, 5.1, pz, lin(0x1a1a1f));
  plain.box(0.45, 1.3, 0.35, px + 3.9, 4.4, pz, lin(0x101014));
  const on = [[2.5, 0.05, 0.05], [2.5, 1.4, 0.05], [0.1, 2.5, 0.6]];
  for (let n = 0; n < 3; n++) addGlow(0.26, 0.26, 0.06, px + 3.9, 4.8 - n * 0.4, pz + 0.2, ...(n === k ? on[n] : [0.08, 0.08, 0.08]));
  addPool(5, 5, px + 3.9, pz + 2, ...on[k].map(v => v * 0.35));
  // Straßenschild
  plain.box(0.08, 2.4, 0.08, px + 0.3, 1.2, pz + 0.3, lin(0x8a8a95)); addGlow(1.4, 0.35, 0.04, px + 0.3, 2.5, pz + 0.3, 0.1, 0.45, 0.25, 1.2);
}
// Stadtmauer
{ const t = 4, h = 8, pad = ROAD / 2 + t / 2;
  for (const w of [[EXTX + 2 * pad + t, t, EXTX / 2, -pad], [EXTX + 2 * pad + t, t, EXTX / 2, EXTZ + pad], [t, EXTZ + 2 * pad + t, -pad, EXTZ / 2], [t, EXTZ + 2 * pad + t, EXTX + pad, EXTZ / 2]]) {
    plain.box(w[0], h, w[1], w[2], h / 2, w[3], lin(0x23222b)); solid(w[0], w[1], w[2], w[3]);
    addGlow(w[0] + 0.1, 0.25, w[1] + 0.1, w[2], h, w[3], 1, 0.2, 0.65, 2.2); } }

const staticMeshes = [];
const addStatic = m => { world.add(m); staticMeshes.push(m); return m; };
facades.forEach((f, k) => addStatic(f.mesh(FACADE_MATS[k]))); addStatic(whs.mesh(new THREE.MeshStandardMaterial({ map: whTex, normalMap: normalFrom(whTex, 4, 512), vertexColors: true, roughness: 0.7, metalness: 0.2, envMapIntensity: 0.6 }))); addStatic(doors.mesh(new THREE.MeshStandardMaterial({ map: doorTex, normalMap: normalFrom(doorTex, 3, 256), roughness: 0.6, metalness: 0.3, envMapIntensity: 0.5 }))); addStatic(grass.mesh(new THREE.MeshStandardMaterial({ color: 0xb0b8a0, map: grassTex, normalMap: normalFrom(grassTex, 3, 256), roughness: 0.95 }))); addStatic(shops.mesh(shopMat));
const underMesh = under.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); world.add(underMesh);
const plainMesh = addStatic(plain.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 })));
const walkMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tileTex, normalMap: normalFrom(tileTex, 5, 256), envMapIntensity: 0.35, roughness: 0.8 });
photoMat(walkMat, PHOTO.concrete, 0.5, tileTex, 0.19, 1.25, 0.7);
const walkMesh = addStatic(walks.mesh(walkMat));
for (const [x, z, type, sc, r] of treeList) { const c = new THREE.Color(0.85 + r * 0.3, 0.9 + r * 0.25, 0.8 + (1 - r) * 0.2); addProp(type ? 'pine' : 'oak', x, 0, z, r * 6.28, sc * (type ? 1.0 : 1.1), type ? null : null); addProp(type ? 'pineLeaf' : 'oakLeaf', x, 0, z, r * 6.28, sc * (type ? 1.0 : 1.1), c); }
