// Strecke: Fahrt über das Straßennetz, möglichst geradeaus, ohne Knoten doppelt zu befahren
function makeRoute(len) {
  let [i, j] = nearestNode(player.x, player.z); const seen = new Set([i * 100 + j]), nodes = [[i, j]];
  const [fx, fz] = fwd(player); let di = Math.abs(fx) > Math.abs(fz) ? Math.sign(fx) : 0, dj = di ? 0 : Math.sign(fz) || 1;
  for (let k = 0; k < len; k++) {
    const opts = edgesOf(i, j).filter(([a, b]) => !seen.has(a * 100 + b) && edgesOf(a, b).length > 1);
    if (!opts.length) break;
    const straight = opts.find(([a, b]) => a - i === di && b - j === dj);
    const [a, b] = straight && Math.random() < 0.7 ? straight : opts[Math.floor(Math.random() * opts.length)];
    di = a - i; dj = b - j; i = a; j = b; seen.add(i * 100 + j); nodes.push([i, j]);
  }
  // Checkpoints an Kurven und spätestens alle drei Kreuzungen
  const cps = []; let lastK = 0;
  for (let k = 1; k < nodes.length; k++) {
    const last = k === nodes.length - 1, turn = !last && (nodes[k + 1][0] - nodes[k][0] !== nodes[k][0] - nodes[k - 1][0]);
    if (last || turn || k - lastK >= 3) { cps.push(inter(...nodes[k])); lastK = k; }
  }
  return { nodes: nodes.map(n => inter(...n)), cps };
}
// Tor am Checkpoint: zwei leuchtende Säulen und ein Banner, im Ziel kariert
const gate = new THREE.Group(); gate.visible = false; scene.add(gate);
{
  const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false });
  const flag = canvasTex(256, 64, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });
  gate.userData.pm = pm; gate.userData.bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false, transparent: true, opacity: 0.85 });
  gate.userData.fm = new THREE.MeshBasicMaterial({ map: flag, toneMapped: false });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 10), pm); p.position.set(s * (ROAD / 2 + 0.6), 3, 0); gate.add(p); }
  const ban = new THREE.Mesh(new THREE.BoxGeometry(ROAD + 1.6, 0.9, 0.2), gate.userData.bm); ban.position.y = 6; gate.add(ban); gate.userData.ban = ban;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(ROAD + 4, 6).rotateX(-Math.PI / 2), poolMat.clone()); pool.material.color.setRGB(0.2, 0.9, 1.3); pool.position.y = 0.06; pool.renderOrder = 2; gate.add(pool);
}
const R = { active: false, rivals: [] };
function placeGate() {
  const k = R.pi, [x, z] = R.cps[k], [px, pz] = k ? R.cps[k - 1] : [player.x, player.z];
  gate.position.set(x, 0, z); gate.rotation.y = Math.abs(x - px) > Math.abs(z - pz) ? Math.PI / 2 : 0; gate.visible = true;
  gate.userData.ban.material = k === R.cps.length - 1 ? gate.userData.fm : gate.userData.bm;
}
// Eckpunkte einer geschlossenen Schleife ab (i0, j0) mit den Seitenlängen |a| x |b| Blöcken: Rechteck, L-Form, U-Form (Einbuchtung) oder Rechteck mit Schikane.
// Alle Formen laufen nur an Straßen entlang; L- und Schikane-Formen sind so lang wie das Rechteck, die U-Form etwas länger.
function loopShape(i0, j0, a, b, varied) {
  const A = Math.abs(a), B = Math.abs(b), sa = Math.sign(a), sb = Math.sign(b), r = Math.random(), ri = n => 1 + Math.floor(Math.random() * Math.max(1, n));
  let P; const kind = !varied ? 0 : r < 0.2 ? 0 : r < 0.5 ? 1 : r < 0.72 ? 2 : 3;
  if (kind === 1 && A >= 3 && B >= 3) { const c = ri(B - 2), d = ri(A - 2); P = [[0, 0], [A, 0], [A, c], [d, c], [d, B], [0, B]]; } // L-Form: eine Ecke fehlt
  else if (kind === 2 && A >= 4 && B >= 3) { const m1 = ri(A - 3), m2 = m1 + 2, n = ri(Math.min(2, B - 2)); P = [[0, 0], [A, 0], [A, B], [m2, B], [m2, B - n], [m1, B - n], [m1, B], [0, B]]; } // U-Form: Einbuchtung oben
  else if (kind === 3 && A >= 4) { const p = ri(A - 3), q = p + 2; P = [[0, 0], [p, 0], [p, -1], [q, -1], [q, 0], [A, 0], [A, B], [0, B]]; } // Schikane: kurzer Ausschlag nach außen
  else P = [[0, 0], [A, 0], [A, B], [0, B]];
  const sw = varied && Math.random() < 0.5, out = P.map(([x, z]) => sw ? [i0 + z * sb, j0 + x * sa] : [i0 + x * sa, j0 + z * sb]); out.push([i0, j0]); return out;
}
// Rundkurs: Schleife um einen Block-Verbund, zurück zum Start
function loopRoute(maxSide) {
  const [i0, j0] = nearestNode(player.x, player.z);
  for (let t = 0; t < 400; t++) {
    // zuerst große Schleifen (4 bis maxSide Blöcke je Seite, ca. 900 bis 1600 m pro Runde), erst danach kleinere
    const lo = t < 150 ? 4 : t < 280 ? 2 : 1, span = t < 150 ? (maxSide || 7) - 3 : t < 280 ? 2 : 3, sg = () => Math.random() < 0.5 ? 1 : -1;
    const a = sg() * (lo + Math.floor(Math.random() * span)), b = sg() * (lo + Math.floor(Math.random() * span));
    const corners = loopShape(i0, j0, a, b, t < 280), nodes = [[i0, j0]]; let ok = true;
    for (let k = 1; k < corners.length && ok; k++) { let [ci, cj] = nodes[nodes.length - 1]; const [ti, tj] = corners[k];
      while ((ci !== ti || cj !== tj) && ok) { const ni = ci + Math.sign(ti - ci), nj = ci === ti ? cj + Math.sign(tj - cj) : cj;
        if (!edgesOf(ci, cj).some(([x, y]) => x === ni && y === nj)) ok = false; else { ci = ni; cj = nj; nodes.push([ci, cj]); } } }
    if (!ok) continue;
    const cps = []; for (let k = 1; k < nodes.length; k++) { const turn = corners.some(([x, y]) => x === nodes[k][0] && y === nodes[k][1]); if (turn || k % 2 === 0) cps.push(inter(...nodes[k])); }
    return { nodes: nodes.map(n => inter(...n)), cps, loop: true };
  }
  return makeRoute(14);
}
const routeLen = r => { let L = 0; for (let k = 1; k < r.nodes.length; k++) L += Math.hypot(r.nodes[k][0] - r.nodes[k - 1][0], r.nodes[k][1] - r.nodes[k - 1][1]); return L; };
// Drag-Rennen: möglichst lange Gerade ab dem Startpunkt, ohne Abbiegen
function dragRoute() {
  const [i0, j0] = nearestNode(player.x, player.z); let best = null;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let i = i0, j = j0; const nodes = [[i, j]];
    while (nodes.length < 17 && edgesOf(i, j).some(([a, b]) => a === i + di && b === j + dj)) { i += di; j += dj; nodes.push([i, j]); }
    if (!best || nodes.length > best.length) best = nodes; }
  if (best.length < 4) return makeRoute(6);
  const nodes = best.map(n => inter(...n)); return { nodes, cps: nodes.slice(1).filter((n, k, a) => k % 2 === 1 || k === a.length - 1) };
}
const LAPS = { circuit: 3, elim: 3 };
const trialTarget = (e, r) => Math.round(8 + routeLen(r) / (e.pace * 1.12));
// Zufallsstrecke, die in Sackgassen oft zu früh endet: mehrere Versuche, die erste mit mindestens 90 % der Wunschlänge gewinnt
function longRoute(len) { let best = null; for (let t = 0; t < 14; t++) { const r = makeRoute(len); if (!best || r.nodes.length > best.nodes.length) best = r; if (r.nodes.length > len * 0.9) break; } return best; }
function routeFor(rv) {
  if (rv.type === 'pursuit') return null;
  if (rv.route && rv.routeAt && Math.hypot(rv.routeAt[0] - player.x, rv.routeAt[1] - player.z) < 5) return rv.route;
  const r = rv.type === 'circuit' ? loopRoute(7) : rv.type === 'elim' ? loopRoute(6) : rv.type === 'drag' ? dragRoute() : longRoute(rv.len || 14 + Math.floor(Math.random() * 6));
  rv.route = r; rv.routeAt = [player.x, player.z]; return r;
}
function startRace(rv) {
  closeMenus();
  while (police.length) removeCop(police[0]); endPursuit(); G.raceRisk = rv.risk || 0; G.spawnT = G.raceRisk ? 4 : 1e9;
  const type = rv.type || 'sprint';
  if (type === 'pursuit') { // Verfolgungsjagd: sofort los, die Polizei ist schon da
    player.nitro = 1; Object.assign(R, { active: true, ni: null, rv, type, laps: 1, rival: null, rivals: [], cps: [], route: null, pi: 0, count: 0, t: 0, done: false, speeds: [], tl: 120, out: [], launch: 0 });
    G.spawnT = 0.5; G.heat = 1 + Math.min(1, rv.risk || 0); G.prog = 0; G.cool = 0; for (let k = 0; k < 2 + G.heat; k++) spawnCop(true); applyHeat();
    flash('VERFOLGUNG! Häng sie ab'); running = true; last = performance.now(); $('race').style.display = 'block'; return;
  }
  const route = routeFor(rv); rv.route = null;
  if (route.cps.length < (type === 'drag' ? 1 : 3)) { flash('Keine Strecke gefunden, fahr ein Stück weiter'); G.spawnT = 2; return; }
  const laps = route.loop ? LAPS[type] || 1 : 1; let cps = route.cps; for (let k = 1; k < laps; k++) cps = cps.concat(route.cps);
  const [sx, sz] = route.nodes[0], [nx, nz] = route.nodes[1], h = Math.atan2(-(nx - sx), -(nz - sz)), side = [Math.cos(h), -Math.sin(h)], back = [Math.sin(h), Math.cos(h)];
  // Gegner: einer bei Sprint, Rundkurs, Drag und Duell, drei beim Ausscheidungsrennen
  const n = type === 'elim' ? 3 : type === 'sprint' || type === 'circuit' || type === 'drag' || rv.duel || !rv.street ? 1 : 0;
  const slots = [[2.6, 0], [2.6, 8], [-2.6, 8]], rivals = [];
  for (let k = 0; k < n; k++) {
    const kind = k ? SKINDS[(SKINDS.indexOf(rv.kind) + k * 3 + 8) % SKINDS.length] : rv.kind, color = k ? PAINTS[(PAINTS.indexOf(rv.color) + k * 4 + 12) % PAINTS.length] : rv.color;
    const c = makeCar(color, false, true, kind); applyLook(c, Object.assign(defLook(color, kind), { accent: rv.accent, livery: k ? (rv.livery + k) % 3 : rv.livery, wing: k === 1 ? 2 : rv.wing, rims: rv.rims || (rv.n < 4 ? 'schwarz' : 'silber') }));
    c.max = rv.max * 1.03 * [1, 0.975, 1.015][k]; c.base = c.max; c.acc = rv.acc * 1.05; c.state = 'race'; c.ci = 0; c.col = color;
    c.nick = k ? DRIVERS[(DRIVERS.findIndex(d => d[0] === rv.name) + k * 5 + DRIVERS.length) % DRIVERS.length][1] : rv.nick;
    shadowCar(c); const [o, b] = slots[k]; c.x = sx + side[0] * o + back[0] * b; c.z = sz + side[1] * o + back[1] * b; c.h = h; rivals.push(c);
  }
  // Startaufstellung in Fahrtrichtung zum ersten Checkpoint
  player.x = n ? sx - side[0] * 2.6 : sx; player.z = n ? sz - side[1] * 2.6 : sz; player.h = h; player.speed = player.lx = player.lz = 0; player.nitro = 1;
  Object.assign(R, { active: true, ni: null, rv, type, rt: route, laps, lapN: route.cps.length, rival: rivals[0] || null, rivals, out: [], cps, route: route.nodes, pi: 0, count: 3.5, t: 0, done: false, speeds: [],
    tl: type === 'time' ? 14 : 0, target: type === 'trial' ? trialTarget(rv, route) : 0, launch: 0 });
  camera.position.set(player.x - Math.sin(h) * -6, 2, player.z - Math.cos(h) * -6);
  placeGate(); running = true; last = performance.now();
  $('race').style.display = 'block';
}
// Zielführung wie ein Head-up-Display: Abbiegepfeil mit Entfernung und ein leuchtender Pfeil vor dem Auto
const GUIDE_PATH = { straight: 'M24 42V8M12 20L24 8l12 12', left: 'M32 42V24a8 8 0 0 0-8-8H10M18 8l-8 8 8 8', right: 'M16 42V24a8 8 0 0 1 8-8h14M30 8l8 8-8 8', finish: 'M12 42V6M12 8h24l-5 7 5 7H12' };
const guideArrow = new THREE.Group(); guideArrow.visible = false; scene.add(guideArrow);
{ const sh = new THREE.Shape(); sh.moveTo(0, -1.3); sh.lineTo(0.9, 0.2); sh.lineTo(0.35, 0.2); sh.lineTo(0.35, 1.1); sh.lineTo(-0.35, 1.1); sh.lineTo(-0.35, 0.2); sh.lineTo(-0.9, 0.2); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2).scale(1.5, 1, 1.5), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.4, 1.8), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(geo, k ? m.clone() : m); a.position.z = -k * 3.6; a.position.y = 0.4 + k * 0.5; a.rotation.x = 0.75; a.scale.setScalar(1 - k * 0.15); a.renderOrder = 3; guideArrow.add(a); } guideArrow.userData.m = guideArrow.children.map(c => c.material); }
// Abbiege-Marker wie Absperrtafeln am Rennstreckenrand: eine Reihe leuchtender Winkelpfeil-Tafeln quer über der
// falschen Ausfahrt hinter der Kreuzung (zeigt in die neue Richtung) und zwei Tafeln an der Außenecke.
// Sie stehen neben bzw. hinter der Fahrlinie, verdecken also nichts. Zwei Sätze: nächste und übernächste Kurve.
const TM_TEX = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = 'rgba(12,12,16,.92)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(4, 4, 120, 120);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(30, 18); g.lineTo(62, 18); g.lineTo(104, 64); g.lineTo(62, 110); g.lineTo(30, 110); g.lineTo(72, 64); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; })();
const TM_ARROW = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
  g.beginPath(); g.moveTo(22, 14); g.lineTo(60, 14); g.lineTo(108, 64); g.lineTo(60, 114); g.lineTo(22, 114); g.lineTo(70, 64); g.closePath();
  g.lineWidth = 9; g.strokeStyle = 'rgba(10,10,14,.85)'; g.stroke(); g.fillStyle = '#fff'; g.fill();
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; })();
const TM_PANEL = new THREE.PlaneGeometry(2.1, 2.1), TM_LEG = new THREE.BoxGeometry(0.12, 0.7, 0.12), TM_LEGM = new THREE.MeshBasicMaterial({ color: 0x1c1c22 });
function makeTurnSet() {
  const g = new THREE.Group(); g.visible = false; scene.add(g); const mat = new THREE.MeshBasicMaterial({ map: TM_TEX, toneMapped: false, side: THREE.DoubleSide }), panels = [];
  for (let k = 0; k < 7; k++) { const q = new THREE.Group(), pn = new THREE.Mesh(TM_PANEL, mat); pn.position.y = 1.75; q.add(pn);
    for (const s of [-0.55, 0.55]) { const l = new THREE.Mesh(TM_LEG, TM_LEGM); l.position.set(s, 0.35, 0); q.add(l); } g.add(q); panels.push({ q, pn }); }
  const gmat = new THREE.MeshBasicMaterial({ map: TM_ARROW, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), ground = []; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(TM_PANEL, gmat); m.renderOrder = 3; g.add(m); ground.push(m); }
  g.userData = { mat: gmat, panels, ground }; return g; }
