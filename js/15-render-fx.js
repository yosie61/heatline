// ---------------------------------------------------------------- Anzeige
const heatEls = [...$('heat').children], mapC = $('map').getContext('2d');
function hud() {
  $('kmh').textContent = Math.round(Math.abs(player.speed) * 3.6);
  $('nitro').style.width = (player.nitro * 100) + '%';
  { const n = Math.max(0, Math.min(1, player.nitro)), bN = $('bN'); $('nRing').style.strokeDashoffset = (100 - n * 100).toFixed(1); bN.classList.toggle('full', n > 0.98); bN.classList.toggle('empty', n < 0.05); }
  $('money').textContent = G.money + ' $';
  const blink = (G.t % 0.5) < 0.25;
  heatEls.forEach((e, i) => e.style.background = i < G.heat ? (blink ? '#ff1a2a' : '#2a4dff') : i === G.heat && G.heat ? `rgba(255,255,255,${0.14 + G.prog * 0.5})` : '');
  $('escW').style.visibility = G.heat ? 'visible' : 'hidden';
  $('esc').style.width = (G.heat ? G.cool / escapeTime() * 100 : 0) + '%';
  $('bounty').textContent = G.heat ? 'Kopfgeld: ' + Math.floor(G.bounty) + ' $' : '';
  const st = $('status');
  if (G.heat) {
    if (G.bust > 0.05) { st.textContent = 'Festnahme droht! Fahr weiter!'; st.style.color = '#ff5060'; }
    else if (G.cool > 0.05) { st.textContent = 'Versteckt … bleib außer Sicht'; st.style.color = '#3fe0ff'; }
    else { st.textContent = 'VERFOLGUNG'; st.style.color = '#ff3fa4'; }
  } else { st.textContent = G.driftS > 1 ? 'Drift ' + Math.floor(G.driftS) : ''; st.style.color = '#ff3fa4'; }
  // Minikarte
  const W = 320, s = W / 230; mapC.clearRect(0, 0, W, W); mapC.save(); mapC.translate(W / 2, W / 2); mapC.rotate(player.h); mapC.scale(s, s); mapC.translate(-player.x, -player.z);
  const nb = (x0, z0, x1, z1) => x1 > player.x - 160 && x0 < player.x + 160 && z1 > player.z - 160 && z0 < player.z + 160; // nur, was auf die Karte passt
  { const B = mapBase(), sx = Math.max(0, player.x - 170 - MB.x0 | 0), sz = Math.max(0, player.z - 170 - MB.z0 | 0); mapC.globalAlpha = 0.92; mapC.drawImage(B, sx, sz, 340, 340, MB.x0 + sx, MB.z0 + sz, 340, 340); mapC.globalAlpha = 1; } // Luftbild-Ausschnitt
  mapC.lineWidth = ROAD; mapC.lineCap = 'square';
  mapC.strokeStyle = 'rgba(255,90,190,0.85)'; mapC.beginPath(); for (const r of roadSegs) if (r[4]) { mapC.moveTo(r[0], r[1]); mapC.lineTo(r[2], r[3]); } mapC.stroke();
  for (const c of police) { mapC.fillStyle = c.state === 'chase' ? (blink ? '#ff2040' : '#3050ff') : '#ffffff'; mapC.beginPath(); mapC.arc(c.x, c.z, 4, 0, 7); mapC.fill(); }
  if (R.active) {
    if (R.route) { mapC.strokeStyle = 'rgba(63,224,255,0.9)'; mapC.lineWidth = 5; mapC.beginPath(); R.route.forEach(([x, z], k) => k ? mapC.lineTo(x, z) : mapC.moveTo(x, z)); mapC.stroke();
      const [gx, gz] = R.cps[Math.min(R.pi, R.cps.length - 1)]; mapC.fillStyle = '#3fe0ff'; mapC.beginPath(); mapC.arc(gx, gz, 8, 0, 7); mapC.fill(); }
    for (const c of R.rivals) { mapC.fillStyle = '#' + c.col.toString(16).padStart(6, '0'); mapC.beginPath(); mapC.arc(c.x, c.z, 5, 0, 7); mapC.fill(); }
  }
  if (!R.active) { for (const sp of SPOTS_NOW) { const c = SPOT_COL[sp.kind]; mapC.fillStyle = `rgb(${Math.min(255, c[0] * 140)},${Math.min(255, c[1] * 140)},${Math.min(255, c[2] * 140)})`; mapC.beginPath(); mapC.arc(sp.pos[0], sp.pos[1], 7, 0, 7); mapC.fill(); }
    if (NAV.on && NAV.route) { mapC.strokeStyle = 'rgba(63,224,255,0.9)'; mapC.lineWidth = 5; mapC.beginPath(); NAV.route.forEach(([x, z], k) => k ? mapC.lineTo(x, z) : mapC.moveTo(x, z)); mapC.stroke(); } }
  mapC.restore();
  if (R.active) $('race').innerHTML = raceHud(); posHud();
  mapC.fillStyle = '#ff7a1a'; mapC.beginPath(); mapC.moveTo(W / 2, W / 2 - 9); mapC.lineTo(W / 2 + 6, W / 2 + 7); mapC.lineTo(W / 2 - 6, W / 2 + 7); mapC.fill();
}

