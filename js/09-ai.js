// ---------------------------------------------------------------- KI-Hilfen
const inter = (i, j) => [i * CELL, j * CELL];
function nearestNode(x, z) {
  const i0 = Math.round(x / CELL), j0 = Math.round(z / CELL); let best = null, bd = 1e9;
  for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) if (validNode(i, j)) { const d = Math.hypot(i * CELL - x, j * CELL - z); if (d < bd) { bd = d; best = [i, j]; } }
  return best || [6, 6];
}
const nearestInter = (x, z) => inter(...nearestNode(x, z));
function randomNeighbor(x, z, px, pz) {
  const [i, j] = nearestNode(x, z);
  let o = edgesOf(i, j).map(([a, b]) => inter(a, b));
  const fw = o.filter(([a, b]) => Math.hypot(a - px, b - pz) > 1); if (fw.length) o = fw; // nicht umdrehen
  return o[Math.floor(Math.random() * o.length)];
}
// Wegenetz: Entfernung (in Kreuzungen) von jedem Knoten zum Ziel, über Straßen und Brücken
const fieldCache = new Map();
function distField(ti, tj) {
  const key = ti * 100 + tj; if (fieldCache.has(key)) return fieldCache.get(key);
  const D = new Map([[key, 0]]), q = [[ti, tj]];
  while (q.length) { const [i, j] = q.shift(), d = D.get(i * 100 + j);
    for (const [a, b] of edgesOf(i, j)) { const k = a * 100 + b; if (!D.has(k)) { D.set(k, d + 1); q.push([a, b]); } } }
  if (fieldCache.size > 60) fieldCache.clear(); fieldCache.set(key, D); return D;
}
function los(ax, az, bx, bz, withSmall = false) {
  const dx = bx - ax, dz = bz - az;
  for (const s of near(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) {
    if (s.small && !withSmall) continue; // geparkte Autos, Bäume usw. verdecken keine Sicht
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, d, lo, hi] of [[ax, dx, s.x0, s.x1], [az, dz, s.z0, s.z1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; }
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; }
    }
    if (ok) return false;
  }
  return true;
}
function blockedSmall(ax, az, bx, bz) { // trifft die Strecke ein kleines Hindernis (geparktes Auto, Baum)?
  const dx = bx - ax, dz = bz - az;
  for (const s of near(Math.min(ax, bx) - 1, Math.min(az, bz) - 1, Math.max(ax, bx) + 1, Math.max(az, bz) + 1)) {
    if (!s.small) continue; let t0 = 0, t1 = 1, ok = true;
    for (const [p, d, lo, hi] of [[ax, dx, s.x0 - 1.1, s.x1 + 1.1], [az, dz, s.z0 - 1.1, s.z1 + 1.1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; }
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}
function nextWaypoint(x, z, tx, tz) {
  if (Math.hypot(tx - x, tz - z) < 140 && los(x, z, tx, tz, true)) return [tx, tz];
  const [ti, tj] = nearestNode(tx, tz), D = distField(ti, tj);
  let best = nearestInter(x, z), bc = Infinity; const gi = x / CELL, gj = z / CELL;
  for (let i = Math.floor(gi) - 1; i <= Math.ceil(gi) + 1; i++) for (let j = Math.floor(gj) - 1; j <= Math.ceil(gj) + 1; j++) {
    if (!validNode(i, j) || !D.has(i * 100 + j)) continue;
    const [cx, cz] = inter(i, j), d = Math.hypot(x - cx, z - cz);
    if (d < 5 || !los(x, z, cx, cz, true)) continue;
    const cost = d + D.get(i * 100 + j) * CELL + Math.hypot(cx - tx, cz - tz) * 0.1; if (cost < bc) { bc = cost; best = [cx, cz]; }
  }
  return best;
}
function spawnAway(x, z, a, b) {
  const o = []; let far = inter(6, 6), fd = 0;
  for (let i = Math.max(I0, Math.floor((x - b) / CELL)); i <= Math.min(IX, Math.ceil((x + b) / CELL)); i++) for (let j = Math.max(J0, Math.floor((z - b) / CELL)); j <= Math.min(J1, Math.ceil((z + b) / CELL)); j++) { if (!validNode(i, j)) continue; const [cx, cz] = inter(i, j), d = Math.hypot(cx - x, cz - z);
    if (d >= a && d <= b) o.push([cx, cz]); if (d > fd && d < 400) { fd = d; far = [cx, cz]; } }
  return o.length ? o[Math.floor(Math.random() * o.length)] : far;
}
function aiControl(c, dt) {
  if (c.rev > 0) { c.rev -= dt; c.thr = -1; c.steer = -c.revS; return; }
  if (c.state === 'race') {
    c.rep -= dt; const [tx, tz] = R.cps[Math.min(c.ci, R.cps.length - 1)];
    if (c.rep <= 0) { c.rep = 0.25; [c.wx, c.wz] = nextWaypoint(c.x, c.z, tx, tz); }
    c.nos = c.speed > 25 && Math.random() < 0.02 ? true : c.nos && c.nitro > 0.2;
    // vor Kurven rechtzeitig bremsen
    c.slow = 1; const nxt = R.cps[c.ci + 1], dcp = Math.hypot(tx - c.x, tz - c.z);
    if (nxt && dcp < 45) { const ax1 = tx - c.x, az1 = tz - c.z, ax2 = nxt[0] - tx, az2 = nxt[1] - tz;
      const cosT = (ax1 * ax2 + az1 * az2) / (Math.hypot(ax1, az1) * Math.hypot(ax2, az2) + 1e-6);
      if (cosT < 0.7) c.slow = 0.42 + 0.58 * Math.min(1, dcp / 45); }
  } else if (c.state === 'chase') {
    c.rep -= dt;
    if (c.rep <= 0) { c.rep = 0.25; const [px, pz] = fwd(player); [c.wx, c.wz] = nextWaypoint(c.x, c.z, player.x + px * player.speed * 0.35, player.z + pz * player.speed * 0.35); }
  } else {
    if (Math.hypot(c.x - c.tx, c.z - c.tz) < 7) { const nx = randomNeighbor(c.tx, c.tz, c.px, c.pz); c.px = c.tx; c.pz = c.tz; [c.tx, c.tz] = nx; }
    c.wx = c.tx; c.wz = c.tz;
  }
  // In der Fahrbahnmitte bleiben, wenn das Ziel auf derselben Straße liegt (weicht parkenden Autos aus)
  let ax = c.wx, az = c.wz; const rx = Math.round(c.x / CELL) * CELL, rz = Math.round(c.z / CELL) * CELL;
  if (Math.abs(c.wx - rx) < 2 && Math.abs(c.x - rx) < ROAD / 2 + 1 && Math.abs(c.wz - c.z) > 8) { ax = rx; az = c.z + Math.sign(c.wz - c.z) * Math.min(14, Math.abs(c.wz - c.z)); }
  else if (Math.abs(c.wz - rz) < 2 && Math.abs(c.z - rz) < ROAD / 2 + 1 && Math.abs(c.wx - c.x) > 8) { az = rz; ax = c.x + Math.sign(c.wx - c.x) * Math.min(14, Math.abs(c.wx - c.x)); }
  const [fx, fz] = fwd(c), dx = ax - c.x, dz = az - c.z;
  let ang = 0; if (Math.hypot(dx, dz) > 0.5) ang = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz);
  // ang > 0: Ziel liegt rechts (im Uhrzeigersinn von oben)
  c.steer = Math.max(-1, Math.min(1, ang * 2.5));
  let avoid = false;
  if (blockedSmall(c.x, c.z, c.x + fx * 8, c.z + fz * 8)) { // Ausweichen Richtung Fahrbahnmitte
    const onV = Math.abs(c.x - rx) < Math.abs(c.z - rz), mx = onV ? rx : c.x + fx * 8, mz = onV ? c.z + fz * 8 : rz;
    const ddx = mx - c.x, ddz = mz - c.z, a2 = Math.atan2(fx * ddz - fz * ddx, fx * ddx + fz * ddz);
    c.steer = Math.abs(a2) < 0.05 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(a2); avoid = true;
  }
  const want = (avoid ? 8 : c.state === 'race' ? c.max * (c.slow || 1) : c.state === 'chase' ? c.max : 15) * (1 - Math.min(Math.abs(ang) / Math.PI, 1) * 0.75);
  c.thr = c.speed < want ? 1 : c.speed > want + 4 ? -0.6 : 0;
  c.stuck = c.thr > 0 && Math.abs(c.speed) < 1.5 ? c.stuck + dt : 0;
  if (c.stuck > 0.8) { c.stuck = 0; c.rev = 1.6; c.revS = Math.abs(c.steer) > 0.2 ? c.steer : 1; }
}