const turnSets = [makeTurnSet(), makeTurnSet()];
function placeTurnSet(T, a, b, c, kind, col, now, fade) {
  const L1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d1x = (b[0] - a[0]) / L1, d1z = (b[1] - a[1]) / L1, rx = -d1z, rz = d1x, sd = kind === 'left' ? -1 : 1;
  const yaw = Math.atan2(-d1x, -d1z), P = T.userData.panels; T.visible = true;
  // Stehende Pfeiltafeln sauber am äußeren Straßenrand (hinter der Bordsteinkante, nie auf der Fahrbahn), dazu flache Pfeile auf der Fahrspur
  P.forEach((pl, k) => { pl.q.visible = k < 5; if (k >= 5) return; const back = 13 + k * 9; pl.q.position.set(b[0] - d1x * back - rx * sd * 10.9, 0, b[1] - d1z * back - rz * sd * 10.9); pl.q.rotation.y = yaw; pl.pn.scale.x = sd; });
  const GR = T.userData.ground; GR.forEach((m, k) => { m.visible = fade >= 1; const back = 14 + k * 11; m.position.set(b[0] - d1x * back + rx * sd * 3.4, 0.14, b[1] - d1z * back + rz * sd * 3.4); m.rotation.set(-Math.PI / 2, sd * Math.PI / 4, 0, 'YXZ'); m.scale.set(-sd * 2.0, 2.0, 1); });
  const wave = 0.75 + 0.25 * Math.sin(now / 140); T.userData.mat.color.setRGB(...col.map(v => v * wave * fade));
}
function placeTurnMark(a, b, c, kind, col, now) { placeTurnSet(turnSets[0], a, b, c, kind, col, now, 1); }
function hideTurnMark() { turnSets.forEach(t => t.visible = false); }
// Navi in der freien Fahrt: feste Orte für Werkstatt und Rennen, Leuchtsäulen in der Stadt, Zielführung dorthin
const NAV = { on: false, laps: 1, route: null, ni: null, hold: null, beep: null, spot: null, chk: 0 };
let SPOT_NODES = null;
function spotNodes() {
  if (SPOT_NODES) return SPOT_NODES;
  const D = distField(6, 6), c = [];
  for (let i = 1; i < NX; i++) for (let j = 1; j < NZ; j++) if (validNode(i, j) && edgesOf(i, j).length >= 3 && D.has(i * 100 + j) && !(i === 6 && j === 6)) c.push([i, j]);
  return SPOT_NODES = c;
}
const hashStr = t => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
// Renntyp passend zum Ort: Kontrollpunkt und Zeitfahren in den Bergen (wenig Verkehr), Drag auf der Küstenautobahn,
// Rundkurs, Ausscheidung und Blitzer in der Innenstadt, Sprint überall in der Stadt
let SPOT_POOLS = null;
function spotPools() {
  if (SPOT_POOLS) return SPOT_POOLS;
  const D = distField(6, 6), ok = (i, j, n) => validNode(i, j) && edgesOf(i, j).length >= n && D.has(i * 100 + j), P = { mtn: [], coast: [], core: [] };
  for (let i = I0 + 1; i <= -6; i++) for (let j = J0 + 1; j < J1; j++) if (ok(i, j, 2)) P.mtn.push([i, j]);
  for (let j = J0 + 2; j < J1 - 2; j++) if (ok(I1, j, 2)) P.coast.push([I1, j]);
  for (const n of spotNodes()) { const d = district(n[0] - 1, n[1] - 1); if (d === 'down' || d === 'east') P.core.push(n); }
  return SPOT_POOLS = P;
}
function spotList() {
  const C = spotNodes(), P = spotPools(), used = new Set(), usedP = new Set();
  const pick = (key, type) => { const L = type === 'time' || type === 'trial' ? P.mtn : type === 'drag' ? P.coast : type === 'circuit' || type === 'elim' || type === 'speed' ? P.core : null;
    if (L && L.length) { let k = hashStr(key) % L.length, g = 0; while (usedP.has(L[k][0] * 1000 + L[k][1]) && g++ < L.length) k = (k + 5) % L.length; usedP.add(L[k][0] * 1000 + L[k][1]); return inter(...L[k]); }
    let k = hashStr(key) % C.length; while (used.has(k)) k = (k + 7) % C.length; used.add(k); return inter(...C[k]); };
  const shopN = nearestNode(inter(6, 6)[0] + CELL * 2, inter(6, 6)[1] - CELL); used.add(C.findIndex(n => n[0] === shopN[0] && n[1] === shopN[1]));
  const out = [{ kind: 'shop', label: 'Tuning-Werkstatt', pos: inter(...shopN) }];
  const LOCN = { time: SPOT_NAMES.time, trial: SPOT_NAMES.trial, drag: SPOT_NAMES.drag };
  for (const e of eventList()) { const id = e.duel ? 'duel' : e.id; if (!e.duel && LOCN[e.type]) e.spot = LOCN[e.type][hashStr(id) % LOCN[e.type].length]; out.push({ kind: e.duel ? 'duel' : 'ev', e: Object.assign(e, { id }), label: e.duel ? 'Heatlist-Duell #' + e.n : TYPE_NAME[e.type] + ' · ' + e.spot, pos: pick(id, e.duel ? null : e.type) }); }
  return out;
}
function navPath(tx, tz) {
  const [ti, tj] = nearestNode(tx, tz), D = distField(ti, tj), fx = -Math.sin(player.h), fz = -Math.cos(player.h);
  // Startknoten: in Fahrtrichtung bevorzugt, damit die Führung nicht sofort „wenden“ sagt
  const [i0, j0] = nearestNode(player.x, player.z); let st = [i0, j0], bc = Infinity;
  for (const [a, b] of [[i0, j0], ...edgesOf(i0, j0)]) { const k = a * 100 + b; if (!D.has(k)) continue; const [x, z] = inter(a, b), dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
    const cost = d + D.get(k) * CELL + (d > 6 && (dx * fx + dz * fz) / d < 0.3 ? 60 : 0); if (cost < bc) { bc = cost; st = [a, b]; } }
  const nodes = [[player.x, player.z]]; let [i, j] = st;
  for (let g = 0; g < 200; g++) { nodes.push(inter(i, j)); const d = D.get(i * 100 + j); if (!d) break; const nx = edgesOf(i, j).find(([a, b]) => D.get(a * 100 + b) === d - 1); if (!nx) break; [i, j] = nx; }
  return nodes;
}
function setNav(sp) { if (!sp) { NAV.on = false; NAV.spot = null; return; } Object.assign(NAV, { on: true, spot: sp, route: navPath(...sp.pos), ni: null, hold: null, beep: null, chk: 0 }); flash('Navi: ' + sp.label); }
function renderNav() {
  const L = $('navList'); L.innerHTML = ''; const ic = { shop: ['🔧', 'rgba(61,255,138,.2)'], ev: ['🏁', 'rgba(255,176,46,.2)'], duel: ['🔥', 'rgba(255,59,78,.2)'] };
  for (const sp of spotList()) { const d = Math.round(Math.hypot(sp.pos[0] - player.x, sp.pos[1] - player.z) * 1.35 / 10) * 10, row = document.createElement('div');
    const on = NAV.on && NAV.spot && NAV.spot.label === sp.label; row.className = 'nv' + (on ? ' on' : '');
    const sub = sp.kind === 'shop' ? 'Leistung und Optik' : sp.kind === 'duel' ? (qualOf().ready ? 'Bereit zum Duell' : 'Noch nicht qualifiziert') : 'Preisgeld ' + sp.e.reward + ' $';
    row.innerHTML = `<i style="background:${ic[sp.kind][1]}">${ic[sp.kind][0]}</i><span class="nm">${sp.label}<small>${sub} · ${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m'}</small></span>`;
    const b = document.createElement('button'); b.className = 'mb sm'; b.textContent = on ? 'Aktiv' : 'Hinfahren'; b.addEventListener('click', () => { setNav(sp); resume(); }); row.appendChild(b); L.appendChild(row); }
}
// Leuchtsäulen über den Orten (nur in der freien Fahrt)
const SPOT_COL = { shop: [0.25, 1.8, 0.6], ev: [1.9, 1.0, 0.15], duel: [1.9, 0.2, 0.3] };
const beacons = [];
// schmaler Lichtstrahl mit weichem Schein und ein weich auslaufender Ring am Boden
{ const cg = new THREE.CylinderGeometry(0.55, 0.75, 42, 16, 1, true).translate(0, 21, 0), gg = new THREE.CylinderGeometry(1.4, 1.9, 30, 16, 1, true).translate(0, 15, 0), rg = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
  const grad = canvasTex(4, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.55, 'rgba(255,255,255,.18)'); l.addColorStop(0.92, 'rgba(255,255,255,.6)'); l.addColorStop(1, 'rgba(255,255,255,.75)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  const soft = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.18)'); r.addColorStop(0.5, 'rgba(255,255,255,.05)'); r.addColorStop(0.68, 'rgba(255,255,255,.55)'); r.addColorStop(0.74, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  for (let k = 0; k < 15; k++) { const g = new THREE.Group(); g.visible = false;
    const col = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: grad, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: grad, transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); ring.position.y = 0.08; ring.renderOrder = 3;
    g.add(col, glow, ring); g.userData = { col, glow, ring }; scene.add(g); beacons.push(g); } }
