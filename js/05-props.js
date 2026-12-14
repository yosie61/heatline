// ---------------------------------------------------------------- Detail-Objekte (Instanzen mit Sichtweite)
const G_BOX = new THREE.BoxGeometry(1, 1, 1), G_CYL = new THREE.CylinderGeometry(1, 1, 1, 10), G_CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6),
  G_ICO = new THREE.IcosahedronGeometry(1, 1), G_CONE = new THREE.ConeGeometry(1, 1, 9);
// Baut aus Teilen [Geometrie, Position, Größe, Drehung, Farbe] eine einzige Geometrie mit Vertex-Farben
function tmpl(parts) {
  const pos = [], nor = [], col = [], uvs = [], e = new THREE.Euler(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (const [geo, p, s, r, c] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...(r || [0, 0, 0]))), new THREE.Vector3(...(s || [1, 1, 1])));
    g.applyMatrix4(m);
    const P = g.attributes.position.array, Nn = g.attributes.normal.array, cc = typeof c === 'number' ? lin(c) : c;
    for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(Nn[i]); }
    const GC = g.attributes.color ? g.attributes.color.array : null, GU = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < P.length / 3; i++) { const k = GC ? GC[i * 3] : 1; col.push(cc.r * k, cc.g * k, cc.b * k);
      if (GU) { uvs.push(GU[i * 2], GU[i * 2 + 1]); continue; }
      const ax = Math.abs(Nn[i * 3]), ay = Math.abs(Nn[i * 3 + 1]), az = Math.abs(Nn[i * 3 + 2]); // ohne UVs: Projektion entlang der Hauptrichtung (Meter / 3)
      uvs.push((ay > ax && ay > az ? P[i * 3] : ax > az ? P[i * 3 + 2] : P[i * 3]) / 3, (ay > ax && ay > az ? P[i * 3 + 2] : P[i * 3 + 1]) / 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}
const PROPS = {}; var PROP_K = 1; const PROP_LO = { cont: 'contLo', sedan: 'sedanLo', hatch: 'hatchLo', fence: 'fenceNet', barn: 'barnRoof' }; // einfache Ersatzform für weiter entfernte Objekte
function defProp(name, parts, opts = {}) { PROPS[name] = { geo: tmpl(parts), list: [], min: opts.min || 0, range: opts.range || 140, cast: opts.cast !== false, flat: !!opts.flat, rough: opts.rough || 0.75, metal: opts.metal || 0.05, map: opts.map || null, nmap: opts.nmap || null, alpha: !!opts.alpha }; }
function addProp(name, x, y, z, ry = 0, s = 1, color = null, sy = null) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, sy == null ? s : sy, s));
  const it = { x, z, m, c: color ? (typeof color === 'number' ? lin(color) : color) : new THREE.Color(1, 1, 1) };
  PROPS[name].list.push(it); const lo = PROP_LO[name]; if (lo) for (const l of [].concat(lo)) PROPS[l].list.push(it);
  const H = PROP_HIT[name]; // Alles, was am Boden steht, hat einen Umriss: feste Dinge stoppen, leichte fliegen weg
  if (H && y < 1) { const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), w = H[0] * s, d = H[1] * s;
    solid(c * w + n * d, n * w + c * d, x, z, true, H[2]); const sl = solids[solids.length - 1]; sl.prop = it; sl.pname = name; sl.ry = ry; sl.by = y; }
}
// Umriss (Breite, Tiefe) und Art: 'knock' = wird bei Tempo umgefahren und fliegt weg, null = fest (Poller, Hydrant, Gabelstapler)
const PROP_HIT = { bin: [0.62, 0.62, 'knock'], bench: [1.8, 0.55, 'knock'], post: [0.16, 0.16, 'knock'], bake: [0.4, 0.5, 'knock'], pallets: [1.2, 1.0, 'knock'],
  lounger: [0.7, 1.9, 'knock'], hydrant: [0.36, 0.36, null], bollard: [0.46, 0.46, null], forklift: [1.3, 2.3, null] };
// Liegeposition nach dem Umfahren: Drehung um x und z, Höhe der Mitte über dem Boden
const PROP_LIE = { bin: [0, Math.PI / 2, 0.31], post: [0, Math.PI / 2, 0.07], bake: [0, Math.PI / 2, 0.14], bench: [0, 0, 0], pallets: [0, 0, 0], lounger: [0, 0, 0] };
const W1 = new THREE.Color(1, 1, 1);

