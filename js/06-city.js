// ---------------------------------------------------------------- Stadt
// Drei Viertel: Innenstadt (Nordwest), Ostviertel (hinter dem Kanal), Hafen (südlich des Flusses).
const NX0 = 19, NZ0 = 21, NX = 25, NZ = 27, BLOCK = 24, ROAD = 18, CELL = BLOCK + ROAD, EXTX = NX * CELL, EXTZ = NZ * CELL, EXT = Math.max(EXTX, EXTZ);
const RIVER_J = 12, CANAL_I = 12;
// Umland rund um die Stadt: Felder, Wald, Höfe, Landstraßen und ein Autobahnring ganz außen
const M_LAND = 10, I0 = -M_LAND, I1 = NX + M_LAND, J0 = -M_LAND, J1 = NZ + M_LAND, MID = 4, MID2 = 7;
const BEACH = 3; // Strand östlich der Küstenautobahn, dahinter das Meer
const WX0 = I0 * CELL, WX1 = I1 * CELL, WZ0 = J0 * CELL, WZ1 = J1 * CELL;
const LAND_I = new Set([3, 9, 16, 22]);   // Landstraßen nach Norden und Süden (Spalte i)
const LAND_J = new Set([4, 9, 17, 24]);   // Landstraßen nach Westen und Osten (Zeile j)
const inCity = (bi, bj) => bi >= 0 && bj >= 0 && bi < NX && bj < NZ;
const hwH = j => j === J0 || j === J1, hwV = i => i === I0 || i === I1;   // Autobahnring
const ringH = (i, j, m) => (j === -m || j === NZ + m) && i >= -m && i < NX + m, ringV = (i, j, m) => (i === -m || i === NX + m) && j >= -m && j < NZ + m;
const landH = (i, j) => hwH(j) || ringH(i, j, MID) || ringH(i, j, MID2) || (LAND_J.has(j) && (i < 0 || i >= NX));
const landV = (i, j) => hwV(i) || ringV(i, j, MID) || ringV(i, j, MID2) || (LAND_I.has(i) && (j < 0 || j >= NZ));
let seed2 = 99; const rnd2 = () => (seed2 = (seed2 * 16807) % 2147483647) / 2147483647;
const BR_V = new Set([0, 2, 6, 10, 15, 17, 19, 22, NX]);   // Brücken über den Fluss (Spalte i)
const BR_H = new Set([2, 6, 10]);           // Brücken über den Kanal (Zeile j)
// ---- Leichte Kurven und Hügel im Umland: die ganze Landschaft wird beim Zeichnen sanft verbogen und angehoben
// (Stadt, Fluss und Meer bleiben gerade und flach). Gleiche Formel in JavaScript (Kamera, Steigung) und im Shader.
const WARP = { cx1: NX * CELL, cz1: NZ * CELL, wx0: WX0 - ROAD / 2 - 32, wx1: WX1 + ROAD / 2 + 32, wz0: WZ0 - ROAD / 2 - 32, wz1: WZ1 + ROAD / 2 + 32, ex0: WX1 + 6, ex1: WX1 + BEACH * CELL - 16, rz: (RIVER_J + 0.5) * CELL };
const LAKE = { i0: -8, i1: -5, j0: 9, j1: 14 }; Object.assign(LAKE, { x0: LAKE.i0 * CELL, x1: (LAKE.i1 + 1) * CELL, z0: LAKE.j0 * CELL, z1: (LAKE.j1 + 1) * CELL }); // Bergsee
// Insel vor der Küste: Brücke von der Küstenautobahn (Zeile ISL.bj), außen Strand, innen Ringstraße, Villen, Park, Leuchtturm
const ISL = { i0: I1 + 5, i1: I1 + 11, j0: 14, j1: 21, bj: 17, mi: I1 + 9 }; Object.assign(ISL, { x0: ISL.i0 * CELL, x1: (ISL.i1 + 1) * CELL, z0: ISL.j0 * CELL, z1: (ISL.j1 + 1) * CELL, bz: ISL.bj * CELL });
const inIsl = (bi, bj) => bi >= ISL.i0 && bi <= ISL.i1 && bj >= ISL.j0 && bj <= ISL.j1, IX = ISL.i1;
const islBridge = (i, j) => j === ISL.bj && i >= I1 + 2 && i < ISL.i0; // Abschnitte über dem Wasser
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Querneigung: Landstraßen liegen auf festen Rasterlinien. In Kurven hebt sich die Außenseite (bis ca. 4°),
// an Kreuzungen läuft die Neigung flach aus.
const BANK_H = [J0, J1, -MID, NZ + MID, -MID2, NZ + MID2, ...LAND_J].map(j => j * CELL), BANK_V = [I0, I1, -MID, NX + MID, -MID2, NX + MID2, ...LAND_I].map(i => i * CELL);
const bankOff = (L, v) => { let o = 0, n = 0; for (const l of L) { const u = v - l, au = Math.abs(u); o += u * (1 - sstep(7, 16, au)); n = Math.max(n, 1 - sstep(9, 26, au)); } return [o, n]; };
function warpAt(x, z) { // -> [dx, dy, dz]
  const dc = Math.max(Math.max(-x, x - WARP.cx1, 0), Math.max(-z, z - WARP.cz1, 0)), rc = sstep(21, 126, dc);
  const dw = Math.max(Math.max(WARP.wx0 - x, x - WARP.wx1, 0), Math.max(WARP.wz0 - z, z - WARP.wz1, 0)), fw = 1 - sstep(0, 150, dw), fe = 1 - sstep(WARP.ex0, WARP.ex1, x), a = rc * fw * fe;
  const fr = sstep(26, 100, Math.abs(z - WARP.rz));
  const pH = x * 0.0137 + z * 0.0035 + 0.4, pV = z * 0.0155 + x * 0.004 + 1.7, [oz, nz] = bankOff(BANK_H, z), [ox, nx] = bankOff(BANK_V, x);
  const bank = 0.07 * Math.sin(pH) * oz * (1 - nx) + 0.085 * Math.sin(pV) * ox * (1 - nz);
  const mW = 1 - sstep(-260, -70, x), dl = Math.max(Math.max(LAKE.x0 - x, x - LAKE.x1, 0), Math.max(LAKE.z0 - z, z - LAKE.z1, 0)), fl = sstep(12, 90, dl); // Bergland im Westen, flach am See
  const mt = mW * (24 * (0.55 + 0.45 * Math.sin(x * 0.019 + z * 0.013)) * (0.6 + 0.4 * Math.sin(z * 0.021 - x * 0.006 + 1.3)) + 3.5 * Math.sin(x * 0.047 - z * 0.039));
  return [a * (10 * Math.sin(pV) + mW * 7 * Math.sin(z * 0.04 + 0.5)), a * fr * fl * (6.5 * Math.sin(x * 0.009 + z * 0.004) + 4.2 * Math.sin(z * 0.011 - x * 0.003 + 2.0) + 1.8 * Math.sin(x * 0.021 - z * 0.017 + 0.9) + bank + mt), a * (10 * Math.sin(pH) + mW * 7 * Math.sin(x * 0.043 + 1.1))];
}
const hillAt = (x, z) => warpAt(x, z)[1];
{ const f = v => v.toFixed(2);
  THREE.ShaderChunk.common += `
float hlBO(float v, float l, inout float n) { float u = v - l, au = abs(u); n = max(n, 1.0 - smoothstep(9.0, 26.0, au)); return u * (1.0 - smoothstep(7.0, 16.0, au)); }
vec3 hlWarp(vec2 p) {
  float dc = max(max(max(-p.x, p.x - ${f(WARP.cx1)}), 0.0), max(max(-p.y, p.y - ${f(WARP.cz1)}), 0.0)), rc = smoothstep(21.0, 126.0, dc);
  float dw = max(max(max(${f(WARP.wx0)} - p.x, p.x - ${f(WARP.wx1)}), 0.0), max(max(${f(WARP.wz0)} - p.y, p.y - ${f(WARP.wz1)}), 0.0));
  float a = rc * (1.0 - smoothstep(0.0, 150.0, dw)) * (1.0 - smoothstep(${f(WARP.ex0)}, ${f(WARP.ex1)}, p.x));
  if (a <= 0.0) return vec3(0.0);
  float fr = smoothstep(26.0, 100.0, abs(p.y - ${f(WARP.rz)}));
  float pH = p.x * 0.0137 + p.y * 0.0035 + 0.4, pV = p.y * 0.0155 + p.x * 0.004 + 1.7, oz = 0.0, nz = 0.0, ox = 0.0, nx = 0.0;
  ${BANK_H.map(l => `oz += hlBO(p.y, ${f(l)}, nz);`).join(' ')}
  ${BANK_V.map(l => `ox += hlBO(p.x, ${f(l)}, nx);`).join(' ')}
  float bank = 0.07 * sin(pH) * oz * (1.0 - nx) + 0.085 * sin(pV) * ox * (1.0 - nz);
  float mW = 1.0 - smoothstep(-260.0, -70.0, p.x), dl = max(max(max(${f(LAKE.x0)} - p.x, p.x - ${f(LAKE.x1)}), 0.0), max(max(${f(LAKE.z0)} - p.y, p.y - ${f(LAKE.z1)}), 0.0)), fl = smoothstep(12.0, 90.0, dl);
  float mt = mW * (24.0 * (0.55 + 0.45 * sin(p.x * 0.019 + p.y * 0.013)) * (0.6 + 0.4 * sin(p.y * 0.021 - p.x * 0.006 + 1.3)) + 3.5 * sin(p.x * 0.047 - p.y * 0.039));
  return vec3(a * (10.0 * sin(pV) + mW * 7.0 * sin(p.y * 0.04 + 0.5)), a * fr * fl * (6.5 * sin(p.x * 0.009 + p.y * 0.004) + 4.2 * sin(p.y * 0.011 - p.x * 0.003 + 2.0) + 1.8 * sin(p.x * 0.021 - p.y * 0.017 + 0.9) + bank + mt), a * (10.0 * sin(pH) + mW * 7.0 * sin(p.x * 0.043 + 1.1)));
}
`;
  THREE.ShaderChunk.project_vertex = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 hlWP = modelMatrix * mvPosition; hlWP.xyz += hlWarp(hlWP.xz);
mvPosition = viewMatrix * hlWP;
gl_Position = projectionMatrix * mvPosition;`;
  // Schutz gegen kaputte Bildpunkte: manche iPhone/iPad-Grafikchips liefern bei winzigen, extrem hellen Glanzpunkten
  // ungültige Werte (NaN/unendlich), die der Leuchteffekt danach zu bunten Sternchen verschmiert. Hier abfangen.
  THREE.ShaderChunk.dithering_fragment += `
  { vec3 hlC = gl_FragColor.rgb; // ein kaputter Kanal macht den ganzen Bildpunkt ungültig (sonst entstehen bunte Punkte)
    if (!(hlC.r >= 0.0 && hlC.r < 60.0 && hlC.g >= 0.0 && hlC.g < 60.0 && hlC.b >= 0.0 && hlC.b < 60.0)) hlC = vec3(0.0);
    gl_FragColor.rgb = hlC; if (!(gl_FragColor.a >= 0.0 && gl_FragColor.a <= 1.0)) gl_FragColor.a = 1.0; }`;
  THREE.ShaderChunk.worldpos_vertex = THREE.ShaderChunk.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition; worldPosition.xyz += hlWarp(worldPosition.xz);');
  // Objekte sind bis zu ~10 m verschoben: Sichtprüfung etwas großzügiger, damit am Bildrand nichts verschwindet
  const fs = THREE.Frustum.prototype.intersectsSphere, sp = new THREE.Sphere();
  THREE.Frustum.prototype.intersectsSphere = function (s) { sp.copy(s); const w = warpAt(s.center.x, s.center.z); sp.center.x += w[0]; sp.center.y += w[1]; sp.center.z += w[2]; sp.radius += 14; return fs.call(this, sp); }; } // Hügel bis 30 m: Kugel an die verbogene Stelle schieben, sonst verschwinden Autos und Teilchen im Bergland
const camSave = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; let camBank = 0;
function warpCamera() { // Kamera an die verbogene Landschaft anpassen (nur zum Zeichnen)
  const p = camera.position; camSave.p.copy(p); camSave.q.copy(camera.quaternion);
  const d = new THREE.Vector3(); camera.getWorldDirection(d); const roll = camera.rotation.z;
  const t = p.clone().addScaledVector(d, 10), wp = warpAt(p.x, p.z), wt = warpAt(t.x, t.z);
  p.x += wp[0]; p.y += wp[1]; p.z += wp[2]; camera.lookAt(t.x + wt[0], t.y + wt[1], t.z + wt[2]);
  { const ph = player.h, rx = Math.cos(ph), rz = -Math.sin(ph), px = player.x, pz = player.z; // Kamera kippt sanft und nur wenig mit der Querneigung unter dem Auto
    const tgt = Math.max(-0.045, Math.min(0.045, -Math.atan((warpAt(px + rx * 3, pz + rz * 3)[1] - warpAt(px - rx * 3, pz - rz * 3)[1]) / 6) * 0.5));
    camBank += (tgt - camBank) * 0.06; camera.rotateZ(camBank); }
  if (running) camera.rotation.z += player.lean * camRoll;
}
function unwarpCamera() { camera.position.copy(camSave.p); camera.quaternion.copy(camSave.q); }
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
const solid = (sx, sz, x, z, small = false, kind = null) => solids.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, small, kind });
// Hecken: man fährt hindurch, dabei fliegt Grünzeug (Raster 20 m für schnelle Suche)
const BRUSH = new Map(), brush = (sx, sz, x, z) => { const k = Math.floor(x / 20) * 10000 + Math.floor(z / 20); if (!BRUSH.has(k)) BRUSH.set(k, []); BRUSH.get(k).push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2 }); };
const tint = () => new THREE.Color().setHSL(rr(0, 1), 0.08, rr(0.75, 1));

function district(bi, bj) {
  if (inIsl(bi, bj)) return bi === ISL.i0 || bi === ISL.i1 || bj === ISL.j0 || bj === ISL.j1 ? 'ibeach' : 'island';
  if (bi >= I1 + BEACH) return 'sea';
  if (bi < I0 || bj < J0 || bj >= J1) return 'out';
  if (bj === RIVER_J) return 'water';
  if (bi >= LAKE.i0 && bi <= LAKE.i1 && bj >= LAKE.j0 && bj <= LAKE.j1 && !((bi === LAKE.i0 || bi === LAKE.i1) && (bj === LAKE.j0 || bj === LAKE.j1))) return 'water'; // Bergsee (Ecken abgerundet)
  if (bi >= I1) return 'beach';
  if (!inCity(bi, bj)) return 'land';
  if (bi === CANAL_I && bj < RIVER_J) return 'water';
  if (bi >= NX0 || bj >= NZ0) return bj > RIVER_J ? 'sued' : 'neu'; // neue Viertel: Neustadt (Glas und Plätze), Südstadt (Wohnblöcke)
  if (bj > RIVER_J) return 'harbor';
  return bi > CANAL_I ? 'east' : 'down';
}
const wet = (bi, bj) => { const d = district(bi, bj); return d === 'water' || d === 'out' || d === 'sea'; };
// Stadtumbau: großer Stadtpark in der Innenstadt und zusammengelegte Blöcke in den anderen Vierteln (weg vom starren Gitter)
const BIGPARK = (bi, bj) => bi >= 1 && bi <= 3 && bj >= 7 && bj <= 9;
const CUT = new Set(), cutK = (h, i, j) => (h ? 1 : 2) * 1e6 + (i + 50) * 1000 + j + 50;
{ for (let i = 1; i <= 3; i++) for (let j = 8; j <= 9; j++) CUT.add(cutK(1, i, j)); // Wege im Park statt Straßen
  for (let i = 2; i <= 3; i++) for (let j = 7; j <= 9; j++) CUT.add(cutK(0, i, j));
  const deg = new Map(), dk = (i, j) => i * 1000 + j, keepNear = (i, j) => Math.abs(i - 6) + Math.abs(j - 6) <= 3 || Math.abs(i - 8) + Math.abs(j - 5) <= 2;
  const hsh = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const okD = d => d === 'sued' || d === 'neu' || d === 'harbor' || d === 'east';
  for (let i = 1; i < NX; i++) for (let j = 1; j < NZ; j++) for (const h of [1, 0]) { // innere Querstraßen zufällig, aber fest, weglassen
    const [ba, bb] = h ? [[i, j - 1], [i, j]] : [[i - 1, j], [i, j]], [na, nb] = h ? [[i, j], [i + 1, j]] : [[i, j], [i, j + 1]];
    if (h ? i >= NX - 1 : j >= NZ - 1) continue;
    if (!okD(district(...ba)) || !okD(district(...bb)) || district(...ba) !== district(...bb)) continue;
    if (h ? j === RIVER_J || j === RIVER_J + 1 : i === CANAL_I || i === CANAL_I + 1) continue;
    if (keepNear(...na) || keepNear(...nb) || hsh(i, j, h) > 0.3) continue;
    if ((deg.get(dk(...na)) || 0) || (deg.get(dk(...nb)) || 0)) continue; // jede Kreuzung verliert höchstens eine Straße
    CUT.add(cutK(h, i, j)); deg.set(dk(...na), 1); deg.set(dk(...nb), 1); } }
// Straßenabschnitte zwischen Kreuzungen: liegt einer im Wasser, gibt es ihn nicht (außer Brücken)
// In der Stadt gibt es jeden Abschnitt; im Umland nur die Landstraßen und den Autobahnring
const segH = (i, j) => {
  if (i >= I1 && i < ISL.i1) { // Inselbrücke und Inselstraßen
    if (j === ISL.bj) return islBridge(i, j) ? 'bridge' : 'road';
    return (j === ISL.j0 + 1 || j === ISL.j1) && i > ISL.i0 ? 'road' : 'none'; }
  if (i < I0 || i >= I1 || j < J0 || j > J1 || CUT.has(cutK(1, i, j))) return 'none';
  const w = wet(i, j - 1) && wet(i, j);
  if (inCity(i, j - 1) || inCity(i, j)) return w ? (i === CANAL_I && BR_H.has(j) ? 'bridge' : 'none') : 'road';
  return !landH(i, j) ? 'none' : w ? 'bridge' : 'road';
};
const segV = (i, j) => {
  if (i > I1) return (i === ISL.i0 + 1 || i === ISL.i1 || i === ISL.mi) && j > ISL.j0 && j < ISL.j1 ? 'road' : 'none';
  if (j < J0 || j >= J1 || i < I0 || i > I1 || CUT.has(cutK(0, i, j))) return 'none';
  const w = wet(i - 1, j) && wet(i, j);
  if (inCity(i - 1, j) || inCity(i, j)) return w ? (j === RIVER_J && BR_V.has(i) ? 'bridge' : 'none') : 'road';
  return !landV(i, j) ? 'none' : w ? 'bridge' : 'road';
};
const cityNode = (i, j) => inCity(i - 1, j - 1) || inCity(i, j - 1) || inCity(i - 1, j) || inCity(i, j);
const edgesOf = (i, j) => [[i + 1, j, segH(i, j)], [i - 1, j, segH(i - 1, j)], [i, j + 1, segV(i, j)], [i, j - 1, segV(i, j - 1)]].filter(e => e[2] !== 'none');
const validNode = (i, j) => i >= I0 && j >= J0 && i <= IX && j <= J1 && edgesOf(i, j).length > 0;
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
const MAP_BLD = []; // Gebäude-Grundrisse für die Stadtkarte
function building(x, z, fx, fz, h, onSkyline, signChance = 0.45) {
  // Grundriss mit runden Ecken; hohe Türme teils als Kapsel/Walze und mit Stufenkrone (eigener Zufallsstrom, Layout bleibt gleich)
  const mn = Math.min(fx, fz), tall = h >= 36 && mn >= 9, rd = rndD(), rd2 = rndD();
  const rad = tall && rd < 0.4 ? mn / 2 : Math.max(0.9, Math.min(2.4, mn * (0.1 + 0.08 * rd2))), cc = rad * (1 - Math.SQRT1_2);
  MAP_BLD.push([x, z, fx, fz, h, rad]);
  const k = Math.floor(rnd() * 4), ou = Math.floor(rnd() * 8) / 8, ov = Math.floor(rnd() * 8) / 8;
  const fuv = (w, hh, u0, v0) => (kind, a, bb) => kind === 'side' ? [a / (3 * WIN_COLS) + u0, bb * (hh - 1) / (3.5 * WIN_ROWS) + v0] : [0.005, 0.005];
  facades[k].prism(fx, fz, h, x, h / 2, z, tint(), rad, fuv(0, h, ou, ov));
  if (tall && rd2 > 0.45) { const ch = Math.min(26, h * 0.2), cw = fx * 0.72, cd = fz * 0.72, k2 = Math.floor(rnd() * 4); // Stufenkrone
    facades[k2].prism(cw, cd, ch, x, h + ch / 2, z, tint(), Math.min(rad, Math.min(cw, cd) / 2), fuv(0, ch + 1, ou, ov)); plain.prism(cw + 0.4, cd + 0.4, 0.4, x, h + 0.2, z, lin(0x55534f), Math.min(rad + 0.2, Math.min(cw, cd) / 2)); }
  if (!onSkyline) {
    const so = Math.floor(rnd() * 3) / 3; shops.prism(fx + 0.3, fz + 0.3, 4.4, x, 2.2, z, W1, rad + 0.15, (kind, a, bb) => kind === 'side' ? [a / 12 + so, bb] : [0.01, 0.98]);
    plain.prism(fx + 0.7, fz + 0.7, 0.35, x, 4.55, z, lin(0x6c6a66), rad + 0.35); // Gesims über den Läden
    if (h > 12) plain.prism(fx + 0.5, fz + 0.5, 0.25, x, h - 3.4, z, lin(0x55534f), rad + 0.25);
  }
  if (rnd() < 0.6) plain.box(fx * rr(0.3, 0.6), rr(1.5, 4), fz * rr(0.3, 0.6), x + rr(-2, 2), h + 1.2, z + rr(-2, 2), lin(0x1c1b22));
  plain.prism(fx + 0.4, fz + 0.4, 0.5, x, h + 0.25, z, lin(0x121118), rad + 0.2);
  if (onSkyline) { if (rnd() < 0.5) addGlow(0.5, 0.5, 0.5, x, h + 5, z, 1, 0.1, 0.1, 3); return; }
  solid(fx, fz, x, z);
  for (let k = 0, n = Math.floor(rnd() * 4); k < n; k++) addProp('ac', x + rr(-fx / 2 + 1.2, fx / 2 - 1.2), h + 0.5, z + rr(-fz / 2 + 1.2, fz / 2 - 1.2), rnd() < 0.5 ? 0 : Math.PI / 2);
  if (h < 40 && rnd() < 0.25) addProp('tank', x + rr(-2, 2), h + 0.5, z + rr(-2, 2), 0, 0.9);
  if (h < 34 && rnd() < 0.45) balconies(x, z, fx, fz, h);
  const ds = rnd() < 0.5 ? 1 : -1; plain.box(1.8, 2.5, 0.12, x + rr(-fx / 4, fx / 4), 1.25, z + ds * (fz / 2 + 0.05), lin(0x3a2a20));
  const n = pick(NEON), hx = fx / 2, hz = fz / 2;
  if (h > 14 && rnd() < 0.12) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addGlow(0.16, h, 0.16, x + sx * (hx - cc + 0.06), h / 2, z + sz * (hz - cc + 0.06), ...n, 2.2);
    addPool(3.5, 3.5, x + sx * (hx + 1.2), z + sz * (hz + 1.2), ...n);
  }
  if (rnd() < 0.3) { addGlow(fx + 0.5, 0.18, 0.18, x, h + 0.5, z + hz + 0.2, ...n, 2.2); addGlow(fx + 0.5, 0.18, 0.18, x, h + 0.5, z - hz - 0.2, ...n, 2.2); }
  for (const side of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (rnd() < signChance) sign(x, z, fx, fz, h, side, n);
}
function trees(cx, cz, count, spread) {
  for (let t = 0; t < count; t++) { const px = cx + rr(-spread, spread), pz = cz + rr(-spread, spread), s = rr(2.2, 3.4);
    treeList.push([px, pz, rnd() < 0.5 ? 1 : 0, s / 2.8, rnd()]); solid(0.8, 0.8, px, pz, true, 'tree'); }
}
function park(cx, cz) {
  grass.prism(BLOCK - 3, BLOCK - 3, 0.25, cx, 0.12, cz, W1, 6, (kind, a, b) => kind === 'top' ? [a / 5, b / 5] : [0.005, 0.005]); trees(cx, cz, 6, BLOCK / 2 - 3);
  for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) { if (k === 0) continue; brush(3.4, 0.9, cx + k * 3.6, cz + s * (BLOCK / 2 - 2.2)); brush(0.9, 4, cx + s * (BLOCK / 2 - 2.2), cz + k * 4.2); addProp('hedge', cx + k * 4.2, 0.2, cz + s * (BLOCK / 2 - 2.2), 0); addProp('hedge', cx + s * (BLOCK / 2 - 2.2), 0.2, cz + k * 4.2, Math.PI / 2); }
  const n = pick(NEON); addGlow(0.3, 4, 0.3, cx, 2, cz, ...n, 2.5); addPool(10, 10, cx, cz, ...n);
}
function house(x, z, farm = false) { // Ostviertel: kleine Häuser mit warmem Licht; auf dem Hof mit Ziegel-Satteldach
  const w = rr(7, 8.5), d = rr(7, 8.5), h = rr(5, 8);
  facades[Math.floor(rnd() * 4)].box(w, h, d, x, h / 2, z, new THREE.Color().setHSL(rr(0.02, 0.12), 0.35, rr(0.7, 1)), facadeUV(w, h, d, Math.floor(rnd() * 8) / 8, Math.floor(rnd() * 8) / 8));
  if (farm) { const rh = w * 0.32, gc = lin(0xcfc4ad); addPropM('hroof', x, h, z, 0, w, w, d, new THREE.Color(0.62, 0.34, 0.24).multiplyScalar(0.75 + rndD() * 0.35));
    for (const sz of [-1, 1]) { const zz = z + sz * d / 2, A = new THREE.Vector3(x - w / 2, h, zz), B = new THREE.Vector3(x + w / 2, h, zz), T = new THREE.Vector3(x, h + rh, zz), nrm = new THREE.Vector3(0, 0, sz);
      plain.quad(sz > 0 ? [A, B, T, T] : [B, A, T, T], nrm, [[0, 0], [1, 0], [0.5, 1], [0.5, 1]], gc); }
    plain.box(0.6, 1.6, 0.6, x + w * 0.22, h + rh * 0.75, z + d * 0.2, lin(0x5a3a30)); } // Schornstein
  else { plain.box(w + 0.8, 0.6, d + 0.8, x, h + 0.3, z, lin(0x3a1f1a)); plain.box(w * 0.6, 1.2, d * 0.6, x, h + 1.2, z, lin(0x2c1714)); }
  solid(w, d, x, z);
  if (rnd() < 0.4) balconies(x, z, w, d, h + 2);
  plain.box(1.4, 2.3, 0.1, x, 1.15, z + d / 2 + 0.04, lin(0x4a2e1e));
  addGlow(1.2, 2.0, 0.1, x + 1.5, 1.0, z + d / 2 + 0.05, 1, 0.7, 0.35, 1.4); addPool(4, 4, x, z + d / 2 + 2, 1, 0.6, 0.25);
}
const CONT = [0xb03a2e, 0x1f5fa8, 0x2e8b57, 0xd98a1c, 0x6d6d78, 0x8a2be2, 0xc9c9c9];
function containers(cx, cz, yard = true) {
  for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
    if (rnd() < 0.18) { if (rnd() < 0.5) addProp('pallets', cx + c * 7.4 + rr(-2, 2), 0, cz + r * 6 + 1, rr(0, 3)); continue; }
    const x = cx + c * 7.4, z = cz + r * 6 - 0.6, stack = 1 + Math.floor(rnd() * 3);
    for (let s = 0; s < stack; s++) addProp('cont', x + (s % 2 ? 0.08 : 0), s * 2.6, z, rnd() < 0.5 ? 0 : Math.PI, 1, pick(CONT));
    for (let s = 0; s < stack; s++) if (rnd() < 0.6) addProp('cont', x, s * 2.6, z + 2.5, rnd() < 0.5 ? 0 : Math.PI, 1, pick(CONT));
    solid(6.4, 5.4, x, z + 1.25);
  }
  if (yard) {
    addProp('forklift', cx + rr(-8, 8), 0, cz + BLOCK / 2 - 2.2, rr(0, 6.28));
    for (let k = 0; k < 2; k++) addProp('pallets', cx + rr(-9, 9), 0, cz - BLOCK / 2 + 1.8, rr(0, 3));
    for (const s of [-1, 1]) for (let t = -(BLOCK / 2 - 1.5); t <= BLOCK / 2 - 1.5; t += 3) { addProp('fence', cx + t, 0, cz + s * (BLOCK / 2 - 0.7), 0); addProp('fence', cx + s * (BLOCK / 2 - 0.7), 0, cz + t, Math.PI / 2); }
    for (const s of [-1, 1]) { solid(BLOCK - 1, 0.3, cx, cz + s * (BLOCK / 2 - 0.7)); solid(0.3, BLOCK - 1, cx + s * (BLOCK / 2 - 0.7), cz); }
  }
  addGlow(0.4, 0.4, 0.4, cx, 9, cz, 1, 0.55, 0.15, 3); addPool(16, 16, cx, cz, 1, 0.5, 0.15);
}
function warehouse(cx, cz) {
  const w = BLOCK - 4, d = rr(13, 19), h = rr(8, 13), col = lin(pick([0x3b4250, 0x4a3b36, 0x2f3d3a, 0x45404f]));
  const tc = new THREE.Color().setHSL(rr(0, 1), rr(0, 0.12), rr(0.75, 1));
  whs.box(w, h, d, cx, h / 2, cz, tc, (f, u, v) => f === 2 || f === 3 ? [0.5, 0.2] : [u * (f < 2 ? d : w) / 24, v * h / 12 * 1.0 + (1 - h / 12)]); solid(w, d, cx, cz);
  for (let s = -1; s <= 1; s += 2) { // Rolltore und Beleuchtung
    for (let k = -1; k <= 1; k++) { const o = Math.floor(rnd() * 4) / 4; doors.box(4.4, 5, 0.2, cx + k * 6.6, 2.5, cz + s * (d / 2 + 0.06), W1, (f, u, v) => [o + u * 0.25, v]); }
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


// ---------------------------------------------------------------- Umland
const fieldTex = canvasTex(256, 256, (g, w, h) => { // Ackerfurchen (Farbe kommt pro Feld)
  g.fillStyle = '#c4c4bc'; g.fillRect(0, 0, w, h); const R = Math.random;
  for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 4, 0, 2, h); }
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,240'},${R() * 0.18})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 3); }
});
fieldTex.wrapS = fieldTex.wrapT = THREE.RepeatWrapping;
const fields = [new Merger(true), new Merger(true), new Merger(true)], meadow = new Merger(true), forestG = new Merger(true);
// Dreiecksprisma für Satteldächer (Grundfläche 1 x 1, Höhe 1, First entlang z)
const G_PRISM = (() => { const a = [-0.5, 0], b = [0.5, 0], c = [0, 1], P = [];
  const tri = (p, q, r, z) => P.push(p[0], p[1], z, q[0], q[1], z, r[0], r[1], z);
  tri(a, b, c, 0.5); tri(b, a, c, -0.5);
  for (const [p, q] of [[b, c], [c, a], [a, b]]) P.push(p[0], p[1], 0.5, p[0], p[1], -0.5, q[0], q[1], -0.5, p[0], p[1], 0.5, q[0], q[1], -0.5, q[0], q[1], 0.5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
defProp('cpine', [[G_CYL6, [0, 1.2, 0], [0.22, 2.4, 0.22], 0, 0x4a3526], [G_CONE, [0, 3.7, 0], [2.4, 4.2, 2.4], 0, 0x1f4224], [G_CONE, [0, 5.7, 0], [1.8, 3.6, 1.8], 0, 0x24492a], [G_CONE, [0, 7.5, 0], [1.1, 2.8, 1.1], 0, 0x2a5230]], { range: 330, min: 110, rough: 0.9, flat: true });
defProp('cleaf', [[G_CYL6, [0, 1.6, 0], [0.25, 3.2, 0.25], 0, 0x4a3526], [G_ICO, [0, 4.6, 0], [2.6, 2.2, 2.6], 0, 0x3f6a2a], [G_ICO, [0.9, 5.6, 0.4], [1.7, 1.5, 1.7], 0, 0x4a7530], [G_ICO, [-0.8, 5.3, -0.6], [1.6, 1.4, 1.6], 0, 0x3a6326]], { range: 330, min: 110, rough: 0.9, flat: true });
defProp('bale', [[G_CYL, [0, 0.75, 0], [0.75, 1.2, 0.75], [0, 0, Math.PI / 2], 0xf0d080]], { range: 140, map: natTex(NAT.straw_d, 2, 1), rough: 1 }); // Strohballen mit Stroh-Foto
defProp('silo', [[G_CYL, [0, 6, 0], [1.6, 12, 1.6], 0, 0xc4c8cc], [G_CONE, [0, 12.8, 0], [1.7, 1.6, 1.7], 0, 0x8a8f96], [G_CYL, [0, 3, 0], [1.63, 0.15, 1.63], 0, 0x6a6e74], [G_CYL, [0, 7, 0], [1.63, 0.15, 1.63], 0, 0x6a6e74], [G_BOX, [0, 6.5, 1.62], [0.5, 13, 0.06], 0, 0x55595e]], { range: 330, metal: 0.55, rough: 0.45, map: natTex(NAT.iron_d, 5, 6), nmap: natTex(NAT.iron_n, 5, 6, false) }); // Wellblech-Silo mit Ringen und Leiter
// Satteldach als zwei Dachflächen mit Überstand (Ober- und Unterseite), UVs in Metern / 3
function roofGeo(w, h, len, ov = 0.4) {
  const P = [], N = [], U = [], hw = w / 2 + ov, rise = h * hw / (w / 2), sl = Math.hypot(hw, rise), L = len / 2 + ov;
  for (const sd of [-1, 1]) { const nx = sd * rise / sl, ny = hw / sl, e = [sd * hw, h - rise], r = [0, h];
    const q = [[e[0], e[1], -L, 0, 0], [e[0], e[1], L, len / 3, 0], [r[0], r[1], L, len / 3, sl / 3], [r[0], r[1], -L, 0, sl / 3]];
    const up = sd > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of up) { P.push(q[i][0], q[i][1] + 0.02, q[i][2]); N.push(nx, ny, 0); U.push(q[i][3], q[i][4]); }
    for (const i of up.slice().reverse()) { P.push(q[i][0], q[i][1] - 0.02, q[i][2]); N.push(-nx, -ny, 0); U.push(q[i][3], q[i][4]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
// Scheune: rote Bretterwand (Foto), Giebel aus Brettern, Wellblechdach mit Überstand
defProp('barn', [[G_BOX, [0, 2.75, 0], [9, 5.5, 14], 0, 0xb03c2a], [G_PRISM, [0, 5.5, 0], [9, 3.3, 14], 0, 0xb03c2a], [G_BOX, [0, 2, 7.03], [4, 4, 0.1], 0, 0x6a4a30], [G_BOX, [0, 2, -7.03], [4, 4, 0.1], 0, 0x6a4a30],
  [G_BOX, [0, 0.25, 0], [9.06, 0.5, 14.06], 0, 0x6a6660]], { range: 330, rough: 0.85, map: natTex(NAT.plank_d, 4, 1), nmap: natTex(NAT.plank_n, 4, 1, false) });
defProp('barnRoof', [[roofGeo(9, 3.3, 14.8, 0.5), [0, 5.5, 0], [1, 1, 1], 0, 0xd8d8d4]], { range: 330, rough: 0.55, metal: 0.3, map: natTex(NAT.roofm_d), nmap: natTex(NAT.roofm_n, 1, 1, false) });
// Ziegeldach der Bauernhäuser (Größe pro Haus über die Instanz-Matrix)
defProp('hroof', [[roofGeo(1, 0.32, 1, 0.06), [0, 0, 0], [1, 1, 1], 0, W1]], { range: 330, rough: 0.8, map: natTex(NAT.tile_d, 3, 3), nmap: natTex(NAT.tile_n, 3, 3, false) });
function addPropM(name, x, y, z, ry, sx, sy, sz, color) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
  PROPS[name].list.push({ x, z, m, c: color || new THREE.Color(1, 1, 1) });
}

defProp('post', [[G_BOX, [0, 0.5, 0], [0.12, 1.0, 0.12], 0, 0xf0f0f0], [G_BOX, [0, 0.82, 0], [0.13, 0.2, 0.13], 0, 0x111111]], { range: 110, cast: false });
const FIELD_COLS = [0xc9a844, 0xa6b04a, 0x6f8a32, 0x7a5a3c, 0xd2b65a, 0x5c7a2c, 0x8f6a44].map(lin);
// Acker-Art je Farbe (0 Erde, 1 Getreide, 2 grünes Feld) und Tönung auf dem Foto
const FIELD_TYPE = [1, 2, 2, 0, 1, 2, 0], FIELD_TINT = [[1, 0.95, 0.85], [1.12, 1.08, 0.7], [1, 1, 1], [0.8, 0.78, 0.76], [1.1, 1.05, 0.95], [0.78, 0.86, 0.8], [1.05, 1, 0.95]].map(c => new THREE.Color(...c));
let seedD = 4242; const rndD = () => (seedD = (seedD * 16807) % 2147483647) / 2147483647; // eigener Zufall für Deko, damit die übrige Welt gleich bleibt
function cTree(x, z, pine, hard = true) {
  const ry = rr(0, 6.28), s = rr(0.8, 1.25), c = new THREE.Color().setHSL(rr(0.2, 0.33), rr(0.2, 0.5), rr(0.7, 1)), r = rndD(), sn = s * (pine ? 1.05 : 1.15);
  addProp(pine ? 'cpine' : 'cleaf', x, 0, z, ry, s, c);
  addProp(pine ? 'pineN' : 'oakN', x, 0, z, ry, sn); addProp(pine ? 'pineLeafN' : 'oakLeafN', x, 0, z, ry, sn, new THREE.Color(0.8 + r * 0.3, 0.88 + r * 0.22, 0.75 + (1 - r) * 0.2));
  solid(0.9, 0.9, x, z, true, 'tree'); // jeder Baum ist ein Hindernis, auch Alleebäume und Bäume am Waldrand
}
function pasture(cx, cz, sides) { // Weidezaun am Rand des Blocks; Lücke in der Mitte jeder Seite als Tor
  const e = BLOCK / 2 - 1.5, first = Math.floor(rndD() * 4); // innen hinter der Leitplanke
  for (let q = 0; q < sides; q++) { const sd = (first + q) % 4, sx = sd === 0 ? -1 : sd === 1 ? 1 : 0, sz = sd === 2 ? -1 : sd === 3 ? 1 : 0;
    for (let t = -(BLOCK / 2 - 3); t <= BLOCK / 2 - 3; t += 3) { if (Math.abs(t) < 2) continue;
      const x = cx + sx * e + (sz ? t : 0), z = cz + sz * e + (sx ? t : 0), ry = sx ? Math.PI / 2 : 0;
      addProp('wfence', x, 0, z, ry + (rndD() - 0.5) * 0.03, 1, new THREE.Color().setScalar(0.75 + rndD() * 0.3)); solid(sx ? 0.3 : 3, sx ? 3 : 0.3, x, z, true, 'fence'); solids[solids.length - 1].prop = PROPS.wfence.list[PROPS.wfence.list.length - 1]; solids[solids.length - 1].ry = ry; } }
}
function farm(cx, cz) {
  const ox = rnd() < 0.5 ? -1 : 1, oz = rnd() < 0.5 ? -1 : 1;
  plain.box(BLOCK - 4, 0.12, BLOCK - 6, cx, 0.08, cz, lin(0x6b6459)); // Hofplatz
  house(cx + ox * 6.3, cz + oz * 6, true);
  const bx = cx - ox * 6.8, bz = cz; addProp('barn', bx, 0, bz, 0, 1, new THREE.Color().setScalar(rr(0.75, 1))); solid(9, 14, bx, bz);
  const sx = cx + ox * 9, sz = cz - oz * 8.5; addProp('silo', sx, 0, sz); solid(3.2, 3.2, sx, sz);
  for (let n = 0; n < 3; n++) { const x = cx + ox * rr(-2, 4), z = cz - oz * rr(7, 10.3); addProp('bale', x, 0, z, rr(0, 3)); solid(1.6, 1.6, x, z, true, 'bale'); }
  addGlow(0.4, 0.4, 0.4, bx, 5.6, bz + 7.2, 1, 0.75, 0.4, 2.5); addPool(10, 10, bx, bz + 10, 1, 0.65, 0.3);
}
// Zusammenhängende Zonen: weiches Rauschen entscheidet, wo Wald und wo Felder liegen (keine Flickenteppich-Blöcke)
const zh2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const zn2 = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (zh2(ix, iy) * (1 - ux) + zh2(ix + 1, iy) * ux) * (1 - uy) + (zh2(ix, iy + 1) * (1 - ux) + zh2(ix + 1, iy + 1) * ux) * uy; };
const ZONE = new Map(), zoneOf = (bi, bj) => ZONE.get(bi * 1000 + bj);
// Hochstraßen: geschwungene, befahrbare Brückenstrecken [x, z, Höhe]; die Physik fragt deckAt() nach der Fahrbahnhöhe
const DECK_W = 11, DECK_ROUTES = (() => { const DX = (NX - 19) * CELL, DZ = (NZ - 21) * CELL;
  // A: Westtangente parallel zur Stadt, an beiden Enden große Schleifen hinunter zur Autobahn
  const A = [[-417, -20, 0], [-414, -95, 0.4], [-408, -160, 3], [-392, -215, 6], [-360, -255, 8.5], [-310, -272, 9.5], [-262, -255, 10], [-236, -215, 10], [-231, -150, 10],
    [-231, 100, 10], [-231, 400, 10], [-231, 650, 10], [-231, 960 + DZ, 10],
    ...[[-231, 1030, 10], [-236, 1095, 10], [-262, 1135, 10], [-310, 1152, 9.5], [-360, 1135, 8.5], [-392, 1095, 6], [-408, 1040, 3], [-414, 975, 0.4], [-417, 900, 0]].map(([x, z, h]) => [x, z + DZ, h])];
  // B: Nordtangente; im Westen eine Spirale (eine volle Runde) vom Landstraßenring hinauf, im Osten über die Küstenautobahn hinunter an den Strand
  const B = [[-185, -168, 0], [-140, -170, 0.6]], cx = -95, cz = -214, R = 32;
  for (let k = 0; k <= 24; k++) { const th = Math.PI / 2 - k / 24 * Math.PI * 2; B.push([cx + R * Math.cos(th), cz + R * Math.sin(th), 1.6 + 8.6 * k / 24]); }
  B.push([-40, -186, 10.4], [5, -205, 10.5], [60, -229, 10.5], [140, -231, 10.5], [400, -231, 10.5], [700, -231, 10.5],
    ...[[1000, -231, 10.5], [1120, -228, 10.5], [1190, -214, 10.5], [1245, -190, 9.5], [1282, -150, 7], [1296, -95, 3.5], [1298, -40, 0.8], [1298, 15, 0]].map(([x, z, h]) => [x + DX, z, h]));
  return [A, B];
})();
const DECKS = DECK_ROUTES.map(pts => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z, h]) => new THREE.Vector3(x, h, z)), false, 'centripetal');
  const n = Math.ceil(c.getLength() / 4); return c.getSpacedPoints(n).map(v => [v.x, v.z, Math.max(0, v.y)]); });
const DECK_SEGS = [], DECK_GRID = new Map();
for (const P of DECKS) for (let k = 0; k < P.length - 1; k++) { const [ax, az, ha] = P[k], [bx, bz, hb] = P[k + 1], L = Math.hypot(bx - ax, bz - az);
  const sg = { ax, az, ha, hb, L, tx: (bx - ax) / L, tz: (bz - az) / L }; DECK_SEGS.push(sg);
  for (let i = Math.floor((Math.min(ax, bx) - DECK_W) / CELL); i <= Math.floor((Math.max(ax, bx) + DECK_W) / CELL); i++)
    for (let j = Math.floor((Math.min(az, bz) - DECK_W) / CELL); j <= Math.floor((Math.max(az, bz) + DECK_W) / CELL); j++) { const key = i * 1000 + j; if (!DECK_GRID.has(key)) DECK_GRID.set(key, []); DECK_GRID.get(key).push(sg); } }
// Abstand zur Mittellinie (zum nächsten Punkt des Abschnitts, auch außen in Kurven lückenlos), Vorzeichen = Seite
const deckProj = (sg, x, z) => { const rx = x - sg.ax, rz = z - sg.az, tr = rx * sg.tx + rz * sg.tz, t = Math.max(0, Math.min(sg.L, tr)), qx = rx - sg.tx * t, qz = rz - sg.tz * t, d = Math.hypot(qx, qz) || 1e-6, side = (-rx * sg.tz + rz * sg.tx) < 0 ? -1 : 1;
  return [t, d * side, sg.ha + (sg.hb - sg.ha) * t / sg.L, tr, qx / d, qz / d]; };
// Höchste Hochstraßen-Fläche unter (oder knapp über) dem Auto; Autos darunter fahren einfach weiter
function deckAt(x, z, cy) {
  const L = DECK_GRID.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); if (!L) return 0; let h = 0;
  for (const sg of L) { const [t, sd, hh] = deckProj(sg, x, z); if (Math.abs(sd) > DECK_W / 2) continue; if (hh <= cy + 0.6 && hh > h) h = hh; }
  return h; }
const groundAt = (x, z, cy) => Math.max(RAMPS.length ? rampAt(x, z) : 0, deckAt(x, z, cy || 0));
// Leitwand: hält Autos oben auf der Hochstraße
function deckRail(c, fx, fz) {
  const cy = c.y || 0; if (cy < 0.9) return; // ganz unten an den Enden keine Leitwand: dort geht es ebenerdig weiter
  let hitN = null;
  for (const [o, R] of [[0, 1.05], [1.3, 1.0], [-1.3, 1.0]]) { // Mitte, Front, Heck: die ganze Karosserie bleibt vor der Leitwand
    const px = c.x + fx * o, pz = c.z + fz * o, L = DECK_GRID.get(Math.floor(px / CELL) * 1000 + Math.floor(pz / CELL)); if (!L) continue;
    let best = null;
    for (const sg of L) { const P = deckProj(sg, px, pz); if (Math.abs(P[2] - cy) > 1.5 || Math.abs(P[1]) > DECK_W / 2 + 3) continue; if (!best || Math.abs(P[1]) < Math.abs(best[1])) best = P; }
    if (!best || best[2] < 1.2) continue; const lim = DECK_W / 2 - 0.45 - R, ex = Math.abs(best[1]) - lim; if (ex <= 0) continue;
    c.x -= best[4] * ex; c.z -= best[5] * ex; if (!hitN) hitN = [best[4], best[5]];
  }
  if (!hitN) return; const [nx, nz] = hitN; // nach außen
  const vn = (fx * c.speed + c.lx) * nx + (fz * c.speed + c.lz) * nz;
  if (vn > 0) { if (c === player) sfx.scrape && sfx.scrape(Math.abs(c.speed)); if (c === player && vn > 5) { G.shake = Math.min(0.4, vn * 0.03); sfx.impact ? sfx.impact(vn * 1.4, 'rail') : sfx.thud(Math.min(8, vn)); sparks(c.x + nx * 1.2, c.z + nz * 1.2, Math.min(16, vn | 0)); } hit(c, -nx, -nz, fx, fz, null); }
}
const DECK_BLOCKS = new Set(); for (const sg of DECK_SEGS) for (let t = 0; t <= sg.L; t += 3) for (const o of [-DECK_W, 0, DECK_W]) DECK_BLOCKS.add(Math.floor((sg.ax + sg.tx * t - sg.tz * o) / CELL) * 1000 + Math.floor((sg.az + sg.tz * t + sg.tx * o) / CELL));
const underDeck = (x, z, m = 2) => { const L = DECK_GRID.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); if (!L) return false;
  for (const sg of L) { const [t, sd] = deckProj(sg, x, z); if (Math.abs(sd) < DECK_W / 2 + m) return true; } return false; };
function pickZone(bi, bj, dCity) {
  const n = zn2(bi / 3.3 + 11.3, bj / 3.3 + 5.1) * 0.75 + zn2(bi / 1.3 + 3.7, bj / 1.3 + 9.2) * 0.25, h = zh2(bi * 1.7 + 0.3, bj * 2.9 + 0.7);
  if (dCity === 0 && h < 0.8) return h < 0.1 ? 'ind' : 'suburb';   // Vorstadt direkt am Stadtrand
  if (dCity === 1 && h < 0.35) return 'suburb';
  if (n > 0.6 && dCity > 1) return 'forest';
  if (bi <= -6 && dCity > 1) return n > 0.32 || h > 0.75 ? 'forest' : 'meadow'; // Bergland: Bergwald und Almwiesen statt Äcker
  if (h > 0.91) return 'farm';
  if (n > 0.55) return 'meadow';
  return 'field';
}
function suburb(cx, cz) { // Einfamilienhäuser mit Garten und Hecke: weicher Übergang von der Stadt ins Grüne
  for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.85) { house(cx + ox * 6.2, cz + oz * 6.2); if (rnd() < 0.5) cTree(cx + ox * 10.3, cz + oz * 2.5, false); }
  for (const s of [-1, 1]) for (let t = -10; t <= 10; t += 4) if (Math.abs(t) > 2) addProp('hedge', cx + t, 0.05, cz + s * (BLOCK / 2 - 1.7), 0);
}
function countryBlock(bi, bj) {
  const cx = (bi + 0.5) * CELL, cz = (bj + 0.5) * CELL, k0 = rnd(), along = rnd() < 0.5;
  const dCity = Math.max(-1 - bi, bi - NX, -1 - bj, bj - NZ); // 0 = direkt an der Stadt
  const uvG = (f, u, v) => [(cx + (u - 0.5) * BLOCK) / 5, (cz + (v - 0.5) * BLOCK) / 5];
  const z = DECK_BLOCKS.has(bi * 1000 + bj) ? (dCity === 0 ? 'meadow' : 'field') : pickZone(bi, bj, dCity); ZONE.set(bi * 1000 + bj, z); // unter Hochstraßen keine Häuser und Wälder
  const k = z === 'ind' ? 0.01 : z === 'field' ? 0.3 : z === 'forest' ? 0.6 : z === 'farm' ? 0.8 : 0.9; // altes Schema weiterverwenden
  let open = true;
  if (z === 'suburb') { meadow.box(BLOCK, 0.1, BLOCK, cx, 0, cz, W1, uvG); suburb(cx, cz); return; }
  if (k < 0.08) { plain.box(BLOCK, 0.1, BLOCK, cx, 0, cz, lin(0x4a4946)); warehouse(cx, cz); open = false; } // Gewerbe am Stadtrand
  else if (k < 0.46) { // Acker: Nachbarfelder haben ähnliche Frucht
    const fk = Math.min(FIELD_COLS.length - 1, Math.floor(zn2(bi / 2.2 + 40.5, bj / 2.2 + 7.7) * FIELD_COLS.length * 1.3) % FIELD_COLS.length); fields[FIELD_TYPE[fk]].box(BLOCK, 0.1, BLOCK, cx, 0, cz, FIELD_TINT[fk], (f, u, v) => along ? [u * BLOCK / 20, v * BLOCK / 20] : [v * BLOCK / 20, u * BLOCK / 20]);
    if (rnd() < 0.25) for (let n = 0, m = 3 + Math.floor(rnd() * 5); n < m; n++) { const x = cx + rr(-9.5, 9.5), z = cz + rr(-9.5, 9.5); addProp('bale', x, 0, z, rr(0, 3)); solid(1.6, 1.6, x, z, true, 'bale'); }
  } else if (k < 0.74) { // Wald
    forestG.box(BLOCK, 0.1, BLOCK, cx, 0, cz, W1, uvG); open = false;
    const pf = zn2(bi / 4 + 70, bj / 4 + 3) < 0.5 ? 0.85 : 0.35; // Nadel- oder Laubwald, in großen Flecken
    for (let a = -1.5; a <= 1.5; a++) for (let b = -1.5; b <= 1.5; b++) if (rnd() < 0.85) cTree(cx + a * 6 + rr(-2, 2), cz + b * 6 + rr(-2, 2), rnd() < pf);
  } else if (k < 0.85) { meadow.box(BLOCK, 0.1, BLOCK, cx, 0, cz, W1, uvG); farm(cx, cz); pasture(cx, cz, 2); open = false; } // Bauernhof
  else { meadow.box(BLOCK, 0.1, BLOCK, cx, 0, cz, W1, uvG); if (rndD() < 0.7) pasture(cx, cz, 4);
    const rs = [[0, -1, segH(bi, bj), hwH(bj)], [0, 1, segH(bi, bj + 1), hwH(bj + 1)], [-1, 0, segV(bi, bj), hwV(bi)], [1, 0, segV(bi + 1, bj), hwV(bi + 1)]].filter(q => q[2] === 'road' && !q[3]);
    if (rs.length && rndD() < 0.4) { const q = rs[Math.floor(rndD() * rs.length)]; ramp(cx + q[0] * 6, cz + q[1] * 6, -q[0], -q[1], 8, 5, 2.4, false); } // Holzrampe auf der Wiese, Anfahrt von der Straße durchs Tor
    else for (let n = 0, m = 1 + Math.floor(rnd() * 4); n < m; n++) cTree(cx + rr(-9.5, 9.5), cz + rr(-9.5, 9.5), rnd() < 0.3); } // Wiese
  if (!open) return;
  if (z === 'meadow') return; // Wiesen bleiben offen
  // Allee entlang der Landstraßen (an der Autobahn stehen Leitplanken)
  for (const [sx, sz, kind, hw] of [[0, -1, segH(bi, bj), hwH(bj)], [0, 1, segH(bi, bj + 1), hwH(bj + 1)], [-1, 0, segV(bi, bj), hwV(bi)], [1, 0, segV(bi + 1, bj), hwV(bi + 1)]])
    if (kind === 'road' && !hw) for (let t = -10; t <= 10; t += 6.6) if (rnd() < 0.8) cTree(cx + sx * (BLOCK / 2 - 1.6) + (sz ? t : 0), cz + sz * (BLOCK / 2 - 1.6) + (sx ? t : 0), false);
}

// --- Blöcke
const waterQuads = [], landQuads = [];
// ---------------------------------------------------------------- Rampen und Baustellen
// Rampe: (x, z) = Fuß, (dx, dz) = Richtung bergauf; die Fahrphysik fragt rampAt() nach der Bodenhöhe
const RAMPS = [], rampW = new Merger(), rampD = new Merger();
function quadF(M, q, n, uv, col = W1) { // Viereck mit richtiger Vorderseite (zeigt in Richtung n)
  const a = new THREE.Vector3().subVectors(q[1], q[0]), b = new THREE.Vector3().subVectors(q[2], q[0]);
  if (a.cross(b).dot(n) < 0) { q = [q[0], q[3], q[2], q[1]]; uv = [uv[0], uv[3], uv[2], uv[1]]; }
  M.quad(q, n, uv, col);
}
function ramp(x, z, dx, dz, L, W, H, dirt) {
  RAMPS.push({ x, z, dx, dz, L, W, H, r: Math.hypot(L, W / 2) + 0.5 });
  const px = -dz, pz = dx, M = dirt ? rampD : rampW, P = (t, s, y) => new THREE.Vector3(x + dx * t + px * s, y, z + dz * t + pz * s);
  const a0 = P(0, -W / 2, 0.03), a1 = P(0, W / 2, 0.03), b0 = P(L, -W / 2, H), b1 = P(L, W / 2, H), c0 = P(L, -W / 2, 0), c1 = P(L, W / 2, 0), sl = Math.hypot(L, H);
  quadF(M, [a0, a1, b1, b0], new THREE.Vector3(-dx * H / sl, L / sl, -dz * H / sl), [[0, 0], [W / 2, 0], [W / 2, sl / 2], [0, sl / 2]]); // Fahrfläche
  quadF(M, [c0, c1, b1, b0], new THREE.Vector3(dx, 0, dz), [[0, 0], [W / 2, 0], [W / 2, H / 2], [0, H / 2]]); // Rückseite
  for (const sd of [-1, 1]) { const e0 = sd < 0 ? a0 : a1, e1 = sd < 0 ? c0 : c1, e2 = sd < 0 ? b0 : b1;
    quadF(M, [e0, e1, e2, e2], new THREE.Vector3(px * sd, 0, pz * sd), [[0, 0], [L / 2, 0], [L / 2, H / 2], [L / 2, H / 2]]); }
  if (!dirt) { // gelb-schwarze Kante an der Absprungkante
    for (let k = 0; k < Math.round(W / 0.5); k++) { const s = -W / 2 + 0.25 + k * 0.5, p = P(L - 0.08, s, H + 0.02);
      plain.box(Math.abs(px) * 0.5 + Math.abs(dx) * 0.16 + 0.001, 0.05, Math.abs(pz) * 0.5 + Math.abs(dz) * 0.16 + 0.001, p.x, p.y, p.z, lin(k % 2 ? 0x111111 : 0xf2c200)); } }
}
function rampAt(x, z) {
  let h = 0;
  for (const r of RAMPS) { const rx = x - r.x, rz = z - r.z; if (rx * rx + rz * rz > r.r * r.r) continue;
    const t = rx * r.dx + rz * r.dz, s = -rx * r.dz + rz * r.dx; if (t < 0 || t > r.L || Math.abs(s) > r.W / 2) continue; h = Math.max(h, r.H * t / r.L); }
  return h;
}
// Bauzaun (Rahmen und Betonfüße; Drahtgitter als eigenes Objekt), Gerüstfeld, Leitbake, Sandhaufen, Turmdrehkran
defProp('bzaun', [[G_BOX, [-1.72, 1.0, 0], [0.05, 2.0, 0.05], 0, 0xb8bcc0], [G_BOX, [1.72, 1.0, 0], [0.05, 2.0, 0.05], 0, 0xb8bcc0], [G_BOX, [0, 1.98, 0], [3.45, 0.05, 0.05], 0, 0xb8bcc0], [G_BOX, [0, 0.06, 0], [3.45, 0.05, 0.05], 0, 0xb8bcc0],
  [G_BOX, [-1.72, 0.08, 0], [0.25, 0.16, 0.65], 0, 0x9a9590], [G_BOX, [1.72, 0.08, 0], [0.25, 0.16, 0.65], 0, 0x9a9590]], { range: 140, cast: false });
defProp('bzaunNet', [[G_BOX, [0, 1.02, 0], [3.4, 1.9, 0.01], 0, 0xd0d4d8]], { range: 140, map: chainTex, alpha: true, rough: 0.5, metal: 0.4, cast: false });
PROP_LO.bzaun = 'bzaunNet';
{ const g = 0x9aa0a6, wd = 0xa07a4c, P = [];
  for (const sx of [-1.25, 1.25]) for (const sz of [-0.4, 0.4]) P.push([G_CYL6, [sx, 1, sz], [0.03, 2, 0.03], 0, g]);
  for (const sz of [-0.4, 0.4]) { P.push([G_CYL6, [0, 1.95, sz], [0.03, 2.5, 0.03], [0, 0, Math.PI / 2], g]); P.push([G_CYL6, [0, 1.0, sz], [0.03, 2.5, 0.03], [0, 0, Math.PI / 2], g]); }
  P.push([G_CYL6, [0, 1.0, 0.42], [0.025, 3.2, 0.025], [0, 0, Math.atan2(2.5, 2)], g]); // Diagonale
  P.push([G_BOX, [0, 0.03, 0], [2.5, 0.05, 0.75], 0, wd], [G_BOX, [0, 0.12, 0.4], [2.5, 0.15, 0.02], 0, 0xd8d0c0]); // Bohlen und Bordbrett
  defProp('scaff', P, { range: 170, rough: 0.6, metal: 0.4 }); }
defProp('bake', [[G_BOX, [0, 0.5, 0], [0.25, 1.0, 0.06], 0, 0xf0f0f0], ...[0, 1, 2].map(k => [G_BOX, [0, 0.18 + k * 0.32, 0], [0.26, 0.12, 0.07], [0, 0, 0.6], 0xd01818]), [G_BOX, [0, 0.03, 0], [0.4, 0.06, 0.5], 0, 0x222222]], { range: 110, cast: false });
defProp('pile', [[G_CONE, [0, 0.9, 0], [2.4, 1.8, 2.4], 0, 0xc8a878]], { range: 180, map: natTex(NAT.soil_d, 2, 1), rough: 1 });
{ const y = 0xf2b705, P = [];
  P.push([G_BOX, [0, 0.4, 0], [3.4, 0.8, 3.4], 0, 0x8a8884]); // Fundament
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.8, 0.8]) P.push([G_BOX, [sx, 20, sz], [0.16, 40, 0.16], 0, y]);
  for (let h = 1; h < 40; h += 2) { P.push([G_BOX, [0, h, 0.8], [1.6, 0.1, 0.1], [0, 0, h % 4 < 2 ? 0.9 : -0.9], y]); P.push([G_BOX, [0.8, h, 0], [0.1, 0.1, 1.6], [h % 4 < 2 ? 0.9 : -0.9, 0, 0], y]);
    P.push([G_BOX, [0, h, -0.8], [1.6, 0.1, 0.1], [0, 0, h % 4 < 2 ? -0.9 : 0.9], y]); P.push([G_BOX, [-0.8, h, 0], [0.1, 0.1, 1.6], [h % 4 < 2 ? -0.9 : 0.9, 0, 0], y]); }
  P.push([G_BOX, [0, 41, 0], [2.2, 2.2, 2.4], 0, 0xe8e8e8], [G_BOX, [0, 41.4, -1.4], [1.6, 1.4, 0.4], 0, 0x2a3440]); // Kabine
  P.push([G_BOX, [0, 42.6, -18], [1.2, 1.2, 36], 0, y], [G_BOX, [0, 42.6, 6], [1.2, 1.0, 12], 0, y], [G_BOX, [0, 41.6, 11], [2.4, 2.4, 2.4], 0, 0x6a6a6a]); // Ausleger, Gegenausleger, Ballast
  P.push([G_BOX, [0, 45, 0], [0.5, 5, 0.5], 0, y], [G_BOX, [0, 44.2, -12], [0.06, 0.06, 24.5], [0.2, 0, 0], 0x333333], [G_BOX, [0, 44.2, 5], [0.06, 0.06, 10.4], [-0.45, 0, 0], 0x333333]);
  for (let k = 0; k < 10; k++) P.push([G_BOX, [0, 37.5 - k * 2, -26], [0.04, 2, 0.04], 0, 0x222222]); P.push([G_BOX, [0, 18, -26], [0.6, 0.5, 0.6], 0, 0xd01818]);
  defProp('tcrane', P, { range: 9999, metal: 0.3, rough: 0.55 }); }
const NOPARK = []; // vor Toren und Rampen keine geparkten Autos
let seedB = 777; const rndB = () => (seedB = (seedB * 16807) % 2147483647) / 2147483647;
// Baustelle: Rohbau mit Gerüst, Turmkran, Bauzaun mit zwei Toren und einer Erdrampe dazwischen (durchs Tor rein, springen, hinten wieder raus)
function site(cx, cz) {
  const s = rndB() < 0.5 ? 1 : -1, lane = cx + 5, e = BLOCK / 2 - 0.5;
  plain.box(BLOCK - 1, 0.1, BLOCK - 1, cx, 0.21, cz, lin(0x6a5c4a));
  for (const sz of [-1, 1]) for (let t = -(e - 1.75); t <= e - 1.74; t += 3.5) { const x = cx + t; if (x > lane - 4 && x < lane + 4) continue; // Tore auf der Rampenspur
    addProp('bzaun', x, 0.2, cz + sz * e, 0); solid(3.5, 0.4, x, cz + sz * e); }
  for (const sx of [-1, 1]) for (let t = -(e - 1.75); t <= e - 1.74; t += 3.5) { addProp('bzaun', cx + sx * e, 0.2, cz + t, Math.PI / 2); solid(0.4, 3.5, cx + sx * e, cz + t); }
  for (const sz of [-1, 1]) for (const ox of [-4.2, 4.2]) addProp('bake', lane + ox, 0.2, cz + sz * (e + 0.25), 0);
  ramp(lane, cz + s * (BLOCK / 2 - 1.5), 0, -s, 9, 6, 2.2, true); // Erdrampe
  NOPARK.push([lane - 5, lane + 5, cz - e - 9, cz - e + 1], [lane - 5, lane + 5, cz + e - 1, cz + e + 9]);
  // Rohbau: Stützen und Decken, oberstes Geschoss erst halb
  const bx = cx - 5.6, bw = 10, bd = 17, con = lin(0xa8a6a0);
  for (let f = 0; f < 4; f++) { const y0 = 0.2 + f * 3.3;
    for (let ix = 0; ix <= 3; ix++) for (let iz = 0; iz <= 5; iz++) if (f < 3 || iz < 3) plain.box(0.45, 3.0, 0.45, bx - bw / 2 + 0.3 + ix * (bw - 0.6) / 3, y0 + 1.5, cz - bd / 2 + 0.3 + iz * (bd - 0.6) / 5, con);
    if (f < 3) plain.box(bw + 0.4, 0.3, bd + 0.4, bx, y0 + 3.15, cz, con); }
  plain.box(bw - 1, 0.25, bd - 1, bx, 0.33, cz, lin(0x8e8c86)); solid(bw + 0.6, bd + 0.6, bx, cz);
  plain.box(0.25, 3.0, bd * 0.6, bx - bw / 2 + 0.15, 1.7, cz - bd * 0.2, lin(0x9a8f84)); // erste Wand (Kalksandstein)
  for (let lv = 0; lv < 4; lv++) for (let k = 0; k < 8; k++) addProp('scaff', bx + bw / 2 + 0.75, 0.2 + lv * 2, cz - bd / 2 + 1.25 + k * 2.5, Math.PI / 2); // Gerüst zur Rampenspur
  for (let lv = 0; lv < 4; lv++) for (let k = 0; k < 5; k++) addProp('scaff', bx - bw / 2 + 1.25 + k * 2.5 - 0.25, 0.2 + lv * 2, cz - s * (bd / 2 + 0.75), 0);
  solid(1.2, bd, bx + bw / 2 + 0.75, cz); solid(bw, 1.2, bx, cz - s * (bd / 2 + 0.75));
  addProp('tcrane', bx - 3, 0.2, cz + s * (BLOCK / 2 - 1.9), rndB() * 6.28); solid(3.4, 3.4, bx - 3, cz + s * (BLOCK / 2 - 1.9));
  addGlow(0.4, 0.4, 0.4, bx - 3, 44, cz + s * (BLOCK / 2 - 1.9), 3, 0.1, 0.1, 2.5);
  addProp('cont', cx + BLOCK / 2 - 1.5, 0.2, cz - s * 3, Math.PI / 2, 1, lin(0xd8d8d0)); solid(2.6, 6.2, cx + BLOCK / 2 - 1.5, cz - s * 3); // Baucontainer
  addProp('pile', cx + BLOCK / 2 - 2.8, 0.2, cz + s * 5.5, rndB() * 6); solid(3.6, 3.6, cx + BLOCK / 2 - 2.8, cz + s * 5.5, true);
  addProp('pallets', cx + BLOCK / 2 - 1.5, 0.2, cz - s * 8.5, rndB() * 3);
}
function cityBlock(bi, bj) {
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
    return;
  }
  landQuads.push([cx - BLOCK / 2, cz - BLOCK / 2, cx + BLOCK / 2, cz + BLOCK / 2]);
  if (d === 'harbor' && bj === RIVER_J + 1) for (let t = -9; t <= 9; t += 6) addProp('bollard', cx + t, 0.18, cz - BLOCK / 2 + 0.7);
  if (d === 'down' || d === 'east' || d === 'neu' || d === 'sued') for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { // Straßenmöbel auf dem Gehweg
    const ry = Math.atan2(-sx, -sz), o = BLOCK / 2 - 0.8, along = rr(-7.5, 7.5), px = cx + sx * o + sz * along, pz = cz + sz * o + sx * along;
    const k = rnd();
    if (k < 0.12) { addProp('busstop', cx + sx * (BLOCK / 2 - 0.9), 0.18, cz + sz * (BLOCK / 2 - 0.9), ry); solid(sz ? 4 : 1.6, sz ? 1.6 : 4, cx + sx * (BLOCK / 2 - 0.9), cz + sz * (BLOCK / 2 - 0.9), true); }
    else if (k < 0.45) addProp('bench', px, 0.18, pz, ry);
    if (rnd() < 0.5) addProp('bin', cx + sx * (BLOCK / 2 - 0.7) + sz * rr(-10, 10), 0.18, cz + sz * (BLOCK / 2 - 0.7) + sx * rr(-10, 10));
    if (rnd() < 0.3) addProp('hydrant', cx + sx * (BLOCK / 2 - 0.6) + sz * rr(-10, 10), 0.18, cz + sz * (BLOCK / 2 - 0.6) + sx * rr(-10, 10));
  }
  const walk = d === 'harbor' ? new THREE.Color(0.55, 0.53, 0.5) : new THREE.Color(0.78, 0.77, 0.76), curb = lin(0x9c9a98);
  const CR = 3.6; // abgerundete Blockecken: an Kreuzungen biegt der Bordstein sanft ab
  walks.prism(BLOCK, BLOCK, 0.2, cx, 0.1, cz, walk, CR, (kind, a, b) => kind === 'top' ? [a / 2, b / 2] : [0.005, 0.005]);
  plain.prism(BLOCK + 0.5, BLOCK + 0.5, 0.17, cx, 0.085, cz, curb, CR + 0.25);
  if ((d === 'down' || d === 'east' || d === 'neu' || d === 'sued') && rndB() < 0.035) { site(cx, cz); return; } // Baustelle
  if (BIGPARK(bi, bj)) { // Stadtpark: Wiese, Bäume, Wege; Mitte mit Platz und Brunnenlicht
    grass.prism(BLOCK - 1, BLOCK - 1, 0.25, cx, 0.12, cz, W1, 6, (kind, a, b) => kind === 'top' ? [a / 5, b / 5] : [0.005, 0.005]); trees(cx, cz, bi === 2 && bj === 8 ? 0 : 14, BLOCK / 2 - 1.5);
    if (bi === 2 && bj === 8) { walks.prism(16, 16, 0.32, cx, 0.16, cz, W1, 8); const n = pick(NEON); addGlow(0.6, 3, 0.6, cx, 1.8, cz, ...n, 3); addPool(14, 14, cx, cz, ...n); solid(2, 2, cx, cz); }
    return;
  }
  if (d === 'down') {
    const f = Math.max(0, 1 - Math.hypot(cx - 6 * CELL, cz - 6 * CELL) / (12 * CELL * 0.62)), hm = 0.6 + 1.75 * f * f;
    const LM = { '6,6': 215, '5,7': 172, '7,5': 158, '4,5': 136 }[bi + ',' + bj]; // Wahrzeichen von Heatcity: die höchsten Türme
    if (LM) { building(cx, cz, BLOCK - 7, BLOCK - 7, LM); plain.box(BLOCK - 12, 10, BLOCK - 12, cx, LM + 5, cz, lin(0x2a2c34)); plain.box(0.6, 22, 0.6, cx, LM + 21, cz, lin(0xd0d0d8));
      addGlow(0.8, 0.8, 0.8, cx, LM + 32.4, cz, 1, 0.1, 0.1, 4); for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) addGlow(ox ? 0.1 : BLOCK - 12, 0.4, oz ? 0.1 : BLOCK - 12, cx + ox * (BLOCK / 2 - 5.95), LM + 9.5, cz + oz * (BLOCK / 2 - 5.95), 1, 0.35, 0.15, 2.5); }
    else if (rnd() < 0.05 + 0.14 * (1 - f)) park(cx, cz);
    else if (rnd() < 0.3) building(cx, cz, BLOCK - 8, BLOCK - 8, rr(28, 64) * hm); // Abstand zur Straße: breiterer Gehweg
    else for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.88) building(cx + ox * 6.2, cz + oz * 6.2, 9, 9, Math.max(6, rr(9, 40) * hm));
  } else if (d === 'neu') { // Neustadt: Glastürme, dazwischen Plätze mit Bäumen
    const f = Math.max(0, 1 - Math.hypot(cx - 22 * CELL, cz - 6 * CELL) / (8 * CELL)), hm = 0.7 + 1.1 * f;
    if (rnd() < 0.14) park(cx, cz);
    else if (rnd() < 0.45) { building(cx - 3.5, cz, BLOCK - 12, BLOCK - 8, rr(34, 80) * hm); trees(cx + 8, cz, 2, 2.5); }
    else for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.8) building(cx + ox * 6.2, cz + oz * 6.2, 9, 9, Math.max(10, rr(16, 46) * hm));
  } else if (d === 'sued') { // Südstadt: Wohnblöcke um einen grünen Innenhof
    if (rnd() < 0.12) park(cx, cz);
    else { const h = rr(11, 24);
      for (const s of [-1, 1]) { building(cx, cz + s * 7.9, BLOCK - 6, 5.2, h, false, 0.25); building(cx + s * 7.9, cz, 5.2, 10.6, h, false, 0.25); }
      trees(cx, cz, 2, 5); }
  } else if (d === 'east') {
    if (rnd() < 0.2) park(cx, cz);
    else if (rnd() < 0.25) building(cx, cz, BLOCK - 6, BLOCK - 10, rr(7, 12), false, 0.7); // Läden / Diner
    else { for (const ox of [-1, 1]) for (const oz of [-1, 1]) if (rnd() < 0.85) house(cx + ox * 6.2, cz + oz * 6.2);
      for (const s of [-1, 1]) { plain.box(BLOCK - 4, 1.0, 0.8, cx, 0.6, cz + s * (BLOCK / 2 - 1.6), lin(0x1d4a24)); solid(BLOCK - 4, 0.8, cx, cz + s * (BLOCK / 2 - 1.6)); }
      for (const ox of [-1, 1]) { const px = cx + ox * (BLOCK / 2 - 1.2), pz = cz + rr(-5, 5); treeList.push([px, pz, 0, rr(0.8, 1.1), rnd()]); solid(0.8, 0.8, px, pz, true, 'tree'); } }
  } else {
    if (bj === RIVER_J + 1 && bi % 3 === 1) { crane(cx, cz + 1); containers(cx, cz + 3.4, false); }
    else if (rnd() < 0.45) warehouse(cx, cz);
    else if (rnd() < 0.8) containers(cx, cz);
    else { plain.box(BLOCK - 2, 0.1, BLOCK - 2, cx, 0.2, cz, lin(0x26252b));
      if (rndB() < 0.6) { const a = Math.floor(rndB() * 4), dx = [1, -1, 0, 0][a], dz = [0, 0, 1, -1][a]; ramp(cx - dx * 7.5, cz - dz * 7.5, dx, dz, 8, 4.5, 1.8, false); const ax = cx - dx * (BLOCK / 2 + 3), az = cz - dz * (BLOCK / 2 + 3); NOPARK.push([ax - 6, ax + 6, az - 6, az + 6]); } // Stahlrampe auf dem Hafengelände
      else trees(cx, cz, 3, 12); }
  }
}
for (let bi = 0; bi < NX0; bi++) for (let bj = 0; bj < NZ0; bj++) cityBlock(bi, bj);
{ const keep = seed; seed = 2026; for (let bi = 0; bi < NX; bi++) for (let bj = 0; bj < NZ; bj++) if (bi >= NX0 || bj >= NZ0) cityBlock(bi, bj); seed = keep; } // neue Viertel mit eigenem Zufall
// Umland: eigener Zufallsstrom, damit die Stadt selbst genau so aussieht wie vorher
{ const keep = seed; seed = 4242;
  for (let bi = I0; bi < I1; bi++) for (let bj = J0; bj < J1; bj++) if (!inCity(bi, bj)) { if (district(bi, bj) === 'water') cityBlock(bi, bj); else countryBlock(bi, bj); }
  seed = keep; }
// --- Straßen, Brücken, Wasserflächen
const marks = new Merger(true), roadSegs = [];
const YEL = lin(0xffd24a), WHT = lin(0xf2f2f2);
const BRIDGE_LIST = []; // für Tests: alle Flussbrücken [x0, z0, x1, z1, alongX]
function bridge(x0, z0, x1, z1, alongX) {
  BRIDGE_LIST.push([x0, z0, x1, z1, alongX]);
  // Fahrbahn exakt auf Straßenhöhe; Bögen, Geländer und Laternen stehen außerhalb der Fahrspur
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = alongX ? x1 - x0 : z1 - z0, W = ROAD + 2;
  const put = (M, along, up, across, a, y, c, col) => alongX ? M.box(along, up, across, cx + a, y, cz + c, col) : M.box(across, up, along, cx + c, y, cz + a, col);
  const glow = (along, up, across, a, y, c, r, g, b, k) => alongX ? addGlow(along, up, across, cx + a, y, cz + c, r, g, b, k) : addGlow(across, up, along, cx + c, y, cz + a, r, g, b, k);
  const concrete = lin(0x7a7682), steel = lin(0xd8d8e4), dark = lin(0x2c2b33);
  put(under, L + 0.6, 0.7, W + 1.2, 0, -0.39, 0, lin(0x4a4852));                 // Fahrbahnplatte (knapp unter der Straße; der Asphalt mit Textur liegt darüber)
  for (const s of [-1, 1]) put(under, L + 0.6, 0.9, 0.5, 0, -0.55, s * (W / 2 + 0.4), concrete); // Randbalken
  for (const a of [-L / 2 + 1, 0, L / 2 - 1]) {                                   // Pfeiler im Wasser
    put(under, 1.4, 1.6, W - 2, a, -1.4, 0, concrete); put(under, 2.0, 0.3, W, a, -0.75, 0, concrete);
  }
  const col = pick([[0.2, 0.9, 1.0], [1.0, 0.25, 0.65], [1.0, 0.7, 0.3]]);
  for (const s of [-1, 1]) {
    const e = s * (W / 2 + 0.1);
    const BV = (a, y, c) => alongX ? new THREE.Vector3(cx + a, y, cz + c) : new THREE.Vector3(cx + c, y, cz + a);
    put(plain, L, 0.55, 0.5, 0, 0.27, e, concrete); put(plain, L, 0.08, 0.62, 0, 0.58, e, lin(0x9a968e)); // Brüstung mit Abdeckplatte
    for (let a = -L / 2 + 0.4; a <= L / 2 - 0.3; a += 1.5) put(plain, 0.12, 0.62, 0.12, a, 0.93, e, steel);  // Geländerpfosten
    beam(plain, BV(-L / 2, 1.28, e), BV(L / 2, 1.28, e), 0.15, steel); beam(plain, BV(-L / 2, 0.98, e), BV(L / 2, 0.98, e), 0.07, steel); // Handlauf und Zwischenholm
    glow(L, 0.05, 0.05, 0, 0.64, e - s * 0.28, ...col, 1.8);
    // Stahlbogen außerhalb des Geländers: durchgehend gebogener Rohrbogen, Fahrbahnträger und senkrechte Hänger
    const ea = s * (W / 2 + 0.9), A = L / 2 - 0.8, NA = 28, archY = t => 1.2 + 8.5 * (1 - t * t);
    for (let k = 0; k < NA; k++) { const t0 = k / NA * 2 - 1, t1 = (k + 1) / NA * 2 - 1;
      beam(plain, BV(t0 * A, archY(t0), ea), BV(t1 * A, archY(t1), ea), 0.62, steel);
      if (k % 2 === 0) glow(0.35, 0.12, 0.12, (t0 + t1) / 2 * A, archY((t0 + t1) / 2) - 0.45, ea - s * 0.3, ...col, 2.2); }
    put(plain, L - 1.4, 0.5, 0.7, 0, 0.45, ea, steel);                              // Fahrbahnträger unter dem Bogen
    for (let k = 1; k < NA; k += 1) { const t = k / NA * 2 - 1; if (k % 2) continue; beam(plain, BV(t * A, 0.6, ea), BV(t * A, archY(t) - 0.2, ea), 0.09, steel); } // Hänger
    put(plain, 1.2, 2.2, 1.2, -L / 2 + 0.8, 1.1, ea, dark); put(plain, 1.2, 2.2, 1.2, L / 2 - 0.8, 1.1, ea, dark);   // Widerlager
    // Laternen auf der Brücke
    for (const a of [-L / 4, L / 4]) {
      put(plain, 0.16, 6.5, 0.16, a, 3.25, s * (W / 2 + 0.25), lin(0x26252c));
      put(plain, 0.16, 0.12, 1.8, a, 6.5, s * (W / 2 - 0.6), lin(0x26252c));
      glow(0.5, 0.1, 0.9, a, 6.42, s * (W / 2 - 1.3), 1, 0.85, 0.6, 3.5);
      addPool(10, 10, cx + (alongX ? a : s * (W / 2 - 3)), cz + (alongX ? s * (W / 2 - 3) : a), 1, 0.7, 0.4);
    }
  }
  { const A2 = L / 2 - 0.8, aY = t => 1.2 + 8.5 * (1 - t * t), BV2 = (a, y, c) => alongX ? new THREE.Vector3(cx + a, y, cz + c) : new THREE.Vector3(cx + c, y, cz + a);
    for (const t of [-0.34, 0, 0.34]) beam(plain, BV2(t * A2, aY(t), -(W / 2 + 0.9)), BV2(t * A2, aY(t), W / 2 + 0.9), 0.4, steel); } // Querverband zwischen den Bögen
}
// Leitplanken an allen Straßen außerhalb der Stadt (Landstraßen, Bergstraßen, Autobahn), beidseitig, 0,6 m neben dem Fahrbahnrand.
// Lücken: Kreuzungen, Auffahrten der Hochstraßen, Holzrampen auf den Wiesen; die Insel und Brücken haben eigene Geländer.
const RAIL_OFF = ROAD / 2 + 0.6;
function railSide(i, j, alongX, sd) {
  if (i * CELL >= ISL.x0 - 1) return false; // Insel: offene Ringstraße am Strand
  const line = (alongX ? j : i) * CELL + sd * RAIL_OFF, c = ((alongX ? i : j) + 0.5) * CELL;
  return ![-0.5, -0.25, 0, 0.25, 0.5].some(f => alongX ? underDeck(c + f * BLOCK, line, 3) : underDeck(line, c + f * BLOCK, 3)); // Lücke für die Hochstraßen-Auffahrt
}
function guardRail(alongX, base, sd, a0, a1) {
  const line = base + sd * RAIL_OFF, gaps = [];
  for (const r of RAMPS) { const across = alongX ? r.z : r.x, along = alongX ? r.x : r.z; if (Math.abs(across - line) < 9 && along > a0 - 6 && along < a1 + 6) gaps.push([along - r.W / 2 - 3.5, along + r.W / 2 + 3.5]); } // Zufahrt zur Rampe
  const parts = []; let p0 = a0; for (const [g0, g1] of gaps.sort((a, b) => a[0] - b[0])) { if (g0 > p0 + 1) parts.push([p0, Math.min(g0, a1)]); p0 = Math.max(p0, g1); } if (p0 < a1 - 1) parts.push([p0, a1]);
  const railC = lin(0xb8bcc4), postC = lin(0x6a6c72), P = (al, ac) => alongX ? [al, ac] : [ac, al];
  for (const [b0, b1] of parts) { const L = b1 - b0, m = (b0 + b1) / 2, [mx, mz] = P(m, line);
    alongX ? plain.box(L, 0.32, 0.1, mx, 0.62, mz, railC) : plain.box(0.1, 0.32, L, mx, 0.62, mz, railC);
    alongX ? plain.box(L, 0.06, 0.12, mx, 0.8, mz + sd * 0.02, railC) : plain.box(0.12, 0.06, L, mx + sd * 0.02, 0.8, mz, railC); // Oberkante
    for (let t = b0; t <= b1 + 0.01; t += 4) { const [px, pz] = P(Math.min(t, b1), line + sd * 0.12); plain.box(0.12, 0.72, 0.12, px, 0.36, pz, postC); }
    alongX ? solid(L, 0.4, mx, mz) : solid(0.4, L, mx, mz); solids[solids.length - 1].kind = 'rail';
    for (let t = b0 + 5; t < b1 - 1; t += 12) { const [gx, gz] = P(t, line - sd * 0.06); addGlow(alongX ? 0.1 : 0.04, 0.08, alongX ? 0.04 : 0.1, gx, 0.7, gz, ...(sd > 0 ? [1, 0.55, 0.1] : [1, 1, 1]), 1.6); } }
}
for (let i = I0; i <= IX; i++) for (let j = J0; j <= J1; j++) {
  for (const [kind, x0, z0, x1, z1, alongX] of [[segH(i, j), i * CELL, j * CELL, (i + 1) * CELL, j * CELL, true], [segV(i, j), i * CELL, j * CELL, i * CELL, (j + 1) * CELL, false]]) {
    if (kind === 'none' && CUT.has(cutK(alongX ? 1 : 0, i, j))) { // weggefallene Straße: Grünzug mit Fußweg und Bäumen
      const cxg = alongX ? (x0 + x1) / 2 : x0, czg = alongX ? z0 : (z0 + z1) / 2, L = BLOCK, inPark = alongX ? BIGPARK(i, j - 1) : BIGPARK(i - 1, j);
      alongX ? grass.box(L, 0.25, ROAD + 3, cxg, 0.12, czg, W1, (f, u, v) => [(cxg + (u - 0.5) * L) / 5, (czg + (v - 0.5) * ROAD) / 5]) : grass.box(ROAD + 3, 0.25, L, cxg, 0.12, czg, W1, (f, u, v) => [(cxg + (u - 0.5) * ROAD) / 5, (czg + (v - 0.5) * L) / 5]);
      alongX ? walks.box(L, 0.3, 3, cxg, 0.15, czg, W1) : walks.box(3, 0.3, L, cxg, 0.15, czg, W1);
      const keep = seed; seed = 7000 + i * 97 + j * 13; for (const sd of [-1, 1]) for (let t = -9; t <= 9; t += inPark ? 6 : 9) if (rnd() < 0.8) cTree(cxg + (alongX ? t : sd * 4.5), czg + (alongX ? sd * 4.5 : t), false); seed = keep;
      continue;
    }
    if (kind === 'none') {
      if ((alongX ? i < I1 && j <= J1 : j < J1 && i <= I1) && !(alongX ? wet(i, j - 1) && wet(i, j) : wet(i - 1, j) && wet(i, j))) { // Wiese zwischen Feldern
        const za = alongX ? zoneOf(i, j - 1) : zoneOf(i - 1, j), zb = zoneOf(i, j), M = za === 'forest' && zb === 'forest' ? forestG : meadow, cxg = alongX ? (x0 + x1) / 2 : x0, czg = alongX ? z0 : (z0 + z1) / 2;
        alongX ? M.box(BLOCK, 0.1, ROAD, cxg, 0, czg, W1, (f, u, v) => [(x0 + ROAD / 2 + u * BLOCK) / 5, (z0 + (v - 0.5) * ROAD) / 5])
          : M.box(ROAD, 0.1, BLOCK, cxg, 0, czg, W1, (f, u, v) => [(x0 + (u - 0.5) * ROAD) / 5, (z0 + ROAD / 2 + v * BLOCK) / 5]);
        const keep = seed; seed = 9000 + i * 131 + j * 17;
        if (M === forestG) for (let t = -8; t <= 8; t += 8) cTree(cxg + (alongX ? t + rr(-1.5, 1.5) : rr(-3, 3)), czg + (alongX ? rr(-3, 3) : t + rr(-1.5, 1.5)), rnd() < 0.6);
        else if ((za === 'field' || zb === 'field') && za !== 'suburb' && zb !== 'suburb' && rnd() < 0.55) { // Knick: Heckenreihe mit einzelnen Bäumen
          for (let t = -(BLOCK / 2 - 3.6); t <= BLOCK / 2 - 3.59; t += (BLOCK - 7.2) / 4) if (rnd() < 0.85) addProp('hedge', cxg + (alongX ? t : 0), 0.05, czg + (alongX ? 0 : t), alongX ? 0 : Math.PI / 2);
          for (let t = -10; t <= 10; t += 10) if (rnd() < 0.4) cTree(cxg + (alongX ? t : 0), czg + (alongX ? 0 : t), rnd() < 0.2); }
        seed = keep;
      } else if ((alongX ? i < I1 && j <= J1 : j < J1 && i <= I1)) { // Wasserabschnitt
        const a = alongX ? [x0 + ROAD / 2, z0 - ROAD / 2, x1 - ROAD / 2, z0 + ROAD / 2] : [x0 - ROAD / 2, z0 + ROAD / 2, x0 + ROAD / 2, z1 - ROAD / 2];
        waterQuads.push(a); solids.push({ x0: a[0], z0: a[1], x1: a[2], z1: a[3] });
        if (alongX) for (const ex of [a[0], a[2]]) under.box(0.5, 1.9, ROAD, ex, -0.95, z0, lin(0x6a6672));
        else for (const ez of [a[1], a[3]]) under.box(ROAD, 1.9, 0.5, x0, -0.95, ez, lin(0x6a6672));
      }
      continue;
    }
    const hw = alongX ? hwH(j) : hwV(i), city = alongX ? inCity(i, j - 1) || inCity(i, j) : inCity(i - 1, j) || inCity(i, j), cls = hw ? 'hw' : city ? 'city' : 'land';
    roadSegs.push([x0, z0, x1, z1, kind === 'bridge', cls]);
    if (kind === 'road' && city) for (const sd of [-1, 1]) for (let t = 15; t <= 28; t += 6.5) {
      const bx = alongX ? Math.floor((x0 + t) / CELL) : Math.floor((x0 + sd * 8) / CELL), bz = alongX ? Math.floor((z0 + sd * 8) / CELL) : Math.floor((z0 + t) / CELL), dd = district(bx, bz);
      if (dd === 'water' || dd === 'out' || rnd() > (dd === 'harbor' ? 0.12 : 0.3)) continue;
      const px = alongX ? x0 + t : x0 + sd * (ROAD / 2 - 2.1), pz = alongX ? z0 + sd * (ROAD / 2 - 2.1) : z0 + t, ry = (alongX ? Math.PI / 2 : 0) + (sd > 0 ? Math.PI : 0);
      if (NOPARK.some(r => px > r[0] && px < r[1] && pz > r[2] && pz < r[3])) continue;
      const type = dd === 'harbor' ? 'van' : rnd() < 0.55 ? 'sedan' : rnd() < 0.7 ? 'hatch' : 'van';
      addProp(type, px, 0, pz, ry, 1, pick([0xb8bcc4, 0x1d1d22, 0xf2f2f2, 0x7a1d1d, 0x1d3f7a, 0x5c6b4a, 0xc9a227, 0x6a6a72]));
      solid(alongX ? 5.2 : 2.2, alongX ? 2.2 : 5.2, px, pz, true); const sl = solids[solids.length - 1];
      sl.car = { it: PROPS[type].list[PROPS[type].list.length - 1], type, ry, hx: (sl.x1 - sl.x0) / 2, hz: (sl.z1 - sl.z0) / 2, vx: 0, vz: 0, spin: 0, roll: 0, rv: 0, dmg: 0 };
    }
    const rect = alongX ? [x0 + ROAD / 2, z0 - ROAD / 2, x1 - ROAD / 2, z0 + ROAD / 2] : [x0 - ROAD / 2, z0 + ROAD / 2, x0 + ROAD / 2, z1 - ROAD / 2];
    if (kind === 'bridge' && !(alongX && islBridge(i, j))) { waterQuads.push(rect); bridge(rect[0], rect[1], rect[2], rect[3], alongX); } else landQuads.push(rect); // Inselbrücke: eigener Bau weiter unten
    const start = alongX ? x0 : z0, mk = (along, w, o, len) => alongX ? marks.box(len, 0.02, w, along, 0.02, z0 + o, WHT) : marks.box(w, 0.02, len, x0 + o, 0.02, along, WHT);
    if (city) for (let t = ROAD / 2 + 2; t < CELL - ROAD / 2 - 2; t += 5) { const al = start + t + 1.25;
      alongX ? marks.box(2.8, 0.02, 0.3, al, 0.02, z0, YEL) : marks.box(0.3, 0.02, 2.8, x0, 0.02, al, YEL); }
    if (city) for (let t = ROAD / 2 + 3; t < CELL - ROAD / 2 - 3; t += 6) for (const o of [-3.4, 3.4]) mk(start + t + 1.5, 0.14, o, 3); // Spurlinien: zwei Spuren je Richtung
    else if (hw) { // Autobahn: doppelte Mittellinie, gestrichelte Spurlinien, Leitplanke innen
      for (const o of [-0.22, 0.22]) alongX ? marks.box(BLOCK, 0.02, 0.15, (x0 + x1) / 2, 0.02, z0 + o, YEL) : marks.box(0.15, 0.02, BLOCK, x0 + o, 0.02, (z0 + z1) / 2, YEL);
      for (let t = ROAD / 2 + 1; t < CELL - ROAD / 2 - 3; t += 9) for (const o of [-ROAD / 4, ROAD / 4]) mk(start + t + 2, 0.15, o, 4);
    } else { // Landstraße: weiße Mittellinie, Leitpfosten mit Rückstrahlern
      for (let t = ROAD / 2 + 1; t < CELL - ROAD / 2 - 2; t += 7) mk(start + t + 1.5, 0.16, 0, 3);
      if (kind === 'road') for (const sd of [-1, 1]) for (const t of [ROAD / 2 + 5, CELL - ROAD / 2 - 5]) { if (railSide(i, j, alongX, sd)) continue; // dort steht schon die Leitplanke
        const off = sd * (ROAD / 2 + 0.7), px = alongX ? start + t : x0 + off, pz = alongX ? z0 + off : start + t;
        addProp('post', px, 0, pz, alongX ? 0 : Math.PI / 2);
        addGlow(alongX ? 0.06 : 0.02, 0.1, alongX ? 0.02 : 0.06, px - (alongX ? 0 : sd * 0.07), 0.82, pz - (alongX ? sd * 0.07 : 0), ...(sd > 0 ? [1, 0.5, 0.1] : [1, 1, 1]), 1.4);
      }
    }
    for (const o of [-ROAD / 2 + 0.7, ROAD / 2 - 0.7]) alongX ? marks.box(BLOCK - 1, 0.02, 0.18, (x0 + x1) / 2, 0.02, z0 + o, WHT) : marks.box(0.18, 0.02, BLOCK - 1, x0 + o, 0.02, (z0 + z1) / 2, WHT);
    if (kind === 'road' && !city) for (const sd of [-1, 1]) if (railSide(i, j, alongX, sd)) guardRail(alongX, alongX ? z0 : x0, sd, start + ROAD / 2, start + CELL - ROAD / 2);
  }
}
// Straßenlaterne: Sockel, Zierring, geschwungener Schwanenhals-Ausleger mit Leuchtenkopf statt gerader Querlatte
function lampDetail(px, pz, top, dx) {
  const dk = lin(0x222229), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  plain.box(0.5, 0.9, 0.5, px, 0.45, pz, lin(0x2c2c34)); plain.box(0.34, 0.12, 0.34, px, 0.96, pz, dk); plain.box(0.3, 0.14, 0.3, px, top - 0.9, pz, dk);
  let prev = V3(px, top - 0.35, pz);
  for (let k = 1; k <= 6; k++) { const t = k / 6, q = V3(px + dx * 2.3 * t, top - 0.35 + 0.65 * Math.sin(t * Math.PI / 2) - 0.25 * t * t, pz); beam(plain, prev, q, 0.15, dk); prev = q; }
  plain.box(1.25, 0.16, 0.46, px + dx * 2.2, top + 0.02, pz, lin(0x3a3a44)); plain.box(1.1, 0.05, 0.38, px + dx * 2.2, top - 0.08, pz, lin(0x15151a));
}
// Kreuzungen: Fläche, Zebrastreifen, Laternen
for (let i = I0; i <= IX; i++) for (let j = J0; j <= J1; j++) {
  const x = i * CELL, z = j * CELL;
  if (!validNode(i, j)) { if (i > I1) continue; // Insel: Boden kommt aus islandGround()
    if (!(wet(i - 1, j - 1) && wet(i, j - 1) && wet(i - 1, j) && wet(i, j))) {
      const fo = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].every(([a, b]) => zoneOf(a, b) === 'forest');
      (fo ? forestG : meadow).box(ROAD, 0.1, ROAD, x, 0, z, W1, (f, u, v) => [(x + (u - 0.5) * ROAD) / 5, (z + (v - 0.5) * ROAD) / 5]);
      if (fo) cTree(x + (zh2(i, j) - 0.5) * 6, z + (zh2(j, i) - 0.5) * 6, zh2(i + 3, j) < 0.6);
      continue; }
    const a = [x - ROAD / 2, z - ROAD / 2, x + ROAD / 2, z + ROAD / 2]; waterQuads.push(a); solids.push({ x0: a[0], z0: a[1], x1: a[2], z1: a[3] }); continue; }
  landQuads.push([x - ROAD / 2, z - ROAD / 2, x + ROAD / 2, z + ROAD / 2]);
  if (!cityNode(i, j) && i <= I1 + 2) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // Leitplanke quer über die Seiten der Kreuzung ohne Straße (sonst Lücke)
    if (edgesOf(i, j).some(([a, b]) => a === i + dx && b === j + dz) || underDeck(x + dx * RAIL_OFF, z + dz * RAIL_OFF, 3)) continue;
    guardRail(dx === 0, dx ? x : z, dx || dz, (dx ? z : x) - RAIL_OFF, (dx ? z : x) + RAIL_OFF); }
  if (!cityNode(i, j)) { // Umland: nur an Abzweigungen eine Laterne, auf der Seite mit festem Boden
    if (edgesOf(i, j).length < 3) continue;
    const c = [[1, 1], [-1, -1], [1, -1], [-1, 1]].find(([a, b]) => { const d = district(i + (a > 0 ? 0 : -1), j + (b > 0 ? 0 : -1)); return d !== 'water' && d !== 'out' && d !== 'beach' && d !== 'ibeach' && d !== 'sea'; }); if (!c) continue;
    const px = x + c[0] * (ROAD / 2 + 0.8), pz = z + c[1] * (ROAD / 2 + 0.8), hx = px - c[0] * 2.2, lc = [1, 0.78, 0.5];
    plain.box(0.22, 8, 0.22, px, 4, pz, lin(0x222229)); lampDetail(px, pz, 8, -c[0]); solid(0.4, 0.4, px, pz, true);
    addGlow(0.9, 0.12, 0.5, hx, 7.88, pz, ...lc, 4); cones.push([hx, pz]); addPool(14, 14, hx, pz, lc[0], lc[1] * 0.85, lc[2] * 0.7);
    continue;
  }
  for (let s = 0, n = Math.floor(ROAD - 4); s < n; s++) { const o = -(n - 1) / 2 + s;
    if (segV(i, j) === 'road') marks.box(0.5, 0.02, 2.2, x + o, 0.021, z + ROAD / 2 + 1.6, WHT);
    if (segH(i, j) === 'road') marks.box(2.2, 0.02, 0.5, x + ROAD / 2 + 1.6, 0.021, z + o, WHT); }
  if (district(i, j) === 'water' && district(i - 1, j - 1) === 'water') continue;
  const harbor = j > RIVER_J, east = i > CANAL_I && j <= RIVER_J;
  const lc = harbor ? [1, 0.5, 0.15] : east ? [1, 0.75, 0.45] : [1, 0.72, 0.42];
  let px = x + ROAD / 2 + 0.8, pz = z + ROAD / 2 + 0.8;
  if (wet(i, j)) { px = x - ROAD / 2 - 0.8; pz = z - ROAD / 2 - 0.8; if (wet(i - 1, j - 1)) continue; }
  plain.box(0.22, 7, 0.22, px, 3.5, pz, lin(0x222229)); solid(0.4, 0.4, px, pz, true, 'pole'); lampDetail(px, pz, 7, -Math.sign(px - x));
  const hx = px - Math.sign(px - x) * 2.2;
  addGlow(0.9, 0.12, 0.5, hx, 6.88, pz, ...lc, 4);
  cones.push([hx, pz]); addPool(12, 12, hx, pz, lc[0], lc[1] * 0.85, lc[2] * 0.7);
}
// Ampeln an Kreuzungen mit mindestens drei Straßen
for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
  if (!validNode(i, j) || edgesOf(i, j).length < 3 || j > RIVER_J || wet(i - 1, j - 1) || !inCity(i - 1, j - 1)) continue;
  const px = i * CELL - ROAD / 2 - 0.7, pz = j * CELL - ROAD / 2 - 0.7, k = (i * 7 + j * 3) % 3;
  plain.box(0.2, 5.2, 0.2, px, 2.6, pz, lin(0x1a1a1f)); solid(0.4, 0.4, px, pz, true, 'pole'); plain.box(4.2, 0.16, 0.16, px + 2.1, 5.1, pz, lin(0x1a1a1f));
  plain.box(0.45, 1.3, 0.35, px + 3.9, 4.4, pz, lin(0x101014));
  const on = [[2.5, 0.05, 0.05], [2.5, 1.4, 0.05], [0.1, 2.5, 0.6]];
  for (let n = 0; n < 3; n++) addGlow(0.26, 0.26, 0.06, px + 3.9, 4.8 - n * 0.4, pz + 0.2, ...(n === k ? on[n] : [0.08, 0.08, 0.08]));
  addPool(5, 5, px + 3.9, pz + 2, ...on[k].map(v => v * 0.35));
  // Straßenschild
  plain.box(0.08, 2.4, 0.08, px + 0.3, 1.2, pz + 0.3, lin(0x8a8a95)); solid(0.3, 0.3, px + 0.3, pz + 0.3, true, 'pole'); addGlow(1.4, 0.35, 0.04, px + 0.3, 2.5, pz + 0.3, 0.1, 0.45, 0.25, 1.2);
}
// Rand der Spielwelt: begrünter Erdwall neben der Autobahn (weich statt Mauer); im Osten Strand und Meer
const SX = WX1 + BEACH * CELL - 16; // hier beginnt der Strand ins Wasser abzufallen
{ const quadAuto = (M, c, uvs, col) => { const n = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[2], c[0])).normalize();
    if (n.y < 0) { c = [c[0], c[3], c[2], c[1]]; uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; n.negate(); } M.quad(c, n, uvs, col); };
  const PROF = [[1.0, 0], [13, 7.5], [18, 7.5], [32, 0]]; // Abstand vom Fahrbahnrand -> Höhe
  // side: [Richtung nach außen dx, dz, Linie, von, bis]
  for (const [dx, dz, line, from, to] of [[-1, 0, WX0 - ROAD / 2, WZ0 - 40, WZ1 + 40], [0, -1, WZ0 - ROAD / 2, WX0 - 40, SX + 30], [0, 1, WZ1 + ROAD / 2, WX0 - 40, SX + 30]]) {
    for (let a0 = from; a0 < to; a0 += 40) { const a1 = Math.min(to, a0 + 40);
      for (let k = 0; k < PROF.length - 1; k++) { const [o0, y0] = PROF[k], [o1, y1] = PROF[k + 1];
        const P = (o, a, y) => dx ? new THREE.Vector3(line + dx * o, y, a) : new THREE.Vector3(a, y, line + dz * o);
        quadAuto(meadow, [P(o0, a0, y0), P(o0, a1, y0), P(o1, a1, y1), P(o1, a0, y1)], [[a0 / 5, o0 / 5], [a1 / 5, o0 / 5], [a1 / 5, o1 / 5], [a0 / 5, o1 / 5]], W1); } }
    const L = to - from, c = (from + to) / 2; dx ? solid(1.2, L, line - 1.8, c) : solid(L, 1.2, c, line + dz * 1.8); // Fuß des Walls
    const keep = seed; seed = 555 + dx * 7 + dz * 3; // Büsche und Bäume auf dem Wall
    for (let a = from + 6; a < to - 6; a += rr(9, 16)) { const o = rr(12, 24), x = dx ? line + dx * o : a, z = dx ? a : line + dz * o; if (x > SX - 10) continue; cTree(x, z, rnd() < 0.5, false); }
    seed = keep; }
  const keep = seed; seed = 777;
  for (let bi = I0 - 3; bi < I1 + 2; bi++) for (let bj = J0 - 3; bj < J1 + 3; bj++) { if (district(bi, bj) !== 'out') continue;
    const cx = (bi + 0.5) * CELL, cz = (bj + 0.5) * CELL;
    for (let n = 0; n < 7; n++) { const x = cx + rr(-18, 18), z = cz + rr(-18, 18); if ((x > WX0 - 40 && x < WX1 + 12 && z > WZ0 - 40 && z < WZ1 + 40) || x > SX - 20) continue; cTree(x, z, rnd() < 0.7, false); } }
  seed = keep; }
// Strand: Sand von der Küstenautobahn bis ins flache Wasser, Flussmündung, Sonnenschirme, Liegen, Kiosk, Rettungsturm
const sandTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9c49a'; g.fillRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(120,95,60,${R() * 0.25})` : `rgba(255,250,235,${R() * 0.3})`; g.fillRect(R() * w, R() * h, 1 + R() * 1.5, 1 + R() * 1.5); }
  for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(150,120,80,0.12)'; g.lineWidth = 2; g.beginPath(); const y = R() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 5); g.stroke(); } });
sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
const sand = new Merger();
defProp('umbrella', [[G_CYL6, [0, 1.2, 0], [0.04, 2.4, 0.04], 0, 0xdddddd], [G_CONE, [0, 2.45, 0], [1.6, 0.55, 1.6], 0, W1]], { range: 150 });
defProp('lounger', [[G_BOX, [0, 0.3, 0], [0.7, 0.08, 1.9], 0, W1], [G_BOX, [0, 0.55, -0.75], [0.7, 0.08, 0.6], [0.7, 0, 0], W1], [G_BOX, [0, 0.13, 0], [0.6, 0.26, 1.6], 0, 0x8a8a8a]], { range: 110, cast: false });
defProp('dune', [[G_CONE, [0, 0.35, 0], [0.5, 0.7, 0.5], 0, 0x8a9a5a], [G_CONE, [0.4, 0.3, 0.2], [0.4, 0.6, 0.4], 0, 0x9aa868], [G_CONE, [-0.3, 0.28, 0.3], [0.35, 0.55, 0.35], 0, 0x7a8a4a]], { range: 140, cast: false, flat: true });
defProp('tower', [[G_BOX, [0, 1.6, 0], [0.15, 3.2, 0.15], 0, 0xe8e8e8], [G_BOX, [1.4, 1.6, 0], [0.15, 3.2, 0.15], 0, 0xe8e8e8], [G_BOX, [0, 1.6, 1.4], [0.15, 3.2, 0.15], 0, 0xe8e8e8], [G_BOX, [1.4, 1.6, 1.4], [0.15, 3.2, 0.15], 0, 0xe8e8e8],
  [G_BOX, [0.7, 3.9, 0.7], [1.9, 1.4, 1.9], 0, 0xd8302a], [G_BOX, [0.7, 4.75, 0.7], [2.3, 0.15, 2.3], 0, 0xf0f0f0], [G_BOX, [0.7, 1.4, 2.3], [0.5, 0.06, 2.4], [0.9, 0, 0], 0xc8a878]], { range: 260 });
{ const zr0 = RIVER_J * CELL + ROAD / 2, zr1 = (RIVER_J + 1) * CELL - ROAD / 2, xA = WX1 + ROAD / 2, sandC = W1, SL = 16, bottom = -2.2;
  const sandBand = (z0, z1) => { // flacher Sand bis SX, dann abfallend ins Meer
    for (let z = z0; z < z1; z += 40) { const za = z, zb = Math.min(z1, z + 40);
      for (let x = xA; x < SX; x += 40) { const xb = Math.min(SX, x + 40); { const P = (x, z) => new THREE.Vector3(x, 0.02, z), u = (x, z) => [x / 6, z / 6]; sand.quad([P(x, za), P(x, zb), P(xb, zb), P(xb, za)], new THREE.Vector3(0, 1, 0), [u(x, za), u(x, zb), u(xb, zb), u(xb, za)], sandC); } }
      sand.quad([new THREE.Vector3(SX, 0.02, za), new THREE.Vector3(SX, 0.02, zb), new THREE.Vector3(SX + SL, bottom, zb), new THREE.Vector3(SX + SL, bottom, za)], new THREE.Vector3(0.14, 0.99, 0).normalize(),
        [[SX / 6, za / 6], [SX / 6, zb / 6], [(SX + SL) / 6, zb / 6], [(SX + SL) / 6, za / 6]], sandC); } };
  sandBand(WZ0 - ROAD / 2, zr0); sandBand(zr1, ISL.bz - ROAD / 2); sandBand(ISL.bz + ROAD / 2, WZ1 + ROAD / 2); // Lücke für die Straße zur Insel
  // Flussmündung quer durch den Strand
  for (let x = xA; x < SX + SL; x += 26) waterQuads.push([x, zr0, Math.min(SX + SL, x + 26), zr1]); solids.push({ x0: xA, z0: zr0, x1: SX + SL, z1: zr1 });
  for (const zz of [zr0, zr1]) under.box(SX - xA, 2.2, 0.4, (xA + SX) / 2, -1.1, zz, lin(0xb8a47c));
  // Meer bis zum Horizont; ein Streifen vor dem Ufer ist schon tief genug, um nicht hineinzufahren
  { // Meer bis zum Horizont, aber nicht unter Insel und Brücke (aus der Ferne reicht die Tiefenauflösung nicht, das Wasser schien sonst streifig durch)
    const S = [SX + 8, WZ0 - 1500, SX + 2000, WZ1 + 1500], H = [ISL.x0 + ROAD / 2 - 6, ISL.z0 + ROAD / 2 - 6, ISL.x1 - ROAD / 2 + 6, ISL.z1 - ROAD / 2 + 6], bw = ROAD / 2 + 0.8;
    waterQuads.push([S[0], S[1], S[2], H[1]], [S[0], H[3], S[2], S[3]], [S[0], H[1], H[0], ISL.bz - bw], [S[0], ISL.bz + bw, H[0], H[3]], [H[2], H[1], S[2], H[3]]); }
  { const E = [ISL.x0 + ROAD / 2 - 7, ISL.z0 + ROAD / 2 - 7, ISL.x1 - ROAD / 2 + 7, ISL.z1 - ROAD / 2 + 7], hb = ROAD / 2 + 0.6; // Meer ist fest, außer Insel und Brücke
    solids.push({ x0: SX + 7, z0: WZ0 - 1500, x1: E[0], z1: ISL.bz - hb }, { x0: SX + 7, z0: ISL.bz + hb, x1: E[0], z1: WZ1 + 1500 },
      { x0: E[0], z0: WZ0 - 1500, x1: E[2], z1: E[1] }, { x0: E[0], z0: E[3], x1: E[2], z1: WZ1 + 1500 }, { x0: E[2], z0: WZ0 - 1500, x1: SX + 2000, z1: WZ1 + 1500 }); }
  solids.push({ x0: WX1 + ROAD / 2, z0: WZ0 - ROAD / 2 - 2.5, x1: SX + 8, z1: WZ0 - ROAD / 2 - 1.5 }, { x0: WX1 + ROAD / 2, z0: WZ1 + ROAD / 2 + 1.5, x1: SX + 8, z1: WZ1 + ROAD / 2 + 2.5 }); // Ende des Strands an den Wällen
  const keep = seed; seed = 31337;
  for (let z = WZ0 + 4; z < WZ1 - 4; z += rr(5, 9)) { if (z > zr0 - 4 && z < zr1 + 4 || Math.abs(z - ISL.bz) < ROAD / 2 + 4) continue;
    if (rnd() < 0.8) addProp('dune', xA + rr(2, 14), 0, z, rr(0, 6), rr(0.8, 1.6)); // Dünengras an der Straße
    if (rnd() < 0.45) { const x = rr(xA + 30, SX - 6), c = pick([0xe0403a, 0x2a7ad8, 0xf2c230, 0x30b070, 0xf2f2f2, 0xff7a2a]); addProp('umbrella', x, 0, z, 0, 1, c); solid(0.3, 0.3, x, z, true);
      for (const s of [-1, 1]) if (rnd() < 0.7) addProp('lounger', x + s * 1.1, 0, z + rr(0.6, 1.2), rr(-0.3, 0.3) + Math.PI / 2 * (rnd() < 0.3 ? 1 : 0), 1, pick([0xffffff, 0x2a7ad8, 0xe0403a])); } }
  for (let z = WZ0 + 80; z < WZ1 - 40; z += 210) { if (Math.abs(z - (zr0 + zr1) / 2) < 40 || Math.abs(z - ISL.bz) < 30) continue; const x = SX - 10; addProp('tower', x, 0, z, -Math.PI / 2); solid(2.2, 2.2, x + 0.7, z + 0.7); }
  for (const z of [WZ0 + 0.3 * (WZ1 - WZ0), WZ0 + 0.75 * (WZ1 - WZ0)]) { const x = xA + 34; // Strandkiosk
    plain.box(6, 3, 4, x, 1.5, z, lin(0xe8dcc0)); plain.box(7.2, 0.3, 5.2, x, 3.15, z, lin(0x2a6aa8)); solid(6, 4, x, z);
    addGlow(4.5, 0.3, 0.1, x, 2.4, z - 2.05, 1, 0.8, 0.5, 2.2); addPool(10, 8, x, z - 5, 1, 0.7, 0.4); }
  seed = keep; }

