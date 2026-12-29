// ---- Fahrzeugmodell: eigenes, markenfreies Coupé aus glatten Querschnitten ----
function loft(secs0, S = 32, sub = 1, colorFn = null) {
  // secs: [z, halbe Breite, y unten, y oben, Rundung n, Verjüngung]; Front zeigt nach -z
  // Zwischen den Querschnitten wird weich (Catmull-Rom) interpoliert: keine Knicke in Längsrichtung
  const secs = [], F = 6, gv = (q, f) => q[f] === undefined ? 0 : q[f];
  for (let i = 0; i < secs0.length - 1; i++) for (let k = 0; k < sub; k++) {
    const t = k / sub, p0 = secs0[Math.max(0, i - 1)], p1 = secs0[i], p2 = secs0[i + 1], p3 = secs0[Math.min(secs0.length - 1, i + 2)], o = [];
    for (let f = 0; f < F; f++) { const a = gv(p0, f), b = gv(p1, f), c = gv(p2, f), d = gv(p3, f);
      o.push(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)); }
    secs.push(o);
  }
  secs.push(secs0[secs0.length - 1]);
  const pos = [], idx = [];
  const ring = ([z, w, y0, y1, n, t = 0]) => { const yc = (y0 + y1) / 2, h = (y1 - y0) / 2, e = 2 / n, out = [];
    for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      out.push([w * (1 - t * (s + 1) / 2) * Math.sign(c) * Math.pow(Math.abs(c), e), yc + h * Math.sign(s) * Math.pow(Math.abs(s), e), z]); }
    return out; };
  const rings = secs.map(ring);
  rings.forEach(r => r.forEach(p => pos.push(...p)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < S; j++) {
    const a = i * S + j, b = i * S + (j + 1) % S, c = (i + 1) * S + j, d = (i + 1) * S + (j + 1) % S;
    idx.push(a, b, c, b, d, c);
  }
  const cap = (r, z, front) => { const base = pos.length / 3; let yc = 0; r.forEach(p => yc += p[1] / S);
    pos.push(0, yc, z); r.forEach(p => pos.push(...p));
    for (let j = 0; j < S; j++) { const p = base + 1 + j, q = base + 1 + (j + 1) % S; front ? idx.push(base, q, p) : idx.push(base, p, q); } };
  cap(rings[0], secs[0][0], true); cap(rings[rings.length - 1], secs[secs.length - 1][0], false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (colorFn) { const col = []; for (let i = 0; i < pos.length; i += 3) col.push(...colorFn(pos[i], pos[i + 1], pos[i + 2])); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  return g;
}
// Abgerundeter Quader mit weichen Normalen (statt scharfkantiger Boxen)
const RB_CACHE = {};
function roundBox(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join(); if (RB_CACHE[key]) return RB_CACHE[key];
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
    const dir = v.sub(c); if (dir.lengthSq() < 1e-12) continue; dir.normalize(); P.setXYZ(i, c.x + dir.x * r, c.y + dir.y * r, c.z + dir.z * r); N.setXYZ(i, dir.x, dir.y, dir.z);
  }
  return (RB_CACHE[key] = g);
}
function mergeGeo(parts, round = false) {
  // parts: [Geometrie, x, y, z, rx, ry, rz, sx, sy, sz] -> eine Geometrie (spart Draw-Calls)
  const P = [], N = [], C = [], e = new THREE.Euler(), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let hasC = false;
  for (let [geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1] of parts) {
    if (round && geo === unit) { geo = roundBox(sx, sy, sz, Math.min(sx, sy, sz) * 0.45); sx = sy = sz = 1; }
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); g.applyMatrix4(m);
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ca = g.attributes.color ? g.attributes.color.array : null; if (ca) hasC = true;
    for (let i = 0; i < pa.length; i++) { P.push(pa[i]); N.push(na[i]); C.push(ca ? ca[i] : 1); }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (hasC) out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return out;
}
// Fahrzeugtypen: gleiche Bauweise, eigene Dachlinie und Proportionen
const CAR_KINDS = {
  coupe: { name: 'Coupé', S: [1, 1, 1] },
  sedan: { name: 'Limousine', S: [1, 1, 1] },
  muscle: { name: 'Muscle Car', S: [1.05, 1.03, 1.08] },
  super: { name: 'Supersportwagen', S: [1.07, 0.88, 1.04] },
  hatch: { name: 'Kompakt-Tuner', S: [0.95, 1.0, 0.84] },
  suv: { name: 'SUV', S: [1.07, 1.3, 1.06] },
  v12: { name: 'V12-Supersportler', S: [1, 1, 1] },
  proto_lm: { name: 'Langstrecken-Prototyp', S: [1, 1, 1] },
  proto_sc: { name: 'Supersportwagen', S: [1, 1, 1] },
  proto_wg: { name: 'Sport-Kombi', S: [1, 1, 1] },
  proto_sp: { name: 'Roadster', S: [1, 1, 1] },
  proto_st: { name: 'Kompakt', S: [1, 1, 1] },
  proto_tr: { name: 'Track-Racer', S: [1, 1, 1] },
  proto_bg: { name: 'Rallye-Buggy', S: [1, 1, 1] },
  proto_hy: { name: 'Hypercar', S: [1, 1, 1] },
  proto_ep: { name: 'Le-Mans-Prototyp', S: [1, 1, 1] },
  proto_rm: { name: 'Restomod', S: [1, 1, 1] },
  proto_sw: { name: 'Sport-Kombi', S: [1, 1, 1] },
  proto_su: { name: 'Performance-SUV', S: [1, 1, 1] },
  proto_rd: { name: 'Roadster', S: [1, 1, 1] },
  proto_hb: { name: 'Kompakt', S: [1, 1, 1] },
  proto_cp: { name: 'Sportcoupé', S: [1, 1, 1] },
  proto_rs: { name: 'Rallye-Limousine', S: [1, 1, 1] },
  proto_pk: { name: 'Pickup', S: [1, 1, 1] },
  proto_sd: { name: 'Limousine', S: [1, 1, 1] },
};
function buildCar(LO, kind = 'coupe') {
  const SED = kind === 'sedan' || kind === 'hatch' || kind === 'suv', RS = LO ? 16 : 48, SUB = LO ? 2 : 4;
  const sh = (a, dz, dy, k = 1) => a.map(q => [q[0] * k + dz, q[1], q[2] + dy, q[3] + dy, q[4], q[5]]);
  // Zweifarbige Folierung (nur Spielerauto): dunkle Flanke unten, die nach hinten ansteigt, dazu eine helle Trennlinie

  const B = unit, cyl = (r, l, s = 20) => new THREE.CylinderGeometry(r, r, l, LO ? 10 : s).rotateZ(Math.PI / 2);
  const arch = new THREE.TorusGeometry(0.44, 0.03, LO ? 3 : 5, LO ? 8 : 20, Math.PI).rotateY(Math.PI / 2);
  const WX = 0.88, WZ = [-1.36, 1.38], WY = 0.35;
  // Karosserie: flache Front, lange Motorhaube, breite Schultern, kurzes Heck
  const body = loft([
    [-2.25, 0.72, 0.36, 0.58, 4, 0.1], [-2.19, 0.87, 0.30, 0.67, 5, 0.1], [-1.95, 0.93, 0.28, 0.73, 6, 0.1],
    [-1.6, 0.97, 0.28, 0.76, 6, 0.12], [-1.36, 0.98, 0.28, 0.78, 6, 0.13], [-1.05, 0.96, 0.28, 0.80, 6, 0.1],
    [-0.6, 0.93, 0.28, 0.85, 6, 0.06], [0.0, 0.93, 0.28, 0.89, 6, 0.06], [0.55, 0.95, 0.28, 0.91, 6, 0.08],
    [1.0, 0.99, 0.28, 0.92, 6, 0.12], [1.38, 1.01, 0.28, 0.93, 6, 0.14], [1.75, 0.99, 0.29, 0.93, 6, 0.13],
    [2.05, 0.95, 0.31, 0.92, 6, 0.12], [2.2, 0.89, 0.35, 0.90, 5, 0.1], [2.26, 0.82, 0.40, 0.87, 4, 0.1]].map(q => SED ? [q[0], Math.min(q[1], 0.95), q[2], q[3] + 0.04, q[4], 0.08] : kind === 'muscle' && q[0] < -0.4 ? [q[0], q[1], q[2], q[3] + 0.04, q[4], q[5]] : kind === 'super' ? [q[0], q[1] + 0.02, q[2], q[3] - (q[0] > 0.3 ? 0.0 : 0.05), q[4], q[5]] : q), RS, SUB);
  const GC = [
    [-0.55, 0.76, 0.84, 0.90, 4, 0.05], [-0.25, 0.75, 0.80, 1.14, 4, 0.22], [0.15, 0.74, 0.80, 1.27, 4, 0.26],
    [0.6, 0.74, 0.82, 1.30, 4, 0.26], [1.05, 0.75, 0.84, 1.24, 4, 0.24], [1.5, 0.78, 0.86, 1.04, 4, 0.12], [1.75, 0.80, 0.88, 0.94, 4, 0.05]];
  const RC = [[-0.02, 0.5, 1.15, 1.228, 4], [0.15, 0.55, 1.19, 1.283, 5], [0.6, 0.56, 1.21, 1.308, 5], [1.05, 0.56, 1.16, 1.25, 5], [1.22, 0.55, 1.1, 1.18, 4]];
  const GH = [[-0.75, 0.78, 0.86, 0.92, 4, 0.05], [-0.4, 0.77, 0.82, 1.2, 4, 0.2], [0.0, 0.76, 0.84, 1.36, 4, 0.22], [1.2, 0.76, 0.86, 1.38, 4, 0.22],
    [1.65, 0.78, 0.88, 1.28, 4, 0.18], [1.85, 0.8, 0.9, 1.0, 4, 0.08], [1.93, 0.8, 0.92, 0.94, 4, 0.05]];
  const RH = [[-0.15, 0.52, 1.25, 1.33, 4], [0.1, 0.58, 1.29, 1.378, 5], [1.2, 0.58, 1.3, 1.388, 5], [1.6, 0.57, 1.2, 1.29, 5], [1.72, 0.56, 1.12, 1.2, 4]];
  const XG = { muscle: [sh(GC, 0.3, 0.03), sh(RC, 0.3, 0.03)], super: [sh(GC, -0.45, -0.05, 1.12), sh(RC, -0.45, -0.05, 1.12)], hatch: [GH, RH], suv: [GH, RH] }[kind];
  const glass = loft(XG ? XG[0] : SED ? [
    [-0.85, 0.78, 0.88, 0.94, 4, 0.05], [-0.45, 0.77, 0.84, 1.22, 4, 0.2], [0.0, 0.76, 0.84, 1.38, 4, 0.24],
    [0.9, 0.76, 0.86, 1.40, 4, 0.24], [1.35, 0.77, 0.88, 1.30, 4, 0.2], [1.75, 0.8, 0.9, 1.04, 4, 0.08], [1.9, 0.8, 0.92, 0.98, 4, 0.05]] : [
    [-0.55, 0.76, 0.84, 0.90, 4, 0.05], [-0.25, 0.75, 0.80, 1.14, 4, 0.22], [0.15, 0.74, 0.80, 1.27, 4, 0.26],
    [0.6, 0.74, 0.82, 1.30, 4, 0.26], [1.05, 0.75, 0.84, 1.24, 4, 0.24], [1.5, 0.78, 0.86, 1.04, 4, 0.12], [1.75, 0.80, 0.88, 0.94, 4, 0.05]], RS, SUB);
  const roof = loft(XG ? XG[1] : SED ? [
    [-0.22, 0.52, 1.26, 1.34, 4], [0.05, 0.58, 1.31, 1.398, 5], [0.9, 0.58, 1.325, 1.413, 5], [1.25, 0.58, 1.25, 1.338, 5], [1.42, 0.57, 1.17, 1.25, 4]] : [
    [-0.02, 0.5, 1.15, 1.228, 4], [0.15, 0.55, 1.19, 1.283, 5], [0.6, 0.56, 1.21, 1.308, 5],
    [1.05, 0.56, 1.16, 1.25, 5], [1.22, 0.55, 1.1, 1.18, 4]], RS, SUB);
  const paint = [[body], [roof]];
  for (const s of [-1, 1]) {
        paint.push([B, s * 0.98, 0.97, -0.28, 0, 0, s * -0.15, 0.16, 0.09, 0.14]); // Spiegelgehäuse
  }
  const dark = [
    [B, 0, 0.42, -2.235, 0, 0, 0, 1.0, 0.12, 0.04], [B, 0, 0.55, -2.225, -0.3, 0, 0, 0.55, 0.06, 0.04], // Lufteinlass, Grill
    [B, 0, 0.3, -2.1, 0, 0, 0, 1.78, 0.03, 0.32], // Frontsplitter
    [B, 0, 0.36, 2.18, 0, 0, 0, 1.3, 0.13, 0.2], // Diffusor
    [B, 0, 0.98, -0.62, 0, 0, 0, 1.4, 0.03, 0.06], // Scheibenwischer-Leiste
  ];
  for (const x of [-0.3, -0.1, 0.1, 0.3]) dark.push([B, x, 0.33, 2.25, 0, 0, 0, 0.02, 0.1, 0.12]); // Diffusor-Finnen
  for (const s of [-1, 1]) {
    dark.push([B, s * 0.86, 0.33, 0.01, 0, 0, 0, 0.12, 0.09, 1.7]); // Seitenschweller
    for (const z of [-0.5, 0.92]) dark.push([B, s * 0.952, 0.62, z, 0, 0, 0, 0.012, 0.42, 0.012]); // Türfugen
    dark.push([B, s * 0.73, 0.905, 0.6, 0, 0, 0, 0.03, 0.025, 2.2]); // Fensterleiste
    dark.push([B, s * 0.86, 0.93, -0.32, 0, 0, 0, 0.12, 0.04, 0.05]); // Spiegelfuß
    dark.push([B, s * 1.03, 0.97, -0.22, 0, 0, s * -0.15, 0.015, 0.08, 0.02]); // Spiegelglas
    dark.push([B, s * 0.85, 0.66, -1.75, 0, s * 0.2, 0, 0.02, 0.07, 0.3]); // Kotflügel-Kieme
    for (const z of WZ) { // Radhaus (dunkle Öffnung hinter dem Rad)
    }
  }
  const chrome = [];
  for (const s of [-1, 1]) { chrome.push([cyl(0.055, 0.16, 12), s * 0.42, 0.35, 2.24, 0, Math.PI / 2, 0]); chrome.push([cyl(0.055, 0.16, 12), s * 0.56, 0.35, 2.24, 0, Math.PI / 2, 0]);
    chrome.push([B, s * 0.945, 0.79, 0.55, 0, 0, 0, 0.02, 0.03, 0.16]); } // Endrohre, Türgriffe
  const head = [], headHouse = [], tail = [], chromeLamp = [], tailGlass = [], plate = [];
  for (const s of [-1, 1]) {
    headHouse.push([B, s * 0.56, 0.575, -2.2, 0.35, s * 0.22, 0, 0.42, 0.13, 0.08]); // Scheinwerfergehäuse
    for (const xo of [0.46, 0.64]) chromeLamp.push([cyl(0.045, 0.04, 14), s * xo, 0.585, -2.245 + (xo - 0.46) * 0.12, 0, Math.PI / 2, 0]); // Projektoren
    head.push([B, s * 0.56, 0.525, -2.235, 0.35, s * 0.22, 0, 0.36, 0.018, 0.02]); // LED-Leiste
    dark.push([B, s * 0.66, 0.4, -2.215, 0, s * 0.15, 0, 0.26, 0.1, 0.04]); // seitliche Lufteinlässe
    for (const xo of [0.5, 0.71]) { const z = 2.262 - (xo - 0.5) * 0.12;
      headHouse.push([cyl(0.11, 0.05, 20), s * xo, 0.7, z, 0, Math.PI / 2, 0]); // Leuchtengehäuse
      tail.push([cyl(0.075, 0.05, 20), s * xo, 0.7, z + 0.012, 0, Math.PI / 2, 0]); // Leuchtring
      tailGlass.push([cyl(0.045, 0.05, 16), s * xo, 0.7, z + 0.02, 0, Math.PI / 2, 0]); }
    tail.push([B, s * 0.78, 0.4, 2.2, 0, s * -0.3, 0, 0.1, 0.03, 0.03]); // Reflektoren
  }
  tailGlass.push([B, 0, 0.74, 2.262, 0, 0, 0, 0.7, 0.05, 0.02]); // rotes Glasband zwischen den Leuchten
  plate.push([B, 0, 0.53, 2.26, 0, 0, 0, 0.56, 0.15, 0.02]); dark.push([B, 0, 0.53, 2.252, 0, 0, 0, 0.62, 0.2, 0.02]); // Kennzeichenfeld (ohne Schrift)
  const tire = [], rim = [], disc = [], caliper = [], hub = [];
  const spoke = new THREE.BoxGeometry(0.02, 0.2, 0.05).translate(0, 0.12, 0);
  for (const s of [-1, 1]) for (const z of WZ) {
    const x = s * WX;
    tire.push([cyl(0.35, 0.26, 26), x, WY, z]);
    if (!LO) tire.push([new THREE.TorusGeometry(0.3, 0.05, 6, 26).rotateY(Math.PI / 2), x + s * 0.11, WY, z]); // Reifenflanke
    if (!LO) rim.push([new THREE.TorusGeometry(0.245, 0.022, 6, 26).rotateY(Math.PI / 2), x + s * 0.125, WY, z]); // Felgenhorn
    if (!LO) for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; rim.push([spoke, x + s * 0.125, WY, z, a, 0, 0]); rim.push([spoke, x + s * 0.125, WY, z, a + 0.22, 0, 0]); }
    hub.push([cyl(0.25, 0.02, 24), x + s * 0.09, WY, z]); // dunkler Felgengrund
    rim.push([cyl(0.055, 0.04, 12), x + s * 0.13, WY, z]); // Nabe
    disc.push([cyl(0.2, 0.03, 22), x + s * 0.06, WY, z]);
    caliper.push([B, x + s * 0.08, WY + 0.12, z + (z < 0 ? 0.1 : -0.1), 0.5, 0, 0, 0.05, 0.12, 0.16]);
  }
  const wing = [[B, 0, 1.1, 2.07, -0.08, 0, 0, 1.56, 0.03, 0.26], [B, 0, 1.125, 1.95, -0.5, 0, 0, 1.56, 0.012, 0.05]];
  for (const s of [-1, 1]) { wing.push([B, s * 0.55, 0.99, 2.06, 0.2, 0, 0, 0.04, 0.2, 0.1]); wing.push([B, s * 0.79, 1.08, 2.07, 0, 0, 0, 0.02, 0.14, 0.34]); }
  const lip = [[B, 0, 0.93, 2.12, -0.35, 0, 0, 1.45, 0.04, 0.2]];
  const rd = !LO, S = CAR_KINDS[kind].S;
  const out = { paint: mergeGeo(paint, rd), glass: glass, dark: mergeGeo(dark, rd), chrome: mergeGeo(chrome.concat(chromeLamp), rd), tailGlass: mergeGeo(tailGlass, rd), plate: mergeGeo(plate, rd), head: mergeGeo(head, rd), headHouse: mergeGeo(headHouse, rd), tail: mergeGeo(tail, rd),
    tire: mergeGeo(tire), rim: mergeGeo(rim, rd), hub: mergeGeo(hub), disc: mergeGeo(disc), caliper: mergeGeo(caliper, rd), wing: mergeGeo(wing, rd), lip: mergeGeo(lip, rd) };
  if (S[0] !== 1 || S[1] !== 1 || S[2] !== 1) for (const k in out) out[k].scale(...S);
  out.kind = kind; out.S = S; return out;
}
const CAR_CACHE = {};
const carGeo = (kind, LO = false) => CAR_CACHE[kind + LO] || (CAR_CACHE[kind + LO] = buildCar(LO, kind));
const CAR_LO = carGeo('coupe', true), CAR_SED_LO = carGeo('sedan', true), CAR_HATCH_LO = carGeo('hatch', true);
// Parkende Autos im gleichen Stil (vereinfachtes Modell, Lackfarbe pro Instanz)
{
  const partsOf = (C, sc) => [[C.paint, [0, 0, 0], sc, 0, W1], [C.glass, [0, 0, 0], sc, 0, 0x0e141c], [C.dark, [0, 0, 0], sc, 0, 0x121216], [C.chrome, [0, 0, 0], sc, 0, 0x8a8c92],
    [C.headHouse, [0, 0, 0], sc, 0, 0x2a2e36], [C.head, [0, 0, 0], sc, 0, 0xfff0d6], [C.tail, [0, 0, 0], sc, 0, 0x8a0c10],
    [C.tire, [0, 0, 0], sc, 0, 0x151517], [C.rim, [0, 0, 0], sc, 0, 0x8c8e94], [C.hub, [0, 0, 0], sc, 0, 0x404248]];
  PROPS.sedan.geo = tmpl(partsOf(Math.random() < 0.5 ? CAR_SED_LO : CAR_LO, [0.97, 1.0, 1.0])); PROPS.hatch.geo = tmpl(partsOf(CAR_HATCH_LO, [1, 1, 1]));
  const vb = loft([[-2.62, 0.86, 0.38, 1.0, 4], [-2.5, 0.95, 0.32, 1.3, 5], [-2.1, 0.98, 0.3, 1.75, 6, 0.04], [-1.4, 0.99, 0.3, 2.2, 8, 0.04], [2.5, 0.99, 0.3, 2.25, 8, 0.04], [2.6, 0.97, 0.32, 2.22, 6]], 14);
  const vg = loft([[-2.25, 0.9, 1.15, 1.62, 4, 0.05], [-1.55, 0.92, 1.2, 2.08, 5, 0.05]], 14);
  const vw = [], vd = [];
  for (const s of [-1, 1]) for (const z of [-1.7, 1.7]) { vw.push([new THREE.CylinderGeometry(0.37, 0.37, 0.28, 10).rotateZ(Math.PI / 2), [s * 0.88, 0.37, z], [1, 1, 1], 0, 0x151517]); vw.push([new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10).rotateZ(Math.PI / 2), [s * 0.89, 0.37, z], [1, 1, 1], 0, 0x777a80]); }
  for (const s of [-1, 1]) { vd.push([G_BOX, [s * 0.99, 1.4, -1.1], [0.02, 0.6, 0.7], 0, 0x0e141c]); vd.push([G_BOX, [s * 0.55, 0.7, -2.62], [0.35, 0.14, 0.04], 0, 0xfff0d6]); vd.push([G_BOX, [s * 0.85, 0.9, 2.61], [0.14, 0.4, 0.04], 0, 0x8a0c10]); vd.push([G_BOX, [s * 0.995, 1.25, 0.6], [0.02, 1.7, 0.02], 0, 0x222226]); }
  PROPS.van.geo = tmpl([[vb, [0, 0, 0], [1, 1, 1], 0, W1], [vg, [0, 0, 0], [1, 1, 1], 0, 0x0e141c], [G_BOX, [0, 0.42, -2.6], [1.8, 0.2, 0.12], 0, 0x1a1a1c], [G_BOX, [0, 0.42, 2.6], [1.8, 0.2, 0.12], 0, 0x1a1a1c], [G_BOX, [0, 0.62, -2.63], [1.0, 0.16, 0.04], 0, 0x111114], ...vw, ...vd]);
}
buildProps();
const marksMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x3a3a3a }); const marksMesh = addStatic(marks.mesh(marksMat));
const signMat = new THREE.MeshBasicMaterial({ map: signTex, color: new THREE.Color(2.2, 2.2, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); addStatic(signs.mesh(signMat));
const glowMat = new THREE.MeshBasicMaterial({ toneMapped: false });
{
  const m = new THREE.InstancedMesh(unit, glowMat, glows.length);
  glows.forEach((b, k) => { M4.compose(V.set(b[3], b[4], b[5]), Q.set(0, 0, 0, 1), new THREE.Vector3(b[0], b[1], b[2])); m.setMatrixAt(k, M4); m.setColorAt(k, C.setRGB(b[6], b[7], b[8])); });
  addStatic(m);
}
// Lichtkegel der Laternen (unecht volumetrisch)
const coneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.32, 0.16), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, alphaMap: canvasTex(4, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); }, false) });
{
  const cg = new THREE.CylinderGeometry(0.3, 4.2, 6.8, 16, 1, true);
  const m = new THREE.InstancedMesh(cg, coneMat, cones.length);
  cones.forEach(([x, z], k) => { M4.makeTranslation(x, 3.45, z); m.setMatrixAt(k, M4); }); world.add(m); coneMeshRef = m;
}
// Lichtpfützen auf nassem Asphalt
const poolMat = new THREE.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
{
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(pg, poolMat, pools.length);
  pools.forEach((p, k) => { M4.compose(V.set(p[2], 0.035, p[3]), Q.set(0, 0, 0, 1), new THREE.Vector3(p[0], 1, p[1])); m.setMatrixAt(k, M4); m.setColorAt(k, C.setRGB(p[4] * 0.35, p[5] * 0.35, p[6] * 0.35)); });
  m.renderOrder = 2; world.add(m);
}
// Asphalt: halbtransparent, darunter liegt die gespiegelte Stadt -> nasse Spiegelungen
const groundMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.42, 0.41, 0.46), map: asphaltTex, normalMap: normalFrom(asphaltTex, 3, 512), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.6, metalness: 0.08, side: THREE.DoubleSide }); // trockene Straße: deckend, nichts scheint mehr von unten durch
photoMat(groundMat, PHOTO.asphalt, 5, asphaltTex, 0.13, 1.3, 0.9);
// Filmgrafik: nasse Straße mit Pfützen. Pfützen sind glatt und lassen die gespiegelte Stadt darunter durchscheinen (Fresnel: flach gesehen spiegelt es stärker)
const wetU = { uWet: { value: 0 } };
{ const prevC = groundMat.onBeforeCompile, key = groundMat.customProgramCacheKey;
  groundMat.customProgramCacheKey = () => key.call(groundMat) + 'wet';
  groundMat.onBeforeCompile = sh => { prevC(sh); sh.uniforms.uWet = wetU.uWet;
    sh.fragmentShader = 'uniform float uWet;\nfloat wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n float pud = smoothstep(0.42, 0.62, wn(vUv * 0.9) * 0.6 + wn(vUv * 2.3) * 0.3 + wn(vUv * 6.0) * 0.1); diffuseColor.rgb *= 1.0 - 0.55 * uWet * (0.45 + 0.55 * pud); { vec3 nV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float ndv = abs(dot(nV, normalize(vViewPosition))); float fr = pow(1.0 - ndv, 3.0); diffuseColor.a *= mix(1.0, mix(clamp(0.76 - 0.4 * pud - 0.4 * fr, 0.4, 1.0), 1.0, smoothstep(12.0, 48.0, length(vViewPosition))), uWet); }')
      .replace('roughnessFactor = max(roughnessFactor, 0.6);', 'roughnessFactor = mix(max(roughnessFactor, 0.6), mix(0.42, 0.07, pud), uWet);')
}; }
const groundM = new Merger(), GC = new THREE.Color(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
function flatQuad(M, [x0, z0, x1, z1], y, uvs, step) {
  const P = (x, z) => new THREE.Vector3(x, y, z), u = (x, z) => [x / uvs, z / uvs];
  const nx = step ? Math.max(1, Math.ceil((x1 - x0) / step)) : 1, nz = step ? Math.max(1, Math.ceil((z1 - z0) / step)) : 1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a0 = x0 + (x1 - x0) * i / nx, a1 = x0 + (x1 - x0) * (i + 1) / nx, b0 = z0 + (z1 - z0) * j / nz, b1 = z0 + (z1 - z0) * (j + 1) / nz;
    M.quad([P(a0, b0), P(a0, b1), P(a1, b1), P(a1, b0)], UP, [u(a0, b0), u(a0, b1), u(a1, b1), u(a1, b0)], GC); }
}
// Fahrbahn fein unterteilt: Hügel und Querneigung werden pro Eckpunkt berechnet; bei groben Flächen lag der Asphalt sonst bis zu einem halben Meter neben der echten Höhe (Reifen steckten im Boden)
for (const q of landQuads) flatQuad(groundM, q, 0, 18, 4.7);
for (const [x0, z0, x1, z1] of BRIDGE_LIST) flatQuad(groundM, [x0, z0, x1, z1], 0, 18, 4.7); // Fahrbahn der Brücken: gleicher Asphalt mit Textur wie die Straße
// Wiese außerhalb der Spielwelt (bis zum Horizont)
{ const m = ROAD / 2, F = 900, apron = new Merger();
  for (const q of [[WX0 - F, WZ0 - F, SX + 8, WZ0 - m], [WX0 - F, WZ1 + m, SX + 8, WZ1 + F], [WX0 - F, WZ0 - m, WX0 - m, WZ1 + m]]) for (let x = q[0]; x < q[2]; x += 60) for (let z = q[1]; z < q[3]; z += 60) flatQuad(apron, [x, z, Math.min(q[2], x + 60), Math.min(q[3], z + 60)], -0.01, 6); // kleine Kacheln, damit sie sich mit den Hügeln biegen
  scene.add(apron.mesh(new THREE.MeshStandardMaterial({ color: 0x7a8a68, map: grassTex, roughness: 1 }))); }