let SPOTS_NOW = [], spotT = 0;
function updateSpots(now, dt) {
  const free = running && !R.active && !document.body.classList.contains('title');
  if (!free) { beacons.forEach(b => b.visible = false); $('spotBtn').style.display = 'none'; return; }
  if ((spotT -= dt) <= 0) { spotT = 1; try { SPOTS_NOW = spotList(); } catch (e) { SPOTS_NOW = []; } }
  let near = null;
  beacons.forEach((b, k) => { const sp = SPOTS_NOW[k]; b.visible = !!sp; if (!sp) return; const c = SPOT_COL[sp.kind], tgt = NAV.on && NAV.spot && NAV.spot.label === sp.label;
    b.position.set(sp.pos[0], 0, sp.pos[1]); const dP = Math.hypot(sp.pos[0] - player.x, sp.pos[1] - player.z), nearF = Math.min(1, Math.max(0.35, (dP - 8) / 60)); // nah dran: Strahl dezenter, damit er die Sicht nicht füllt
    b.userData.col.material.color.setRGB(...c.map(v => v * (tgt ? 0.8 : 0.5) * nearF)); b.userData.glow.material.color.setRGB(...c.map(v => v * 0.5 * nearF)); b.userData.col.scale.set(tgt ? 1.25 : 1, 1, tgt ? 1.25 : 1);
    b.userData.ring.material.color.setRGB(...c.map(v => v * 0.7)); b.userData.ring.material.opacity = 0.65 + 0.25 * Math.sin(now / 400); b.userData.ring.scale.setScalar(1 + 0.05 * Math.sin(now / 500));
    if (Math.hypot(sp.pos[0] - player.x, sp.pos[1] - player.z) < 16) near = sp; });
  const B = $('spotBtn');
  if (near) { B.style.display = 'block';
    if (B.dataset.k !== near.label) { B.dataset.k = near.label; B.className = 'sp-' + near.kind; /* eigene Klassen: .ev ist schon die Kachel im Renn-Menü */ const e = near.e;
      const ic = near.kind === 'shop' ? '<b>🔧</b>' : EV_ICON[near.kind === 'duel' ? 'duel' : e.type] || '', [t1, t2] = near.kind === 'shop' ? ['Tuning-Werkstatt', 'Leistung, Optik und Teile'] : near.kind === 'duel' ? ['Heatlist-Duell #' + e.n, e.name + ' „' + e.nick + '“ · ' + (qualOf().ready ? 'bereit' : 'noch nicht qualifiziert')] : [TYPE_NAME[e.type], e.spot + ' · ' + e.reward + ' $'];
      B.innerHTML = `<div class="sb"><span class="si">${ic}</span><span class="st"><b>${t1}</b><small>${t2}</small></span><span class="go">${near.kind === 'shop' ? 'BETRETEN' : 'START'}</span></div>`; }
    B.onclick = () => spotAction(near);
    if (NAV.on && NAV.spot && NAV.spot.label === near.label) { NAV.on = false; flash('Ziel erreicht: ' + near.label); } }
  else { B.style.display = 'none'; B.dataset.k = ''; }
  // vom Weg abgekommen: neu berechnen
  if (NAV.on && (NAV.chk -= dt) <= 0) { NAV.chk = 1; const N = NAV.route, k = Math.min(NAV.ni || 1, N.length - 1), a = N[k - 1], b = N[k];
    const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((player.x - a[0]) * vx + (player.z - a[1]) * vz) / L2));
    if (Math.hypot(player.x - a[0] - vx * t, player.z - a[1] - vz * t) > 20) Object.assign(NAV, { route: navPath(...NAV.spot.pos), ni: null, hold: null }); }
}
function spotAction(sp) { $('spotBtn').style.display = 'none'; NAV.on = false;
  if (sp.kind === 'shop') { openMenu(); showPanel('mTune'); return; }
  if (sp.kind === 'duel' && !qualOf().ready) { flash('Noch nicht qualifiziert: erst Quali-Rennen gewinnen'); return; }
  startEvent(sp.e); }