// Container 20 Fuß: gerippte Seiten, Doppeltür mit Verriegelungsstangen, dunkle Eckbeschläge (Farbe kommt pro Instanz)
{
  const L = 6.06, H = 2.59, B = 2.44, parts = [[G_BOX, [0, H / 2, 0], [L - 0.1, H - 0.1, B - 0.1], 0, W1]];
  for (let k = -5; k <= 5; k++) for (const s of [-1, 1]) parts.push([G_BOX, [k * 0.52, H / 2, s * (B / 2 - 0.02)], [0.16, H - 0.3, 0.06], 0, W1.clone().multiplyScalar(0.85)]);
  for (let k = -3; k <= 3; k++) parts.push([G_BOX, [k * 0.3, H - 0.02, 0], [0.12, 0.05, B - 0.2], 0, W1.clone().multiplyScalar(0.85)]);
  for (const s of [-1, 1]) parts.push([G_BOX, [L / 2 - 0.02, H / 2, s * 0.6], [0.06, H - 0.3, 1.15], 0, W1.clone().multiplyScalar(0.9)]);
  for (const z of [-0.85, -0.35, 0.35, 0.85]) parts.push([G_BOX, [L / 2 + 0.03, H / 2, z], [0.05, H - 0.4, 0.05], 0, 0x9a9aa0]);
  for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) parts.push([G_BOX, [x * (L / 2 - 0.08), 0.08 + y * (H - 0.16), z * (B / 2 - 0.08)], [0.18, 0.18, 0.18], 0, 0x2a2a2a]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push([G_BOX, [x * (L / 2 - 0.08), H / 2, z * (B / 2 - 0.08)], [0.14, H, 0.14], 0, W1.clone().multiplyScalar(0.7)]);
  parts.push([G_BOX, [-0.6, H * 0.7, B / 2 + 0.02], [2.2, 0.5, 0.02], 0, 0xf0f0f0]); // Beschriftungsfeld
  parts.push([G_BOX, [-0.6, H * 0.7, -B / 2 - 0.02], [2.2, 0.5, 0.02], 0, 0xf0f0f0]);
  defProp('cont', parts, { range: 75, metal: 0.3, rough: 0.55, cast: false, map: natTex(NAT.cont_d, 3, 1), nmap: natTex(NAT.cont_n, 3, 1, false) });
  defProp('contLo', [[G_BOX, [0, H / 2, 0], [L, H, B], 0, W1], [G_BOX, [-0.6, H * 0.7, B / 2 + 0.02], [2.2, 0.5, 0.02], 0, 0xf0f0f0]], { range: 230, min: 75, metal: 0.3, rough: 0.55, cast: false });
}
// Bäume: echter Stamm mit Ästen, Krone aus Laub- bzw. Nadelkarten (Alpha-Test), Schatten mit Laubmuster
{
  const bark = 0x4a3526, R = Math.random;
  const trunk = [[G_CYL6, [0, 1.6, 0], [0.2, 3.2, 0.2], 0, bark]];
  for (let k = 0; k < 4; k++) { const a = k * 1.6; trunk.push([G_CYL6, [Math.cos(a) * 0.5, 3.4, Math.sin(a) * 0.5], [0.08, 1.6, 0.08], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], bark]); }
  defProp('oak', trunk, { range: 260, rough: 0.9, map: barkTex });
  defProp('oakN', trunk, { range: 110, rough: 0.9, map: barkTex }); // Umland: nahe Bäume mit echtem Laub, weiter weg die einfachen Formen
  const cards = [];
  const blobs = [[0, 4.9, 0, 2.2], [1.2, 4.3, 0.5, 1.6], [-1.1, 4.4, -0.6, 1.7], [0.3, 4.1, -1.3, 1.5], [-0.5, 4.2, 1.2, 1.5], [0.2, 6.0, 0.2, 1.5]];
  for (const [bx, by, bz, br] of blobs) for (let k = 0; k < 7; k++) {
    const th = R() * 6.283, ph = Math.acos(2 * R() - 1), rr2 = br * 0.55;
    cards.push([bx + Math.sin(ph) * Math.cos(th) * rr2, by + Math.cos(ph) * rr2 * 0.8, bz + Math.sin(ph) * Math.sin(th) * rr2, br * 1.5, br * 1.5, R() * 3, R() * 3, R() * 3, 0, 4.8, 0, 0.8 + R() * 0.3]);
  }
  const oakFol = foliageGeo(cards);
  defProp('oakLeaf', [[oakFol, [0, 0, 0], [1, 1, 1], 0, W1]], { range: 260, rough: 0.85, map: leafTex, alpha: true });
  defProp('oakLeafN', [[oakFol, [0, 0, 0], [1, 1, 1], 0, W1]], { range: 110, rough: 0.85, map: leafTex, alpha: true });
  defProp('pine', [[G_CYL6, [0, 3.5, 0], [0.18, 7, 0.18], 0, bark], [G_CONE, [0, 5.5, 0], [1.1, 7, 1.1], 0, 0x6a8a5a]], { range: 260, rough: 0.9, map: pbarkTex });
  defProp('pineN', [[G_CYL6, [0, 3.5, 0], [0.18, 7, 0.18], 0, bark], [G_CONE, [0, 5.5, 0], [1.1, 7, 1.1], 0, 0x6a8a5a]], { range: 110, rough: 0.9, map: pbarkTex });
  const pineCards = [];
  for (let t = 0; t < 8; t++) { const y = 1.6 + t * 0.92, rad = 2.6 * (1 - t / 9) + 0.35;
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + t * 0.9 + R() * 0.3;
      // Karte: Länge entlang lokaler Y-Achse; zuerst nach außen kippen (rx), dann um die Stammachse drehen (ry)
      pineCards.push([Math.sin(a) * rad * 0.5, y - 0.15, Math.cos(a) * rad * 0.5, rad * 0.85, rad * 1.1, 1.876, a, 0, 0, y + 0.6, 0, 0.8 + R() * 0.3]); } }
  pineCards.push([0, 9.4, 0, 0.9, 1.6, 0, 0, 0, 0, 8, 0, 1], [0, 9.4, 0, 0.9, 1.6, 0, 1.57, 0, 0, 8, 0, 1]);
  const pineFol = foliageGeo(pineCards, 'YXZ');
  defProp('pineLeaf', [[pineFol, [0, 0, 0], [1, 1, 1], 0, W1]], { range: 260, rough: 0.85, map: needleTex, alpha: true });
  defProp('pineLeafN', [[pineFol, [0, 0, 0], [1, 1, 1], 0, W1]], { range: 110, rough: 0.85, map: needleTex, alpha: true });
  defProp('hedge', [[G_BOX, [0, 0.55, 0], [4, 1.1, 0.9], 0, W1]], { range: 160, rough: 0.9, map: hedgeTex });
}
// Hafenkran mit Stahlgitter
{
  const y = 0xe0a514, P = [], post = (x, z) => P.push([G_BOX, [x, 11, z], [0.6, 22, 0.6], 0, y]);
  for (const sx of [-5, 5]) for (const sz of [-4, 4]) post(sx, sz);
  for (let h = 2; h < 22; h += 4) for (const sx of [-5, 5]) { // Kreuzstreben
    P.push([G_BOX, [sx, h + 2, 0], [0.18, 0.18, 10.2], [Math.atan2(4, 8), 0, 0], y]); P.push([G_BOX, [sx, h + 2, 0], [0.18, 0.18, 10.2], [-Math.atan2(4, 8), 0, 0], y]);
    P.push([G_BOX, [sx, h, 0], [0.2, 0.2, 8], 0, y]);
  }
  for (const sz of [-4, 4]) for (let h = 2; h < 22; h += 4) P.push([G_BOX, [0, h + 2, sz], [11.2, 0.18, 0.18], [0, 0, Math.atan2(4, 10)], y]);
  P.push([G_BOX, [0, 22.6, 0], [11, 1.2, 9], 0, y]);
  for (const s of [-0.8, 0.8]) { P.push([G_BOX, [s, 24, -10], [0.25, 0.25, 34], 0, y]); P.push([G_BOX, [s, 25.4, -10], [0.25, 0.25, 34], 0, y]); }
  for (let k = 0; k < 17; k++) P.push([G_BOX, [0, 24.7, -26 + k * 2], [0.15, 1.6, 0.15], [0, 0, k % 2 ? 0.8 : -0.8], y]);
  P.push([G_BOX, [0, 25, 3], [4, 3, 4], 0, 0x3a3a3e]); P.push([G_BOX, [0, 23, -4], [2.2, 2, 2.2], 0, 0x3a3a3e]);
  P.push([G_BOX, [0, 22, -24], [0.05, 0.05, 0.05], 0, 0x111111]);
  for (let k = 0; k < 6; k++) P.push([G_BOX, [0, 21 - k * 2.2, -24], [0.05, 2.2, 0.05], 0, 0x222222]); // Seil
  P.push([G_BOX, [0, 8, -24], [2.4, 0.4, 1.2], 0, 0x333333]);
  defProp('crane', P, { range: 9999, metal: 0.4, rough: 0.5 });
}
// Gabelstapler, Paletten, Poller, Zaunfeld
defProp('forklift', [[G_BOX, [0, 0.8, 0], [1.2, 1.0, 2.2], 0, 0xf2b705], [G_BOX, [0, 1.8, 0.3], [1.1, 0.08, 1.2], 0, 0x222222],
  ...[[-0.5, 0.6], [0.5, 0.6], [-0.5, -0.6], [0.5, -0.6]].map(([x, z]) => [G_BOX, [x, 1.3, z * 0.1 + 0.6], [0.06, 1.0, 0.06], 0, 0x222222]),
  [G_BOX, [0, 1.6, -1.2], [1.0, 3.2, 0.15], 0, 0x333333], [G_BOX, [-0.3, 0.1, -1.7], [0.15, 0.06, 1.0], 0, 0x777777], [G_BOX, [0.3, 0.1, -1.7], [0.15, 0.06, 1.0], 0, 0x777777],
  ...[[-0.6, 0.7], [0.6, 0.7], [-0.6, -0.6], [0.6, -0.6]].map(([x, z]) => [G_CYL, [x, 0.3, z], [0.3, 0.2, 0.3], [0, 0, Math.PI / 2], 0x151515])], { range: 120 });
