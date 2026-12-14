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
const R = { active: false };
function placeGate() {
  const k = R.pi, [x, z] = R.cps[k], [px, pz] = k ? R.cps[k - 1] : [player.x, player.z];
  gate.position.set(x, 0, z); gate.rotation.y = Math.abs(x - px) > Math.abs(z - pz) ? Math.PI / 2 : 0; gate.visible = true;
  gate.userData.ban.material = k === R.cps.length - 1 ? gate.userData.fm : gate.userData.bm;
}
// Rundkurs: Schleife um einen Block-Verbund, zurück zum Start
function loopRoute() {
  const [i0, j0] = nearestNode(player.x, player.z);
  for (let t = 0; t < 40; t++) {
    const a = (Math.random() < 0.5 ? 1 : -1) * (2 + Math.floor(Math.random() * 2)), b = (Math.random() < 0.5 ? 1 : -1) * (2 + Math.floor(Math.random() * 2));
    const corners = [[i0, j0], [i0 + a, j0], [i0 + a, j0 + b], [i0, j0 + b], [i0, j0]], nodes = [[i0, j0]]; let ok = true;
    for (let k = 1; k < corners.length && ok; k++) { let [ci, cj] = nodes[nodes.length - 1]; const [ti, tj] = corners[k];
      while ((ci !== ti || cj !== tj) && ok) { const ni = ci + Math.sign(ti - ci), nj = ci === ti ? cj + Math.sign(tj - cj) : cj;
        if (!edgesOf(ci, cj).some(([x, y]) => x === ni && y === nj)) ok = false; else { ci = ni; cj = nj; nodes.push([ci, cj]); } } }
    if (!ok) continue;
    const cps = []; for (let k = 1; k < nodes.length; k++) { const turn = corners.some(([x, y]) => x === nodes[k][0] && y === nodes[k][1]); if (turn || k % 2 === 0) cps.push(inter(...nodes[k])); }
    return { nodes: nodes.map(n => inter(...n)), cps };
  }
  return makeRoute(14);
}
const routeLen = r => { let L = 0; for (let k = 1; k < r.nodes.length; k++) L += Math.hypot(r.nodes[k][0] - r.nodes[k - 1][0], r.nodes[k][1] - r.nodes[k - 1][1]); return L; };
function routeFor(rv) {
  if (rv.route && rv.routeAt && Math.hypot(rv.routeAt[0] - player.x, rv.routeAt[1] - player.z) < 5) return rv.route;
  const r = rv.type === 'circuit' ? loopRoute() : makeRoute(rv.len || 14 + Math.floor(Math.random() * 6));
  rv.route = r; rv.routeAt = [player.x, player.z]; return r;
}
function startRace(rv) {
  closeMenus();
  while (police.length) removeCop(police[0]); endPursuit(); G.raceRisk = rv.risk || 0; G.spawnT = G.raceRisk ? 4 : 1e9;
  const type = rv.type || 'sprint', route = routeFor(rv); rv.route = null;
  if (route.cps.length < 3) { flash('Keine Strecke gefunden, fahr ein Stück weiter'); G.spawnT = 2; return; }
  const laps = type === 'circuit' ? 2 : 1, cps = laps === 2 ? route.cps.concat(route.cps) : route.cps;
  const [sx, sz] = route.nodes[0], [nx, nz] = route.nodes[1], h = Math.atan2(-(nx - sx), -(nz - sz)), side = [Math.cos(h), -Math.sin(h)];
  let c = null;
  if (type === 'sprint' || type === 'circuit') {
    c = makeCar(rv.color, false, true, rv.kind); applyLook(c, Object.assign(defLook(rv.color, rv.kind), { accent: rv.accent, livery: rv.livery, wing: rv.wing, rims: rv.rims || (rv.n < 4 ? 'schwarz' : 'silber') })); c.max = rv.max; c.base = rv.max; c.acc = rv.acc; c.state = 'race'; c.ci = 0;
    shadowCar(c); c.x = sx + side[0] * 2.6; c.z = sz + side[1] * 2.6; c.h = h;
  }
  // Startaufstellung in Fahrtrichtung zum ersten Checkpoint
  player.x = c ? sx - side[0] * 2.6 : sx; player.z = c ? sz - side[1] * 2.6 : sz; player.h = h; player.speed = player.lx = player.lz = 0; player.nitro = 1;
  Object.assign(R, { active: true, ni: null, rv, type, laps, rival: c, cps, route: route.nodes, pi: 0, count: 3.5, t: 0, done: false, speeds: [], tl: type === 'time' ? 14 : 0 });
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
// Abbiege-Marker an der Kurve: Leuchttafel mit Winkelpfeilen hinter der Kreuzung und Pfeilspur auf der Straße
const turnMark = new THREE.Group(); turnMark.visible = false; scene.add(turnMark);
{ const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = 'rgba(10,10,14,.85)'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
  g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const x = 40 + i * 120; g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 40, 18); g.lineTo(x + 86, 64); g.lineTo(x + 40, 110); g.lineTo(x, 110); g.lineTo(x + 46, 64); g.closePath(); g.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, side: THREE.DoubleSide }));
  board.position.y = 2.8; turnMark.add(board); turnMark.userData.board = board;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.3, 0.25), new THREE.MeshBasicMaterial({ color: 0x222228 })); post.position.y = 0.85; post.scale.y = 0.75; turnMark.add(post);
  const sh = new THREE.Shape(); sh.moveTo(0, 1.1); sh.lineTo(1.3, -0.3); sh.lineTo(0.8, -0.3); sh.lineTo(0, 0.5); sh.lineTo(-0.8, -0.3); sh.lineTo(-1.3, -0.3); sh.closePath();
  const cg = new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2); turnMark.userData.trail = [];
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); c.renderOrder = 3; scene.add(c); c.visible = false; turnMark.userData.trail.push(c); } }
function placeTurnMark(a, b, c, kind, col, now) {
  const L1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, L2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
  const d1x = (b[0] - a[0]) / L1, d1z = (b[1] - a[1]) / L1, d2x = (c[0] - b[0]) / L2, d2z = (c[1] - b[1]) / L2;
  turnMark.visible = true; turnMark.position.set(b[0] + d1x * 7, 0, b[1] + d1z * 7); turnMark.rotation.y = Math.atan2(-d1x, -d1z);
  const bd = turnMark.userData.board; bd.scale.x = kind === 'left' ? -1 : 1; bd.material.color.setRGB(...col);
  // Pfeilspur entlang der Kurvenlinie (Bezier von 12 m davor über die Kreuzung bis 12 m danach)
  const p0 = [b[0] - d1x * 12, b[1] - d1z * 12], p2 = [b[0] + d2x * 12, b[1] + d2z * 12];
  turnMark.userData.trail.forEach((m, i) => { const t = i / 8, u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], z = u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1];
    const tx = 2 * u * (b[0] - p0[0]) + 2 * t * (p2[0] - b[0]), tz = 2 * u * (b[1] - p0[1]) + 2 * t * (p2[1] - b[1]);
    m.visible = true; m.position.set(x, 0.32, z); m.rotation.y = Math.atan2(-tx, -tz);
    const wave = 0.5 + 0.5 * Math.sin(now / 90 - i * 0.9); m.material.color.setRGB(...col); m.material.opacity = 0.35 + 0.6 * wave; });
}
function hideTurnMark() { turnMark.visible = false; turnMark.userData.trail.forEach(m => m.visible = false); }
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
function spotList() {
  const C = spotNodes(), used = new Set(), pick = key => { let k = hashStr(key) % C.length; while (used.has(k)) k = (k + 7) % C.length; used.add(k); return inter(...C[k]); };
  const shopN = nearestNode(inter(6, 6)[0] + CELL * 2, inter(6, 6)[1] - CELL); used.add(C.findIndex(n => n[0] === shopN[0] && n[1] === shopN[1]));
  const out = [{ kind: 'shop', label: 'Tuning-Werkstatt', pos: inter(...shopN) }];
  for (const e of eventList()) { const id = e.duel ? 'duel' : e.id; out.push({ kind: e.duel ? 'duel' : 'ev', e: Object.assign(e, { id }), label: e.duel ? 'Heatlist-Duell #' + e.n : TYPE_NAME[e.type] + ' · ' + e.spot, pos: pick(id) }); }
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
{ const cg = new THREE.CylinderGeometry(2.2, 2.2, 70, 20, 1, true).translate(0, 35, 0), rg = new THREE.RingGeometry(3.2, 4.2, 32).rotateX(-Math.PI / 2);
  const grad = canvasTex(4, 64, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.75, 'rgba(255,255,255,.35)'); l.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  for (let k = 0; k < 11; k++) { const g = new THREE.Group(); g.visible = false;
    const col = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: grad, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); ring.position.y = 0.3; ring.renderOrder = 3;
    g.add(col, ring); g.userData = { col, ring }; scene.add(g); beacons.push(g); } }