addEventListener('keydown', e => { if (e.code === 'KeyE' && $('spotBtn').style.display === 'block') $('spotBtn').click(); });
function updateGuide(now) {
  const S = R.active ? R : NAV, show = running && (R.active ? R.count <= 0 && !!R.route : NAV.on && !!NAV.route); $('guide').style.display = show ? 'flex' : 'none'; guideArrow.visible = false; /* keine Pfeile in der Bildmitte: Entfernung bleibt, Richtung zeigen die Pfeiltafeln */ if (!show) { hideTurnMark(); R.hold = NAV.hold = null; return; }
  const N = S.route, loop = S.laps > 1, n = N.length;
  if (S.ni == null) S.ni = 1;
  for (let t = 0; t < 3; t++) { const [x, z] = N[S.ni % n]; if (Math.hypot(player.x - x, player.z - z) < 15 && (loop || S.ni < n - 1)) S.ni++; else break; }
  const at = k => N[loop ? ((k % (n - 1)) + (n - 1)) % (n - 1) : Math.min(k, n - 1)];
  let dist = Math.hypot(at(S.ni)[0] - player.x, at(S.ni)[1] - player.z), kind = 'straight', ta = null, tb = null, tc = null;
  for (let k = S.ni; k < S.ni + 12; k++) {
    if (!loop && k >= n - 1) { kind = 'finish'; break; }
    const a = at(k - 1), b = at(k), c = at(k + 1), d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = c[0] - b[0], d2z = c[1] - b[1];
    const cr = d1x * d2z - d1z * d2x; if (Math.abs(cr) > 1) { kind = cr > 0 ? 'right' : 'left'; ta = a; tb = b; tc = c; break; }
    dist += Math.hypot(c[0] - b[0], c[1] - b[1]);
  }
  if (kind === 'finish') { const e = N[n - 1]; dist = Math.hypot(e[0] - player.x, e[1] - player.z); }
  // Kurve, die gerade gefahren wird, festhalten, bis das Auto in die neue Richtung zeigt
  const fx = -Math.sin(player.h), fz = -Math.cos(player.h), v = Math.max(0, player.speed);
  if (S.hold) { const H = S.hold, L = Math.hypot(H.c[0] - H.b[0], H.c[1] - H.b[1]) || 1, al = (fx * (H.c[0] - H.b[0]) + fz * (H.c[1] - H.b[1])) / L;
    if (al > 0.93 || Math.hypot(player.x - H.b[0], player.z - H.b[1]) > 30) S.hold = null; else { kind = H.kind; ta = H.a; tb = H.b; tc = H.c; dist = 0; } }
  let state = kind === 'straight' ? '' : 'near', vs = 0;
  if (tb) {
    dist = S.hold ? 0 : Math.hypot(tb[0] - player.x, tb[1] - player.z);
    const L1 = Math.hypot(tb[0] - ta[0], tb[1] - ta[1]) || 1, L2 = Math.hypot(tc[0] - tb[0], tc[1] - tb[1]) || 1;
    const cosT = ((tb[0] - ta[0]) * (tc[0] - tb[0]) + (tb[1] - ta[1]) * (tc[1] - tb[1])) / (L1 * L2);
    vs = 21 + Math.max(0, cosT) * 24; // ca. 75 km/h für 90°, mehr bei flachen Kurven
    const brakeD = Math.max(0, (v * v - vs * vs) / (2 * 18)) + v * 0.8;
    if (dist < 19 || S.hold) { state = 'now'; if (!S.hold) S.hold = { a: ta, b: tb, c: tc, kind }; }
    else if (v > vs + 1.5 && dist - 10 < brakeD) state = 'brake';
    else if (dist > 160) state = '';
  }
  const m = Math.round(dist * 1.35 / 10) * 10, G2 = $('guide');
  $('gPath').setAttribute('d', GUIDE_PATH[kind]);
  const turnTxt = kind === 'left' ? 'links' : 'rechts';
  if (state === 'now') { $('gDist').textContent = 'JETZT ' + turnTxt.toUpperCase(); $('gText').textContent = 'Einlenken!'; }
  else if (state === 'brake') { $('gDist').textContent = 'BREMSEN'; $('gText').textContent = 'auf ' + Math.round(vs * 3.6 / 5) * 5 + ' km/h · ' + turnTxt + ' in ' + m + ' m'; }
  else { $('gDist').textContent = m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'; $('gText').textContent = { straight: 'Geradeaus', left: 'Links abbiegen', right: 'Rechts abbiegen', finish: R.active ? 'Ziellinie' : NAV.spot.label }[kind]; }
  G2.classList.toggle('near', state === 'near'); G2.classList.toggle('brake', state === 'brake'); G2.classList.toggle('now', state === 'now');
  // Balken zählt die letzten 150 m bis zum Abbiegepunkt herunter
  $('gFill').style.width = (tb ? (state === 'now' ? 100 : Math.max(0, Math.min(100, 100 - dist / 1.5))) : 0) + '%';
  const col = state === 'now' ? [0.3, 1.8, 0.6] : state === 'brake' ? [1.9, 0.25, 0.3] : [1.8, 1.0, 0.2];
  if (tb && dist < 220) placeTurnMark(ta, tb, tc, kind, col, now); else hideTurnMark();
  // übernächste Kurve schon vorab markieren (gedimmt), damit Kombinationen lesbar sind
  turnSets[1].visible = false;
  if (tb && dist < 220) { const k0 = N.findIndex(q => q === tb); let acc = 0;
    for (let k = Math.max(k0 + 1, 1); k0 >= 0 && k < k0 + 8; k++) { if (!loop && k >= n - 1) break; const a2 = at(k - 1), b2 = at(k), c2 = at(k + 1);
      acc += Math.hypot(b2[0] - a2[0], b2[1] - a2[1]); if (acc > 180) break;
      const cr = (b2[0] - a2[0]) * (c2[1] - b2[1]) - (b2[1] - a2[1]) * (c2[0] - b2[0]);
      if (Math.abs(cr) > 1) { placeTurnSet(turnSets[1], a2, b2, c2, cr > 0 ? 'right' : 'left', [1.8, 1.0, 0.2], now, 0.6); break; } } }
  if (state === 'brake' && !S.beep || state === 'now' && S.beep !== 'now') { S.beep = state; try { sfx.tick && sfx.tick(state === 'now'); } catch (e) {} } else if (state !== 'brake' && state !== 'now') S.beep = null;
  // 3D-Pfeil vor dem Auto: zeigt kurz vor der Kurve schon in die neue Richtung
  const px = player.rx ?? player.x, pz = player.rz ?? player.z, ph = player.rh ?? player.h, gx = -Math.sin(ph), gz = -Math.cos(ph);
  const ax = px + gx * 17, az = pz + gz * 17, [tx, tz] = tb && dist < 45 ? tc : at(S.ni);
  guideArrow.visible = false;
  guideArrow.position.set(ax, 0.35 + Math.sin(now / 250) * 0.06, az); guideArrow.rotation.y = Math.atan2(-(tx - ax), -(tz - az));
  const pulse = 0.55 + 0.3 * (0.5 + 0.5 * Math.sin(now / 160)), ac = state ? col : [0.25, 1.4, 1.8]; guideArrow.userData.m.forEach((mm, k) => { mm.opacity = pulse * (1 - k * 0.25); mm.color.setRGB(...ac); });
}
const TYPE_NAME = { sprint: 'Sprint', circuit: 'Rundkurs', speed: 'Blitzer-Jagd', time: 'Kontrollpunkt', elim: 'Ausscheidung', trial: 'Zeitfahren', drag: 'Drag-Rennen', pursuit: 'Verfolgungsjagd' };
const raceProg = (c, idx) => { const k = Math.min(idx, R.cps.length - 1), [x, z] = R.cps[k]; return idx * 1000 - Math.hypot(c.x - x, c.z - z); };
const racePos = () => { const me = raceProg(player, R.pi); return 1 + R.rivals.filter(c => raceProg(c, c.ci) > me).length; };
const lapOf = idx => Math.min(R.laps, 1 + Math.floor(idx / R.lapN));
// große Platzanzeige links oben, nur in Rennen mit Gegnern
let POS_LAST = '';
function posHud() {
  const el = $('rpos'), on = R.active && R.rivals.length > 0 && R.count <= 0;
  if (!on) { if (el.style.display !== 'none') { el.style.display = 'none'; POS_LAST = ''; } return; }
  const all = R.rivals.length + 1, pos = racePos(), key = pos + '/' + all;
  el.style.display = 'block'; if (key === POS_LAST) return;
  el.className = ''; void el.offsetWidth; el.className = (pos === 1 ? 'lead' : pos === all ? 'last' : '') + (POS_LAST ? ' pop' : ''); POS_LAST = key;
  el.innerHTML = `<small>POSITION</small><b>${pos}</b><span>/${all}</span>`;
}
function raceHud() {
  const rv = R.rv, cp = `Tor ${Math.min(R.pi + 1, R.cps.length)}/${R.cps.length}`, ok = c => c ? '#7dffa8' : '#ff5060';
  if (R.type === 'pursuit') { const esc = escapeTime(), sec = Math.max(0, R.tl);
    return `<b>Verfolgungsjagd</b> · Stufe ${G.heat} · Abhängen <span style="color:${ok(G.cool > 0)}">${Math.min(G.cool, esc).toFixed(1)}/${esc.toFixed(0)} s</span> · <span style="color:${ok(sec > 20)}">${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}</span>`; }
  if (R.type === 'speed') { const avg = R.speeds.length ? Math.round(R.speeds.reduce((a, b) => a + b, 0) / R.speeds.length) : 0; return `<b>Blitzer-Jagd</b> · ${cp} · Schnitt <span style="color:${avg >= rv.target ? '#7dffa8' : '#ffc46a'}">${avg} km/h</span> · Ziel ${rv.target}`; }
  if (R.type === 'time') return `<b>Kontrollpunkt</b> · ${cp} · <span style="color:${ok(R.tl > 5)}">${Math.max(0, R.tl).toFixed(1)} s</span>`;
  if (R.type === 'trial') { const best = (SAVE.best || {})[rv.id]; return `<b>Zeitfahren</b> · ${cp} · <span style="color:${ok(R.t <= R.target)}">${R.t.toFixed(1)} s</span> · Ziel ${R.target} s${best ? ' · Bestzeit ' + best.toFixed(1) + ' s' : ''}`; }
  if (R.type === 'drag') { const pos = racePos(); return `<b>Drag · ${rv.nick}</b> · ${kmh(Math.abs(player.speed))} km/h · ${R.t.toFixed(2)} s`; }
  const pos = racePos(), all = R.rivals.length + 1, lap = R.laps > 1 ? ` · Runde ${lapOf(R.pi)}/${R.laps}` : '';
  if (R.type === 'elim') return `<b>Ausscheidung</b>${lap} · ${cp} · Noch ${all} im Rennen${pos === all && all > 1 ? ' · <span style="color:#ff5060">fliegt raus!</span>' : ''}`;
  return `<b>${rv.name} „${rv.nick}“</b>${lap} · ${cp} · ${R.t.toFixed(1)} s`;
}
function dropRival(c) { scene.remove(c.g); mirror.remove(c.mg); R.rivals.splice(R.rivals.indexOf(c), 1); R.rival = R.rivals[0] || null; }
function endRace(win) {
  const rv = R.rv, type = R.type; R.active = false; gate.visible = false; $('race').style.display = 'none'; posHud();
  while (R.rivals.length) dropRival(R.rivals[0]);
  if (type === 'pursuit' && win !== true) endPursuit();
  G.spawnT = 3;
  G.raceRisk = 0;
  if (win === null) { flash('Rennen abgebrochen'); return; }
  if (rv.street) {
    if (!win) { save(); flash({ speed: 'Zu langsam an den Blitzern. Nochmal!', time: 'Zeit abgelaufen. Nochmal!', trial: 'Zu langsam: ' + R.t.toFixed(1) + ' s (Ziel ' + R.target + ' s). Nochmal!', pursuit: 'Die Polizei hat dich. Nochmal!', elim: 'Ausgeschieden. Versuch es nochmal!', drag: 'Knapp verloren. Nochmal!' }[type] || rv.nick + ' war schneller. Versuch es nochmal!'); return; }
    let extra = '';
    if (type === 'trial') { SAVE.best = SAVE.best || {}; const b = SAVE.best[rv.id]; if (!b || R.t < b) { SAVE.best[rv.id] = R.t; extra = ' · Neue Bestzeit ' + R.t.toFixed(1) + ' s'; } }
    const won = SAVE.sw[rv.t] = SAVE.sw[rv.t] || [], again = won.includes(rv.id), pay = again ? Math.round(rv.reward / 2) : rv.reward;
    if (!again) won.push(rv.id); G.money += pay; save(); flash((type === 'pursuit' ? 'ENTKOMMEN! +' : 'SIEG! +') + pay + ' $' + extra);
    setTimeout(storyCheck, 1500); return;
  }
  if (win) {
    G.money += rv.reward; if (SAVE.beaten < HL + 1 - rv.n) SAVE.beaten = HL + 1 - rv.n;
    const id = 'r' + rv.id; if (!SAVE.owned.includes(id)) SAVE.owned.push(id);
    save(); flash('SIEG! +' + rv.reward + ' $ · ' + rv.car + ' gewonnen');
    setTimeout(() => story('beat' + rv.id), 1500);
  } else { save(); flash(rv.nick + ' war schneller. Versuch es nochmal!'); }
}
function raceStep(dt) {
  if (R.type === 'pursuit') { R.t += dt; if ((R.tl -= dt) <= 0) { R.done = true; endRace(false); } return; }
  if (R.count > 0) { const before = Math.ceil(R.count); R.count -= dt; const now = Math.ceil(R.count);
    // Drag: wer kurz vor „LOS“ schon Gas gibt, erwischt den perfekten Start
    if (R.type === 'drag' && keys.gas && R.count < 0.45 && !R.launch) R.launch = 1;
    if (now !== before) flash(now > 0 ? String(now) : 'LOS!'); player.thr = 0; player.speed = 0; for (const c of R.rivals) c.speed = 0;
    if (R.count <= 0 && R.launch) { player.speed = 9; player.nitro = 1; flash('PERFEKTER START!'); }
    return; }
  R.t += dt;
  if (R.type === 'time' && (R.tl -= dt) <= 0) { R.done = true; return endRace(false); }
  const [px, pz] = R.cps[R.pi]; if (Math.hypot(player.x - px, player.z - pz) < 16) {
    if (R.type === 'speed') { const v = kmh(Math.abs(player.speed)); R.speeds.push(v); flash('Blitzer: ' + v + ' km/h'); sfx.thud(1); }
    else sfx.thud(2);
    R.pi++;
    if (R.type === 'time' && R.pi < R.cps.length) { const [qx, qz] = R.cps[R.pi], d = Math.hypot(qx - px, qz - pz); R.tl += d / R.rv.pace; }
    if (R.pi >= R.cps.length) { R.done = true;
      if (R.type === 'speed') return endRace(R.speeds.reduce((a, b) => a + b, 0) / R.speeds.length >= R.rv.target);
      if (R.type === 'time') return endRace(true);
      if (R.type === 'trial') return endRace(R.t <= R.target);
      return endRace(R.rivals.every(c => c.ci < R.cps.length)); }
    if (R.type === 'elim' && R.pi % R.lapN === 0) flash('Runde ' + lapOf(R.pi) + '/' + R.laps);
    placeGate(); }
  // Ausscheidung: am Ende jeder Runde fliegt raus, wer als Letzter über die Linie kommt
  if (R.type === 'elim') { const L = R.out.length + 1, need = L * R.lapN;
    if (L < R.laps) { const racers = [{ p: true, i: R.pi }, ...R.rivals.map(c => ({ c, i: c.ci }))], behind = racers.filter(r => r.i < need);
      if (behind.length === 1) { const r = behind[0]; if (r.p) { R.done = true; flash('Letzter in Runde ' + L + '!'); return endRace(false); }
        R.out.push(r.c.nick); flash(r.c.nick + ' ist ausgeschieden!'); dropRival(r.c); } } }
  for (const c of R.rivals.slice()) {
    if (c.ci < R.cps.length) { const [rx, rz] = R.cps[c.ci], d = Math.hypot(c.x - rx, c.z - rz);
      if (d < 16) { c.ci++; c.bestD = 1e9; c.noProg = 0; }
      else if (d < (c.bestD || 1e9) - 2) { c.bestD = d; c.noProg = 0; }
      else if ((c.noProg = (c.noProg || 0) + dt) > 5 && Math.hypot(c.x - player.x, c.z - player.z) > 50) {
        const prev = c.ci ? R.cps[c.ci - 1] : [c.x, c.z]; c.x = prev[0]; c.z = prev[1]; c.h = Math.atan2(-(rx - c.x), -(rz - c.z)); c.speed = c.lx = c.lz = 0; c.rev = 0; c.noProg = 0; c.bestD = 1e9; } }
    if (c.ci >= R.cps.length && !R.done) { R.done = true; return endRace(false); }
    const gap = raceProg(c, c.ci) - raceProg(player, R.pi);
    c.max = c.base * (R.type === 'drag' ? 1 : gap < -90 ? 1.09 : gap > 300 ? 0.97 : 1);
  }
}