defProp('pallets', [...[0, 1, 2, 3].map(k => [G_BOX, [0, 0.07 + k * 0.16, 0], [1.2, 0.12, 1.0], 0, 0x9c7a4f]), [G_BOX, [0, 1.0, 0], [1.1, 0.8, 0.9], 0, 0xc8b38a]], { range: 110 });
defProp('bollard', [[G_CYL, [0, 0.35, 0], [0.22, 0.7, 0.22], 0, 0x222226], [G_CYL, [0, 0.75, 0], [0.3, 0.12, 0.3], 0, 0x222226], [G_CYL, [0, 0.5, 0], [0.23, 0.12, 0.23], 0, 0xe0b000]], { range: 100 });
defProp('fence', [[G_BOX, [0, 1.0, 0], [0.08, 2.0, 0.08], 0, 0x8a8a90], [G_BOX, [0, 1.9, 0], [3, 0.06, 0.06], 0, 0x8a8a90], [G_BOX, [0, 0.2, 0], [3, 0.06, 0.06], 0, 0x8a8a90],
], { range: 110, cast: false });
defProp('fenceNet', [[G_BOX, [0, 1.05, 0], [3, 1.7, 0.01], 0, 0xb8b8c0]], { range: 110, map: chainTex, alpha: true, rough: 0.5, metal: 0.4 });
// Holzzaun für Weiden und Höfe: Pfosten mit zwei Querlatten (Rinde als Holzmaserung)
defProp('wfence', [[G_BOX, [-1.5, 0.6, 0], [0.12, 1.2, 0.12], 0, 0x9a8a78], [G_BOX, [0, 0.95, 0], [3.05, 0.1, 0.04], 0, 0xb0a08c], [G_BOX, [0, 0.5, 0], [3.05, 0.1, 0.04], 0, 0xb0a08c]], { range: 120, map: barkTex, rough: 0.95 });
// Frachtschiff
{
  const P = [[G_BOX, [0, 1.2, 0], [26, 3.2, 7], 0, 0x1d2a3a], [G_BOX, [0, 0.0, 0], [25, 1.2, 6.6], 0, 0x7a1d1d], [G_BOX, [13.5, 1.4, 0], [3, 2.8, 5.2], [0, 0, 0.3], 0x1d2a3a],
    [G_BOX, [0, 2.85, 0], [25.6, 0.12, 6.6], 0, 0x5a5f66], [G_BOX, [-10, 5.5, 0], [4, 5, 6], 0, 0xe8e8ea], [G_BOX, [-10, 8.3, 0], [4.6, 0.4, 6.6], 0, 0xd0d0d4],
    [G_BOX, [-8.1, 6.6, 0], [0.05, 0.8, 5], 0, 0x101820], [G_CYL, [-11.5, 9.6, 0], [0.6, 2.6, 0.6], 0, 0x222222], [G_BOX, [12, 6, 0], [0.3, 7, 0.3], 0, 0xd0d0d4]];
  const cc = [0xb03a2e, 0x1f5fa8, 0x2e8b57, 0xd98a1c, 0x8a2be2, 0x6d6d78];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) P.push([G_BOX, [-4.5 + i * 4.6, 4.2 + k * 2.6, -1.3 + j * 2.6], [4.4, 2.5, 2.4], 0, cc[(i * 3 + j * 2 + k) % 6]]);
  defProp('ship', P, { range: 9999, rough: 0.6 });
}
// Straßenmöbel
defProp('bench', [[G_BOX, [0, 0.45, 0], [1.8, 0.06, 0.45], 0, 0x8a6a46], [G_BOX, [0, 0.8, 0.2], [1.8, 0.4, 0.05], [0.2, 0, 0], 0x8a6a46],
  ...[-0.8, 0.8].map(x => [G_BOX, [x, 0.3, 0.05], [0.06, 0.6, 0.5], 0, 0x2a2a2e])], { range: 90 });