// ---- Insel vor der Küste: Brücke mit zwei Pylonen, Strand mit Böschung ins Meer, Leuchtturm, Villen mit Pool, Park, Platz, Bootssteg
defProp('lhouse', (() => { const P = [[G_CYL, [0, 0.5, 0], [3.6, 1, 3.6], 0, 0x8a8794]];
  for (let k = 0; k < 7; k++) { const r = 2.6 - k * 0.16; P.push([G_CYL, [0, 1 + k * 3.2 + 1.6, 0], [r, 3.22, r], 0, k % 2 ? 0xd8302a : 0xf2f2f2]); }
  P.push([G_CYL, [0, 23.6, 0], [2.4, 0.4, 2.4], 0, 0x2a2a30], [G_CYL, [0, 25.1, 0], [1.25, 2.6, 1.25], 0, 0xfff0b0], [G_CONE, [0, 27.2, 0], [1.6, 1.6, 1.6], 0, 0xd8302a]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P.push([G_BOX, [Math.cos(a) * 2.25, 24.35, Math.sin(a) * 2.25], [0.08, 1.1, 0.08], 0, 0x2a2a30]); }
  return P; })(), { range: 9999 });
{ const keep = seed; seed = 4242;
  const steel = lin(0xd8d8e4), concrete = lin(0x7a7682), dark = lin(0x2c2b33), BZ = ISL.bz;
  // Boden: Blöcke, weggelassene Abschnitte und Kreuzungen; Strand außen, Wiese innen
  const fill = (cx, cz, w, d, sandy) => sandy ? (() => { const xa = cx - w / 2, xb = cx + w / 2, za = cz - d / 2, zb = cz + d / 2, P = (x, z) => new THREE.Vector3(x, 0.02, z), u = (x, z) => [x / 6, z / 6]; // flach wie der Strand an Land (Kasten würde mit dem Spiegelbild flimmern)
      sand.quad([P(xa, za), P(xa, zb), P(xb, zb), P(xb, za)], new THREE.Vector3(0, 1, 0), [u(xa, za), u(xa, zb), u(xb, zb), u(xb, za)], W1); })()
    : meadow.box(w, 0.1, d, cx, 0, cz, W1, (f, u, v) => [(cx + (u - 0.5) * w) / 5, (cz + (v - 0.5) * d) / 5]);
  const isB = (bi, bj) => district(bi, bj) === 'ibeach', isPark = (bi, bj) => !isB(bi, bj) && bi >= ISL.mi && bj < ISL.bj;
  for (let bi = ISL.i0; bi <= ISL.i1; bi++) for (let bj = ISL.j0; bj <= ISL.j1; bj++) if (!isPark(bi, bj)) fill((bi + 0.5) * CELL, (bj + 0.5) * CELL, BLOCK, BLOCK, isB(bi, bj));
  for (let i = ISL.i0; i <= ISL.i1; i++) for (let j = ISL.j0 + 1; j <= ISL.j1; j++) if (segH(i, j) === 'none') fill((i + 0.5) * CELL, j * CELL, BLOCK, ROAD, isB(i, j - 1) || isB(i, j));
  for (let i = ISL.i0 + 1; i <= ISL.i1; i++) for (let j = ISL.j0; j <= ISL.j1; j++) if (segV(i, j) === 'none') fill(i * CELL, (j + 0.5) * CELL, ROAD, BLOCK, isB(i - 1, j) || isB(i, j));
  for (let i = ISL.i0 + 1; i <= ISL.i1; i++) for (let j = ISL.j0 + 1; j <= ISL.j1; j++) if (!validNode(i, j)) fill(i * CELL, j * CELL, ROAD, ROAD, isB(i - 1, j - 1) || isB(i, j - 1) || isB(i - 1, j) || isB(i, j));
  // Böschung rundum ins Meer (an der Brücke ausgespart)
  const L = [ISL.x0 + ROAD / 2, ISL.z0 + ROAD / 2, ISL.x1 - ROAD / 2, ISL.z1 - ROAD / 2], SL = 16, BOT = -2.2, hb = ROAD / 2 + 1.8;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const slope = (a, b, c, d) => { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); let C = [a, b, c, d];
    if (n.y < 0) { C = [a, d, c, b]; n.negate(); } sand.quad(C, n, C.map(p => [p.x / 6, p.z / 6]), W1); };
  const [x0, z0, x1, z1] = L;
  slope(V(x0, 0.02, z0), V(x1, 0.02, z0), V(x1 + SL, BOT, z0 - SL), V(x0 - SL, BOT, z0 - SL)); // Norden
  slope(V(x1, 0.02, z0), V(x1, 0.02, z1), V(x1 + SL, BOT, z1 + SL), V(x1 + SL, BOT, z0 - SL)); // Osten
  slope(V(x1, 0.02, z1), V(x0, 0.02, z1), V(x0 - SL, BOT, z1 + SL), V(x1 + SL, BOT, z1 + SL)); // Süden
  slope(V(x0, 0.02, z1), V(x0, 0.02, BZ + hb), V(x0 - SL, BOT, BZ + hb), V(x0 - SL, BOT, z1 + SL)); // Westen, unterhalb der Brücke
  slope(V(x0, 0.02, BZ - hb), V(x0, 0.02, z0), V(x0 - SL, BOT, z0 - SL), V(x0 - SL, BOT, BZ - hb));
  // Brücke: Platte knapp unter dem Asphalt, Widerlager an beiden Ufern, Pfeiler, zwei H-Pylone mit Schrägseilen, Geländer mit festen Kanten
  const bx0 = (I1 + 2) * CELL + ROAD / 2, bx1 = ISL.x0 + ROAD / 2, BL = bx1 - bx0, bc = (bx0 + bx1) / 2, W = ROAD + 1.6, ra = ROAD / 2 + 0.75;
  under.box(BL, 1.3, W, bc, -0.73, BZ, lin(0x5a5864));
  under.box(SX + 14 - bx0, 2.6, W + 2, (bx0 + SX + 14) / 2, -1.38, BZ, concrete); under.box(16, 2.6, W + 2, bx1 - 8, -1.38, BZ, concrete);
  for (let x = SX + 26; x < bx1 - 18; x += 22) { under.box(2.4, 3, W - 4, x, -2.9, BZ, concrete); under.box(3.2, 0.4, W + 0.4, x, -1.5, BZ, concrete); }
  const col = [0.2, 0.9, 1.0];
  for (const s of [-1, 1]) {
    plain.box(BL, 0.55, 0.5, bc, 0.27, BZ + s * ra, concrete); plain.box(BL, 0.08, 0.62, bc, 0.58, BZ + s * ra, lin(0x9a968e)); // Brüstung mit Abdeckplatte
    for (let x = bx0 + 0.4; x <= bx1 - 0.3; x += 1.5) plain.box(0.12, 0.62, 0.12, x, 0.93, BZ + s * ra, steel);   // Geländerpfosten
    beam(plain, V(bx0, 1.28, BZ + s * ra), V(bx1, 1.28, BZ + s * ra), 0.15, steel); beam(plain, V(bx0, 0.98, BZ + s * ra), V(bx1, 0.98, BZ + s * ra), 0.07, steel); // Handlauf, Zwischenholm
    addGlow(BL, 0.05, 0.05, bc, 0.64, BZ + s * (ra - 0.28), ...col, 1.8);
    solids.push(s < 0 ? { x0: bx0 - 0.5, x1: bx1 + 0.5, z0: BZ - ra - 0.3, z1: BZ - ra + 0.15 } : { x0: bx0 - 0.5, x1: bx1 + 0.5, z0: BZ + ra - 0.15, z1: BZ + ra + 0.3 }); // Geländer ist fest
    for (let x = bx0 + 16; x < bx1 - 8; x += 32) { const lz = BZ + s * (ra + 0.35); // Laternen außen am Geländer
      plain.box(0.16, 7, 0.16, x + s * 8, 3.5, lz, dark); plain.box(0.16, 0.12, 2.2, x + s * 8, 7, lz - s * 1.1, dark);
      addGlow(0.5, 0.1, 0.9, x + s * 8, 6.92, lz - s * 2, 1, 0.85, 0.6, 3.5); addPool(12, 12, x + s * 8, BZ + s * (ROAD / 2 - 3), 1, 0.7, 0.4); }
  }
  for (const f of [0.3, 0.72]) { const px = bx0 + BL * f, pz = ROAD / 2 + 2.4, H = 30; // Pylon
    for (const s of [-1, 1]) { plain.box(1.6, H + 4, 1.6, px, H / 2 - 2, BZ + s * pz, lin(0xe8e6ee)); addGlow(0.3, 0.3, 0.3, px, H + 0.4, BZ + s * pz, 1, 0.1, 0.1, 3); }
    plain.box(1.4, 1.6, 2 * pz + 1.6, px, H - 3, BZ, lin(0xe8e6ee)); plain.box(1.2, 1.2, 2 * pz + 1.6, px, H - 9, BZ, lin(0xe8e6ee)); under.box(5, 3, 2 * pz + 4, px, -2.9, BZ, concrete);
    for (const s of [-1, 1]) for (const dir of [-1, 1]) for (let k = 1; k <= 5; k++) { // Schrägseile vom Pylon zur Fahrbahnkante
      const A = V(px, H - 1.5 - k * 0.9, BZ + s * pz), B = V(px + dir * k * 7, 1.0, BZ + s * (ra + 0.6)), d = new THREE.Vector3().subVectors(B, A), side = new THREE.Vector3(0, 0, 1).cross(d).normalize().multiplyScalar(0.07), up = new THREE.Vector3(0, 1, 0).cross(d).normalize().multiplyScalar(0.07);
      for (const o of [side, up]) { const q = [A.clone().sub(o), A.clone().add(o), B.clone().add(o), B.clone().sub(o)], n = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0])).normalize();
        plain.quad(q, n, [[0, 0], [1, 0], [1, 1], [0, 1]], steel); plain.quad([q[0], q[3], q[2], q[1]], n.clone().negate(), [[0, 0], [1, 0], [1, 1], [0, 1]], steel); } } }
  // Leuchtturm auf der Nordostspitze
  { const lx = (ISL.i1 + 0.5) * CELL + 4, lz = (ISL.j0 + 0.5) * CELL - 4; addProp('lhouse', lx, 0, lz); solid(7.2, 7.2, lx, lz); MAP_BLD.push([lx, lz, 6, 6, 28]);
    addGlow(2.6, 2.2, 2.6, lx, 25.1, lz, 1, 0.9, 0.55, 4); addPool(14, 14, lx, lz, 1, 0.8, 0.5);
    plain.box(5, 3.2, 4, lx - 6.5, 1.6, lz + 3, lin(0xf2f2f2)); plain.box(5.6, 0.3, 4.6, lx - 6.5, 3.35, lz + 3, lin(0xd8302a)); solid(5, 4, lx - 6.5, lz + 3); MAP_BLD.push([lx - 6.5, lz + 3, 5, 4, 3]); }
  // Bootssteg im Süden mit zwei Booten
  { const px = (ISL.i0 + 2.5) * CELL, pz = ISL.z1 - ROAD / 2;
    under.box(3, 0.3, 34, px, -0.25, pz + 15, lin(0x8a6a48)); for (let t = 0; t <= 32; t += 4) for (const s of [-1, 1]) under.box(0.3, 2.6, 0.3, px + s * 1.4, -1.4, pz + t, lin(0x5a4430));
    addProp('ship', px + 9, -1.75, pz + 26, 0); addProp('ship', px - 10, -1.75, pz + 40, Math.PI * 0.94);
    for (let t = 6; t <= 30; t += 12) addGlow(0.2, 0.2, 0.2, px + 1.45, 0.3, pz + t, 1, 0.75, 0.4, 2.5); }
  // Strand: Schirme, Liegen, Dünengras
  for (let bi = ISL.i0; bi <= ISL.i1; bi++) for (let bj = ISL.j0; bj <= ISL.j1; bj++) { if (!isB(bi, bj) || (bi === ISL.i1 && bj === ISL.j0) || (bi === ISL.i0 + 2 && bj === ISL.j1) || bj === ISL.bj) continue;
    const cx = (bi + 0.5) * CELL, cz = (bj + 0.5) * CELL;
    for (let n = 0; n < 3; n++) { if (rnd() < 0.55) { const x = cx + rr(-8, 8), z = cz + rr(-8, 8), c = pick([0xe0403a, 0x2a7ad8, 0xf2c230, 0x30b070, 0xf2f2f2]); addProp('umbrella', x, 0, z, 0, 1, c); solid(0.3, 0.3, x, z, true);
      if (rnd() < 0.7) addProp('lounger', x + 1.1, 0, z + rr(0.6, 1.2), rr(-0.3, 0.3), 1, pick([0xffffff, 0x2a7ad8, 0xe0403a])); }
      if (rnd() < 0.6) addProp('dune', cx + rr(-10, 10), 0, cz + rr(-10, 10), rr(0, 6), rr(0.8, 1.6)); }
    if (rnd() < 0.35) cTree(cx + rr(-8, 8), cz + rr(-8, 8), false); }
  // Innen: Platz am Brückenkopf, Park im Nordosten, sonst Villen mit Pool
  const villa = (cx, cz) => { const w = rr(10, 12.5), d = rr(8, 9.5), h = rr(3.4, 4), fz = rnd() < 0.5 ? 1 : -1, wc = new THREE.Color().setHSL(rr(0.08, 0.12), 0.15, rr(0.86, 1));
    const x = cx, z = cz - fz * 1.5;
    facades[Math.floor(rnd() * 4)].box(w, h, d, x, h / 2, z, wc, facadeUV(w, h, d, Math.floor(rnd() * 8) / 8, Math.floor(rnd() * 8) / 8));
    const uw = w * rr(0.55, 0.75), ux = x + rr(-1.5, 1.5); facades[Math.floor(rnd() * 4)].box(uw, 3.2, d * 0.85, ux, h + 1.6, z - fz * 0.6, wc, facadeUV(uw, 3.2, d * 0.85, 0, 0));
    plain.box(w + 1.2, 0.3, d + 1.2, x, h + 0.15, z, lin(0xeeeeee)); plain.box(uw + 1.2, 0.35, d * 0.85 + 1.2, ux, h + 3.37, z - fz * 0.6, lin(0x2a2a30));
    addGlow(w * 0.5, 1.6, 0.06, x, 1.4, z + fz * (d / 2 + 0.04), 1, 0.75, 0.45, 1.3); solid(w, d, x, z); MAP_BLD.push([x, z, w, d, h + 3.2]);
    const pz = z + fz * (d / 2 + 2.6); plain.box(7.4, 0.3, 3.6, x, 0.15, pz, lin(0xe8e2d4)); addGlow(6.4, 0.06, 2.6, x, 0.31, pz, 0.15, 0.65, 0.95, 1.3); solid(7.4, 3.6, x, pz, true); // Pool
    for (let k = 0; k < 3; k++) cTree(cx + pick([-1, 1]) * rr(8, 10), cz + rr(-9, 9), rnd() < 0.25);
    for (let t = -9; t <= 9; t += 4.5) if (rnd() < 0.8) addProp('hedge', cx + t, 0.05, cz - fz * (BLOCK / 2 - 1), 0); };
  for (let bi = ISL.i0 + 1; bi < ISL.i1; bi++) for (let bj = ISL.j0 + 1; bj < ISL.j1; bj++) { const cx = (bi + 0.5) * CELL, cz = (bj + 0.5) * CELL;
    if (bi === ISL.i0 + 1 && (bj === ISL.bj || bj === ISL.bj - 1)) { // Platz mit Brunnen am Brückenkopf
      walks.box(BLOCK - 1, 0.2, BLOCK - 1, cx, 0.1, cz, W1); plain.box(5, 0.6, 5, cx, 0.5, cz, lin(0xcfc8b8)); addGlow(4, 0.08, 4, cx, 0.82, cz, 0.2, 0.7, 1.0, 1.2); plain.box(0.6, 2.4, 0.6, cx, 1.4, cz, lin(0xcfc8b8)); solid(5, 5, cx, cz);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cTree(cx + a * 8.5, cz + b * 8.5, false); addProp('bench', cx + a * 5, 0.2, cz + b * 8.5, b > 0 ? Math.PI : 0); }
      continue; }
    if (isPark(bi, bj)) { forestG.box(BLOCK, 0.1, BLOCK, cx, 0, cz, W1, (f, u, v) => [(cx + (u - 0.5) * BLOCK) / 5, (cz + (v - 0.5) * BLOCK) / 5]); // Park
      for (let a = -1.5; a <= 1.5; a++) for (let b = -1.5; b <= 1.5; b++) if (rnd() < 0.7) cTree(cx + a * 6 + rr(-2, 2), cz + b * 6 + rr(-2, 2), rnd() < 0.5); continue; }
    villa(cx, cz); }
  seed = keep; }