let SPOTS_NOW = [], spotT = 0;
function updateSpots(now, dt) {
  const free = running && !R.active && !document.body.classList.contains('title');
  if (!free) { beacons.forEach(b => b.visible = false); $('spotBtn').style.display = 'none'; return; }
  if ((spotT -= dt) <= 0) { spotT = 1; try { SPOTS_NOW = spotList(); } catch (e) { SPOTS_NOW = []; } }
  let near = null;
  beacons.forEach((b, k) => { const sp = SPOTS_NOW[k]; b.visible = !!sp; if (!sp) return; const c = SPOT_COL[sp.kind], tgt = NAV.on && NAV.spot && NAV.spot.label === sp.label;
    b.position.set(sp.pos[0], 0, sp.pos[1]); b.userData.col.material.color.setRGB(...c.map(v => v * (tgt ? 1 : 0.55))); b.userData.col.scale.set(tgt ? 1.3 : 1, 1, tgt ? 1.3 : 1);
    b.userData.ring.material.color.setRGB(...c); b.userData.ring.material.opacity = 0.5 + 0.4 * Math.sin(now / 200); b.userData.ring.scale.setScalar(1 + 0.15 * Math.sin(now / 300));
    if (Math.hypot(sp.pos[0] - player.x, sp.pos[1] - player.z) < 16) near = sp; });
  const B = $('spotBtn');
  if (near) { B.style.display = 'block'; B.className = near.kind; B.textContent = near.kind === 'shop' ? '🔧 Werkstatt betreten' : near.kind === 'duel' ? '🔥 Duell starten' : '🏁 ' + near.label + ' starten'; B.onclick = () => spotAction(near);
    if (NAV.on && NAV.spot && NAV.spot.label === near.label) { NAV.on = false; flash('Ziel erreicht: ' + near.label); } }
  else B.style.display = 'none';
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
  const S = R.active ? R : NAV, show = running && (R.active ? R.count <= 0 : NAV.on && !!NAV.route); $('guide').style.display = show ? 'flex' : 'none'; guideArrow.visible = show; if (!show) { hideTurnMark(); R.hold = NAV.hold = null; return; }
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
  else { $('gDist').textContent = m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'; $('gText').textContent = { straight: 'Geradeaus', left: 'Links abbiegen', right: 'Rechts abbiegen', finish: R.active ? 'Ziel' : NAV.spot.label }[kind]; }
  G2.classList.toggle('near', state === 'near'); G2.classList.toggle('brake', state === 'brake'); G2.classList.toggle('now', state === 'now');
  // Balken zählt die letzten 150 m bis zum Abbiegepunkt herunter
  $('gFill').style.width = (tb ? (state === 'now' ? 100 : Math.max(0, Math.min(100, 100 - dist / 1.5))) : 0) + '%';
  const col = state === 'now' ? [0.3, 1.8, 0.6] : state === 'brake' ? [1.9, 0.25, 0.3] : [1.8, 1.0, 0.2];
  if (tb && dist < 170) placeTurnMark(ta, tb, tc, kind, col, now); else hideTurnMark();
  if (state === 'brake' && !S.beep || state === 'now' && S.beep !== 'now') { S.beep = state; try { sfx.tick && sfx.tick(state === 'now'); } catch (e) {} } else if (state !== 'brake' && state !== 'now') S.beep = null;
  // 3D-Pfeil vor dem Auto: zeigt kurz vor der Kurve schon in die neue Richtung
  const px = player.rx ?? player.x, pz = player.rz ?? player.z, ph = player.rh ?? player.h, gx = -Math.sin(ph), gz = -Math.cos(ph);
  const ax = px + gx * 17, az = pz + gz * 17, [tx, tz] = tb && dist < 45 ? tc : at(S.ni);
  guideArrow.visible = !(tb && dist < 30);
  guideArrow.position.set(ax, 0.35 + Math.sin(now / 250) * 0.06, az); guideArrow.rotation.y = Math.atan2(-(tx - ax), -(tz - az));
  const pulse = 0.55 + 0.3 * (0.5 + 0.5 * Math.sin(now / 160)), ac = state ? col : [0.25, 1.4, 1.8]; guideArrow.userData.m.forEach((mm, k) => { mm.opacity = pulse * (1 - k * 0.25); mm.color.setRGB(...ac); });
}
const TYPE_NAME = { sprint: 'Sprint', circuit: 'Rundkurs', speed: 'Blitzer-Jagd', time: 'Zeitjagd' };
function raceHud() {
  const rv = R.rv, cp = `Tor ${Math.min(R.pi + 1, R.cps.length)}/${R.cps.length}`;
  if (R.type === 'speed') { const avg = R.speeds.length ? Math.round(R.speeds.reduce((a, b) => a + b, 0) / R.speeds.length) : 0; return `<b>Blitzer-Jagd</b> · ${cp} · Schnitt <span style="color:${avg >= rv.target ? '#7dffa8' : '#ffc46a'}">${avg} km/h</span> · Ziel ${rv.target}`; }
  if (R.type === 'time') return `<b>Zeitjagd</b> · ${cp} · <span style="color:${R.tl > 5 ? '#7dffa8' : '#ff5060'}">${Math.max(0, R.tl).toFixed(1)} s</span>`;
  const pos = raceProg(player, R.pi) >= raceProg(R.rival, R.rival.ci) ? 1 : 2, lap = R.laps > 1 ? ` · Runde ${Math.min(2, 1 + Math.floor(R.pi / (R.cps.length / 2)))}/2` : '';
  return `<b>${rv.name} „${rv.nick}“</b>${lap} · ${cp} · <span style="color:${pos === 1 ? '#7dffa8' : '#ff5060'}">Platz ${pos}</span> · ${R.t.toFixed(1)} s`;
}
function endRace(win) {
  const rv = R.rv; R.active = false; gate.visible = false; $('race').style.display = 'none';
  if (R.rival) { scene.remove(R.rival.g); mirror.remove(R.rival.mg); R.rival = null; }
  G.spawnT = 3;
  G.raceRisk = 0;
  if (win === null) { flash('Rennen abgebrochen'); return; }
  if (rv.street) {
    if (!win) { save(); flash(R.type === 'speed' ? 'Zu langsam an den Blitzern. Nochmal!' : R.type === 'time' ? 'Zeit abgelaufen. Nochmal!' : rv.nick + ' war schneller. Versuch es nochmal!'); return; }
    const won = SAVE.sw[rv.t] = SAVE.sw[rv.t] || [], again = won.includes(rv.id), pay = again ? Math.round(rv.reward / 2) : rv.reward;
    if (!again) won.push(rv.id); G.money += pay; save(); flash('SIEG! +' + pay + ' $');
    setTimeout(storyCheck, 1500); return;
  }
  if (win) {
    G.money += rv.reward; if (SAVE.beaten < HL + 1 - rv.n) SAVE.beaten = HL + 1 - rv.n;
    const id = 'r' + rv.id; if (!SAVE.owned.includes(id)) SAVE.owned.push(id);
    save(); flash('SIEG! +' + rv.reward + ' $ · ' + rv.car + ' gewonnen');
    setTimeout(() => story('beat' + rv.id), 1500);
  } else { save(); flash(rv.nick + ' war schneller. Versuch es nochmal!'); }
}
const raceProg = (c, idx) => { const k = Math.min(idx, R.cps.length - 1), [x, z] = R.cps[k]; return idx * 1000 - Math.hypot(c.x - x, c.z - z); };
function raceStep(dt) {
  const c = R.rival;
  if (R.count > 0) { const before = Math.ceil(R.count); R.count -= dt; const now = Math.ceil(R.count);
    if (now !== before) flash(now > 0 ? String(now) : 'LOS!'); player.thr = 0; player.speed = 0; if (c) c.speed = 0; return; }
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
      return endRace(c.ci < R.cps.length); }
    placeGate(); }
  if (!c) return;
  if (c.ci < R.cps.length) { const [rx, rz] = R.cps[c.ci], d = Math.hypot(c.x - rx, c.z - rz);
    if (d < 16) { c.ci++; c.bestD = 1e9; c.noProg = 0; }
    else if (d < (c.bestD || 1e9) - 2) { c.bestD = d; c.noProg = 0; }
    else if ((c.noProg = (c.noProg || 0) + dt) > 5 && Math.hypot(c.x - player.x, c.z - player.z) > 50) {
      const prev = c.ci ? R.cps[c.ci - 1] : [c.x, c.z]; c.x = prev[0]; c.z = prev[1]; c.h = Math.atan2(-(rx - c.x), -(rz - c.z)); c.speed = c.lx = c.lz = 0; c.rev = 0; c.noProg = 0; c.bestD = 1e9; } }
  if (c.ci >= R.cps.length && !R.done) { R.done = true; return endRace(false); }
  const gap = raceProg(c, c.ci) - raceProg(player, R.pi);
  c.max = R.rv.max * (gap < -120 ? 1.07 : gap > 220 ? 0.94 : 1);
}