defProp('bin', [[G_CYL, [0, 0.5, 0], [0.3, 1.0, 0.3], 0, 0x2d4a33], [G_CYL, [0, 1.02, 0], [0.33, 0.06, 0.33], 0, 0x1f2a22]], { range: 90 });
defProp('hydrant', [[G_CYL, [0, 0.35, 0], [0.14, 0.7, 0.14], 0, 0xc0201a], [G_ICO, [0, 0.72, 0], [0.15, 0.12, 0.15], 0, 0xc0201a], [G_CYL, [0, 0.45, 0], [0.06, 0.4, 0.06], [0, 0, Math.PI / 2], 0xd0d0d0]], { range: 80 });
defProp('busstop', [[G_BOX, [0, 2.5, 0], [4, 0.12, 1.6], 0, 0x2a2a30], [G_BOX, [-1.95, 1.25, 0], [0.08, 2.5, 1.5], 0, 0x9ab4c8], [G_BOX, [0, 1.25, 0.75], [3.9, 2.4, 0.05], 0, 0x7a9ab0],
  [G_BOX, [0, 0.5, 0.5], [2.8, 0.06, 0.4], 0, 0x777777], [G_BOX, [2.1, 1.5, 0.7], [0.1, 3, 0.1], 0, 0x333333], [G_BOX, [2.1, 2.9, 0.7], [0.6, 0.6, 0.04], 0, 0x1d6fd1]], { range: 120 });
