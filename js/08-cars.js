// ---------------------------------------------------------------- Autos
function profile(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); } s.closePath(); return s; }
function extrude(shape, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -width / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
}
const SHADOW = new THREE.PlaneGeometry(3.2, 5.6); SHADOW.rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: softTex, color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false });
const glassMat = new THREE.MeshPhysicalMaterial({ color: lin(0x0b111c), metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 });
const darkMat = new THREE.MeshStandardMaterial({ color: lin(0x0e0f13), roughness: 0.55, metalness: 0.2 });
const tireMat = new THREE.MeshStandardMaterial({ color: lin(0x151518), roughness: 0.92, metalness: 0 });
const rimMat = new THREE.MeshStandardMaterial({ color: lin(0xb4b6bf), roughness: 0.22, metalness: 1.0, envMapIntensity: 1.6 });
const hubMat = new THREE.MeshStandardMaterial({ color: lin(0x1a1b20), roughness: 0.5, metalness: 0.6 });
const discMat = new THREE.MeshStandardMaterial({ color: lin(0x5a5c62), roughness: 0.4, metalness: 0.9 });
const caliperMat = new THREE.MeshStandardMaterial({ color: lin(0xc8202a), roughness: 0.35, metalness: 0.3 });
const chromeMat = new THREE.MeshStandardMaterial({ color: lin(0xd8dae0), roughness: 0.12, metalness: 1.0, envMapIntensity: 1.8 });
const houseMat = new THREE.MeshStandardMaterial({ color: lin(0x1c2028), roughness: 0.1, metalness: 0.8 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.8, 3.3), toneMapped: false });
const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.08, 0.2), toneMapped: false });
const tailGlassMat = new THREE.MeshStandardMaterial({ color: lin(0x5a0608), emissive: 0x3a0002, roughness: 0.1, metalness: 0.3 });
const plateMat = new THREE.MeshStandardMaterial({ color: lin(0xd8d8d0), roughness: 0.5 });