const ground = groundM.mesh(groundMat); eachMesh(ground, m => { m.renderOrder = 1; m.receiveShadow = true; }); scene.add(ground);
// Wasser: tiefer als die Straße, halbtransparent über der gespiegelten Stadt, mit bewegten Wellen
const waterNormal = canvasTex(256, 256, (g, w, h) => {
  const img = g.createImageData(w, h), H = (x, y) => Math.sin(x * 0.07 + Math.sin(y * 0.05) * 2) * 0.6 + Math.sin(y * 0.11 + x * 0.03) * 0.4 + Math.sin((x + y) * 0.21) * 0.25;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1), k = (y * w + x) * 4;
    img.data[k] = 128 + dx * 60; img.data[k + 1] = 128 + dy * 60; img.data[k + 2] = 255; img.data[k + 3] = 255; }
  g.putImageData(img, 0, 0);
}, false);
waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
const waterMat = new THREE.MeshStandardMaterial({ color: lin(0x0a2238), roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.7, normalMap: waterNormal, normalScale: new THREE.Vector2(0.5, 0.5), side: THREE.DoubleSide, depthWrite: false });
const waterM = new Merger(); for (const q of waterQuads) flatQuad(waterM, q, -1.6, 24);
const water = waterM.mesh(waterMat); eachMesh(water, m => m.renderOrder = 1); scene.add(water);
world.position.set(0, 0, 0);
// gespiegelte Kopie der Stadt unter dem Boden
scene.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
for (const m of staticMeshes) {
  if (m.isInstancedMesh) { const c = new THREE.InstancedMesh(m.geometry, m.material, m.count); c.instanceMatrix.copy(m.instanceMatrix); if (m.instanceColor) c.instanceColor = m.instanceColor; c.frustumCulled = false; mirror.add(c); }
  else if (m.isMesh) mirror.add(new THREE.Mesh(m.geometry, m.material));
}