let Q_LEVEL = 0, slowT = 0, fastT = 0, ftAvg = 16;
// Filmgrafik (Option): nasse spiegelnde Straße, Regen, HDR-Leuchten, kräftigere Kinofarben. FILM_OFF = vom Spiel wegen Ruckeln abgeschaltet
let FILM = false, FILM_OFF = false, FILM_USER = false; const FILM_AUTO = !/[?&]nofilmauto/.test(location.search);
const filmOn = () => FILM && !FILM_OFF && QUAL !== 'niedrig' && !!composer;
// Grafikstufe (im Menü wählbar): Hoch = alles, Mittel = ohne Nass-Spiegelung, Niedrig = ohne Schatten, Nachleuchten und Regen
let QUAL = 'mittel';
function applyQuality(q) {
  QUAL = q; try { localStorage.setItem('heatline_q', q); } catch (e) {}
  const dpr = window.devicePixelRatio || 1;
  DPR = q === 'hoch' ? Math.min(dpr, 2) : q === 'mittel' ? Math.min(dpr, 1.5) : 1;
  PROP_K = q === 'hoch' ? 1 : q === 'mittel' ? 0.75 : 0.55;
  const size = q === 'hoch' ? 2048 : 1024;
  if (sunL.shadow.mapSize.x !== size) { sunL.shadow.mapSize.set(size, size); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } }
  if (player.spot) player.spot.visible = q !== 'niedrig';
  if (q === 'niedrig') { if (composer) simpleRendering(); }
  else if (!composer && Q_LEVEL < 3) { if (setupComposer()) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  Q_LEVEL = 0; slowT = 0; setMode(DAY); resize(); G.lodT = 0;
}
// ---------------------------------------------------------------- Darstellung
// Partikel: Drift-Rauch, Nitro-Flammen, Funken
const parts = [];
const smokeTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, false);
// Boden unter einem Teilchen: auf der Hochstraße die Fahrbahn, sonst der Erdboden (Höhe y wird darüber angegeben)
const fxGround = (x, z) => groundAt(x, z, (player.y || 0) + 1);
// Sprites werden vom Hügel-Shader nicht erfasst: darum an der verbogenen Stelle zeichnen (sonst stecken Teilchen im Bergland im Hang)
function fxPlace(s, P) { const w = warpAt(P.x, P.z); s.position.set(P.x + w[0], P.y + w[1], P.z + w[2]); }
function emit(kind, x, y, z, vx, vy, vz) {
  if (parts.length > (Q_LEVEL > 1 ? 70 : 140)) return;
  const add = kind !== 'smoke';
  const mat = new THREE.SpriteMaterial({ map: add ? softTex : smokeTex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
  if (kind === 'smoke') mat.color.setRGB(0.55, 0.52, 0.62); else if (kind === 'glass') mat.color.setRGB(1.4, 1.8, 2.2); else if (kind === 'fire') mat.color.setRGB(0.6, 1.6, 3.5); else mat.color.setRGB(3.5, 1.6, 0.4);
  const gy = fxGround(x, z), s = new THREE.Sprite(mat); s.frustumCulled = false; scene.add(s); const P = new THREE.Vector3(x, y + gy, z); fxPlace(s, P);
  parts.push({ s, P, gy, vx, vy, vz, life: kind === 'smoke' ? 1.1 : kind === 'fire' ? 0.25 : kind === 'glass' ? 0.9 : 0.5, age: 0, kind, size: kind === 'smoke' ? 1.2 : kind === 'fire' ? 0.7 : kind === 'glass' ? 0.09 : 0.18 });
}
// Blatt-Sprite (weiß, wird pro Teilchen eingefärbt)
const leafSpr = canvasTex(32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 13, 6, 0.5, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(5, 22); g.lineTo(27, 10); g.stroke(); }, false);
const strawSpr = canvasTex(32, 32, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(4 + i * 3, 26 - i * 2); g.lineTo(28 - i * 2, 6 + i * 3); g.stroke(); } }, false);
const NAT_COL = { wood: [[0.55, 0.45, 0.33], [0.7, 0.6, 0.45], [0.42, 0.33, 0.24]], leaf: [[0.25, 0.42, 0.12], [0.35, 0.5, 0.15], [0.45, 0.42, 0.12], [0.2, 0.33, 0.1]], straw: [[0.85, 0.7, 0.35], [0.75, 0.6, 0.28], [0.95, 0.82, 0.45]], green: [[0.16, 0.32, 0.1], [0.24, 0.4, 0.12], [0.3, 0.45, 0.16]] };
function emitNat(kind, x, y, z, vx, vy, vz) {
  if (parts.length > (Q_LEVEL > 1 ? 90 : 200)) return;
  const c = NAT_COL[kind][Math.random() * NAT_COL[kind].length | 0], k = DAY ? 1 : 0.25;
  const mat = new THREE.SpriteMaterial({ map: kind === 'straw' || kind === 'wood' ? strawSpr : leafSpr, transparent: true, depthWrite: false, rotation: Math.random() * 6.28 });
  mat.color.setRGB(c[0] * k, c[1] * k, c[2] * k);
  const gy = fxGround(x, z), s = new THREE.Sprite(mat); s.frustumCulled = false; scene.add(s); const P = new THREE.Vector3(x, y + gy, z); fxPlace(s, P);
  parts.push({ s, P, gy, vx, vy, vz, life: kind === 'leaf' ? y / 1.0 + 2.5 + Math.random() * 1.5 : 1.8 + Math.random() * 0.8, wob: 0.6 + Math.random() * 0.8, ph2: Math.random() * 6.28, age: 0, kind, size: kind === 'straw' ? 0.32 : kind === 'wood' ? 0.3 : kind === 'leaf' ? 0.26 : 0.24, ph: Math.random() * 6.28, spin: (Math.random() - 0.5) * 8 });
}
// Gegen Baum oder Strohballen gefahren: Blätter rieseln aus der Krone, Stroh spritzt weg
function natureHit(s, sp) {
  if (sp < 3 || G.t - (s.fxT || -9) < 0.7) return; s.fxT = G.t;
  const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, n = Math.min(60, 14 + sp * 1.6 | 0);
  if (sfx.impact) sfx.impact(Math.min(16, sp * 0.45), s.kind === 'tree' ? 'wood' : 'soft');
  if (s.kind === 'tree') {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * 2.6; emitNat('leaf', cx + Math.cos(a) * r, 3 + Math.random() * 3.5, cz + Math.sin(a) * r, (Math.random() - 0.5) * 1.5, -0.3 - Math.random() * 0.8, (Math.random() - 0.5) * 1.5); }
    G.shake = Math.max(G.shake || 0, 0.12);
  } else for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * sp * 0.25; emitNat('straw', cx + Math.cos(a) * 0.6, 0.6 + Math.random() * 0.8, cz + Math.sin(a) * 0.6, Math.cos(a) * v, 2 + Math.random() * 4, Math.sin(a) * v); }
}
// Durch eine Hecke fahren: Blätter und Zweige fliegen hoch, das Auto wird etwas gebremst
function brushCheck(c, dt) {
  const sp = Math.abs(c.speed); if (sp < 2) return;
  const list = BRUSH.get(Math.floor(c.x / 20) * 10000 + Math.floor(c.z / 20)); if (!list) return;
  for (const b of list) if (c.x > b.x0 - 1 && c.x < b.x1 + 1 && c.z > b.z0 - 1 && c.z < b.z1 + 1) {
    c.speed *= Math.exp(-0.9 * dt);
    const n = Math.min(4, sp * dt * 3 + Math.random()) | 0, [fx, fz] = fwd(c);
    for (let i = 0; i < n; i++) emitNat(Math.random() < 0.8 ? 'green' : 'leaf', c.x + (Math.random() - 0.5) * 2, 0.5 + Math.random() * 0.8, c.z + (Math.random() - 0.5) * 2, fx * sp * 0.3 + (Math.random() - 0.5) * 4, 2 + Math.random() * 4, fz * sp * 0.3 + (Math.random() - 0.5) * 4);
    return;
  }
}
// Holzzaun zerbricht: Zaunstück verschwindet, Latten und Pfosten fliegen weg, Holzsplitter wirbeln durchs Bild
const debris = [], ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0), plankGeo = new THREE.BoxGeometry(1.5, 0.1, 0.04), postGeo = new THREE.BoxGeometry(0.12, 1.2, 0.12);
let plankMat = null;
function breakFence(s, c, fx, fz) {
  s.broken = true; const sp = Math.abs(c.speed), cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
  if (s.prop) { s.prop.m = ZERO_M; propLOD1('wfence', player.x, player.z); }
  c.speed *= 0.82; // nur leicht gebremst
  if (c === player) { G.shake = Math.max(G.shake || 0, 0.18); sfx.wood ? sfx.wood(sp) : sfx.thud(Math.min(8, sp * 0.3)); }
  if (!plankMat) plankMat = new THREE.MeshStandardMaterial({ map: PROPS.wfence.mesh ? PROPS.wfence.mesh.material.map : null, color: 0xb0a08c, roughness: 0.95 });
  const vdx = fx * sp * Math.sign(c.speed || 1), vdz = fz * sp * Math.sign(c.speed || 1);
  for (let i = 0; i < 5; i++) { // zwei Latten in je zwei Hälften, dazu der Pfosten
    if (debris.length > 30) { const o = debris.shift(); scene.remove(o.m); }
    const post = i === 4, m = new THREE.Mesh(post ? postGeo : plankGeo, plankMat);
    if (!post) m.scale.x = 0.45 + Math.random() * 0.3;
    m.position.set(cx + (Math.random() - 0.5) * 2, post ? 0.6 : (i < 2 ? 0.95 : 0.5), cz + (Math.random() - 0.5) * 2); m.rotation.y = s.ry || 0; m.castShadow = true; scene.add(m);
    debris.push({ m, vx: vdx * (0.2 + Math.random() * 0.25) + (Math.random() - 0.5) * 4, vy: 2 + Math.random() * sp * 0.25, vz: vdz * (0.2 + Math.random() * 0.25) + (Math.random() - 0.5) * 4,
      wx: (Math.random() - 0.5) * 14, wy: (Math.random() - 0.5) * 10, wz: (Math.random() - 0.5) * 14, age: 0, h: post ? 0.06 : 0.05 });
  }
  const n = Math.min(45, 12 + sp * 1.2 | 0);
  for (let i = 0; i < n; i++) emitNat('wood', cx + (Math.random() - 0.5) * 2.5, 0.4 + Math.random() * 0.8, cz + (Math.random() - 0.5) * 2.5, vdx * 0.4 + (Math.random() - 0.5) * 6, 2 + Math.random() * 5, vdz * 0.4 + (Math.random() - 0.5) * 6);
}
// Leichte Straßenmöbel werden umgefahren: das Teil selbst fliegt weg, überschlägt sich und bleibt liegen
function knockProp(s, c, fx, fz) {
  s.broken = true; const sp = Math.abs(c.speed), it = s.prop, P = PROPS[s.pname], cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
  c.speed *= s.pname === 'pallets' || s.pname === 'bench' ? 0.8 : 0.92;
  if (c === player) { G.shake = Math.max(G.shake || 0, 0.12); sfx.thud(Math.min(6, sp * 0.2)); }
  if (it && P) {
    const m = new THREE.Mesh(P.geo, P.mesh ? P.mesh.material.clone() : new THREE.MeshStandardMaterial({ vertexColors: true }));
    m.material.color.copy(it.c); it.m.decompose(m.position, m.quaternion, m.scale); m.castShadow = true; scene.add(m);
    it.m = ZERO_M; propLOD1(s.pname, player.x, player.z);
    if (debris.length > 30) { const o = debris.shift(); scene.remove(o.m); }
    const dir = Math.sign(c.speed || 1), k = 0.55 + Math.random() * 0.3;
    debris.push({ m, vx: fx * sp * dir * k + (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * Math.min(6, sp * 0.18), vz: fz * sp * dir * k + (Math.random() - 0.5) * 3,
      wx: (Math.random() - 0.5) * 10, wy: (Math.random() - 0.5) * 6, wz: (Math.random() - 0.5) * 10, age: -12, h: (s.by || 0) + PROP_LIE[s.pname][2], lie: PROP_LIE[s.pname] });
  }
  const wood = s.pname === 'pallets' || s.pname === 'bench', n = Math.min(16, 4 + sp * 0.4 | 0);
  if (s.pname === 'bin' || s.pname === 'bake') for (let i = 0; i < n / 2; i++) emit('spark', cx, 0.4, cz, fx * sp * 0.2 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, fz * sp * 0.2 + (Math.random() - 0.5) * 4);
  if (wood) for (let i = 0; i < n; i++) emitNat('wood', cx + (Math.random() - 0.5), 0.5, cz + (Math.random() - 0.5), fx * sp * 0.3 + (Math.random() - 0.5) * 5, 2 + Math.random() * 4, fz * sp * 0.3 + (Math.random() - 0.5) * 5);
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i], m = d.m; d.age += dt;
    if (d.age > 8) { scene.remove(m); debris.splice(i, 1); continue; }
    if (m.position.y > d.h || d.vy > 0) { d.vy -= 18 * dt; m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt; m.rotation.x += d.wx * dt; m.rotation.y += d.wy * dt; m.rotation.z += d.wz * dt; }
    if (m.position.y <= d.h && d.vy <= 0) { m.position.y = d.h; if (d.vy < -3) { d.vy *= -0.3; d.vx *= 0.5; d.vz *= 0.5; d.wx *= 0.4; d.wz *= 0.4; } else { d.vy = 0; d.vx *= Math.exp(-6 * dt); d.vz *= Math.exp(-6 * dt); m.position.x += d.vx * dt; m.position.z += d.vz * dt; if (d.lie) { m.rotation.x = d.lie[0]; m.rotation.z = d.lie[1]; d.wy *= Math.exp(-6 * dt); m.rotation.y += d.wy * dt; } else { m.rotation.x = 0; m.rotation.z = Math.PI / 2 * (d.h > 0.055 ? 1 : 0); } } }
  }
}
function smokeCount() { let n = 0; for (const p of parts) if (p.kind === 'smoke') n++; return n; }
function updateParts(dt) {
  updateDebris(dt);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt; const t = p.age / p.life;
    if (t >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    p.P.x += p.vx * dt; p.P.y += p.vy * dt; p.P.z += p.vz * dt;
    if (p.kind === 'spark' || p.kind === 'glass') p.vy -= 18 * dt;
    if ((p.kind === 'glass' || p.kind === 'spark') && p.P.y < p.gy + 0.04) { p.P.y = p.gy + 0.04; p.vy *= -0.3; p.vx *= 0.55; p.vz *= 0.55; }
    if (p.kind === 'smoke' && p.P.y < p.gy + 0.2) p.P.y = p.gy + 0.2;
    if (p.kind === 'leaf' || p.kind === 'straw' || p.kind === 'green' || p.kind === 'wood') { // Laub segelt und pendelt, Stroh fällt schneller
      const down = p.P.y <= p.gy + 0.06;
      if (p.kind === 'leaf' && !down) { // Blatt segelt: pendelt hin und her, schaukelt, fällt dabei unterschiedlich schnell
        const sw = Math.sin(p.age * 2.6 * p.wob + p.ph); p.vy = Math.max(p.vy - 4 * dt, -0.7 - 0.6 * Math.abs(sw)); p.vx *= Math.exp(-1.5 * dt); p.vz *= Math.exp(-1.5 * dt);
        p.P.x += sw * 1.1 * dt; p.P.z += Math.cos(p.age * 1.9 * p.wob + p.ph2) * 0.7 * dt; p.spin = sw * 3; }
      else if (!down) { p.vy -= 9 * dt; p.vx *= Math.exp(-2.5 * dt); p.vz *= Math.exp(-2.5 * dt); if (p.vy < -2.5) p.vy = -2.5; }
      if (p.P.y < p.gy + 0.06) { p.P.y = p.gy + 0.06; p.vx = p.vz = p.vy = 0; p.spin = 0; } // liegt am Boden und bleibt dort, bis es verblasst
      p.s.material.rotation += p.spin * dt; const fade = Math.min(1, (1 - t) * 4);
      p.s.scale.set(p.size, p.size, p.size); p.s.material.opacity = fade; fxPlace(p.s, p.P); continue; }
    const sz = p.kind === 'smoke' ? p.size * (1 + t * 2.5) : p.size * (1 - t * 0.6);
    p.s.scale.set(sz, sz, sz); const dc = p.P.distanceTo(camera.position), near = Math.min(1, Math.max(0, (dc - 2.5) / 5)); // vor der Kamera ausblenden
    p.s.material.opacity = (p.kind === 'smoke' ? 0.3 * (1 - t) : 1 - t) * (p.kind === 'smoke' ? near : 1);
    fxPlace(p.s, p.P);
  }
}
function carEffects(c, dt) {
  const [fx, fz] = fwd(c), rx = -fz, rz = fx; // rechts
  c.burnT = c.thr > 0 ? (c.burnT || 0) + dt : 0;
  const blocked = G.t - (c.blockedT || -9) < 0.4;   // klebt an einer Wand: kein Qualm
  const burn = !c.police && c.thr > 0 && c.speed > 0.5 && c.speed < 8 && c.burnT < 0.8;
  if (!blocked && (c.drift || burn) && smokeCount() < 36) {
    for (const s of [-1, 1]) if (Math.random() < (c.drift ? 0.35 : 0.2)) emit('smoke', c.x - fx * 1.4 + rx * s * 0.9, 0.35, c.z - fz * 1.4 + rz * s * 0.9, (Math.random() - 0.5) * 2 - fx * c.speed * 0.15, 0.8, (Math.random() - 0.5) * 2 - fz * c.speed * 0.15);
  }
  if (c.boost) for (const s of [-0.4, 0.4]) emit('fire', c.x - fx * 2.45 + rx * s, 0.42, c.z - fz * 2.45 + rz * s, -fx * 14 + (Math.random() - 0.5) * 2, (Math.random() - 0.5), -fz * 14 + (Math.random() - 0.5) * 2);
}
function sparks(x, z, n) { for (let i = 0; i < n; i++) emit('spark', x, 0.6, z, (Math.random() - 0.5) * 14, 3 + Math.random() * 6, (Math.random() - 0.5) * 14); }