// Zweifarbige Folierung im Shader: dunkle Flanke unten, die nach hinten ansteigt, mit heller Trennlinie (scharfe Kante, unabhängig vom Gitter)
function liveryShader(mat, police) {
  mat.customProgramCacheKey = () => police ? 'liveryP' : 'livery';
  const U = mat.userData.u = { uMode: { value: police ? 0 : 1 }, uAcc: { value: new THREE.Color(0.028, 0.029, 0.033) } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position;');
    sh.fragmentShader = 'varying vec3 vLP;\nuniform float uMode;\nuniform vec3 uAcc;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${police ? 'if (abs(vLP.z - 0.2) < 0.95 && vLP.y > 0.33 && vLP.y < 0.86) diffuseColor.rgb = vec3(0.02);' : ''}
      float yb = ${police ? '-1.0' : '0.5 + 0.13 * clamp((vLP.z + 0.8) / 2.6, 0.0, 1.0) + 0.03 * sin(vLP.z * 2.2)'};
      float dd = vLP.y - yb;
      if (uMode > 0.5 && uMode < 1.5 && vLP.y < 1.0) { if (dd < -0.014) diffuseColor.rgb = uAcc; else if (dd < 0.014) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), 0.6); }
      if (uMode > 1.5 && uMode < 2.5 && abs(abs(vLP.x) - 0.24) < 0.09 && vLP.y > 0.6) diffuseColor.rgb = uAcc; // Rennstreifen über Haube, Dach und Heck
      if (uMode > 2.5) { // Schrottlook: Grundierungs-Tür, Rostflecken, rostige Schweller
        if (vLP.x > 0.0 && abs(vLP.z + 0.1) < 0.55 && vLP.y < 0.95) diffuseColor.rgb = vec3(0.16, 0.16, 0.15);
        float n = sin(vLP.x * 7.1 + vLP.z * 3.3) * sin(vLP.z * 5.7 - vLP.y * 9.0) + 0.45 * sin(vLP.z * 13.0 + vLP.y * 21.0 + vLP.x * 4.0) + 0.2 * sin(vLP.z * 41.0 + vLP.x * 37.0);
        vec3 rust = vec3(0.14, 0.045, 0.012) * (0.75 + 0.5 * fract(sin(dot(floor(vLP * 40.0), vec3(12.9, 78.2, 37.7))) * 43758.5));
        if (n > 0.62) diffuseColor.rgb = rust;
        if (vLP.y < 0.4 + 0.05 * sin(vLP.z * 6.0)) diffuseColor.rgb = mix(diffuseColor.rgb, rust, 0.75);
      }`);
  };
}
let COP_GEO = null;
function copGeo() {
  if (COP_GEO) return COP_GEO;
  const buf = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const S = 2.4 / 32767; COP_GEO = {};
  for (const k in COP3D) { const d = COP3D[k], g = new THREE.BufferGeometry(), p16 = new Int16Array(buf(d.p)), P = new Float32Array(p16.length);
    for (let i = 0; i < P.length; i++) P[i] = p16[i] * S;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf(d.nr)), 3, true));
    if (d.u) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf(d.u)), 2, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf(d.i)), 1)); g.computeBoundingSphere(); COP_GEO[k] = g; }
  const L = new THREE.TextureLoader(), tex = u => { const t = L.load(u); t.encoding = THREE.sRGBEncoding; t.anisotropy = anis; return t; };
  COP_GEO.paintMat = new THREE.MeshPhysicalMaterial({ map: tex(COP_TEX.body), metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });
  COP_GEO.civMap = tex(COP_TEX.civ);
  COP_GEO.wheelMat = new THREE.MeshStandardMaterial({ map: tex(COP_TEX.tire), metalness: 0.5, roughness: 0.55, envMapIntensity: 0.8 });
  COP_GEO.blinkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.45, 0.05), toneMapped: false });
  return COP_GEO;
}
// Modell-Autos (aus Meshy erzeugt, als eigene Dateien nachgeladen): Langstreckenrenner „lm“
const GLB_CARS = { proto_lm: { file: 'cars/lm', light: { head: [-1.9, 0.5, 0.62, 0.55, 0.95], tail: [2.15, 0.62, 0.8, 0.55] } },
  proto_sc: { file: 'cars/sc', light: { head: [-2.05, 0.55, 0.72, 0.4, 0.9], tail: [2.12, 0.78, 0.95, 0.3] }  },
  proto_wg: { file: 'cars/wg', light: { head: [-2.15, 0.62, 0.78, 0.6, 0.95], tail: [2.18, 0.7, 1.05, 0.3] } } };
const GLB_DATA = {};
function loadGlbCar(kind) {
  const D = GLB_DATA[kind] || (GLB_DATA[kind] = { ready: false });
  if (D.p) return D.p;
  const f = GLB_CARS[kind].file;
  D.p = fetch(f + '.json').then(r => { if (!r.ok) throw new Error('Modell fehlt'); return r.json(); }).then(js => { const s = atob(js.b64), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); const buf = u8.buffer;
    const h = new Uint32Array(buf, 0, 2), nv = h[0], ni = h[1], bb = new Float32Array(buf, 8, 6); let o = 32;
    const al = n => { o += n; o += (4 - o % 4) % 4; };
    const pq = new Int16Array(buf, o, nv * 3); al(nv * 6); const nq = new Int8Array(buf, o, nv * 3); al(nv * 3); const uq = new Uint16Array(buf, o, nv * 2); al(nv * 4); const idx = new Uint32Array(buf, o, ni);
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
    for (let i = 0; i < nv * 3; i++) { const k = i % 3; P[i] = bb[k] + (pq[i] + 32768) / 65535 * (bb[k + 3] - bb[k]); N[i] = nq[i] / 127; }
    for (let i = 0; i < nv * 2; i++) U[i] = uq[i] / 65535;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const L = new THREE.TextureLoader(), T = (u, srgb) => { const t = L.load(u); t.flipY = false; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
    const lt = GLB_CARS[kind].light;
    const m = new THREE.MeshPhysicalMaterial({ map: T(f + '_c.jpg', true), roughnessMap: T(f + '_m.jpg'), metalnessMap: T(f + '_m.jpg'), normalMap: T(f + '_n.jpg'), roughness: 0.85, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 1.0, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.5, -0.5) });
    m.customProgramCacheKey = () => 'glb_' + kind;
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vLP; varying vec3 vLN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position; vLN = normal;');
      if (!lt) return; const hd = lt.head, tl = lt.tail;
      sh.fragmentShader = 'varying vec3 vLP; varying vec3 vLN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ax = abs(vLP.x), y = vLP.y, z = vLP.z;
        if (z < ${hd[0].toFixed(3)} && y > ${hd[1].toFixed(3)} && y < ${hd[2].toFixed(3)} && ax > ${hd[3].toFixed(3)} && ax < ${hd[4].toFixed(3)} && vLN.z < -0.2) totalEmissiveRadiance += vec3(3.0, 3.0, 3.3);
        if (z > ${tl[0].toFixed(3)} && y > ${tl[1].toFixed(3)} && y < ${tl[2].toFixed(3)} && ax > ${tl[3].toFixed(3)} && vLN.z > 0.2) totalEmissiveRadiance += vec3(3.0, 0.05, 0.1);`);
    };
    D.geo = geo; D.mat = m; D.ready = true;
    // Autos, die noch mit dem Platzhalter fahren, jetzt umbauen
    for (const c of [player, ...police]) if (c && c.kind === kind && c.glbWait) { swapMesh(c, kind); if (c === player) { const e = entryFor(SAVE.sel); if (e) applyLook(c, e.look); } }
  }).catch(e => { D.err = e; });
  return D.p;
}
function buildGlbCar(kind, body, g, r, add) {
  const D = GLB_DATA[kind];
  if (!D || !D.ready) { loadGlbCar(kind); r.glbWait = true; // Platzhalter: dunkle Silhouette, bis das Modell geladen ist
    const m = new THREE.MeshStandardMaterial({ color: lin(0x2a2c32), roughness: 0.5, metalness: 0.4 }); const b = new THREE.Mesh(roundBox(2.0, 0.8, 4.6, 0.3), m); b.position.y = 0.55; body.add(b); }
  else { r.glbWait = false; add(D.geo, D.mat); }
  // Lack, Felgen und Scheiben stecken in der Textur: Tuning-Farben wirken hier (noch) nicht
  r.gm = new THREE.MeshStandardMaterial(); r.rm = new THREE.MeshStandardMaterial(); r.glb = true;
}
function carMesh(color, police, rival = false, kind = 'coupe') {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const CAR = GLB_CARS[kind] ? null : carGeo(police ? 'sedan' : kind === 'v12' ? 'coupe' : kind);
  const paint = new THREE.MeshPhysicalMaterial({ color: lin(color), metalness: 0.6, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 });
  liveryShader(paint, police);
  const add = (geo, mat, parent = body) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
  const box = (sx, sy, sz, x, y, z, mat) => { const m = add(roundBox(sx, sy, sz, Math.min(sx, sy, sz) * 0.4), mat); m.position.set(x, y, z); return m; };
  const gm = glassMat.clone(), rm = rimMat.clone();
  const r = { body, gm, rm, kind }, C3 = police || kind === 'v12' ? copGeo() : null;
  if (C3) {
    if (police) { r.red = new THREE.MeshBasicMaterial({ color: 0x400008, toneMapped: false }); r.blue = new THREE.MeshBasicMaterial({ color: 0x000840, toneMapped: false });
      add(C3.paint, C3.paintMat); add(C3.barL, r.red); add(C3.barR, r.blue); add(C3.copx, darkMat); }
    else { paint.map = C3.civMap; add(C3.paint, paint); }
    add(C3.dark, darkMat); add(C3.glass, gm); add(C3.head, headMat); add(C3.tail, tailMat); add(C3.blink, C3.blinkMat); add(C3.wheel, C3.wheelMat, g);
  } else if (GLB_CARS[kind]) buildGlbCar(kind, body, g, r, add); else {
  add(CAR.paint, paint); add(CAR.glass, gm); add(CAR.dark, darkMat); add(CAR.chrome, chromeMat);
  add(CAR.headHouse, houseMat); add(CAR.head, headMat); add(CAR.tail, tailMat); add(CAR.tailGlass, tailGlassMat); add(CAR.plate, plateMat);
  const wingM = add(CAR.wing, darkMat); wingM.name = 'wing'; wingM.visible = !police && (kind === 'coupe' || kind === 'super');
  const lipM = add(CAR.lip, paint); lipM.name = 'lip'; lipM.visible = !police && kind === 'muscle';
  add(CAR.tire, tireMat, g); add(CAR.hub, hubMat, g); add(CAR.rim, police ? hubMat : rm, g); add(CAR.disc, discMat, g); add(CAR.caliper, police ? darkMat : caliperMat, g);
  }
  const shadow = add(SHADOW, shadowMat, g); shadow.position.y = 0.03; shadow.renderOrder = 2; shadow.userData.noMirror = true;
  if (police) {
    r.pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), poolMat.clone()); r.pool.position.y = 0.05; r.pool.material.color.set(0); r.pool.renderOrder = 2; r.pool.userData.noMirror = true; g.add(r.pool);
  } else {
    const ug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.8).rotateX(-Math.PI / 2), poolMat.clone()); ug.material.color.setRGB(0.25, 1.0, 1.4); ug.position.y = 0.06; ug.renderOrder = 2; ug.userData.noMirror = true; g.add(ug);
    if (!rival) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(8, 26).rotateX(-Math.PI / 2), poolMat.clone()); beam.material.color.setRGB(0.55, 0.5, 0.42); beam.position.set(0, 0.06, -15); beam.renderOrder = 2; beam.userData.noMirror = true; g.add(beam);
    const spot = new THREE.SpotLight(0xfff1dc, 3.5, 60, 0.55, 0.6, 1.2); spot.position.set(0, 1, -2); spot.target.position.set(0, 0, -20); spot.userData.noMirror = true; spot.target.userData.noMirror = true; g.add(spot); g.add(spot.target); r.spot = spot;
    }
    r.paint = paint; r.ug = ug;
  }
  scene.add(g);
  const mg = g.clone(); const drop = []; mg.traverse(o => { if (o.userData.noMirror) drop.push(o); }); drop.forEach(o => o.parent.remove(o)); mirror.add(mg);
  r.paint = paint;
  return { g, mg, ...r };
}
// Optik-Tuning auf ein Auto anwenden (Spoiler, Felgen, Scheiben, Höhe, Folierung)
const RIM_COL = { silber: 0xb4b6bf, schwarz: 0x1b1c20, gold: 0xc9a043, bronze: 0x8a5a32, weiss: 0xe8e8ec };
function applyLook(c, L) {
  c.paint.color.copy(lin(L.paint));
  const show = (n, v) => { c.g.traverse(o => { if (o.name === n) o.visible = v; }); c.mg.traverse(o => { if (o.name === n) o.visible = v; }); };
  show('wing', L.wing === 2); show('lip', L.wing === 1);
  c.rm.color.copy(lin(RIM_COL[L.rims] || RIM_COL.silber)); c.rm.metalness = L.rims === 'schwarz' ? 0.5 : 1;
  c.gm.color.copy(lin([0x1c2634, 0x0b111c, 0x030406][L.tint || 0]));
  c.body.position.y = -[0, 0.035, 0.07][L.height || 0];
  const u = c.paint.userData.u; if (u) { u.uMode.value = L.livery; u.uAcc.value.copy(lin(L.accent)); }
  const junk = L.livery === 3; c.paint.roughness = junk ? 0.72 : 0.26; c.paint.clearcoat = junk ? 0 : 1; c.paint.metalness = junk ? 0.25 : 0.6;
}
function makeCar(color, police, rival = false, kind = 'coupe') {
  return { x: 0, z: 0, h: 0, speed: 0, lx: 0, lz: 0, nitro: 1, boost: false, drift: false, thr: 0, steer: 0, hb: false, nos: false,
    max: 55, lean: 0, pitch: 0, police, ...carMesh(color, police, rival, kind), state: 'patrol', tx: 0, tz: 0, wx: 0, wz: 0, rep: 0, stuck: 0, rev: 0, revS: 0, px: -999, pz: -999 };
}