// Parkende Autos (eigene Formen, Farbe pro Instanz)
{
  const P = (bodyH, len) => [[G_BOX, [0, 0.62, 0], [1.8, bodyH, len], 0, W1], [G_BOX, [0, 0.62 + bodyH / 2 + 0.28, 0.2], [1.6, 0.56, len * 0.5], 0, 0x1a2230],
    [G_BOX, [0, 0.62 + bodyH / 2 + 0.58, 0.2], [1.5, 0.06, len * 0.46], 0, W1], [G_BOX, [0, 0.45, -len / 2], [1.7, 0.25, 0.1], 0, 0x222222], [G_BOX, [0, 0.45, len / 2], [1.7, 0.25, 0.1], 0, 0x222222],
    ...[-0.55, 0.55].map(x => [G_BOX, [x, 0.72, -len / 2 - 0.02], [0.35, 0.1, 0.05], 0, 0xffffe0]), ...[-0.6, 0.6].map(x => [G_BOX, [x, 0.75, len / 2 + 0.02], [0.3, 0.1, 0.05], 0, 0x9a1010]),
    ...[[-0.85, -1], [0.85, -1], [-0.85, 1], [0.85, 1]].map(([x, z]) => [G_CYL, [x, 0.33, z * len * 0.32], [0.33, 0.24, 0.33], [0, 0, Math.PI / 2], 0x141414])];
  defProp('sedan', P(0.55, 4.4), { range: 55, metal: 0.4, rough: 0.35 });
  defProp('hatch', P(0.65, 3.8), { range: 55, metal: 0.4, rough: 0.35 });
  // ab 55 m: Klötzchen-Auto mit ~90 statt ~3200 Dreiecken (auf dem iPhone der größte Gewinn)
  const PL = (bodyH, len) => P(bodyH, len).filter(q => q[0] !== G_CYL).concat([[G_BOX, [0, 0.33, -len * 0.32], [1.75, 0.62, 0.62], 0, 0x141414], [G_BOX, [0, 0.33, len * 0.32], [1.75, 0.62, 0.62], 0, 0x141414]]);
  defProp('sedanLo', PL(0.55, 4.4), { min: 55, range: 160, metal: 0.4, rough: 0.35, cast: false });
  defProp('hatchLo', PL(0.65, 3.8), { min: 55, range: 160, metal: 0.4, rough: 0.35, cast: false });
  defProp('van', [[G_BOX, [0, 1.25, 0], [1.95, 1.9, 5.2], 0, W1], [G_BOX, [0, 1.7, -2.4], [1.8, 0.7, 0.5], [0.3, 0, 0], 0x1a2230],
    ...[[-0.9, -1], [0.9, -1], [-0.9, 1], [0.9, 1]].map(([x, z]) => [G_CYL, [x, 0.36, z * 1.7], [0.36, 0.26, 0.36], [0, 0, Math.PI / 2], 0x141414])], { range: 160 });
}
// Dachtechnik
defProp('ac', [[G_BOX, [0, 0.5, 0], [1.6, 1.0, 1.2], 0, 0x9a9aa2], [G_CYL, [0, 1.02, 0], [0.45, 0.05, 0.45], 0, 0x333333]], { range: 180 });
defProp('tank', [[G_CYL, [0, 2.6, 0], [1.3, 2.0, 1.3], 0, 0x6a4a34], [G_CONE, [0, 3.9, 0], [1.4, 0.7, 1.4], 0, 0x4a3426],
  ...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => [G_BOX, [x, 0.8, z], [0.15, 1.6, 0.15], 0, 0x333333])], { range: 220 });

