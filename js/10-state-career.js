// ---------------------------------------------------------------- Spielzustand
const player = makeCar(0xff5a0a, false);
const police = [];
const G = { money: 0, heat: 0, prog: 0, bounty: 0, cool: 0, bust: 0, driftS: 0, spawnT: 0, shake: 0, t: 0 };
const escapeTime = () => 6 + G.heat * 1.5;
const copSpeed = () => 44 + G.heat * 2.8;
function resetPlayer() { [player.x, player.z] = inter(6, 6); player.x += 0.01; player.h = 0; player.speed = player.lx = player.lz = 0; player.nitro = 1; }
function copSpot(a, b) { // freien Platz suchen: nie in einem anderen Auto oder Hindernis auftauchen
  for (let k = 0; k < 12; k++) { const [x, z] = spawnAway(player.x, player.z, a, b), h = Math.atan2(-(player.x - x), -(player.z - z)); if (spotFree(x, z, h, 2.6, 1.1)) return [x, z, h]; }
  return null;
}
function spawnCop(chase) {
  const sp = copSpot(60, 120); if (!sp) return; // gerade kein Platz: später nochmal versuchen
  const c = makeCar(0xeef0f6, true); if (typeof shadowCar === 'function') c.g.traverse(o => { if (o.isMesh && !o.userData.noMirror) o.castShadow = true; });
  [c.x, c.z, c.h] = sp; c.max = copSpeed(); setState(c, chase ? 'chase' : 'patrol'); police.push(c);
}
function setState(c, s) { c.state = s; c.rep = 0; if (s === 'patrol') [c.tx, c.tz] = nearestInter(c.x, c.z); }
function removeCop(c) { scene.remove(c.g); police.splice(police.indexOf(c), 1); }
function flash(t) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; clearTimeout(flash.t); flash.t = setTimeout(() => m.style.opacity = 0, 2200); }
function startPursuit() { G.heat = 1; G.prog = 0; G.cool = 0; flash('VERFOLGUNG!'); applyHeat(); }
function applyHeat() { for (const c of police) { c.max = copSpeed(); if (Math.hypot(c.x - player.x, c.z - player.z) < 160) setState(c, 'chase'); } }
function endPursuit() {
  G.heat = G.prog = G.bounty = G.cool = G.bust = 0;
  for (const c of police) { c.max = copSpeed(); setState(c, 'patrol'); }
  police.sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));
  while (police.length > 3) removeCop(police[0]);
}
function onCrash(other, impact) {
  G.shake = Math.min(0.4, Math.max(0.05, impact * 0.03));
  if (!sfx.impact) sfx.thud(impact); else if (impact < 3.5) sfx.scrape(Math.abs(player.speed) + impact * 3); else sfx.impact(impact * 1.3, other ? 'car' : 'wall'); if (impact > 4) sparks(player.x + fwd(player)[0] * 2, player.z + fwd(player)[1] * 2, Math.min(24, impact * 2 | 0));
  if (other && other.police && impact > 3) { if (!G.heat) startPursuit(); else { G.prog += 0.15; G.bounty += 50; } }
}

