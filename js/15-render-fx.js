// ---------------------------------------------------------------- Anzeige
const heatEls = [...$('heat').children], mapC = $('map').getContext('2d');
function hud() {
  $('kmh').textContent = Math.round(Math.abs(player.speed) * 3.6);
  $('nitro').style.width = (player.nitro * 100) + '%';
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
  const W = 220, s = W / 200; mapC.clearRect(0, 0, W, W); mapC.save(); mapC.translate(W / 2, W / 2); mapC.rotate(player.h); mapC.scale(s, s); mapC.translate(-player.x, -player.z);
  mapC.fillStyle = 'rgba(40,110,200,0.55)'; for (const q of waterQuads) mapC.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]);
  mapC.lineWidth = ROAD; mapC.lineCap = 'square';
  mapC.strokeStyle = 'rgba(200,180,255,0.4)'; mapC.beginPath(); for (const r of roadSegs) if (!r[4]) { mapC.moveTo(r[0], r[1]); mapC.lineTo(r[2], r[3]); } mapC.stroke();
  mapC.strokeStyle = 'rgba(255,90,190,0.85)'; mapC.beginPath(); for (const r of roadSegs) if (r[4]) { mapC.moveTo(r[0], r[1]); mapC.lineTo(r[2], r[3]); } mapC.stroke();
  for (const c of police) { mapC.fillStyle = c.state === 'chase' ? (blink ? '#ff2040' : '#3050ff') : '#ffffff'; mapC.beginPath(); mapC.arc(c.x, c.z, 4, 0, 7); mapC.fill(); }
  if (R.active) {
    mapC.strokeStyle = 'rgba(63,224,255,0.9)'; mapC.lineWidth = 5; mapC.beginPath(); R.route.forEach(([x, z], k) => k ? mapC.lineTo(x, z) : mapC.moveTo(x, z)); mapC.stroke();
    const [gx, gz] = R.cps[Math.min(R.pi, R.cps.length - 1)]; mapC.fillStyle = '#3fe0ff'; mapC.beginPath(); mapC.arc(gx, gz, 8, 0, 7); mapC.fill();
    if (R.rival) { mapC.fillStyle = '#' + R.rv.color.toString(16).padStart(6, '0'); mapC.beginPath(); mapC.arc(R.rival.x, R.rival.z, 5, 0, 7); mapC.fill(); }
  }
  if (!R.active) { for (const sp of SPOTS_NOW) { const c = SPOT_COL[sp.kind]; mapC.fillStyle = `rgb(${Math.min(255, c[0] * 140)},${Math.min(255, c[1] * 140)},${Math.min(255, c[2] * 140)})`; mapC.beginPath(); mapC.arc(sp.pos[0], sp.pos[1], 7, 0, 7); mapC.fill(); }
    if (NAV.on && NAV.route) { mapC.strokeStyle = 'rgba(63,224,255,0.9)'; mapC.lineWidth = 5; mapC.beginPath(); NAV.route.forEach(([x, z], k) => k ? mapC.lineTo(x, z) : mapC.moveTo(x, z)); mapC.stroke(); } }
  mapC.restore();
  if (R.active) $('race').innerHTML = raceHud();
  mapC.fillStyle = '#ff7a1a'; mapC.beginPath(); mapC.moveTo(W / 2, W / 2 - 9); mapC.lineTo(W / 2 + 6, W / 2 + 7); mapC.lineTo(W / 2 - 6, W / 2 + 7); mapC.fill();
}