const propMeshes = [];
function buildProps() {
  for (const name in PROPS) {
    const p = PROPS[name]; if (!p.list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: p.flat, roughness: p.rough, metalness: p.metal, map: p.map, normalMap: p.nmap, alphaTest: p.alpha ? 0.45 : 0, side: p.alpha ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: p.alpha || p.map ? 0.25 : 1 });
    const m = new THREE.InstancedMesh(p.geo, mat, p.list.length);
    if (p.alpha) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: p.map, alphaTest: 0.45, side: THREE.DoubleSide });
    p.list.forEach((it, k) => { m.setMatrixAt(k, it.m); m.setColorAt(k, it.c); });
    m.frustumCulled = false; m.castShadow = p.cast; m.receiveShadow = false; m.count = 0; p.mesh = m; scene.add(m); propMeshes.push(m);
  }
}
// Nur Objekte in der Nähe zeichnen (spart auf dem iPhone viel Rechenzeit)
function propLOD1(name, px, pz) { const p = PROPS[name]; if (!p || !p.mesh) return; const R = p.range * (Q_LEVEL > 1 ? 0.6 : 1) * PROP_K; let k = 0;
  for (const it of p.list) if (Math.abs(it.x - px) < R && Math.abs(it.z - pz) < R && (!p.min || Math.max(Math.abs(it.x - px), Math.abs(it.z - pz)) >= p.min * (Q_LEVEL > 1 ? 0.6 : 1) * PROP_K)) { p.mesh.setMatrixAt(k, it.m); p.mesh.setColorAt(k, it.c); k++; }
  p.mesh.count = k; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
function propLOD(px, pz) {
  for (const name in PROPS) {
    const p = PROPS[name]; if (!p.mesh) continue; const R = p.range * (Q_LEVEL > 1 ? 0.6 : 1) * PROP_K; let k = 0;
    for (const it of p.list) if (Math.abs(it.x - px) < R && Math.abs(it.z - pz) < R && (!p.min || Math.max(Math.abs(it.x - px), Math.abs(it.z - pz)) >= p.min * (Q_LEVEL > 1 ? 0.6 : 1) * PROP_K)) { p.mesh.setMatrixAt(k, it.m); p.mesh.setColorAt(k, it.c); k++; }
    p.mesh.count = k; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
  }
}