// Gelbe Ortsschilder "Heatcity" an jeder Landstraße, die in die Stadt führt
const citySignM = new Merger(), citySignTex = canvasTex(512, 224, (g, w, h) => { g.fillStyle = '#f2c200'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#111'; g.font = '900 104px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Heatcity', w / 2, h / 2 + 6); });
{ const P = [];
  for (const i of LAND_I) P.push([i * CELL, -CELL / 2, 0, 1], [i * CELL, NZ * CELL + CELL / 2, 0, -1]);
  for (const j of LAND_J) P.push([-CELL / 2, j * CELL, 1, 0], [NX * CELL + CELL / 2, j * CELL, -1, 0]);
  for (const [x0, z0, dx, dz] of P) { const rx = -dz, rz = dx, o = ROAD / 2 + 1.6, x = x0 + rx * o, z = z0 + rz * o, V = (a, y) => new THREE.Vector3(x + rx * a, y, z + rz * a);
    for (const a of [-1.3, 1.3]) { plain.box(0.1, 2.4, 0.1, x + rx * a, 1.2, z + rz * a, lin(0x8a8a90)); }
    solid(Math.abs(rx) * 3 + 0.3, Math.abs(rz) * 3 + 0.3, x, z, true);
    const n = new THREE.Vector3(-dx, 0, -dz); // Vorderseite zeigt zum ankommenden Verkehr
    quadF(citySignM, [V(-1.6, 1.6), V(-1.6, 3.0), V(1.6, 3.0), V(1.6, 1.6)], n, [[0, 0], [0, 1], [1, 1], [1, 0]]);
    quadF(citySignM, [V(1.6, 1.6), V(1.6, 3.0), V(-1.6, 3.0), V(-1.6, 1.6)], n.clone().negate(), [[0, 0], [0, 1], [1, 1], [1, 0]]); } }
// Blaue Autobahnschilder vor jeder Ausfahrt
const HW_SIGNS = ['Innenstadt', 'Ostviertel', 'Hafen', 'Umland'];
const hwSignTex = canvasTex(512, 512, (g, w, h) => {
  HW_SIGNS.forEach((t, k) => { const y = k * 128; g.fillStyle = '#1b4fa8'; g.fillRect(0, y, w, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, y + 8, w - 16, 112);
    g.fillStyle = '#fff'; g.font = '600 26px "Chakra Petch", sans-serif'; g.fillText('Ausfahrt', 28, y + 44); g.font = '700 50px "Chakra Petch", sans-serif'; g.fillText(t, 28, y + 100);
    g.beginPath(); g.moveTo(440, y + 92); g.lineTo(440, y + 52); g.lineTo(424, y + 52); g.lineTo(452, y + 24); g.lineTo(480, y + 52); g.lineTo(464, y + 52); g.lineTo(464, y + 92); g.fill(); });
});
const hwSigns = new Merger();
for (let i = I0; i <= I1; i++) for (let j = J0; j <= J1; j++) {
  if (!(hwH(j) || hwV(i)) || !validNode(i, j) || edgesOf(i, j).length < 3) continue;
  const di = district(Math.max(0, Math.min(NX - 1, i)), Math.max(0, Math.min(NZ - 1, j))), k = { down: 0, east: 1, harbor: 2 }[di] ?? 3;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!edgesOf(i, j).some(([a, b]) => a === i - dx && b === j - dz) || !(dx ? hwH(j) : hwV(i))) continue; // nur Anfahrt über die Autobahn
    const rx = -dz, rz = dx, ox = i * CELL - dx * (ROAD / 2 + 16) + rx * (ROAD / 2 + 3.4), oz = j * CELL - dz * (ROAD / 2 + 16) + rz * (ROAD / 2 + 3.4); // Schild ganz neben der Fahrbahn, beide Pfosten auf dem Bankett
    if (district(Math.floor(ox / CELL), Math.floor(oz / CELL)) === 'out') continue;
    for (const s of [-1, 1]) { plain.box(0.18, 5.6, 0.18, ox + dz * s * 2.2, 2.8, oz - dx * s * 2.2, lin(0x8a8c92)); solid(0.4, 0.4, ox + dz * s * 2.2, oz - dx * s * 2.2, true, 'pole'); }
    const v0 = 1 - (k + 1) / 4, v1 = 1 - k / 4, P = (a, y) => new THREE.Vector3(ox + rx * a, y, oz + rz * a), n = new THREE.Vector3(-dx, 0, -dz);
    hwSigns.quad([P(-2.6, 3.6), P(2.6, 3.6), P(2.6, 6.2), P(-2.6, 6.2)].map(p => p.add(n.clone().multiplyScalar(0.12))), n, [[0, v0], [1, v0], [1, v1], [0, v1]], W1);
    plain.box(dx ? 0.1 : 5.3, 2.7, dx ? 5.3 : 0.1, ox, 4.9, oz, lin(0x30343a)); solid(0.5, 0.5, ox, oz, true);
  }
}
// ---- Schlaglöcher: dunkle Mulden im Asphalt; beim Drüberfahren rüttelt es und das Auto verliert etwas Tempo
const POTHOLES = [], POT_GRID = new Map();
{ let sp = 777; const r = () => (sp = (sp * 16807) % 2147483647) / 2147483647, dark = lin(0x19181b), rim = lin(0x3a3836);
  for (const [x0, z0, x1, z1, br, cls] of roadSegs) { if (br || r() > (cls === 'city' ? 0.07 : cls === 'hw' ? 0.22 : 0.4)) continue;
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, t = ROAD / 2 + 3 + r() * (L - ROAD - 6), o = (r() < 0.5 ? -1 : 1) * (1 + r() * 3.2);
    const x = x0 + tx * t - tz * o, z = z0 + tz * t + tx * o; if (underDeck(x, z, 1)) continue;
    const rad = 0.55 + r() * 0.5; POTHOLES.push({ x, z, r: rad }); const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL); if (!POT_GRID.has(k)) POT_GRID.set(k, []); POT_GRID.get(k).push(POTHOLES[POTHOLES.length - 1]);
    for (const [rr2, col, y] of [[rad * 1.25, rim, 0.035], [rad, dark, 0.045]]) for (let q = 0; q < 3; q++) { const a = r() * Math.PI, ca = Math.cos(a), sa = Math.sin(a), ax = rr2 * (0.8 + r() * 0.4), az = rr2 * (0.55 + r() * 0.35);
      const P = (u, v) => new THREE.Vector3(x + u * ca - v * sa, y + q * 0.001, z + u * sa + v * ca);
      quadF(plain, [P(-ax, -az), P(-ax, az), P(ax, az), P(ax, -az)], new THREE.Vector3(0, 1, 0), [[0, 0], [0, 1], [1, 1], [1, 0]], col); } } }