let Q_LEVEL = 0, slowT = 0, fastT = 0, ftAvg = 16;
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
function emit(kind, x, y, z, vx, vy, vz) {
  if (parts.length > (Q_LEVEL > 1 ? 70 : 140)) return;
  const add = kind !== 'smoke';
  const mat = new THREE.SpriteMaterial({ map: add ? softTex : smokeTex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
  if (kind === 'smoke') mat.color.setRGB(0.55, 0.52, 0.62); else if (kind === 'glass') mat.color.setRGB(1.4, 1.8, 2.2); else if (kind === 'fire') mat.color.setRGB(0.6, 1.6, 3.5); else mat.color.setRGB(3.5, 1.6, 0.4);
  const s = new THREE.Sprite(mat); s.position.set(x, y, z); scene.add(s);
  parts.push({ s, vx, vy, vz, life: kind === 'smoke' ? 1.1 : kind === 'fire' ? 0.25 : kind === 'glass' ? 0.9 : 0.5, age: 0, kind, size: kind === 'smoke' ? 1.2 : kind === 'fire' ? 0.7 : kind === 'glass' ? 0.09 : 0.18 });
}
function smokeCount() { let n = 0; for (const p of parts) if (p.kind === 'smoke') n++; return n; }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt; const t = p.age / p.life;
    if (t >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
    if (p.kind === 'spark' || p.kind === 'glass') p.vy -= 18 * dt;
    if (p.kind === 'glass' && p.s.position.y < 0.05) { p.s.position.y = 0.05; p.vy *= -0.25; p.vx *= 0.5; p.vz *= 0.5; }
    const sz = p.kind === 'smoke' ? p.size * (1 + t * 2.5) : p.size * (1 - t * 0.6);
    p.s.scale.set(sz, sz, sz); const dc = p.s.position.distanceTo(camera.position), near = Math.min(1, Math.max(0, (dc - 2.5) / 5)); // vor der Kamera ausblenden
    p.s.material.opacity = (p.kind === 'smoke' ? 0.3 * (1 - t) : 1 - t) * (p.kind === 'smoke' ? near : 1);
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

const movers = () => R.active && R.rival ? [player, ...police, R.rival] : [player, ...police];
function syncMesh(c) {
  const rx = c.rx ?? c.x, rz = c.rz ?? c.z, rh = c.rh ?? c.h;
  c.g.position.set(rx, 0, rz); c.g.rotation.set(0, rh, 0); c.body.rotation.set(c.pitch, 0, c.lean);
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
function updateCamera(dt) {
  const px = player.rx ?? player.x, pz = player.rz ?? player.z, ph = player.rh ?? player.h, fx = -Math.sin(ph), fz = -Math.cos(ph), sf = Math.min(Math.abs(player.speed) / player.max, 1.4);
  const dist = 5.8 + sf * 2.4 - (player.boost ? 0.6 : 0);
  camPos.set(px - fx * dist - player.lx * 0.25, 1.85 + sf * 0.3, pz - fz * dist - player.lz * 0.25);
  camera.position.lerp(camPos, 1 - Math.exp(-dt * 8));
  G.shake = Math.max(G.shake - dt * 2, player.boost ? 0.05 : 0);
  if (G.shake > 0) camera.position.add(V.set((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake, 0));
  camera.lookAt(look.set(px + fx * 12, 1.35, pz + fz * 12));
  camera.rotation.z += player.lean * -0.6; // leichtes Mitneigen in Kurven
  const fov = 64 + sf * 15 + (player.boost ? 9 : 0); camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- Post-Processing
let composer = null, bloom = null, grade = null;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, speed: { value: 0 }, time: { value: 0 }, boost: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float speed, time, boost; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
    void main(){
      vec2 d = vUv - 0.5; float r = dot(d, d);
      vec2 off = d * (0.0006 + speed * 0.0025 + boost * 0.008);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      if (boost > 0.0) { vec3 b = vec3(0.0); for (int i = 1; i <= 4; i++) b += texture2D(tDiffuse, vUv - d * float(i) * 0.012 * boost).rgb; col = mix(col, b * 0.25, smoothstep(0.02, 0.2, r) * 0.7); }
      col = aces(col * 1.1);
      col = pow(col, vec3(1.0 / 2.2));
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.15);
      col *= vec3(1.0, 0.97, 1.04);
      col *= mix(1.0, 0.5, smoothstep(0.1, 0.55, r));
      float n = fract(sin(dot(vUv * 731.0 + time, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * 0.02;
      gl_FragColor = vec4(col, 1.0);
    }`
};
function setupComposer() {
  if (!(THREE.EffectComposer && THREE.UnrealBloomPass && THREE.RenderPass && THREE.ShaderPass)) return false;
  try {
    // bewusst einfaches 8-Bit-Ziel ohne MSAA: läuft auf allen iPhones
    const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType });
    composer = new THREE.EffectComposer(renderer, rt);
    composer.addPass(new THREE.RenderPass(scene, camera));
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.65, 0.4, 0.85);
    composer.addPass(bloom);
    grade = new THREE.ShaderPass(GradeShader); composer.addPass(grade);
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputEncoding = THREE.LinearEncoding;
    return true;
  } catch (e) { composer = null; return false; }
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
  if (composer) { composer.setPixelRatio ? composer.setPixelRatio(DPR) : 0; composer.setSize(w, h); bloom.resolution.set(w * DPR / 2, h * DPR / 2); }
}
addEventListener('resize', resize); resize();

// Automatische Qualität: wird es zu langsam, schalten wir schrittweise Effekte ab
function adaptQuality(dt) {
  ftAvg += (dt * 1000 - ftAvg) * 0.05;
  if (ftAvg > 26) { slowT += dt; fastT = 0; } else { slowT = 0; }
  if (slowT > 2.5 && Q_LEVEL < 3) {
    Q_LEVEL++; slowT = 0;
    if (Q_LEVEL === 1) { DPR = Math.max(1, DPR - 0.35); sunL.castShadow = false; resize(); }
    if (Q_LEVEL === 2) { mirror.visible = false; groundMat.opacity = 0.95; rain.visible = false; }
    if (Q_LEVEL === 3 && composer) { DPR = 1; simpleRendering(); resize(); }
  }
}

resetPlayer(); for (let i = 0; i < 3; i++) spawnCop(false); camera.position.set(player.x, 4, player.z + 9);
let running = false, last = performance.now(), acc = 0, sparkT = 0;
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
  scene.fog.color.copy(day ? lin(0xaebdd0) : FOG); scene.fog.density = day ? 0.0014 : 0.0062;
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
}
// Schatten: Gebäude, Bäume und Autos werfen, Boden und Gehwege empfangen
for (const m of staticMeshes) if (m.material && (FACADE_MATS.includes(m.material) || m === plainMesh)) m.castShadow = true;
plainMesh.receiveShadow = walkMesh.receiveShadow = marksMesh.receiveShadow = true;
function shadowCar(c) { c.g.traverse(o => { if (o.isMesh && !o.userData.noMirror) o.castShadow = true; }); }
shadowCar(player);
for (const b of document.querySelectorAll('.md')) b.addEventListener('click', () => { document.querySelectorAll('.md').forEach(x => x.classList.toggle('sel', x === b)); setMode(b.dataset.m === 'day'); });
loadHdri(); setMode(false);
for (const b of document.querySelectorAll('.q2')) b.addEventListener('click', () => { applyQuality(b.dataset.q); document.querySelectorAll('.q2').forEach(x => x.classList.toggle('sel', x === b)); });
{ let q = isMobile ? 'mittel' : 'hoch'; try { q = localStorage.getItem('heatline_q') || q; } catch (e) {} applyQuality(q); }
function showcaseCam(now) {
  const a = now / 9000 + 0.6, r = 6.2; camera.position.set(player.x + Math.sin(a) * r, 1.25, player.z + Math.cos(a) * r);
  const dx = player.x - camera.position.x, dz = player.z - camera.position.z, l = Math.hypot(dx, dz), side = innerWidth > innerHeight ? 2.3 : 0;
  camera.lookAt(player.x + (-dz / l) * side, 0.75, player.z + (dx / l) * side);
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
}