// Regen
const RAIN = 1400, rainPos = new Float32Array(RAIN * 6);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.55, 0.6, 0.85), transparent: true, opacity: 0.35, toneMapped: false }));
rain.frustumCulled = false; scene.add(rain);
const drops = Array.from({ length: RAIN }, () => [Math.random() * 80 - 40, Math.random() * 30, Math.random() * 80 - 40]);
function updateRain(dt) {
  const cx = camera.position.x, cz = camera.position.z, vx = player.speed * fwd(player)[0], vz = player.speed * fwd(player)[1];
  for (let i = 0; i < RAIN; i++) {
    const d = drops[i]; d[1] -= 38 * dt; d[0] -= vx * dt * 0.6; d[2] -= vz * dt * 0.6;
    if (d[1] < 0 || Math.abs(d[0]) > 40 || Math.abs(d[2]) > 40) { d[0] = Math.random() * 80 - 40; d[1] = 18 + Math.random() * 14; d[2] = Math.random() * 80 - 40; }
    const o = i * 6, x = cx + d[0], z = cz + d[2];
    rainPos[o] = x; rainPos[o + 1] = d[1]; rainPos[o + 2] = z;
    rainPos[o + 3] = x + vx * 0.012; rainPos[o + 4] = d[1] + 0.9; rainPos[o + 5] = z + vz * 0.012;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

// Polizeilicht, das die Umgebung färbt
const copLightR = new THREE.PointLight(0xff1030, 0, 26, 1.5), copLightB = new THREE.PointLight(0x2040ff, 0, 26, 1.5);
scene.add(copLightR, copLightB);

const movers = () => [player, ...police, ...(R.active ? R.rivals : [])];
function syncMesh(c) {
  const rx = c.rx ?? c.x, rz = c.rz ?? c.z, rh = c.rh ?? c.h;
  c.bounce = (c.bounce || 0) * 0.9;
  c.g.position.set(rx, c.y || 0, rz); c.g.rotation.set(0, rh, 0); c.body.rotation.set(c.pitch + (c.tilt || 0) - (c.bounce || 0) * Math.sin(G.t * 30), 0, c.lean);
  if (c.shadowM) c.shadowM.position.y = 0.03 + (c.y ? groundAt(rx, rz, c.y) - c.y : 0);
  c.mg.position.copy(c.g.position); c.mg.rotation.copy(c.g.rotation); if (c.mg.children[0]) { c.mg.children[0].rotation.copy(c.body.rotation); c.mg.children[0].position.y = c.body.position.y; }
  c.mg.visible = mirror.visible;
  if (c.police) {
    const act = c.state === 'chase', on = act && (G.t % 0.5) < 0.25;
    c.red.color.setRGB(act && on ? 5 : 0.25, 0.02, 0.05); c.blue.color.setRGB(0.02, 0.1, act && !on ? 5 : 0.25);
    c.pool.material.color.setRGB(act && on ? 1.3 : 0, 0, act && !on ? 1.5 : 0);
  }
}
function updateCopLights() {
  let best = null, bd = 1e9;
  for (const c of police) if (c.state === 'chase') { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < bd) { bd = d; best = c; } }
  const on = (G.t % 0.5) < 0.25;
  if (best && bd < 90) {
    copLightR.position.set(best.x, 3, best.z); copLightB.position.copy(copLightR.position);
    copLightR.intensity = on ? 4 : 0; copLightB.intensity = on ? 0 : 4;
  } else copLightR.intensity = copLightB.intensity = 0;
}

const camPos = new THREE.Vector3(), look = new THREE.Vector3();
// Kameraperspektiven: 0 = weit (Verfolger, zoomt bei Tempo raus), 1 = nah, 2 = Fahrersicht. Taste C oder Knopf oben wechselt.
const CAM_NAMES = ['Kamera weit', 'Kamera nah', 'Fahrersicht'], CAM_ICONS = ['🎥', '🎥', '👁'];
let camMode = 0, camRoll = -0.6, camEye = null, camSnap = false;
try { camMode = Math.max(0, Math.min(2, +localStorage.getItem('heatline_cam') || 0)); } catch (e) {}
function carEye(c) { // Augenhöhe und Sitzposition aus der Form des Autos
  const b = new THREE.Box3(), g = c.g, rh = g.rotation.y; g.rotation.y = 0; g.updateMatrixWorld(true); b.setFromObject(c.body); g.rotation.y = rh; g.updateMatrixWorld(true);
  const top = b.max.y - g.position.y, len = b.max.z - b.min.z;
  return { y: Math.max(1.0, top * 0.9), f: Math.min(0.6, len * 0.06), cut: Math.min(1.2, len * 0.16), len };
}
function setCam(m, quiet) {
  camMode = (m + 3) % 3; camSnap = true; camEye = null; try { localStorage.setItem('heatline_cam', camMode); } catch (e) {}
  const b = $('camBtn'); if (b) { b.textContent = CAM_ICONS[camMode]; b.setAttribute('aria-label', CAM_NAMES[camMode] + ' (wechseln)'); b.dataset.m = camMode; }
  if (!quiet && typeof flash === 'function') flash(CAM_NAMES[camMode]);
}
addEventListener('keydown', e => { if (e.code === 'KeyC' && running && !e.repeat) setCam(camMode + 1); });
$('camBtn').addEventListener('click', e => { setCam(camMode + 1); e.currentTarget.blur(); }); setCam(camMode, true);
function updateCamera(dt) {
  if (camMode === 2) { camera.position.sub(introOff); introOff.set(0, 0, 0); return cockpitCam(dt); }
  camRoll = -0.6;
  const px = player.rx ?? player.x, pz = player.rz ?? player.z, ph = player.rh ?? player.h, fx = -Math.sin(ph), fz = -Math.cos(ph), sf = Math.min(Math.abs(player.speed) / player.max, 1.4);
  const near = camMode === 1, dist = near ? 4.6 + sf * 0.3 : 5.8 + sf * 2.4 - (player.boost ? 0.6 : 0);
  const py = player.y || 0; camPos.set(px - fx * dist - player.lx * 0.25, (near ? 2.45 : 1.85 + sf * 0.3) + py, pz - fz * dist - player.lz * 0.25);
  camPos.y = Math.max(camPos.y, groundAt(camPos.x, camPos.z, py + 1) + 1.2); // Hochstraße, Rampe, Hügel: Kamera bleibt über dem Auto und über der Fahrbahn
  if (camSnap) { camera.position.copy(camPos); camSnap = false; } else camera.position.lerp(camPos, 1 - Math.exp(-dt * (near ? 30 : 8)));
  G.shake = Math.max(G.shake - dt * 2, player.boost ? 0.05 : 0);
  if (G.shake > 0) camera.position.add(V.set((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake, 0));
  filmCamIntro(dt);
  if (near) camera.lookAt(look.set(px + fx * 7, 0.45 + py, pz + fz * 7)); // schräg von oben: Straße vor dem Auto gut sichtbar
  else camera.lookAt(look.set(px + fx * 12, 1.35 + py, pz + fz * 12));
  camera.rotation.z += player.lean * -0.6; // leichtes Mitneigen in Kurven
  const fov = (near ? 66 + sf * 6 : 68 + sf * 15) + (player.boost ? 9 : 0); camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix();
}
// Fahrersicht: alles vom eigenen Auto, was hinter der Windschutzscheibe liegt (Dach, Säulen, Innenraum), wird nicht gezeichnet; nur die Motorhaube bleibt sichtbar
const cutPlane = new THREE.Plane(), cutPlanes = [cutPlane], cutN = new THREE.Vector3(), cutP = new THREE.Vector3();
function cutBefore(r, sc, cam, geo, mat) { if (camMode !== 2 || !running || cam !== camera || !camEye) return;
  cam.getWorldDirection(cutN); cutN.y = 0; cutN.normalize(); cutP.copy(cam.position).addScaledVector(cutN, camEye.cut); cutPlane.setFromNormalAndCoplanarPoint(cutN, cutP);
  this.userData.cutSave = mat.clippingPlanes; mat.clippingPlanes = cutPlanes; }
function cutAfter(r, sc, cam, geo, mat) { if (this.userData.cutSave !== undefined) { mat.clippingPlanes = this.userData.cutSave; this.userData.cutSave = undefined; } }
function cockpitCam(dt) { // aus dem Auto heraus: fest an der Fahrerposition, Motorhaube unten im Bild
  if (!camEye || camEye.car !== player.body || camEye.n !== player.body.children.length) { camEye = carEye(player); camEye.car = player.body; camEye.n = player.body.children.length; }
  player.g.traverse(o => { if (o.isMesh && o.onBeforeRender !== cutBefore) { o.onBeforeRender = cutBefore; o.onAfterRender = cutAfter; } });
  const px = player.rx ?? player.x, pz = player.rz ?? player.z, ph = player.rh ?? player.h, fx = -Math.sin(ph), fz = -Math.cos(ph), sf = Math.min(Math.abs(player.speed) / player.max, 1.4);
  const py = player.y || 0, pitch = (player.pitch || 0) + (player.tilt || 0), e = camEye;
  camera.position.set(px + fx * e.f, py + e.y, pz + fz * e.f); camSnap = false;
  G.shake = Math.max(G.shake - dt * 2, player.boost ? 0.03 : 0);
  if (G.shake > 0) camera.position.add(V.set((Math.random() - 0.5) * G.shake * 0.5, (Math.random() - 0.5) * G.shake * 0.5, 0));
  camera.lookAt(look.set(px + fx * 20, py + e.y - 0.85 - pitch * 20, pz + fz * 20));
  camRoll = -0.25; camera.rotation.z += player.lean * camRoll;
  const fov = 70 + sf * 8 + (player.boost ? 6 : 0); camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- Post-Processing
let composer = null, bloom = null, grade = null;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, speed: { value: 0 }, time: { value: 0 }, boost: { value: 0 }, cine: { value: 1 }, lens: { value: 0 }, flash: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float speed, time, boost, cine, lens, flash; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
    vec3 okc(vec3 c){ return (c.r >= 0.0 && c.r < 64.0 && c.g >= 0.0 && c.g < 64.0 && c.b >= 0.0 && c.b < 64.0) ? min(c, vec3(8.0)) : vec3(0.0); }
    void main(){
      vec2 d = vUv - 0.5; float r = dot(d, d);
            vec3 col = texture2D(tDiffuse, vUv).rgb; // kein Farbversatz mehr: helle Glanzpunkte zerfielen damit in bunte Punkte
      if (!(col.r >= 0.0 && col.r < 64.0 && col.g >= 0.0 && col.g < 64.0 && col.b >= 0.0 && col.b < 64.0)) col = vec3(0.0);
      float n = fract(sin(dot(vUv * 731.0 + time, vec2(12.9898, 78.233))) * 43758.5453);
      if (lens > 0.01) { // Filmkamera: Linsenunschärfe zum Bildrand (Mitte mit dem Auto bleibt scharf)
        float lb = smoothstep(0.06, 0.3, r) * lens;
        if (lb > 0.01) { vec3 b = col; vec2 st = d * 0.008 * lb;
          for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + n * 0.6; b += okc(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * (0.0016 + length(st)) * 1.6).rgb); }
          col = mix(col, b / 7.0, min(1.0, lb) * 0.7); } }
      col += flash * vec3(0.55, 0.6, 0.9); // Blitz
      if (boost > 0.01) {
        // Nitro-Sog: Umgebung zum Bildrand hin radial verwischt, Mitte (Auto) bleibt scharf. Zufälliger Versatz pro Bildpunkt macht aus 6 Abtastungen eine weiche Spur statt Doppelkanten
        vec2 q = vec2(d.x * 1.2, d.y + 0.06); float m = smoothstep(0.03, 0.26, dot(q, q)) * boost;
        if (m > 0.005) {
          vec2 st = d * 0.016 * boost; vec3 b = col;
          for (int i = 0; i < 6; i++) { b += okc(texture2D(tDiffuse, vUv - st * (float(i) + n)).rgb); }
          col = mix(col, b / 7.0, m * 0.85);
        }
      }
      col = aces(col * 1.1);
      col = pow(col, vec3(1.0 / 2.2));
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.15);
      col *= vec3(1.0, 0.97, 1.04);
      // Kino-Farben: kühle (blaugrüne) Schatten, warme Lichter, leichte S-Kurve, dunklere Ränder, Filmkorn (stärker in den Schatten)
      float lc = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 tone = mix(vec3(-0.035, 0.0, 0.045), vec3(0.05, 0.02, -0.04), smoothstep(0.15, 0.75, lc));
      vec3 cg = col + tone;
      cg = mix(cg, cg * cg * (3.0 - 2.0 * cg), 0.35);
      col = mix(col, clamp(cg, 0.0, 1.0), cine);
      col *= mix(1.0, 0.5, smoothstep(0.1, 0.55, r)) * mix(1.0, 1.0 - 0.18 * smoothstep(0.08, 0.3, r), cine);
      float n2 = fract(sin(dot(vUv * 913.0 + time * 1.7, vec2(39.346, 11.135))) * 24634.6345);
      col += (n - 0.5) * 0.02 + (n2 - 0.5) * 0.035 * cine * (1.0 - 0.6 * lc);
      gl_FragColor = vec4(col, 1.0);
    }`
};
// Einzelne Ausreißer-Bildpunkte (Glanzfunken, Grafikchip-Fehler) auf das Niveau ihrer Nachbarn begrenzen; Linien und Flächen bleiben unverändert
const DespeckleShader = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / 1024, 1 / 1024) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 a = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb, b = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb, f = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
      // nach Helligkeit begrenzen und die Farbe als Ganzes skalieren: wer jeden Farbkanal einzeln kappt, macht aus einem weißen Funken einen bunten Punkt
      vec3 W = vec3(0.299, 0.587, 0.114); float lc = dot(c, W), lm = max(max(dot(a, W), dot(b, W)), max(dot(e, W), dot(f, W))) + 0.04;
      if (lc > lm) { c *= lm / lc; float l2 = dot(c, W); c = mix(vec3(l2), c, 0.4); } // Ausreißer: abdunkeln und entfärben
      gl_FragColor = vec4(c, 1.0);
    }`
};
let despeckle = null;
// Scharfe Kanten: einfache Kantenglättung (FXAA-Art) und leichtes Schärfen, läuft zuletzt auf dem fertigen Bild (nur Hoch/Mittel, ein Bildschirmdurchgang)
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / 1024, 1 / 1024) }, sharp: { value: 0.25 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float sharp; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec3 cM = texture2D(tDiffuse, vUv).rgb;
      vec3 cN = texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).rgb, cS = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
      vec3 cW = texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb, cE = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
      float lM = lum(cM), lN = lum(cN), lS = lum(cS), lW = lum(cW), lE = lum(cE);
      float lMin = min(lM, min(min(lN, lS), min(lW, lE))), lMax = max(lM, max(max(lN, lS), max(lW, lE)));
      float rng = lMax - lMin;
      vec3 col = cM;
      if (rng > max(0.04, lMax * 0.12)) {
        // Kante: entlang der Kante mitteln (Richtung senkrecht zum Helligkeitsgefälle)
        vec2 dir = vec2(-(lN - lS), (lW - lE));
        float dl = max((lN + lS + lW + lE) * 0.03125, 1.0 / 128.0);
        float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dl);
        dir = clamp(dir * rcp, -4.0, 4.0) * px;
        vec3 a = 0.5 * (texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture2D(tDiffuse, vUv + dir * -0.5).rgb + texture2D(tDiffuse, vUv + dir * 0.5).rgb);
        float lb = lum(b); col = (lb < lMin || lb > lMax) ? a : b;
      } else {
        // Fläche: Kontrast leicht anheben (Textur-Details), begrenzt gegen Überschwinger
        // nur die Helligkeit schärfen (nicht jeden Farbkanal einzeln): sonst entstehen auf Handys bunte Pünktchen in Lichtflecken
        float lBlur = (lN + lS + lW + lE) * 0.25, dl2 = clamp((lM - lBlur) * sharp, -0.04, 0.04);
        col = cM + vec3(dl2);
      }
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`
};
let finish = null;
function setupComposer() {
  if (!(THREE.EffectComposer && THREE.UnrealBloomPass && THREE.RenderPass && THREE.ShaderPass)) return false;
  try {
    // bewusst einfaches 8-Bit-Ziel ohne MSAA: läuft auf allen iPhones
    const hdr = FILM && !FILM_OFF && renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')); // Filmgrafik: Gleitkomma-Ziel, damit helle Lichter über 1.0 richtig leuchten
    const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { format: THREE.RGBAFormat, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
    composer = new THREE.EffectComposer(renderer, rt);
    composer.addPass(new THREE.RenderPass(scene, camera));
    despeckle = new THREE.ShaderPass(DespeckleShader); composer.addPass(despeckle); // einzelne grelle Bildpunkte entfernen, bevor der Leuchteffekt sie zu bunten Flecken verschmiert
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.65, 0.4, 0.85);
    composer.addPass(bloom);
    grade = new THREE.ShaderPass(GradeShader); composer.addPass(grade);
    finish = new THREE.ShaderPass(FinishShader); composer.addPass(finish); grade.uniforms.cine.value = QUAL === 'mittel' ? 0.75 : 1;
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputEncoding = THREE.LinearEncoding;
    return true;
  } catch (e) { composer = null; return false; }
}
// Filmgrafik ein-/ausschalten: Zielpuffer neu aufbauen, dann Look anwenden
function applyFilm() {
  if (QUAL !== 'niedrig') { const was = composer ? composer.renderTarget1.texture.type : 0, want = (FILM && !FILM_OFF) ? THREE.HalfFloatType : THREE.UnsignedByteType;
    if (composer && (was === THREE.HalfFloatType) !== (want === THREE.HalfFloatType)) { composer = null; if (!setupComposer()) simpleRendering(); resize(); } }
  applyFilmLook();
}
function applyFilmLook() {
  const on = filmOn(), wet = on && !DAY;
  wetU.uWet.value = wet ? 1 : 0;
  if (groundMat.transparent !== wet) { groundMat.transparent = wet; groundMat.needsUpdate = true; }
  mirror.visible = wet; rain.visible = wet; rain.material.opacity = on ? 0.6 : 0.35;
  if (wet) { groundMat.opacity = 1; groundMat.envMapIntensity = 0.25; groundMat.color.setRGB(0.4, 0.4, 0.46); }
  glowMat.color.setScalar(DAY ? 0.04 : on ? 3 : 1); signMat.color.setScalar(DAY ? 0.5 : on ? 3.2 : 2.2); poolMat.color.setScalar(DAY ? 0.08 : on ? 1.1 : 1);
  if (bloom) { bloom.strength = DAY ? (on ? 0.3 : 0.22) : (on ? 0.85 : 0.42); bloom.threshold = DAY ? (on ? 0.9 : 0.97) : (on ? 0.88 : 0.9); bloom.radius = on ? 0.65 : 0.4; }
  aoU.uAO.value = on ? 1 : 0; if (grade) grade.uniforms.lens.value = on ? 1 : 0;
  if (grade) grade.uniforms.cine.value = on ? 1.25 : (QUAL === 'mittel' ? 0.75 : 1);
  document.querySelectorAll('.fl2').forEach(x => x.classList.toggle('sel', (x.dataset.f === '1') === (FILM && !FILM_OFF)));
}
// ---------------------------------------------------------------- Filmgrafik: Extras (nur wenn die Option an ist)
// Dunkle Hausecken: Fassaden werden zum Boden hin dunkler (Schmutz und verdeckte Umgebungshelligkeit), weich bis ca. 7 m Höhe
const aoU = { uAO: { value: 0 } };
for (const m of [...FACADE_MATS, shopMat]) { const key = m.customProgramCacheKey ? m.customProgramCacheKey() : '', prev = m.onBeforeCompile; m.customProgramCacheKey = () => key + 'ao';
  m.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uAO = aoU.uAO;
    sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wpA = modelMatrix * vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wpA = modelMatrix * instanceMatrix * vec4(transformed, 1.0);\n#endif\n vWY = wpA.y;');
    sh.fragmentShader = 'uniform float uAO; varying float vWY;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1.0, mix(0.4, 1.0, smoothstep(0.0, 7.0, vWY)), uAO);'); }; }
// Gischt hinter den Reifen bei Nässe und Tempo
let sprayT = 0;
function sprayFx(c, dt) {
  if (!(filmOn() && !DAY) || c.speed < 14 || (c.y || 0) > 0.3) return;
  sprayT -= dt; if (sprayT > 0) return; sprayT = 0.045;
  const [fx, fz] = fwd(c), rx = -fz, rz = fx;
  for (const sd of [-0.95, 0.95]) { const n0 = parts.length;
    emit('smoke', c.x - fx * 1.5 + rx * sd, 0.15, c.z - fz * 1.5 + rz * sd, (Math.random() - 0.5) * 2 - fx * c.speed * 0.12 + rx * sd * 2, 1.2 + Math.random(), (Math.random() - 0.5) * 2 - fz * c.speed * 0.12 + rz * sd * 2);
    if (parts.length > n0) { const p = parts[parts.length - 1]; p.s.material.color.setRGB(0.6, 0.68, 0.85); p.size = 0.7; p.life = 0.7; } }
}
// Blitze: seltenes Aufleuchten, kurzes Doppelflackern
let flashNext = 8, flashV = 0, flashPat = [];
function lightning(dt) {
  const on = filmOn() && !DAY;
  if (on) { flashNext -= dt; if (flashNext <= 0) { flashNext = 14 + Math.random() * 26; flashPat = [0.0, 0.9, 0.2, 1.0, 0.0].map((v, i) => [i * 0.07, v]); flashV = 0; flashT = 0; } }
  let v = 0;
  if (typeof flashT === 'number' && flashT < 0.4 && on) { flashT += dt; for (const [t, a] of flashPat) if (flashT >= t) v = a; }
  flashV += (v - flashV) * Math.min(1, dt * 30);
  if (grade) grade.uniforms.flash.value = flashV * 0.28;
  hemi.intensity = on ? 0.85 + flashV * 2.2 : hemi.intensity;
}
var flashT = 9;
// Start-Kamerafahrt und Zeitlupe im Ziel
const introOff = new THREE.Vector3();
function filmCamIntro(dt) {
  camera.position.sub(introOff); introOff.set(0, 0, 0);
  if (!(filmOn()) || G.intro === undefined || G.intro >= 3.2) return;
  G.intro += dt; const k = Math.pow(Math.max(0, 1 - G.intro / 3.2), 2.2);
  const ph = player.rh ?? player.h, fx = -Math.sin(ph), fz = -Math.cos(ph);
  introOff.set(-fz * 7 * k + fx * 2 * k, -0.9 * k, fx * 7 * k + fz * 2 * k); camera.position.add(introOff);
}
function simpleRendering() {
  composer = null; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputEncoding = THREE.sRGBEncoding;
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
}
if (!setupComposer()) simpleRendering();
// Schutz gegen ein zu dunkles oder überbelichtetes Bild: Bildpunkte prüfen und Effekte stufenweise abschalten
let badFrames = 0, checkedFrames = 0, safeStage = 0; const px = new Uint8Array(4);
const SAMPLES = [[0.5, 0.5], [0.3, 0.4], [0.7, 0.4], [0.5, 0.25], [0.5, 0.75], [0.2, 0.7], [0.8, 0.7], [0.3, 0.2], [0.7, 0.2]];
let coneMesh = coneMeshRef;
function safer() {
  safeStage++;
  if (safeStage === 1) { if (bloom) bloom.enabled = false; }
  else if (safeStage === 2) { simpleRendering(); renderer.toneMappingExposure = 1.0; }
  else if (safeStage === 3) {
    mirror.visible = false; rain.visible = false; if (coneMesh) coneMesh.visible = false;
    groundMat.transparent = false; groundMat.alphaMap = null; groundMat.opacity = 1; groundMat.needsUpdate = true;
    scene.traverse(o => { if (o.material && o.material.isMeshPhysicalMaterial) o.material = new THREE.MeshStandardMaterial({ color: o.material.color, metalness: 0.4, roughness: 0.4 }); });
  } else showError('Die 3D-Grafik wird auf diesem Gerät nicht richtig angezeigt.');
}
function brightnessCheck() {
  if (checkedFrames > 300 || safeStage > 3) return; checkedFrames++;
  const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let sum = 0, max = 0;
  for (const [fx, fy] of SAMPLES) { gl.readPixels(w * fx | 0, h * fy | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const l = (px[0] + px[1] + px[2]) / 3; sum += l; max = Math.max(max, px[0], px[1], px[2]); }
  const mean = sum / SAMPLES.length;
  badFrames = (max < 3 || mean > (DAY ? 242 : 170)) ? badFrames + 1 : 0;
  if (badFrames > 20) { badFrames = 0; checkedFrames = 0; safer(); }
}

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio ? composer.setPixelRatio(DPR) : 0; composer.setSize(w, h); bloom.resolution.set(w * DPR / 2, h * DPR / 2); if (despeckle) despeckle.uniforms.px.value.set(1 / (w * DPR), 1 / (h * DPR)); if (finish) finish.uniforms.px.value.set(1 / (w * DPR), 1 / (h * DPR)); }
}
addEventListener('resize', resize); resize();

// Automatische Qualität: wird es zu langsam, schalten wir schrittweise Effekte ab
function adaptQuality(dt) {
  ftAvg += (dt * 1000 - ftAvg) * 0.05;
  if (ftAvg > 26) { slowT += dt; fastT = 0; } else { slowT = 0; }
  if (slowT > 2.5 && FILM_AUTO && !FILM_USER && filmOn()) { FILM_OFF = true; slowT = 0; applyFilm(); flash('Filmgrafik aus: zu langsam. In den Optionen wieder einschaltbar'); return; } // zuerst die Filmgrafik opfern
  if (slowT > 2.5 && Q_LEVEL < 3) {
    Q_LEVEL++; slowT = 0;
    if (Q_LEVEL === 1) { DPR = Math.max(1, DPR - 0.35); sunL.castShadow = false; resize(); }
    if (Q_LEVEL === 2) { mirror.visible = false; groundMat.opacity = 0.95; rain.visible = false; }
    if (Q_LEVEL === 3 && composer) { DPR = 1; simpleRendering(); resize(); }
  }
}

resetPlayer(); for (let i = 0; i < 3; i++) spawnCop(false); initTraffic(); camera.position.set(player.x, 4, player.z + 9);
let running = false, last = performance.now(), acc = 0, sparkT = 0, DBG_CAM = null;
for (const b of document.querySelectorAll('.sw')) b.addEventListener('click', () => {
  document.querySelectorAll('.sw').forEach(x => x.classList.toggle('sel', x === b));
  const e = entryFor(SAVE.sel); e.look.paint = parseInt(b.dataset.c, 16); applyLook(player, e.look); save();
});
// Tag- und Nacht-Modus
let DAY = false;
// Umgebung für Spiegelungen (Lack, Glas, Wasser): kleine Cubemap aus Canvas, keine Float-Ziele
const ENV = {};
function makeEnv(day) {
  if (ENV[day]) return ENV[day];
  const side = (top) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    if (top === 1) { g.fillStyle = day ? '#9cc0e8' : '#0c0a1c'; g.fillRect(0, 0, 128, 128); return cv; }
    if (top === -1) { g.fillStyle = day ? '#4a4a4e' : '#06060a'; g.fillRect(0, 0, 128, 128); return cv; }
    const gr = g.createLinearGradient(0, 0, 0, 128);
    if (day) { gr.addColorStop(0, '#8db6e2'); gr.addColorStop(0.45, '#dfe8f0'); gr.addColorStop(0.5, '#8a8c90'); gr.addColorStop(1, '#3c3c40'); }
    else { gr.addColorStop(0, '#0b0a1d'); gr.addColorStop(0.42, '#2a1838'); gr.addColorStop(0.5, '#120e18'); gr.addColorStop(1, '#050508'); }
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 14; i++) { const x = Math.random() * 128, bw = 6 + Math.random() * 14, bh = 8 + Math.random() * 40; // Häuserkanten
      g.fillStyle = day ? 'rgba(90,96,106,0.8)' : 'rgba(10,8,16,0.95)'; g.fillRect(x, 64 - bh, bw, bh);
      if (!day) for (let k = 0; k < 10; k++) { g.fillStyle = Math.random() < 0.5 ? '#ffcf8a' : '#ff4fb0'; g.fillRect(x + Math.random() * bw, 64 - Math.random() * bh, 1.5, 1.5); } }
    if (!day) for (let i = 0; i < 4; i++) { g.fillStyle = ['#ff3fa4', '#3fe0ff', '#ffa12a', '#b46bff'][i]; g.fillRect(Math.random() * 110, 40 + Math.random() * 20, 18, 3); }
    return cv; };
  const t = new THREE.CubeTexture([side(0), side(0), side(1), side(-1), side(0), side(0)]);
  t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; ENV[day] = t; return t;
}
function setMode(day) {
  DAY = day; skyU.day.value = day ? 1 : 0;
  scene.fog.color.copy(day ? lin(0xaebdd0) : FOG); scene.fog.density = day ? 0.0012 : 0.0034; VIEW_DIST = day ? 1100 : 680; G.lodT = 0;
  hemi.color.set(day ? 0xd6e4ff : 0x8a80ff); hemi.groundColor.set(day ? 0x6a5a48 : 0x302040); hemi.intensity = day ? 0.3 : 0.85;
  moon.intensity = day ? 0 : 0.5; sunL.intensity = day ? 2.7 : 0; sunL.castShadow = day && Q_LEVEL === 0 && QUAL !== 'niedrig';
  mirror.visible = false; // trockene Straße: keine Spiegelwelt mehr unter dem Asphalt
  FACADE_MATS.forEach(m => { m.emissiveIntensity = day ? 0.04 : 0.85; m.color.setScalar(day ? 1.15 : 0.5); m.envMapIntensity = day ? 1 : 0.25; });
  shopMat.envMapIntensity = day ? 0.8 : 0.25; walkMat.envMapIntensity = day ? 0.35 : 0.15; shopMat.emissiveIntensity = day ? 0.12 : 0.65; shopMat.color.setScalar(day ? 1.1 : 0.5);
  scene.environment = day && envDayTex ? envDayTex : makeEnv(day);
  glowMat.color.setScalar(day ? 0.04 : 1); signMat.color.setScalar(day ? 0.5 : 2.2); poolMat.color.setScalar(day ? 0.08 : 1);
  coneMat.visible = !day; rain.visible = false;
  groundMat.envMapIntensity = day ? 0.3 : 0.15; groundMat.roughness = day ? 0.85 : 0.9; groundMat.opacity = 1; groundMat.color.setRGB(...(day ? [0.5, 0.5, 0.52] : [0.46, 0.45, 0.5])); groundMat.alphaMap = null; groundMat.transparent = false; groundMat.needsUpdate = true;
  marksMat.emissive.set(day ? 0x000000 : 0x1e1e1e);
  waterMat.color.copy(day ? lin(0x2c5f86) : lin(0x0a2238)); waterMat.opacity = day ? 0.82 : 0.7;
  scene.userData.mountMat.color.setScalar(day ? 1 : 0.1);
  if (bloom) { bloom.strength = day ? 0.22 : 0.42; bloom.threshold = day ? 0.97 : 0.9; }
  scene.traverse(o => { if (o.material && o.material.isMeshPhysicalMaterial) o.material.metalness = day ? 0.35 : 0.6; });
  if (typeof player !== 'undefined' && player.ug) player.ug.material.color.setRGB(...(day ? [0.04, 0.16, 0.22] : [0.12, 0.5, 0.7]));
  checkedFrames = 0; badFrames = 0;
  applyFilmLook();
}
// Schatten: Gebäude, Bäume und Autos werfen, Boden und Gehwege empfangen
for (const m of staticMeshes) if (m.material && (FACADE_MATS.includes(m.material) || m === plainMesh)) eachMesh(m, t => t.castShadow = true);
for (const o of [plainMesh, walkMesh, marksMesh, meadowMesh, fieldMesh, forestMesh, rampWMesh, rampDMesh]) eachMesh(o, t => t.receiveShadow = true);
// Echtes Licht: weicher, dunkler Kontaktschatten unter dem Auto (auch nachts und bei niedrigen Schatten), plus dunkle Kante unter den Rädern
const contactTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, false);
const contactMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const contactGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function addContactShadow(c) {
  if (!c.g || c.g.userData.contact) return;
  const m = new THREE.Mesh(contactGeo, contactMat); m.scale.set(2.5, 1, 5.6); m.position.y = 0.045; m.renderOrder = 2; m.userData.noMirror = true; m.frustumCulled = false;
  c.g.userData.contact = m; c.g.add(m);
}
function shadowCar(c) { addContactShadow(c); c.g.traverse(o => { if (o.isMesh && !o.userData.noMirror) o.castShadow = true; }); }
shadowCar(player);
for (const b of document.querySelectorAll('.md')) b.addEventListener('click', () => { document.querySelectorAll('.md').forEach(x => x.classList.toggle('sel', x === b)); setMode(b.dataset.m === 'day'); });
loadHdri(); setMode(false);
for (const b of document.querySelectorAll('.q2')) b.addEventListener('click', () => { applyQuality(b.dataset.q); document.querySelectorAll('.q2').forEach(x => x.classList.toggle('sel', x === b)); });
for (const b of document.querySelectorAll('.fl2')) b.addEventListener('click', () => { FILM = b.dataset.f === '1'; FILM_OFF = false; FILM_USER = FILM; ftAvg = 16; slowT = 0; try { localStorage.setItem('heatline_film', FILM ? '1' : '0'); } catch (e) {} applyFilm(); });
{ let f = isMobile ? '0' : '1'; try { f = localStorage.getItem('heatline_film') || f; } catch (e) {} FILM = f === '1'; try { FILM_USER = localStorage.getItem('heatline_film') === '1'; } catch (e) {} if (/[?&]film=0/.test(location.search)) FILM = false; if (/[?&]film=1/.test(location.search)) FILM = true; }
{ let q = isMobile ? 'mittel' : 'hoch'; try { q = localStorage.getItem('heatline_q') || q; } catch (e) {} applyQuality(q); applyFilm(); }
function showcaseCam(now) {
  const a = now / 9000 + 0.6, sa = Math.sin(a), ca = Math.cos(a);
  // Kamera nie in ein anderes Auto oder eine Wand stellen: dann näher an den eigenen Wagen heran
  const inside = (x, z) => { for (const o of [...police, ...(R.active ? R.rivals : []), ...traffic]) { if (o.on === false || Math.abs(o.x - x) > 6 || Math.abs(o.z - z) > 6) continue; const [ofx, ofz] = fwd(o), D = carDims(o); if (rectHit(x, z, 0, 1, 0.5, 0.5, o.x, o.z, ofx, ofz, D[0] + 0.3, D[1] + 0.3)) return true; }
    for (const s of near(x - 1, z - 1, x + 1, z + 1)) if (!s.broken && !s.small && x > s.x0 - 0.5 && x < s.x1 + 0.5 && z > s.z0 - 0.5 && z < s.z1 + 0.5) return true; return false; };
  let want = 6.2; while (want > 3.6 && inside(player.x + sa * want, player.z + ca * want)) want -= 0.3;
  const r = showcaseCam.r = showcaseCam.r ? showcaseCam.r + (want - showcaseCam.r) * 0.12 : want; camera.position.set(player.x + sa * r, 1.25, player.z + ca * r);
  const dx = player.x - camera.position.x, dz = player.z - camera.position.z, l = Math.hypot(dx, dz), side = innerWidth > innerHeight ? 2.3 : 0;
  camera.lookAt(player.x + (-dz / l) * side, 0.75, player.z + (dx / l) * side);
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
}
// Werkstatt: Kamera kreist langsam um das Auto, das rechts neben dem Menü steht
function tuneCam(now) {
  const a = now / 7000, r = 6.4; camera.position.set(player.x + Math.sin(a) * r, 1.7, player.z + Math.cos(a) * r);
  const dx = player.x - camera.position.x, dz = player.z - camera.position.z, l = Math.hypot(dx, dz), side = innerWidth > innerHeight * 1.1 ? -2.2 : 0;
  camera.lookAt(player.x + (-dz / l) * side, 0.55, player.z + (dx / l) * side);
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
}