// ---------------------------------------------------------------- Verkehr (Gegenverkehr auf Landstraßen, Autobahn und in der Stadt)
// Autos fahren rechts auf ihrer Spur von Kreuzung zu Kreuzung, bremsen für alles vor ihnen und werden bei einem Unfall zum Wrack
const TR_TYPES = ['sedan', 'hatch', 'van'];
const TR_COLS = [0xb8bcc4, 0x1d1d22, 0xf2f2f2, 0x7a1d1d, 0x1d3f7a, 0x5c6b4a, 0xc9a227, 0x6a6a72, 0x8a2a2a, 0x2a5a7a];
const traffic = [];
let TRAFFIC_N = isMobile ? 16 : 24;
const trMeshes = {}, trLights = { m: null, pool: null };
function trClass(i, j, a, b) { // Straßenart des Abschnitts zwischen den Kreuzungen (i,j) und (a,b)
  if (b === j) { const x = Math.min(i, a); return hwH(j) ? 'hw' : inCity(x, j - 1) || inCity(x, j) ? 'city' : 'land'; }
  const y = Math.min(j, b); return hwV(i) ? 'hw' : inCity(i - 1, y) || inCity(i, y) ? 'city' : 'land';
}
const TR_SPEED = { city: 12, land: 20, hw: 29 };
function trLane(c, cls) { return cls === 'hw' ? c.hwLane : cls === 'land' ? ROAD / 4 : (c.cityLane || (c.cityLane = Math.random() < 0.6 ? 1.9 : 4.9)); } // Stadt: zwei Spuren je Richtung, außen Parkstreifen
// Ein Stück Weg: gerader Abschnitt oder Bogen über die Kreuzung (quadratische Bézierkurve)
function trSetSeg(c, A, B) {
  c.A = A; c.B = B; c.cls = trClass(A[0], A[1], B[0], B[1]);
  const dx = Math.sign(B[0] - A[0]), dz = Math.sign(B[1] - A[1]), L = trLane(c, c.cls);
  c.d = [dx, dz];
  c.p0 = [A[0] * CELL + dx * ROAD / 2 - dz * L, A[1] * CELL + dz * ROAD / 2 + dx * L];
  c.p2 = [B[0] * CELL - dx * ROAD / 2 - dz * L, B[1] * CELL - dz * ROAD / 2 + dx * L];
  c.p1 = [(c.p0[0] + c.p2[0]) / 2, (c.p0[1] + c.p2[1]) / 2]; c.len = Math.hypot(c.p2[0] - c.p0[0], c.p2[1] - c.p0[1]); c.turn = false; c.u = 0;
}
function trNext(c) { // am Ende des Abschnitts: nächste Richtung wählen und Bogen über die Kreuzung legen
  const [i, j] = c.B, back = c.A;
  let opts = edgesOf(i, j).filter(([a, b]) => a !== back[0] || b !== back[1]); if (!opts.length) opts = [back.slice(0, 2)];
  const st = opts.find(([a, b]) => a - i === c.d[0] && b - j === c.d[1]);
  let nx;
  if (c.cls === 'hw') { const hw = opts.filter(([a, b]) => trClass(i, j, a, b) === 'hw'); nx = hw.length && Math.random() < 0.85 ? hw[Math.floor(Math.random() * hw.length)] : opts[Math.floor(Math.random() * opts.length)]; }
  else nx = st && Math.random() < 0.6 ? st : opts[Math.floor(Math.random() * opts.length)];
  if (c.cls !== 'hw' && trClass(i, j, nx[0], nx[1]) === 'hw') c.hwLane = Math.random() < 0.7 ? ROAD / 2 - 2.2 : ROAD / 4 - 2.2;
  const P1 = c.p2, oldD = c.d; trSetSeg(c, [i, j], [nx[0], nx[1]]); const P2 = c.p0, nD = c.d;
  // Kontrollpunkt: Schnitt der beiden Fahrlinien (bei geradeaus die Mitte, beim Wenden ein Stück über die Kreuzung hinaus)
  let C;
  if (oldD[0] === nD[0] && oldD[1] === nD[1]) C = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2];
  else if (oldD[0] === -nD[0] && oldD[1] === -nD[1]) C = [i * CELL + oldD[0] * 3, j * CELL + oldD[1] * 3];
  else C = oldD[0] ? [P2[0], P1[1]] : [P1[0], P2[1]];
  c.seg = { p0: c.p0, p2: c.p2, len: c.len }; // gerader Abschnitt danach
  c.p0 = P1; c.p1 = C; c.p2 = P2; c.turn = !(oldD[0] === nD[0] && oldD[1] === nD[1]);
  let L = 0, px = P1[0], pz = P1[1]; for (let k = 1; k <= 8; k++) { const t = k / 8, x = (1 - t) * (1 - t) * P1[0] + 2 * (1 - t) * t * C[0] + t * t * P2[0], z = (1 - t) * (1 - t) * P1[1] + 2 * (1 - t) * t * C[1] + t * t * P2[1]; L += Math.hypot(x - px, z - pz); px = x; pz = z; }
  c.len = Math.max(L, 0.5); c.u = 0; c.inTurn = true;
}
function trPlace(c) {
  const t = c.u, P0 = c.p0, P1 = c.p1, P2 = c.p2, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
  c.x = a * P0[0] + b * P1[0] + d * P2[0]; c.z = a * P0[1] + b * P1[1] + d * P2[1];
  const tx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), tz = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
  if (Math.abs(tx) + Math.abs(tz) > 1e-6) c.h = Math.atan2(-tx, -tz);
}
function trSpawn(c, minD, maxD) {
  const ci = Math.round(player.x / CELL), cj = Math.round(player.z / CELL), r = Math.ceil(maxD / CELL);
  for (let tries = 0; tries < 60; tries++) {
    const i = ci + Math.floor(Math.random() * (2 * r + 1)) - r, j = cj + Math.floor(Math.random() * (2 * r + 1)) - r;
    if (!validNode(i, j)) continue; const e = edgesOf(i, j); const [a, b] = e[Math.floor(Math.random() * e.length)];
    const cls = trClass(i, j, a, b); if (cls === 'city' && Math.random() < 0.6) continue; // in der Stadt weniger Verkehr
    const mx = (i + a) / 2 * CELL, mz = (j + b) / 2 * CELL, d = Math.hypot(mx - player.x, mz - player.z);
    // hinter der Kamera darf ein Auto auch näher auftauchen (sieht ja niemand)
    const cx = mx - camera.position.x, cz = mz - camera.position.z, cd = Math.hypot(cx, cz) || 1, cf = camera.getWorldDirection(TR_V), seen = (cx * cf.x + cz * cf.z) / cd > 0.25;
    if (d < (seen ? minD : Math.min(minD, 55)) || d > maxD) continue;
    if (traffic.some(o => o !== c && Math.hypot(o.x - mx, o.z - mz) < 16)) continue;
    c.hwLane = Math.random() < 0.7 ? ROAD / 2 - 2.2 : ROAD / 4 - 2.2; trSetSeg(c, [i, j], [a, b]); c.inTurn = false; c.u = 0.2 + Math.random() * 0.6; trPlace(c);
    if (!spotFree(c.x, c.z, c.h, 2.7, 1.1, c)) continue; // nicht in einem anderen Auto auftauchen
    c.speed = TR_SPEED[c.cls] * c.k * 0.8; c.wreck = false; c.wait = 0; c.ghost = 0; c.ix = c.x; c.iz = c.z; c.ih = c.h; c.on = true; c.lx = c.lz = 0;
    return true;
  }
  c.on = false; return false;
}
function makeTraffic(k) {
  const type = TR_TYPES[k % 3 === 2 && k % 6 !== 5 ? 2 : k % 2], c = { type, col: lin(TR_COLS[k % TR_COLS.length]), k: 0.82 + Math.random() * 0.3,
    x: 0, z: 0, h: 0, speed: 0, lx: 0, lz: 0, thr: 0, steer: 0, hb: true, nos: false, nitro: 0, max: 30, lean: 0, pitch: 0, on: false };
  traffic.push(c); return c;
}
function initTraffic() {
  // gleiche Formen wie die parkenden Autos, aber eigene Instanzen (werden jedes Bild bewegt)
  for (const t of TR_TYPES) for (const lo of [false, true]) {
    const P = PROPS[lo && PROPS[t + 'Lo'] ? t + 'Lo' : t]; if (lo && !PROPS[t + 'Lo']) continue;
    const m = new THREE.InstancedMesh(P.geo, P.mesh.material, 40); m.count = 0; m.frustumCulled = false; m.castShadow = !lo; scene.add(m);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120), 3); trMeshes[t + (lo ? 'Lo' : '')] = m;
  }
  trLights.m = new THREE.InstancedMesh(unit, glowMat, 200); trLights.m.count = 0; trLights.m.frustumCulled = false;
  trLights.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600), 3); scene.add(trLights.m);
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  trLights.pool = new THREE.InstancedMesh(pg, poolMat, 40); trLights.pool.count = 0; trLights.pool.frustumCulled = false; trLights.pool.renderOrder = 2;
  trLights.pool.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120), 3); scene.add(trLights.pool);
  for (let k = 0; k < 40; k++) makeTraffic(k);
  for (let k = 0; k < TRAFFIC_N; k++) trSpawn(traffic[k], 30, 280);
}
const TR_R = 1.25, TR_OFF = 1.15; // jedes Auto als zwei Kreise (vorn, hinten)
function trCrash(c, o, nx, nz, imp) { // Verkehrsauto wird angefahren: ab jetzt rutscht es frei und bleibt als Wrack stehen
  if (!c.wreck) { const [fx, fz] = fwd(c); c.speed = c.speed; c.lx = 0; c.lz = 0; c.wreck = true; c.wreckT = 0; }
  const [fx, fz] = fwd(c); let vx = fx * c.speed + c.lx - nx * imp * 0.7, vz = fz * c.speed + c.lz - nz * imp * 0.7;
  c.speed = vx * fx + vz * fz; c.lx = vx - fx * c.speed; c.lz = vz - fz * c.speed; c.spinV = (Math.random() - 0.5) * imp * 0.12;
}
function trCollide(o) { // o: Spieler, Polizei oder Rivale gegen alle Verkehrsautos (echte Umrisse statt Kreise)
  const [ofx, ofz] = fwd(o), OD = carDims(o);
  for (const c of traffic) {
    if (!c.on || Math.abs(c.x - o.x) > 7 || Math.abs(c.z - o.z) > 7 || (o.y || 0) > 2.5) continue;
    const [cfx, cfz] = fwd(c), CD = carDims(c), h = rectHit(o.x, o.z, ofx, ofz, OD[0], OD[1], c.x, c.z, cfx, cfz, CD[0], CD[1]);
    if (!h) continue;
    const [nx, nz, push] = h, ko = c.wreck ? 0.7 : 1; // fahrender Verkehr folgt seiner Spur: dann weicht nur das andere Auto
    o.x += nx * (push + 0.01) * ko; o.z += nz * (push + 0.01) * ko; if (c.wreck) { c.x -= nx * push * 0.3; c.z -= nz * push * 0.3; }
    const vo = [ofx * o.speed + o.lx, ofz * o.speed + o.lz], vc = c.wreck ? [cfx * c.speed + c.lx, cfz * c.speed + c.lz] : [cfx * c.speed, cfz * c.speed];
    const imp = Math.max(0, -((vo[0] - vc[0]) * nx + (vo[1] - vc[1]) * nz));
    hit(o, nx, nz, ofx, ofz, null);
    if (imp > 1) { trCrash(c, o, nx, nz, imp); if (o === player) { sfx.impact ? sfx.impact(imp * 1.4, 'car') : sfx.thud(imp); if (imp > 4) for (let i = 0; i < Math.min(14, imp | 0); i++) emit('glass', c.x + nx * 1.2, 0.9, c.z + nz * 1.2, (Math.random() - 0.5) * 7 + nx * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 7 + nz * 3); if (G.heat) G.bounty += 25; } }
  }
}
// Verkehr untereinander und gegen Wracks: liegt ein Auto im Weg, wird nicht hineingefahren
function trPen(c) { // wie tief steckt dieses Verkehrsauto in anderen Autos (Summe)?
  const [fx, fz] = fwd(c), D = carDims(c); let p = 0;
  for (const o of [player, ...police, ...(R.active ? R.rivals : []), ...traffic]) {
    if (o === c || o.on === false || Math.abs(o.x - c.x) > 8 || Math.abs(o.z - c.z) > 8 || (o.y || 0) > 2.5) continue;
    const [ofx, ofz] = fwd(o), OD = carDims(o), h = rectHit(c.x, c.z, fx, fz, D[0] + 0.1, D[1] + 0.05, o.x, o.z, ofx, ofz, OD[0], OD[1]); if (h) p += h[2]; }
  return p;
}
function trBlocked(c, any = false) {
  const [fx, fz] = fwd(c), D = carDims(c);
  for (const o of [player, ...police, ...(R.active ? R.rivals : []), ...traffic]) {
    if (o === c || o.on === false || Math.abs(o.x - c.x) > 8 || Math.abs(o.z - c.z) > 8 || (o.y || 0) > 2.5) continue;
    if (!any && (o.x - c.x) * fx + (o.z - c.z) * fz <= 0) continue; // nur was vor mir liegt
    const [ofx, ofz] = fwd(o), OD = carDims(o); if (rectHit(c.x, c.z, fx, fz, D[0] + 0.15, D[1], o.x, o.z, ofx, ofz, OD[0], OD[1])) return o;
  }
  return null;
}
const TR_KEYS = ['u', 'inTurn', 'p0', 'p1', 'p2', 'len', 'seg', 'turn', 'A', 'B', 'cls', 'd', 'hwLane', 'x', 'z', 'h'];
function trSave(c) { const o = {}; for (const k of TR_KEYS) o[k] = c[k]; return o; }
function updateTraffic(dt) {
  const want = QUAL === 'niedrig' ? Math.min(TRAFFIC_N, 10) : TRAFFIC_N, far = VIEW_DIST > 500 ? 380 : 300;
  for (let k = 0; k < traffic.length; k++) {
    const c = traffic[k];
    if (k >= want) { c.on = false; continue; }
    if (!c.on) { if (Math.random() < 0.05) trSpawn(c, 150, far - 20); continue; }
    c.ix = c.x; c.iz = c.z; c.ih = c.h;
    const dp = Math.hypot(c.x - player.x, c.z - player.z);
    if (dp > far + 40 || (c.wreck && c.wreckT > 6 && dp > 90)) { trSpawn(c, 150, far - 20); continue; }
    if (c.wreck) { c.wreckT += dt; c.thr = 0; c.steer = 0; c.hb = true; drive(c, dt); c.h += (c.spinV || 0) * dt; c.spinV *= Math.exp(-2 * dt);
      wreckSep(c, true); continue; }
    // Abstand halten: wer steht vor mir auf meinem Weg?
    const [fx, fz] = fwd(c); let gap = 99;
    if (c.ghost > 0) c.ghost -= dt;
    for (const o of [player, ...police, ...(R.active ? R.rivals : []), ...traffic]) {
      if (o === c || o.on === false || (c.ghost > 0 && o.on !== undefined)) continue; const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
      const ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (ahead > 0 && ahead < gap && lat < 2.2) gap = ahead;
    }
    let v = TR_SPEED[c.cls] * c.k; if (c.inTurn && c.turn) v = Math.min(v, 8);
    else if (!c.inTurn && c.u * c.len > c.len - 14 && c.cls !== 'hw') v = Math.min(v, 11); // vor Kreuzungen etwas langsamer
    v = Math.min(v, Math.max(0, (gap - 6.5) * 1.4));
    c.speed += Math.max(-12 * dt, Math.min(5 * dt, v - c.speed)); if (c.speed < 0) c.speed = 0;
    c.wait = c.speed < 0.3 && gap < 10 ? c.wait + dt : 0; if (c.wait > 4) { c.ghost = 1.5; c.wait = 0; } // gegenseitiges Blockieren lösen
    c.prevS = trSave(c); const pen0 = trPen(c); c.u += c.speed * dt / c.len;
    while (c.u >= 1) { const rest = (c.u - 1) * c.len;
      if (c.inTurn) { c.inTurn = false; c.p0 = c.seg.p0; c.p2 = c.seg.p2; c.len = c.seg.len; c.p1 = [(c.p0[0] + c.p2[0]) / 2, (c.p0[1] + c.p2[1]) / 2]; c.u = rest / c.len; }
      else { trNext(c); c.u = rest / c.len; } }
    trPlace(c);
    if (trPen(c) > pen0 + 1e-4) { // nicht in ein anderes Auto hineinfahren: stehen bleiben (nach einer Weile umfahren, wenn niemand hinsieht)
      const keep = c.ix, keepZ = c.iz, keepH = c.ih; Object.assign(c, c.prevS); c.ix = keep; c.iz = keepZ; c.ih = keepH; c.speed = 0;
      c.jam = (c.jam || 0) + dt;
      const cx = c.x - camera.position.x, cz = c.z - camera.position.z, cd = Math.hypot(cx, cz) || 1, cf = camera.getWorldDirection(TR_V), o = trBlocked(c);
      if (c.jam > 5 && (cd > 70 || (cx * cf.x + cz * cf.z) / cd < 0.2)) { c.jam = 0; trSpawn(c, 150, far - 20); }
      else if (o && o.jam > 0 && traffic.indexOf(o) >= 0 && traffic.indexOf(o) < k && Math.abs(fwd(o)[0] * fx + fwd(o)[1] * fz) < 0.7) { // quer über die Kreuzung gegenseitig blockiert: einer setzt ein Stück zurück
        const back = trSave(c), p0 = trPen(c); c.u = Math.max(0, c.u - 2 * dt / c.len); trPlace(c); if (trPen(c) > p0 + 1e-4) Object.assign(c, back); }
    } else c.jam = 0;
  }
  trCollide(player); for (const c of police) trCollide(c); if (R.active) R.rivals.forEach(trCollide);
}
const TR_M4 = new THREE.Matrix4(), TR_Q = new THREE.Quaternion(), TR_E = new THREE.Euler(), TR_S = new THREE.Vector3(1, 1, 1), TR_V = new THREE.Vector3();
function renderTraffic(al) {
  if (!trLights.m) return;
  for (const k in trMeshes) trMeshes[k].count = 0;
  const L = trLights.m, P = trLights.pool; L.count = 0; P.count = 0; const night = !DAY, blink = (G.t % 0.8) < 0.4;
  for (const c of traffic) {
    if (!c.on) continue;
    const x = c.ix === undefined ? c.x : c.ix + (c.x - c.ix) * al, z = c.iz === undefined ? c.z : c.iz + (c.z - c.iz) * al, h = c.ih === undefined ? c.h : c.ih + Math.atan2(Math.sin(c.h - c.ih), Math.cos(c.h - c.ih)) * al;
    const dc = Math.hypot(x - camera.position.x, z - camera.position.z); if (dc > VIEW_DIST + 20) continue;
    const lo = dc > 55 && trMeshes[c.type + 'Lo'], m = lo || trMeshes[c.type], ry = h; // Front zeigt wie beim Spielerauto nach -z
    TR_M4.compose(TR_V.set(x, 0, z), TR_Q.setFromEuler(TR_E.set(0, ry, c.wreck ? 0.03 : 0)), TR_S);
    m.setMatrixAt(m.count, TR_M4); m.setColorAt(m.count, c.col); m.count++;
    const fx = -Math.sin(h), fz = -Math.cos(h), sx = fz, sz = -fx, half = c.type === 'van' ? 2.65 : c.type === 'hatch' ? 1.95 : 2.25;
    const head = c.wreck ? (blink ? [2.2, 1.3, 0.2] : [0, 0, 0]) : night ? [3, 2.8, 2.4] : [1.4, 1.35, 1.2];
    const tail = c.wreck ? head : night ? [2.6, 0.05, 0.08] : [1.2, 0.05, 0.05];
    for (const s of [-1, 1]) {
      TR_M4.compose(TR_V.set(x + fx * half + sx * s * 0.62, 0.72, z + fz * half + sz * s * 0.62), TR_Q, TR_V.clone().set(0.32, 0.12, 0.32)); L.setMatrixAt(L.count, TR_M4); L.setColorAt(L.count, C.setRGB(...head)); L.count++;
      TR_M4.compose(TR_V.set(x - fx * half + sx * s * 0.64, 0.78, z - fz * half + sz * s * 0.64), TR_Q, TR_V.clone().set(0.3, 0.12, 0.3)); L.setMatrixAt(L.count, TR_M4); L.setColorAt(L.count, C.setRGB(...tail)); L.count++;
    }
    if (night && !c.wreck && dc < 160) { TR_M4.compose(TR_V.set(x + fx * (half + 7), 0.04, z + fz * (half + 7)), TR_Q.setFromEuler(TR_E.set(0, h, 0)), TR_V.clone().set(4.5, 1, 11)); P.setMatrixAt(P.count, TR_M4); P.setColorAt(P.count, C.setRGB(0.3, 0.27, 0.2)); P.count++; }
  }
  for (const k in trMeshes) { const m = trMeshes[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  L.instanceMatrix.needsUpdate = true; L.instanceColor.needsUpdate = true; P.instanceMatrix.needsUpdate = true; P.instanceColor.needsUpdate = true;
}

function step(dt) {
  G.t += dt; updateParkedCars(dt);
  player.thr = keys.brake ? -1 : keys.gas ? 1 : 0; // Bremse hat Vorrang: ein aufliegender Daumen auf Gas hebt Bremsen und Rückwärts nicht mehr auf
  { // weiches Einlenken: Einschlag baut sich kurz auf, zurück zur Mitte geht es schneller
    const want = Math.max(-1, Math.min(1, (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + keys.analog + keys.tilt));
    const back = Math.abs(want) < Math.abs(player.steer) || want * player.steer < 0;
    player.steer += (want - player.steer) * (1 - Math.exp(-(back ? 20 : 11) * dt)); }
  player.nos = keys.nitro; player.hb = keys.drift;
  drive(player, dt);
  for (const c of police) { aiControl(c, dt); drive(c, dt); }
  if (R.active) for (const c of R.rivals) { if (R.count <= 0) aiControl(c, dt); drive(c, dt); }
  carPairs(); updateTraffic(dt); settleCars();
  if (R.active) { raceStep(dt); if (!R.active || R.type !== 'pursuit') return; }

  if (!G.heat) {
    for (const c of police) if (Math.hypot(c.x - player.x, c.z - player.z) < 45 && Math.abs(player.speed) > 25 && los(c.x, c.z, player.x, player.z)) { startPursuit(); break; }
  } else {
    G.bounty += dt * 12 * G.heat;
    if (G.heat < 5 && (G.prog += dt / 25) >= 1) { G.prog = 0; G.heat++; applyHeat(); flash('Fahndungsstufe ' + G.heat + '!'); }
    let seen = false, close = false;
    for (const c of police) { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < 75 && los(c.x, c.z, player.x, player.z)) seen = true; if (d < 8) close = true; }
    G.cool = seen ? 0 : G.cool + dt;
    if (G.cool >= escapeTime()) { if (R.active && R.type === 'pursuit') { endPursuit(); return endRace(true); } const r = Math.floor(G.bounty) + 250 * G.heat; G.money += r; flash('Entkommen! +' + r + ' $'); endPursuit(); }
    else if (close && Math.abs(player.speed) < 3) { if ((G.bust += dt) >= 2.5) busted(); }
    else G.bust = Math.max(0, G.bust - dt * 2);
  }
  if (player.drift) G.driftS += dt * Math.abs(player.speed) * 2;
  else if (G.driftS > 0) { const g = Math.floor(G.driftS); if (g >= 20) { G.money += g; flash('Drift +' + g + ' $'); } G.driftS = 0; }
  const want = G.heat ? Math.min(2 + G.heat, 7) : R.active ? (G.raceRisk || 0) * 2 : 3;
  if ((G.spawnT -= dt) <= 0 && police.length < want) { G.spawnT = 2; spawnCop(G.heat > 0); }
}
function busted() {
  if (R.active) endRace(false);
  const f = Math.min(G.money, 300); G.money -= f; flash('GESCHNAPPT! Geldstrafe -' + f + ' $'); endPursuit(); resetPlayer();
  for (const c of police) { const sp = copSpot(80, 200); [c.x, c.z] = sp || spawnAway(player.x, player.z, 80, 200); if (sp) c.h = sp[2]; c.speed = 0; c.lx = c.lz = 0; setState(c, 'patrol'); }
}
// ---------------------------------------------------------------- Karriere: Heatlist (eigene Rivalen, Rennen, Autos gewinnen)
const RIVALS = [
  { n: 15, id: 8, name: 'Tarik', nick: 'Zündfunke', kind: 'proto_hb', color: GLB_ORIG, accent: 0x111114, livery: 2, wing: 1, max: 51, acc: 0.98, reward: 1500, car: 'Aurex Ion S' },
  { n: 14, id: 'n14', name: 'Bea', nick: 'Bordstein', kind: 'proto_sd', color: GLB_ORIG, accent: 0x111114, livery: 1, wing: 2, max: 52.5, acc: 1.0, reward: 2000, car: 'Brennholt Regent' },
  { n: 13, id: 7, name: 'Lea', nick: 'Kobalt', kind: 'proto_wg', color: GLB_ORIG, accent: 0xf0f0f0, livery: 1, wing: 2, max: 54, acc: 1.02, reward: 2500, car: 'Brennholt Tourer 7' },
  { n: 12, id: 'n12', name: 'Okan', nick: 'Turbolader', kind: 'proto_rs', color: GLB_ORIG, accent: 0xf0f0f0, livery: 2, wing: 1, max: 55, acc: 1.035, reward: 3000, car: 'Kaido Tengu RS' },
  { n: 11, id: 6, name: 'Jonas', nick: 'Bolzen', kind: 'proto_rm', color: GLB_ORIG, accent: 0x111114, livery: 2, wing: 1, max: 56, acc: 1.05, reward: 3500, car: 'Marlow & Pike Outlaw' },
  { n: 10, id: 'n10', name: 'Fenja', nick: 'Funkenflug', kind: 'proto_rd', color: GLB_ORIG, accent: 0x18181c, livery: 1, wing: 2, max: 57, acc: 1.065, reward: 4200, car: 'Kaido Ryu R' },
  { n: 9, id: 5, name: 'Mira', nick: 'Neon', kind: 'proto_sp', color: GLB_ORIG, accent: 0x18181c, livery: 1, wing: 2, max: 58, acc: 1.08, reward: 5000, car: 'Valtrano Serpa' },
  { n: 8, id: 'n8', name: 'Bruno', nick: 'Brecher', kind: 'proto_su', color: GLB_ORIG, accent: 0xffb02e, livery: 2, wing: 0, max: 59, acc: 1.095, reward: 6000, car: 'Ostwerk Hauer' },
  { n: 7, id: 4, name: 'Emre', nick: 'Sturmfront', kind: 'proto_sw', color: GLB_ORIG, accent: 0xd0202a, livery: 1, wing: 2, max: 60, acc: 1.11, reward: 7000, car: 'Brennholt Tourer RS' },
  { n: 6, id: 'n6', name: 'Selin', nick: 'Seitenwind', kind: 'proto_bg', color: GLB_ORIG, accent: 0x111114, livery: 1, wing: 2, max: 61, acc: 1.125, reward: 8000, car: 'Ostwerk Dachs' },
  { n: 5, id: 3, name: 'Kaja', nick: 'Frost', kind: 'proto_cp', color: GLB_ORIG, accent: 0x1f6bff, livery: 2, wing: 1, max: 62, acc: 1.14, reward: 9000, car: 'Marlow & Pike Rattler' },
  { n: 4, id: 'n4', name: 'Malik', nick: 'Magnet', kind: 'proto_sc', color: GLB_ORIG, accent: 0x2b6bff, livery: 2, wing: 2, max: 63, acc: 1.155, reward: 10500, car: 'Valtrano Furia GT' },
  { n: 3, id: 2, name: 'Viktor', nick: 'Schatten', kind: 'proto_tr', color: GLB_ORIG, accent: 0xff5a0a, livery: 1, wing: 2, max: 64, acc: 1.17, reward: 12000, car: 'Valtrano Saetta R' },
  { n: 2, id: 'n2', name: 'Hanna', nick: 'Hammerhai', kind: 'proto_ep', color: GLB_ORIG, accent: 0xf0f0f0, livery: 2, wing: 2, max: 65.5, acc: 1.185, reward: 15000, car: 'Brennholt Nachtfalke' },
  { n: 1, id: 1, name: 'Anton', nick: 'Der Graf', kind: 'proto_hy', color: GLB_ORIG, accent: 0x111114, livery: 1, wing: 2, max: 67, acc: 1.2, reward: 20000, car: 'Aurex Zenit' },
];
const HL = RIVALS.length;
const DEALER = [ // nur noch Modell-Autos (Meshy); Preise und Werte sind Platzhalter
  { id: 'd_hb', kind: 'proto_hb', car: 'Aurex Ion S', color: 0x3a3c42, price: 11000, max: 59, acc: 1.11 },
  { id: 'd_pk', kind: 'proto_pk', car: 'Ostwerk Bulle', color: 0x3a3c42, price: 12000, max: 58, acc: 1.08 },
  { id: 'd_sd', kind: 'proto_sd', car: 'Brennholt Regent', color: 0x3a3c42, price: 14000, max: 60, acc: 1.12 },
  { id: 'd_wg', kind: 'proto_wg', car: 'Brennholt Tourer 7', color: 0x3a3c42, price: 15000, max: 61, acc: 1.14 },
  { id: 'd_rs', kind: 'proto_rs', car: 'Kaido Tengu RS', color: 0x3a3c42, price: 18000, max: 61.5, acc: 1.17 },
  { id: 'd_rm', kind: 'proto_rm', car: 'Marlow & Pike Outlaw', color: 0x3a3c42, price: 19000, max: 62, acc: 1.16 },
  { id: 'd_rd', kind: 'proto_rd', car: 'Kaido Ryu R', color: 0x3a3c42, price: 20000, max: 62.5, acc: 1.17 },
  { id: 'd_sp', kind: 'proto_sp', car: 'Valtrano Serpa', color: 0x3a3c42, price: 22000, max: 63, acc: 1.18 },
  { id: 'd_su', kind: 'proto_su', car: 'Ostwerk Hauer', color: 0x3a3c42, price: 24000, max: 63.5, acc: 1.15 },
  { id: 'd_sw', kind: 'proto_sw', car: 'Brennholt Tourer RS', color: 0x3a3c42, price: 25000, max: 64, acc: 1.17 },
  { id: 'd_bg', kind: 'proto_bg', car: 'Ostwerk Dachs', color: 0x3a3c42, price: 26000, max: 64.5, acc: 1.2 },
  { id: 'd_cp', kind: 'proto_cp', car: 'Marlow & Pike Rattler', color: 0x3a3c42, price: 27000, max: 65, acc: 1.19 },
  { id: 'd_sc', kind: 'proto_sc', car: 'Valtrano Furia GT', color: 0x3a3c42, price: 36000, max: 67, acc: 1.24 },
  { id: 'd_tr', kind: 'proto_tr', car: 'Valtrano Saetta R', color: 0x3a3c42, price: 42000, max: 68, acc: 1.27 },
  { id: 'd_lm', kind: 'proto_lm', car: 'Aurex Nova', color: 0x3a3c42, price: 45000, max: 69.5, acc: 1.28 },
  { id: 'd_ep', kind: 'proto_ep', car: 'Brennholt Nachtfalke', color: 0x3a3c42, price: 50000, max: 69, acc: 1.28 },
  { id: 'd_hy', kind: 'proto_hy', car: 'Aurex Zenit', color: 0x3a3c42, price: 60000, max: 70, acc: 1.3 },
];
// Leistungstuning: jedes Teil hat 3 Stufen. Wirkung je Stufe: max = Spitze, acc = Beschleunigung (Anteile),
// pull = zieht oben besser durch, launch = besser beim Anfahren, brk = stärkere Bremse, nk = Nitro hält länger
const PERF = [
  { g: 'Nitro', k: 'nos', name: 'Nitro-Anlage', info: 'Nitro-Tank hält länger und lädt schneller nach. Im Rennen: Nitro-Knopf (am Rechner Shift) halten, dann zieht das Auto davon und die Umgebung verwischt.', base: 1000 },
  { g: 'Software & Elektronik', k: 'chip', name: 'Chiptuning', info: 'Mehr PS und Drehmoment aus dem Steuergerät', base: 600, max: 0.01, acc: 0.025 },
  { k: 'gear', name: 'Getriebesoftware', info: 'Schaltet schneller, zieht oben besser durch', base: 400, acc: 0.015, pull: 0.06 },
  { g: 'Luft & Abgas', k: 'intake', name: 'Sportluftfilter & Ansaugung', info: 'Mehr Luft, spontaneres Gas', base: 250, max: 0.004, acc: 0.01 },
  { k: 'ic', name: 'Ladeluftkühler', info: 'Leistung bleibt konstant, Nitro hält etwas länger', base: 350, max: 0.004, acc: 0.008, nk: 0.05 },
  { k: 'exh', name: 'Abgasanlage', info: 'Weniger Gegendruck, kräftigerer Klang', base: 450, max: 0.006, acc: 0.01 },
  { g: 'Mechanik', k: 'turbo', name: 'Turbo / Kompressor', info: 'Größerer Lader: der große Sprung beim Beschleunigen', base: 900, max: 0.008, acc: 0.04 },
  { k: 'eng', name: 'Nockenwellen & Motorenbau', info: 'Dreht höher, mehr Höchstgeschwindigkeit', base: 1000, max: 0.018, acc: 0.005 },
  { k: 'clutch', name: 'Kupplung & Antrieb', info: 'Bringt die Kraft sauber auf die Straße, stärker beim Anfahren', base: 350, acc: 0.01, launch: 0.1 },
  { g: 'Fahrwerk & Bremsen', k: 'tires', name: 'Reifen', info: 'Grip und Lenkung', base: 1000 },
  { k: 'susp', name: 'Fahrwerk', info: 'Kurvenstabilität', base: 1000 },
  { k: 'brake', name: 'Bremsen', info: 'Sportbremsklötze und Scheiben: kürzerer Bremsweg', base: 500, brk: 0.15 },
];
const partCost = (p, lv) => Math.round(p.base * [1, 2.2, 4.5][lv] / 50) * 50;
const TUNE0 = () => Object.fromEntries(PERF.map(p => [p.k, 0]));
const PAINTS = [0xff5a0a, 0xd0202a, 0x7a0f1a, 0xff2f8f, 0x8a3cff, 0x1f6bff, 0x3d5a80, 0x0d2a4a, 0x1fc8ff, 0x2bd46a, 0x0a5c3a, 0x5a6b2c, 0xffc21a, 0xc8b27a, 0xf2f2f2, 0x8a909c, 0x45484f, 0x1a1b20];
const LOOK_OPTS = [
  { k: 'livery', name: 'Folierung', opts: [[0, 'Keine'], [1, 'Flanke'], [2, 'Streifen'], [3, 'Rostlook']] },
  { k: 'wing', name: 'Spoiler', opts: [[0, 'Ohne'], [1, 'Lippe'], [2, 'Flügel']] },
  { k: 'rims', name: 'Felgen', opts: [['silber', 'Silber'], ['schwarz', 'Schwarz'], ['gold', 'Gold'], ['bronze', 'Bronze'], ['weiss', 'Weiß']] },
  { k: 'tint', name: 'Scheiben', opts: [[0, 'Hell'], [1, 'Getönt'], [2, 'Schwarz']] },
  { k: 'height', name: 'Fahrwerkshöhe', opts: [[0, 'Serie'], [1, '−3,5 cm'], [2, '−7 cm']] },
];
// Werkstatt-Optik der Modell-Autos: fin = Lackart, two = Muster der Zweitfarbe (accent), num = Startnummer (0 = keine), numP = auch auf der Haube,
// flag = Flagge, rimS/rimC = Felgen und Felgenfarbe, cal = Bremssättel, spo = Spoiler, kit = Anbauteile, kitM = Anbauteile in Wagenfarbe
const LOOK_NEW = { clean: 1, fin: 0, two: 0, num: 0, numP: 0, flag: '', rimS: 0, rimC: 'orig', cal: 'orig', spo: 0, kit: { fs: 0, sk: 0, df: 0, hs: 0 }, kitM: 0 };
const fillLook = L => { for (const k in LOOK_NEW) if (L[k] === undefined) L[k] = JSON.parse(JSON.stringify(LOOK_NEW[k])); return L; };
const defLook = (color, kind) => fillLook({ paint: color, accent: 0x18181c, livery: 1, wing: kind === 'coupe' || kind === 'super' ? 2 : kind === 'muscle' ? 1 : 0, rims: 'silber', tint: 1, height: 0 });
const newEntry = (kind, car, color, max, acc) => ({ kind, car, max, acc, tv: 2, tune: TUNE0(), look: defLook(color, kind) });
const SAVE = { beaten: 0, owned: ['start'], sel: 'start', money: 0, cars: {}, story: false, seen: {}, sw: {} };
// Testmodus (Adresse mit ?test): eigener Spielstand, alle Autos in der Garage, viel Geld. Der normale Spielstand bleibt unberührt.
const TEST = /[?&]test\b/.test(location.search), SAVE_KEY = TEST ? 'heatline_test' : 'heatline_save';
try { Object.assign(SAVE, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
if (TEST) { for (const id of [...DEALER.map(d => d.id), ...RIVALS.map(r => 'r' + r.id)]) if (!SAVE.owned.includes(id)) SAVE.owned.push(id); SAVE.money = Math.max(SAVE.money || 0, 999999); }
// alte Spielstände (Heatlist mit 8 Fahrern) auf 15 umrechnen
if (SAVE.story && SAVE.hl !== 15) { const pos = [0, 2, 4, 6, 8, 10, 12, 14], b = SAVE.beaten || 0, nb = b >= 8 ? 15 : b ? pos[b - 1] + 1 : 0, sw = {}; if (SAVE.sw && SAVE.sw[b]) sw[nb] = SAVE.sw[b]; SAVE.beaten = nb; SAVE.sw = sw; SAVE.hl = 15; }
else SAVE.hl = 15;
// Zwischensequenzen neu: Einstieg und die Szenen des aktuellen Gegners einmal erneut zeigen
if (SAVE.story && SAVE.cineV !== 1) { SAVE.seen = SAVE.seen || {}; const rv = RIVALS[Math.min(SAVE.beaten || 0, RIVALS.length - 1)]; for (const k of ['intro', 'near' + rv.id, 'ready' + rv.id]) delete SAVE.seen[k]; SAVE.cineV = 1; }
else SAVE.cineV = 1;
SAVE.cars = SAVE.cars || {}; SAVE.seen = SAVE.seen || {}; SAVE.sw = SAVE.sw || {};
// Händler-Autos aus älteren Spielständen bekommen die aktuellen Namen
for (const d of DEALER) if (SAVE.cars[d.id]) SAVE.cars[d.id].car = d.car;
// Startwagen und Story-Schrottkarre sind jetzt die dunkelgrüne „Kröte“ (Modell-Auto)
for (const id of ['start', 'junk']) { const e = SAVE.cars[id]; if (e && e.kind !== 'proto_st') { e.kind = 'proto_st'; e.look.paint = GLB_ORIG; e.look.tint = 1; } if (e) e.car = 'Ostwerk Kröte'; }
// Heatlist-Autos fahren jetzt Modell-Autos: schon gewonnene Gegnerautos entsprechend umstellen
for (const r of RIVALS) { const e = SAVE.cars['r' + r.id]; if (e && e.kind !== r.kind) { e.kind = r.kind; e.car = r.car; e.look.paint = GLB_ORIG; } }
// ältere Spielstände: Motor-Stufen auf Chiptuning + Motorenbau, Turbo-Stufen auf Turbo + Getriebesoftware verteilen, neue Optik-Felder ergänzen
for (const e of Object.values(SAVE.cars)) { if (!e || !e.tune) continue;
  if (e.tv !== 2) { const o = e.tune; e.tune = Object.assign(TUNE0(), { chip: o.eng || 0, eng: o.eng || 0, turbo: o.turbo || 0, gear: o.turbo || 0, nos: o.nos || 0, tires: o.tires || 0, susp: o.susp || 0 }); e.tv = 2; }
  for (const p of PERF) if (e.tune[p.k] === undefined) e.tune[p.k] = 0; if (e.look) fillLook(e.look); }
function entryFor(id) {
  if (SAVE.cars[id]) return SAVE.cars[id];
  let e = null;
  if (id === 'start') e = newEntry('proto_st', 'Ostwerk Kröte', GLB_ORIG, 55, 1);
  if (id === 'junk') { e = newEntry('proto_st', 'Ostwerk Kröte', GLB_ORIG, 42, 0.8); e.tk = { eng: 2.6, turbo: 1.8 }; }
  const rv = RIVALS.find(r => 'r' + r.id === id); if (rv) { e = newEntry(rv.kind, rv.car, rv.color, rv.max + 1, rv.acc + 0.02); Object.assign(e.look, { accent: rv.accent, livery: rv.livery, wing: rv.wing }); }
  const d = DEALER.find(x => x.id === id); if (d) e = newEntry(d.kind, d.car, d.color, d.max, d.acc);
  if (e) SAVE.cars[id] = e; return e;
}
function save() { SAVE.money = G.money; try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
G.money = SAVE.money || 0;
function statsOf(e) {
  const t = e.tune, f = { max: 0, acc: 0, pull: 0, launch: 0, brk: 0, nk: 0 };
  for (const p of PERF) for (const k in f) f[k] += (p[k] || 0) * (t[p.k] || 0);
  return { max: e.max * (1 + f.max * (e.tk ? e.tk.eng : 1)), acc: e.acc * (1 + f.acc * (e.tk ? e.tk.turbo : 1)), nosK: (1 + 0.3 * (t.nos || 0)) * (1 + f.nk),
    grip: 1 + 0.07 * (t.tires || 0) + 0.04 * (t.susp || 0), stab: 1 - 0.15 * (t.susp || 0), pull: f.pull, launch: f.launch, brk: 1 + f.brk, exh: t.exh || 0, gearL: t.gear || 0 };
}
const kmh = m => Math.round(m * 3.6 * 1.35);
function swapMesh(c, kind) {
  scene.remove(c.g); mirror.remove(c.mg);
  const m = carMesh(0xffffff, false, c !== player, kind); Object.assign(c, m); if (typeof shadowCar === 'function') shadowCar(c); // beim Laden noch nicht definiert (js/15 folgt später)
}
function useCar(id) {
  const e = entryFor(id); if (!e) return; SAVE.sel = id;
  if (player.kind !== e.kind) swapMesh(player, e.kind);
  applyLook(player, e.look); Object.assign(player, statsOf(e)); save();
}
useCar(SAVE.sel);