function potholeHit(c, fx, fz) {
  if ((c.y || 0) > 0.3 || Math.abs(c.speed) < 4) return; const L = POT_GRID.get(Math.floor(c.x / CELL) * 1000 + Math.floor(c.z / CELL)); if (!L) return;
  for (const p of L) { // Räder links und rechts prüfen
    for (const sd of [-0.8, 0.8]) { const wx = c.x - fz * sd, wz = c.z + fx * sd; if (Math.hypot(wx - p.x, wz - p.z) > p.r + 0.2) continue;
      if (c.potT && G.t - c.potT < 0.35) return; c.potT = G.t; const v = Math.abs(c.speed);
      c.speed *= 0.965; c.bounce = Math.min(0.16, 0.05 + v * 0.002); c.lean += sd * 0.04;
      if (c === player) { G.shake = Math.max(G.shake, Math.min(0.45, 0.12 + v * 0.006)); sfx.thud(Math.min(6, 2 + v * 0.06)); }
      return; } }
}
// ---- Hochstraßen: Fahrbahn, Leitwände, Pfeiler, Laternen; dazu Bogen-, Schrägseil- und Fachwerkabschnitte
function beam(M, p, q, w, col) { // vierkantiger Stab zwischen zwei Punkten (Bögen, Seile, Streben)
  const d = new THREE.Vector3().subVectors(q, p).normalize(), up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(w / 2), v = new THREE.Vector3().crossVectors(u, d).normalize().multiplyScalar(w / 2);
  for (const [a, b] of [[u, v], [v, u.clone().negate()], [u.clone().negate(), v.clone().negate()], [v.clone().negate(), u]]) {
    const n = new THREE.Vector3().addVectors(a, b).normalize(), c0 = p.clone().add(a).add(b), c1 = q.clone().add(a).add(b), e = new THREE.Vector3().subVectors(b, a);
    quadF(M, [c0.clone().sub(e), c1.clone().sub(e), c1, c0], n, [[0, 0], [0, 1], [1, 1], [1, 0]], col); }
}
const deckM = new Merger(), deckLines = new Merger();
{ const conc = lin(0x9a968e), concD = lin(0x6e6a66), rail = lin(0xc8ccd2), red = lin(0xc8402a), steel = lin(0xdfe2e8), wl = lin(0xeeeeee), V = (x, y, z) => new THREE.Vector3(x, y, z), UPV = V(0, 1, 0);
  for (const P of DECKS) {
    const N = P.map((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }); // nach links
    const E = (k, o, y) => V(P[k][0] + N[k][0] * o, y, P[k][1] + N[k][1] * o), H = W2 => W2, hw = DECK_W / 2;
    let acc = 0, lastPier = -99, lastLamp = 0;
    for (let k = 0; k < P.length - 1; k++) {
      const h0 = P[k][2], h1 = P[k + 1][2], sl = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]), a0 = acc, a1 = acc + sl; acc = a1;
      const y0 = h0 + 0.06, y1 = h1 + 0.06;
      quadF(deckM, [E(k, -hw, y0), E(k + 1, -hw, y1), E(k + 1, hw, y1), E(k, hw, y0)], UPV, [[-hw / 5, a0 / 5], [-hw / 5, a1 / 5], [hw / 5, a1 / 5], [hw / 5, a0 / 5]]); // Fahrbahn
      for (const o of [-(hw - 0.8), hw - 0.8]) quadF(deckLines, [E(k, o - 0.08, y0 + 0.02), E(k + 1, o - 0.08, y1 + 0.02), E(k + 1, o + 0.08, y1 + 0.02), E(k, o + 0.08, y0 + 0.02)], UPV, [[0, 0], [0, 1], [1, 1], [1, 0]], wl);
      if (Math.floor(a0 / 9) % 2 === 0) quadF(deckLines, [E(k, -0.08, y0 + 0.02), E(k + 1, -0.08, y1 + 0.02), E(k + 1, 0.08, y1 + 0.02), E(k, 0.08, y0 + 0.02)], UPV, [[0, 0], [0, 1], [1, 1], [1, 0]], wl);
      if (Math.max(h0, h1) < 0.25) continue;
      const pr0 = Math.min(1, h0 / 1.5) * 1.0, pr1 = Math.min(1, h1 / 1.5) * 1.0; // Leitwand wächst mit der Höhe aus dem Boden
      for (const sd of [-1, 1]) { const o = sd * hw, oi = sd * (hw - 0.45), n = V(N[k][0] * sd, 0, N[k][1] * sd);
        quadF(plain, [E(k, o, h0 - 1.1), E(k + 1, o, h1 - 1.1), E(k + 1, o, y1 + pr1), E(k, o, y0 + pr0)], n, [[0, 0], [0, 1], [1, 1], [1, 0]], concD); // Außenseite
        quadF(plain, [E(k, oi, y0), E(k + 1, oi, y1), E(k + 1, oi, y1 + pr1), E(k, oi, y0 + pr0)], n.clone().negate(), [[0, 0], [0, 1], [1, 1], [1, 0]], conc); // Innenseite
        quadF(plain, [E(k, oi, y0 + pr0), E(k + 1, oi, y1 + pr1), E(k + 1, o, y1 + pr1), E(k, o, y0 + pr0)], UPV, [[0, 0], [0, 1], [1, 1], [1, 0]], rail);
        if (h0 > 1 && Math.floor(a1 / 12) !== Math.floor(a0 / 12)) { const q = E(k, sd * (hw - 0.5), y0 + 0.75); addGlow(0.12, 0.12, 0.12, q.x, q.y, q.z, ...(sd > 0 ? [1, 0.5, 0.1] : [1, 1, 1]), 1.6); } }
      if (Math.min(h0, h1) > 1.5) quadF(under, [E(k, -hw, h0 - 1.1), E(k + 1, -hw, h1 - 1.1), E(k + 1, hw, h1 - 1.1), E(k, hw, h0 - 1.1)], V(0, -1, 0), [[0, 0], [0, 1], [1, 1], [1, 0]], concD); // Unterseite
      // Pfeiler (nicht auf Straßen), mit Querträger
      if (h0 > 2.5 && a0 - lastPier > 30) { const x = P[k][0], z = P[k][1];
        if (!roadSegs.some(r => { const dx = r[2] - r[0], dz = r[3] - r[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / L2)); return Math.hypot(x - r[0] - dx * t, z - r[1] - dz * t) < ROAD / 2 + 3; })) {
          lastPier = a0; plain.box(1.8, h0 - 1.1, 1.8, x, (h0 - 1.1) / 2, z, conc); solid(1.8, 1.8, x, z); solids[solids.length - 1].top = h0 - 1.2;
          beam(plain, E(k, -hw + 0.5, h0 - 1.5), E(k, hw - 0.5, h0 - 1.5), 1.2, conc); } }
      if (h0 > 3 && a0 - lastLamp > 44) { lastLamp = a0; const sd = (Math.floor(a0 / 44) % 2) ? 1 : -1, b = E(k, sd * (hw - 0.25), y0), t = E(k, sd * (hw - 2.2), y0 + 7.2);
        beam(plain, b, V(b.x, y0 + 7.4, b.z), 0.18, lin(0x30323a)); beam(plain, V(b.x, y0 + 7.3, b.z), t, 0.14, lin(0x30323a)); addGlow(0.6, 0.12, 0.6, t.x, t.y - 0.1, t.z, 1, 0.85, 0.6, 3.5); }
    }
  }
  // Brückenaufbauten stehen auf einem Betonsims außen an der Leitwand und folgen der echten Fahrbahnlinie und -höhe
  // (vorher standen sie auf geraden Hilfslinien neben der Fahrbahn: Pfosten, Bögen und Seile hingen in der Luft)
  const hw = DECK_W / 2, LEDGE = 1.4, SO = hw + LEDGE / 2; // Mitte des Simses
  const deckPt = (x, z) => { let best = null; for (const sg of DECK_SEGS) { const P = deckProj(sg, x, z); if (!best || Math.abs(P[1]) < Math.abs(best[1][1])) best = [sg, P]; }
    const [sg, P] = best; return { x: sg.ax + sg.tx * P[0], z: sg.az + sg.tz * P[0], h: P[2] + 0.06, nx: -sg.tz, nz: sg.tx }; };
  const at = (q, o, y) => V(q.x + q.nx * o, y, q.z + q.nz * o);
  const ledge = (pts) => { for (let k = 0; k < pts.length - 1; k++) { const p = pts[k], q = pts[k + 1];
    for (const sd of [-1, 1]) { const i0 = sd * hw, o0 = sd * (hw + LEDGE), n = V(p.nx * sd, 0, p.nz * sd);
      quadF(plain, [at(p, i0, p.h), at(q, i0, q.h), at(q, o0, q.h), at(p, o0, p.h)], UPV, [[0, 0], [0, 1], [1, 1], [1, 0]], conc); // Oberseite
      quadF(plain, [at(p, o0, p.h - 1.16), at(q, o0, q.h - 1.16), at(q, o0, q.h), at(p, o0, p.h)], n, [[0, 0], [0, 1], [1, 1], [1, 0]], concD); // Stirnseite
      quadF(under, [at(p, i0, p.h - 1.16), at(q, i0, q.h - 1.16), at(q, o0, q.h - 1.16), at(p, o0, p.h - 1.16)], V(0, -1, 0), [[0, 0], [0, 1], [1, 1], [1, 0]], concD); } } };
  const span = (f, n) => { const out = []; for (let k = 0; k <= n; k++) { const [x, z] = f(k / n); out.push(deckPt(x, z)); } return out; };
  // Bogenbrücke: Westtangente über den Fluss (rote Stahlbögen beidseitig)
  { const zc = RIVER_J * CELL + CELL / 2, L = 120, P = span(u => [-231, zc - L / 2 + u * L], 30); ledge(span(u => [-231, zc - L / 2 - 4 + u * (L + 8)], 32));
    const arch = (k, sd) => { const t = k / 30 * 2 - 1, q = P[k]; return at(q, sd * SO, q.h + 0.1 + 24 * (1 - t * t)); };
    for (const sd of [-1, 1]) { let prev = null;
      for (let k = 0; k <= 30; k++) { const p = arch(k, sd);
        if (prev) beam(plain, prev, p, 1.1, red); prev = p;
        if (k % 2 === 0 && k > 0 && k < 30) { beam(plain, at(P[k], sd * SO, P[k].h), p, 0.12, steel); if (k % 4 === 0) addGlow(0.3, 0.3, 0.3, p.x, p.y - 0.6, p.z, 1, 0.3, 0.2, 2.4); } } }
    for (let k = 3; k <= 27; k += 4) beam(plain, arch(k, -1), arch(k, 1), 0.5, red); }
  // Schrägseilbrücke: Nordtangente über den äußeren Landstraßenring im Osten (Pylon mit Seilfächer)
  { const xc = (NX + MID2) * CELL, px = xc + ROAD / 2 + 2.5, c = deckPt(px, -231), top = c.h + 34; // Pylon neben der Straße darunter, nicht mitten drauf ledge(span(u => [xc - 64 + u * 128, -231], 32));
    for (const sd of [-1, 1]) { const ps = at(c, sd * SO, 0);
      plain.box(1.2, top, 1.2, ps.x, top / 2, ps.z, lin(0xe6e6ea)); solid(1.2, 1.2, ps.x, ps.z); solids[solids.length - 1].top = top; // Pylon reicht bis zum Boden
      for (let k = 1; k <= 5; k++) for (const dir of [-1, 1]) { const q = deckPt(px + dir * k * 11, -231); beam(plain, V(ps.x, top - 2 - k * 1.6, ps.z), at(q, sd * SO, q.h + 0.15), 0.14, steel); }
      addGlow(0.5, 0.5, 0.5, ps.x, top + 0.4, ps.z, 1, 0.1, 0.1, 3); }
    beam(plain, at(c, -SO, top - 1), at(c, SO, top - 1), 1.4, lin(0xe6e6ea)); }
  // Fachwerkbrücke: Nordtangente über die mittlere Landstraße
  { const xc = 9 * CELL, L = 64, n = 8, P = span(u => [xc - L / 2 + u * L, -231], n), blue = lin(0x3a6a9a); ledge(span(u => [xc - L / 2 - 3 + u * (L + 6), -231], 10));
    for (const sd of [-1, 1]) { const lo = k => at(P[k], sd * SO, P[k].h + 0.2), hi = k => at(P[k], sd * SO, P[k].h + 7);
      for (let k = 0; k < n; k++) { beam(plain, hi(k), hi(k + 1), 0.6, blue); beam(plain, lo(k), lo(k + 1), 0.4, blue); beam(plain, k < n / 2 ? hi(k) : lo(k), k < n / 2 ? lo(k + 1) : hi(k + 1), 0.35, blue); }
      for (let k = 0; k <= n; k++) beam(plain, at(P[k], sd * SO, P[k].h), hi(k), 0.45, blue); }
    for (let k = 0; k <= n; k += 2) beam(plain, at(P[k], -SO, P[k].h + 7), at(P[k], SO, P[k].h + 7), 0.4, blue); }
  // Unter den Hochstraßen: keine Bäume, Pfosten oder Zäune, die durch die Fahrbahn ragen
  for (const name in PROPS) { const p = PROPS[name]; if (p.list.length) p.list = p.list.filter(it => !underDeck(it.x, it.z, 2.5)); }
  for (let k = solids.length - 1; k >= 0; k--) { const so = solids[k]; if (so.top || so.x1 - so.x0 > 6 || so.z1 - so.z0 > 6) continue; if (underDeck((so.x0 + so.x1) / 2, (so.z0 + so.z1) / 2, 2.5)) solids.splice(k, 1); }
}
const staticMeshes = [];
const addStatic = m => { world.add(m); staticMeshes.push(m); return m; };
facades.forEach((f, k) => addStatic(f.mesh(FACADE_MATS[k]))); addStatic(whs.mesh(new THREE.MeshStandardMaterial({ map: whTex, normalMap: normalFrom(whTex, 4, 512), vertexColors: true, roughness: 0.7, metalness: 0.2, envMapIntensity: 0.6 }))); addStatic(doors.mesh(new THREE.MeshStandardMaterial({ map: doorTex, normalMap: normalFrom(doorTex, 3, 256), roughness: 0.6, metalness: 0.3, envMapIntensity: 0.5 }))); { const gm = new THREE.MeshStandardMaterial({ color: 0xbcc4ac, map: grassTex, normalMap: grassN, roughness: 0.95 }); patchy(gm, 0.035, 'g'); addStatic(grass.mesh(gm)); } addStatic(shops.mesh(shopMat));
const underMesh = under.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); world.add(underMesh);
const plainMesh = addStatic(plain.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 })));
const walkMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tileTex, normalMap: normalFrom(tileTex, 5, 256), envMapIntensity: 0.35, roughness: 0.8 });
photoMat(walkMat, PHOTO.concrete, 0.5, tileTex, 0.19, 1.25, 0.7);
const walkMesh = addStatic(walks.mesh(walkMat));
const meadowMat = new THREE.MeshStandardMaterial({ color: 0xbcc4ac, map: grassTex, normalMap: grassN, vertexColors: true, roughness: 0.95 });
patchy(meadowMat, 0.035, 'm');
const forestMat = new THREE.MeshStandardMaterial({ color: 0xc8c8c0, map: forestD, normalMap: forestN, roughness: 1 });
patchy(forestMat, 0.04, 'f');
// Äcker: Foto (Erde, Stoppeln/Getreide, grünes Feld) plus Furchen aus der gemalten Textur als Hell-Dunkel-Streifen
function fieldPhotoMat(d, n, rep, key, color, nScale) {
  const mat = new THREE.MeshStandardMaterial({ color, map: natTex(d, rep, rep), normalMap: natTex(n, rep, rep, false), vertexColors: true, roughness: 1 });
  mat.normalScale.set(nScale, nScale); mat.customProgramCacheKey = () => 'field' + key;
  mat.onBeforeCompile = sh => { sh.uniforms.uFur = { value: fieldTex }; sh.uniforms.uPatch = { value: patchTex };
    sh.fragmentShader = 'uniform sampler2D uFur, uPatch;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec2 fuv = vUv / ' + rep.toFixed(1) + '; float fu = dot(texture2D(uFur, fuv).rgb, vec3(0.333)); diffuseColor.rgb *= mix(0.55, 1.2, smoothstep(0.4, 0.85, fu)); diffuseColor.rgb *= mix(0.85, 1.12, texture2D(uPatch, fuv * 0.35).r);'); };
  return mat;
}
const fieldMats = [fieldPhotoMat(NAT.soil_d, NAT.soil_n, 8, 's', 0xffffff, 1.2), fieldPhotoMat(NAT.straw_d, NAT.straw_n, 8, 'w', 0xf2c060, 1), fieldPhotoMat(NAT.grass_d, NAT.grass_n, 10, 'g', 0xb4c098, 1)];