const fwd = c => [-Math.sin(c.h), -Math.cos(c.h)];

function drive(c, dt) {
  let [fx, fz] = fwd(c);
  c.boost = c.nos && c.nitro > 0 && c.thr > 0;
  c.nitro = c.boost ? Math.max(0, c.nitro - dt * 0.3 / (c.nosK || 1)) : Math.min(1, c.nitro + dt * 0.04 * (c.nosK || 1));
  const top = c.max * (c.boost ? 1.35 : 1);
  c.drift = Math.abs(c.steer) > 0.3 && c.speed > 14 && (c.hb || c.thr < 0);
  if (c.thr > 0) {
    if (c.speed < -0.5) c.speed += 38 * dt;
    else c.speed += 20 * (c.acc || 1) * (1 - Math.min(Math.max(c.speed / top, 0), 1) * 0.55) * (c.boost ? 1.9 : 1) * c.thr * dt;
  } else if (c.thr < 0) {
    if (c.speed > 0.5) c.speed -= 38 * (c.drift ? 0.25 : 1) * dt * -c.thr; else c.speed -= 10 * dt * -c.thr;
  } else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 4 * dt);
  if (c.hb) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 9 * dt);
  if (c.speed > top) c.speed = Math.max(top, c.speed - 14 * dt);
  c.speed = Math.max(c.speed, -12);
  const sf = Math.min(Math.abs(c.speed) / 9, 1), hs = 1 - 0.5 * Math.min(Math.abs(c.speed) / c.max, 1), dir = c.speed >= 0 ? 1 : -1;
  const vx = fx * c.speed + c.lx, vz = fz * c.speed + c.lz;
  c.h -= c.steer * 2.4 * (c.grip || 1) * (c.drift ? 1.45 : 1) * sf * hs * dir * dt;
  [fx, fz] = fwd(c);
  c.speed = vx * fx + vz * fz; c.lx = vx - fx * c.speed; c.lz = vz - fz * c.speed;
  const k = 1 - Math.exp(-(c.drift ? 1.6 : 9 * (c.grip || 1)) * dt); c.lx -= c.lx * k; c.lz -= c.lz * k;
  c.x += (fx * c.speed + c.lx) * dt; c.z += (fz * c.speed + c.lz) * dt;
  collide(c, fx, fz);
  c.lean += ((c.steer * 0.07 * (c.stab || 1) * sf * dir * (c.drift ? 1.6 : 1)) - c.lean) * (1 - Math.exp(-8 * dt));
}
// Raster für schnelle Kollisions- und Sichtprüfungen
const GRID = new Map(), bigSolids = []; let gridBuilt = false;
function buildGrid() {
  gridBuilt = true;
  for (const s of solids) {
    if (s.x1 - s.x0 > CELL * 2 || s.z1 - s.z0 > CELL * 2) { bigSolids.push(s); continue; }
    for (let i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) for (let j = Math.floor(s.z0 / CELL); j <= Math.floor(s.z1 / CELL); j++) {
      const k = i * 1000 + j; if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(s);
    }
  }
}
function near(x0, z0, x1, z1) {
  if (!gridBuilt) buildGrid();
  const out = new Set(bigSolids);
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const a = GRID.get(i * 1000 + j); if (a) for (const s of a) out.add(s); }
  return out;
}
function collide(c, fx, fz) {
  const R = 1.4;
  for (const s of near(c.x - R, c.z - R, c.x + R, c.z + R)) {
    if (c.x < s.x0 - R || c.x > s.x1 + R || c.z < s.z0 - R || c.z > s.z1 + R) continue;
    const qx = Math.max(s.x0, Math.min(c.x, s.x1)), qz = Math.max(s.z0, Math.min(c.z, s.z1));
    let dx = c.x - qx, dz = c.z - qz, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    if (d < 1e-4) { const opts = [[c.x - s.x0, -1, 0], [s.x1 - c.x, 1, 0], [c.z - s.z0, 0, -1], [s.z1 - c.z, 0, 1]].sort((a, b) => a[0] - b[0]); dx = opts[0][1]; dz = opts[0][2]; d = 0; }
    else { dx /= d; dz /= d; }
    c.x += dx * (R - d); c.z += dz * (R - d); c.blockedT = G.t;
    if (s.car) { pushCar(s, c, dx, dz, fx, fz); continue; }
    hit(c, dx, dz, fx, fz, null);
  }
}
// Geparkte Autos: werden beim Aufprall weggeschoben, drehen sich, wippen, Funken und Glassplitter
const movingCars = new Set();
function pushCar(s, c, nx, nz, fx, fz) {
  const P = s.car, vx = fx * c.speed + c.lx, vz = fz * c.speed + c.lz, vn = vx * nx + vz * nz;
  if (vn >= 0) return;
  const imp = -vn, share = 0.55; // Impuls: geparktes Auto ist etwa so schwer wie das eigene
  P.vx += -nx * imp * share; P.vz += -nz * imp * share;
  P.spin += ((c.x - (s.x0 + s.x1) / 2) * -nz + (c.z - (s.z0 + s.z1) / 2) * nx) * imp * 0.05 * (Math.random() < 0.5 ? 1 : -1);
  P.rv += imp * 0.012 * (Math.random() < 0.5 ? 1 : -1); P.dmg = Math.min(1, P.dmg + imp / 40);
  const nvx = vx - nx * vn * (1 - 0.35), nvz = vz - nz * vn * (1 - 0.35); // Spieler verliert nur einen Teil
  const before = c.speed; c.speed = (nvx * fx + nvz * fz) * 0.95; c.lx = (nvx - fx * c.speed) * 0.5; c.lz = (nvz - fz * c.speed) * 0.5;
  movingCars.add(s);
  if (c === player && imp > 1.5) {
    const ix = c.x - nx * 1.4, iz = c.z - nz * 1.4;
    G.shake = Math.min(0.5, 0.06 + imp * 0.025); sfx.thud(imp * 1.3); sfx.crunch && sfx.crunch(imp);
    if (imp > 3) { sparks(ix, iz, Math.min(26, imp * 1.6 | 0)); for (let i = 0; i < Math.min(18, imp | 0); i++) emit('glass', ix, 0.9, iz, (Math.random() - 0.5) * 8 - nx * 3, 2 + Math.random() * 4, (Math.random() - 0.5) * 8 - nz * 3); }
    if (G.heat) { G.bounty += 25; }
  }
}
function updateParkedCars(dt) {
  if (!movingCars.size) return;
  const touched = new Set();
  for (const s of movingCars) {
    const P = s.car, it = P.it, sp = Math.hypot(P.vx, P.vz);
    if (sp > 0) { const k = Math.max(0, sp - 9 * dt) / sp; P.vx *= k; P.vz *= k; } // Reifen bremsen
    P.spin *= Math.exp(-3 * dt);
    P.rv += (-P.roll * 60 - P.rv * 6) * dt; P.roll += P.rv * dt; // Wippen auf den Federn
    const dx = P.vx * dt, dz = P.vz * dt;
    // nicht in Häuser oder andere Hindernisse schieben
    let blocked = false; const cx = (s.x0 + s.x1) / 2 + dx, cz = (s.z0 + s.z1) / 2 + dz;
    for (const o of near(cx - 3, cz - 3, cx + 3, cz + 3)) if (o !== s && (!o.small || o.car) && cx + P.hx > o.x0 && cx - P.hx < o.x1 && cz + P.hz > o.z0 && cz - P.hz < o.z1) {
      if (o.car) { if (!movingCars.has(o) || Math.hypot(o.car.vx, o.car.vz) < sp * 0.5) { o.car.vx += P.vx * 0.6; o.car.vz += P.vz * 0.6; o.car.spin += (Math.random() - 0.5) * 0.6; o.car.rv += 0.05; movingCars.add(o); if (sp > 4) sfx.crunch && sfx.crunch(sp * 0.6); } P.vx *= 0.4; P.vz *= 0.4; }
      blocked = true; break; }
    if (blocked) { P.vx *= -0.2; P.vz *= -0.2; } else { s.x0 += dx; s.x1 += dx; s.z0 += dz; s.z1 += dz; it.x += dx; it.z += dz;
      const k = Math.floor(cx / CELL) * 1000 + Math.floor(cz / CELL); if (!GRID.has(k)) GRID.set(k, []); const a = GRID.get(k); if (!a.includes(s)) a.push(s); }
    P.ry += P.spin * dt;
    it.m.compose(V.set(it.x, 0, it.z), Q.setFromEuler(new THREE.Euler(P.roll * 0.4, P.ry, P.roll * (0.6 + P.dmg))), new THREE.Vector3(1, 1, 1));
    touched.add(P.type);
    if (Math.hypot(P.vx, P.vz) < 0.05 && Math.abs(P.spin) < 0.02 && Math.abs(P.roll) < 0.003 && Math.abs(P.rv) < 0.01) { P.vx = P.vz = P.spin = 0; movingCars.delete(s); }
  }
  for (const t of touched) propLOD1(t, player.x, player.z);
}
function hit(c, nx, nz, fx, fz, other) {
  let vx = fx * c.speed + c.lx, vz = fz * c.speed + c.lz; const vn = vx * nx + vz * nz;
  if (vn >= 0) return;
  vx -= nx * vn; vz -= nz * vn;
  const before = c.speed; c.speed = (vx * fx + vz * fz) * 0.92; c.lx = (vx - fx * c.speed) * 0.5; c.lz = (vz - fz * c.speed) * 0.5;
  const impact = Math.abs(before - c.speed);
  if (c === player && impact > 1) onCrash(other, impact);
}
function carPairs() {
  const all = R.active && R.rival ? [player, R.rival, ...police] : [player, ...police];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; let dx = a.x - b.x, dz = a.z - b.z; const d = Math.hypot(dx, dz);
    if (d > 2.6 || d < 1e-4) continue; dx /= d; dz /= d; const p = (2.6 - d) / 2;
    a.x += dx * p; a.z += dz * p; b.x -= dx * p; b.z -= dz * p;
    hit(a, dx, dz, ...fwd(a), b); hit(b, -dx, -dz, ...fwd(b), a);
  }
}