const deckMat = new THREE.MeshStandardMaterial({ color: 0x8a8890, map: asphaltTex, roughness: 0.75 });
addStatic(deckM.mesh(deckMat)); addStatic(deckLines.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
const rampWMat = new THREE.MeshStandardMaterial({ color: 0xa88a64, map: natTex(NAT.plank_d, 1, 1), normalMap: natTex(NAT.plank_n, 1, 1, false), roughness: 0.85 }), rampDMat = new THREE.MeshStandardMaterial({ color: 0xd8c8b0, map: natTex(NAT.soil_d, 0.5, 0.5), normalMap: natTex(NAT.soil_n, 0.5, 0.5, false), roughness: 1 });
const rampWMesh = addStatic(rampW.mesh(rampWMat)), rampDMesh = addStatic(rampD.mesh(rampDMat));
addStatic(sand.mesh(new THREE.MeshStandardMaterial({ color: 0x9c8a6c, map: sandTex, normalMap: normalFrom(sandTex, 2, 256), roughness: 0.95 })));
const meadowMesh = addStatic(meadow.mesh(meadowMat)), fieldMesh = addStatic(new THREE.Group().add(...fields.map((f, k) => f.mesh(fieldMats[k])))), forestMesh = addStatic(forestG.mesh(forestMat));
addStatic(citySignM.mesh(new THREE.MeshStandardMaterial({ map: citySignTex, emissiveMap: citySignTex, emissive: 0x404040, roughness: 0.5 })));
addStatic(hwSigns.mesh(new THREE.MeshStandardMaterial({ map: hwSignTex, emissiveMap: hwSignTex, emissive: 0x606060, roughness: 0.5 })));
for (const [x, z, type, sc, r] of treeList) { const c = new THREE.Color(0.85 + r * 0.3, 0.9 + r * 0.25, 0.8 + (1 - r) * 0.2); addProp(type ? 'pine' : 'oak', x, 0, z, r * 6.28, sc * (type ? 1.0 : 1.1), type ? null : null); addProp(type ? 'pineLeaf' : 'oakLeaf', x, 0, z, r * 6.28, sc * (type ? 1.0 : 1.1), c); }
