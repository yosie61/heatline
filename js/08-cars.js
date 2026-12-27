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
// Die „Kröte“ (Startwagen): Form des Meshy-Modells verändert, damit sie nicht wie ein Serienwagen aussieht.
// Steileres, kantiges Heck statt Schrägheck, höhere Fahrgastzelle, breite Radkästen. Räder, Stoßfänger und Lichtpunkte bleiben, wo sie sind.
function warpKroete(P, nv) {
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < nv; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    // Heck: oben weiter nach hinten ziehen, so wird aus der flachen Klappe eine fast senkrechte Heckwand (ohne den Flügel)
    if (z > 1.3) z = Math.min(2.04, 1.3 + (z - 1.3) * (1 + 0.6 * sm(0.8, 1.45, y)));
    // Dach: höher und ein Stück nach vorn gestreckt, wirkt hochbeinig und kastig
    y = y > 1.0 ? 1.0 + (y - 1.0) * 1.14 : y;
    // Radkästen: seitlich ausgestellt (Kotflügel), unten an der Schwelle nicht
    const ax = Math.abs(x), wz = Math.min(Math.abs(z + 1.35), Math.abs(z - 1.35));
    if (ax > 0.55) x *= 1 + 0.075 * sm(0.75, 0.3, wz) * sm(0.2, 0.45, y) * sm(1.1, 0.8, y);
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
}
// Modell-Autos (aus Meshy erzeugt, als eigene Dateien nachgeladen): Langstreckenrenner „lm“
const GLB_CARS = { proto_lm: { file: 'cars/lm', plate: [0.32, null], pl: 0, light: { head: [-1.9, 0.5, 0.62, 0.55, 0.95], tail: [2.15, 0.62, 0.8, 0.55] } },
  proto_sc: { file: 'cars/sc', plate: [0.592, null], pl: 0.49, light: { head: [-2.05, 0.55, 0.72, 0.4, 0.9], tail: [2.12, 0.78, 0.95, 0.3] }  },
  proto_wg: { file: 'cars/wg', plate: [0.78, null], pl: 0.53, light: { head: [-2.15, 0.62, 0.78, 0.6, 0.95], tail: [2.18, 0.7, 1.05, 0.3] } },
  proto_sp: { file: 'cars/sp', plate: [0.553, null], pl: 0.37, light: { head: [-2.0, 0.5, 0.72, 0.5, 1.0], tail: [2.02, 0.6, 0.85, 0.3] }  },
  proto_pk: { file: 'cars/pk', plate: [0.667, null], pl: 0.31, light: { head: [-2.45, 0.8, 1.1, 0.5, 1.05], tail: [2.45, 0.75, 1.2, 0.5] } },
  proto_sd: { file: 'cars/sd', plate: [0.493, 0.413], pl: 0.51, light: { head: [-2.2, 0.55, 0.8, 0.5, 1.0], tail: [2.2, 0.7, 0.95, 0.3] } },
  proto_su: { file: 'cars/su', plate: [0.877, null], pl: 0.51, light: { head: [-2.20, 0.75, 1.05, 0.5, 1.05], tail: [2.20, 0.85, 1.15, 0.3] } },
  proto_rd: { file: 'cars/rd', plate: [0.553, null], pl: 0.35, light: { head: [-1.85, 0.55, 0.8, 0.5, 1.05], tail: [1.85, 0.65, 0.9, 0.3] } },
  proto_hb: { file: 'cars/hb', plate: [0.542, 0.503], pl: 0.35, light: { head: [-1.80, 0.6, 0.9, 0.5, 1.05], tail: [1.80, 0.75, 1.05, 0.3] } },
  proto_cp: { file: 'cars/cp', plate: [0.6, null], pl: 0.29, light: { head: [-2.00, 0.55, 0.8, 0.5, 1.05], tail: [2.00, 0.65, 0.95, 0.3] } },
  proto_rs: { file: 'cars/rs', plate: [0.813, null], pl: 0.35, light: { head: [-2.05, 0.6, 0.85, 0.5, 1.05], tail: [2.05, 0.7, 1.0, 0.3] } },
  proto_tr: { file: 'cars/tr', plate: [0.3, null], pl: 0.23, light: { head: [-2.05, 0.55, 0.8, 0.5, 1.05], tail: null } },
  proto_bg: { file: 'cars/bg', plate: [0.87, null], pl: 0.29, light: { head: [-1.75, 0.55, 0.8, 0.5, 1.05], tail: [1.75, 0.6, 0.95, 0.3] } },
  proto_hy: { file: 'cars/hy', plate: [0.5, null], pl: 0.27, light: { head: null, tail: [2.10, 0.6, 0.95, 0.3] } },
  proto_ep: { file: 'cars/ep', plate: [0.5, null], pl: 0.91, light: { head: null, tail: [2.20, 0.6, 0.95, 0.3] } },
  proto_rm: { file: 'cars/rm', plate: [0.647, 0.247], pl: 0.23, light: { head: [-1.90, 0.55, 0.8, 0.5, 1.05], tail: null } },
  proto_sw: { file: 'cars/sw', plate: [0.76, null], pl: 0.43, light: { head: [-2.15, 0.55, 0.8, 0.5, 1.05], tail: [2.15, 0.6, 0.95, 0.3] } },
  proto_st: { file: 'cars/st', warp: warpKroete, plate: [0.833, 0.37], pl: 0.46, key: [0.8, 1.0, 0.6], light: { head: [-1.80, 0.6, 0.85, 0.5, 1.05], tail: [1.80, 0.7, 1.0, 0.3] } } };
// ---------------------------------------------------------------- Werkstatt: Form der Modell-Autos, Aufkleber, Anbauteile
// Welche Teile zu welchem Modell passen: spo = Art des Spoilers (roof = Dachspoiler, deck = auf dem Kofferraum, 0 = keiner, z. B. weil ab Werk ein Flügel dran ist), kit = Splitter/Schweller/Diffusor/Lufthutze
const GLB_TUN = { proto_st: { spo: 'roof', kit: 1 }, proto_hb: { spo: 'roof', kit: 1 }, proto_wg: { spo: 'roof', kit: 1 }, proto_rs: { spo: 'roof', kit: 1 }, proto_su: { spo: 'roof', kit: 1 },
  proto_sw: { spo: 'roof', kit: 1 }, proto_pk: { spo: 0, kit: 1 }, proto_sd: { spo: 'deck', kit: 1 }, proto_rd: { spo: 'deck', kit: 1 }, proto_sp: { spo: 'deck', kit: 1 }, proto_cp: { spo: 'deck', kit: 1 },
  proto_rm: { spo: 0, kit: 1, wing: 1 }, proto_sc: { spo: 0, kit: 1, wing: 1 }, proto_bg: { spo: 0, kit: 0 }, proto_tr: { spo: 0, kit: 0, race: 1 }, proto_lm: { spo: 0, kit: 0, race: 1 },
  proto_ep: { spo: 0, kit: 0, race: 1 }, proto_hy: { spo: 0, kit: 0, race: 1 } };
// Form aus den Eckpunkten: Höhenprofil der Wagenmitte, Türbreite, Schwellerhöhe, Unterkanten vorn/hinten, Dachende, Kofferraum, Haube
function glbShape(P, nv, bb, wh) {
  const z0 = bb[2], nb = Math.ceil((bb[5] - z0) / 0.05) + 2, top = new Float32Array(nb).fill(-1), top2 = new Float32Array(nb).fill(-1), zm = (wh.x + wh.y) / 2;
  let hwD = 0, wx = 0, noseY = 9, tailY = 9;
  for (let i = 0; i < nv; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2], b = Math.round((z - z0) / 0.05);
    if (x < 0.35 && y > top[b]) top[b] = y;
    if (x > 0.15 && x < 0.55 && y > top2[b]) top2[b] = y; // neben der Mitte: ohne Antenne und Haifischflosse
    if (Math.abs(z - zm) < 0.4 && y > 0.3 && y < 0.6 && x > hwD) hwD = x;
    if (Math.abs(z - wh.x) < 0.2 && Math.abs(y - 0.37) < 0.12 && x > wx) wx = x;
    if (x < 0.6 && z < z0 + 0.3 && y < noseY) noseY = y;
    if (x < 0.6 && z > bb[5] - 0.3 && y < tailY) tailY = y; }
  const topAt = z => { const b = Math.round((z - z0) / 0.05); let m = -1; for (let k = -2; k <= 2; k++) if (b + k >= 0 && b + k < nb) m = Math.max(m, top[b + k]); return m; };
  let sill = 9, zNb = 9, zTb = -9;
  for (let i = 0; i < nv; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (Math.abs(z - zm) < 0.3 && x > hwD - 0.25 && y < sill) sill = y;
    if (x < 0.6 && y < noseY + 0.08 && z < zNb) zNb = z;
    if (x < 0.6 && y < tailY + 0.08 && z > zTb) zTb = z; }
  // Dachende (von hinten gesucht) und Kofferraumhöhe
  let roofY = 0; for (let b = 0; b < nb; b++) roofY = Math.max(roofY, top2[b]);
  let zRE = zm; for (let b = nb - 1; b >= 0; b--) if (top2[b] > roofY * 0.95) { zRE = z0 + b * 0.05; break; }
  let yDeck = 0; for (let z = bb[5] - 0.5; z < bb[5] - 0.1; z += 0.05) yDeck = Math.max(yDeck, topAt(z));
  // Windschutzscheibe: erster steiler Anstieg hinter der Vorderachse, davor liegt die Haube
  let zW = zm; for (let z = wh.x - 0.3; z < zm; z += 0.05) if (topAt(z + 0.2) - topAt(z) > 0.12) { zW = z; break; }
  const hs = Math.max(z0 + 0.3, wh.x - 0.6), hz = (hs + zW - 0.05) / 2;
  let hwS = 0, hwN = 0, hwT = 0, hwR = 0, hwK = 0; const yRE = top2[Math.round((zRE - z0) / 0.05)];
  for (let i = 0; i < nv; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (Math.abs(z - zm) < 0.4 && y > sill && y < sill + 0.12 && x > hwS) hwS = x;
    if (y < noseY + 0.12 && z < zNb + 0.35 && x > hwN) hwN = x;
    if (y < tailY + 0.12 && z > zTb - 0.35 && x > hwT) hwT = x;
    if (y > yRE - 0.1 && Math.abs(z - zRE) < 0.2 && x > hwR) hwR = x;
    if (y > yDeck - 0.12 && Math.abs(z - (bb[5] - 0.3)) < 0.15 && x > hwK) hwK = x; }
  const belt = bb[4] * 0.55, dy0 = sill + 0.18;
  return { bb, wh, topAt, hwD, wx: wx || bb[3], sill, hwS: hwS || hwD, nose: { y: noseY, z: zNb, hw: hwN || hwD }, tail: { y: tailY, z: zTb, hw: hwT || hwD },
    roof: { z: zRE, y: yRE, hw: hwR || 0.6 }, deck: { y: yDeck, hw: hwK || hwD * 0.8 }, hood: { z: hz, y: topAt(hz), len: zW - 0.05 - hs, s: Math.min(0.62, Math.max(0.3, (zW - 0.05 - hs) * 0.85)), sl: (topAt(hz + 0.15) - topAt(hz - 0.15)) / 0.3 },
    door: { z: zm - 0.12, y: (dy0 + belt) / 2, s: Math.min(0.5, Math.max(0.28, (belt - dy0) * 0.95)) } };
}
const DEC_NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); DEC_NONE.needsUpdate = true;
const RIM_COLS = { silber: 0xc4c6cc, schwarz: 0x1b1c20, gunmetal: 0x4a4d55, gold: 0xc9a043, bronze: 0x8a5a32, weiss: 0xe8e8ec, rot: 0xc0181e, blau: 0x1f5bff, neon: 0x7dff3a };
const CAL_COLS = { rot: 0xd01818, gelb: 0xffc21a, orange: 0xff6a0a, blau: 0x1f6bff, gruen: 0x2bd46a, silber: 0xb4b6bf, schwarz: 0x202024 };
// Flaggen: auf 384 × 256 gezeichnet (3:2), im Aufkleber auf 256 × 256 gestaucht und am Auto wieder breit projiziert
const stripesH = (...c) => g => c.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 256 / c.length, 384, 256 / c.length + 1); });
const stripesV = (...c) => g => c.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 384 / c.length, 0, 384 / c.length + 1, 256); });
const star = (g, x, y, r, rot = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
const FLAGS = {
  de: ['🇩🇪', stripesH('#000', '#dd0000', '#ffce00')], tr: ['🇹🇷', g => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#fff'; g.beginPath(); g.arc(140, 128, 64, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(156, 128, 51, 0, 7); g.fill(); g.fillStyle = '#fff'; star(g, 225, 128, 32, Math.PI); }],
  at: ['🇦🇹', stripesH('#ed2939', '#fff', '#ed2939')], ch: ['🇨🇭', g => { g.fillStyle = '#d52b1e'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#fff'; g.fillRect(162, 58, 60, 140); g.fillRect(122, 98, 140, 60); }],
  it: ['🇮🇹', stripesV('#009246', '#fff', '#ce2b37')], fr: ['🇫🇷', stripesV('#002395', '#fff', '#ed2939')], es: ['🇪🇸', g => { stripesH('#aa151b', '#f1bf00', '#f1bf00', '#aa151b')(g); }],
  nl: ['🇳🇱', stripesH('#ae1c28', '#fff', '#21468b')], pl: ['🇵🇱', stripesH('#fff', '#dc143c')], ua: ['🇺🇦', stripesH('#0057b7', '#ffd700')],
  gb: ['🇬🇧', g => { g.fillStyle = '#012169'; g.fillRect(0, 0, 384, 256); g.lineCap = 'butt'; for (const [w, c] of [[52, '#fff'], [18, '#c8102e']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(384, 256); g.moveTo(384, 0); g.lineTo(0, 256); g.stroke(); }
    g.fillStyle = '#fff'; g.fillRect(160, 0, 64, 256); g.fillRect(0, 96, 384, 64); g.fillStyle = '#c8102e'; g.fillRect(172, 0, 40, 256); g.fillRect(0, 108, 384, 40); }],
  us: ['🇺🇸', g => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, i * 256 / 13, 384, 256 / 13 + 1); } g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 160, 138); g.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) star(g, 14 + k * 26 + (r % 2) * 6, 16 + r * 26, 7); }],
  jp: ['🇯🇵', g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#bc002d'; g.beginPath(); g.arc(192, 128, 76, 0, 7); g.fill(); }],
  br: ['🇧🇷', g => { g.fillStyle = '#009c3b'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(192, 24); g.lineTo(360, 128); g.lineTo(192, 232); g.lineTo(24, 128); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(192, 128, 58, 0, 7); g.fill(); }],
  zf: ['🏁', g => { for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) { g.fillStyle = (r + k) % 2 ? '#111' : '#fff'; g.fillRect(k * 384 / 9, r * 256 / 6, 384 / 9 + 1, 256 / 6 + 1); } }],
};
// Aufkleber-Bild: links die Startnummer (runder Kreis), rechts die Flagge
function decalTex(c, L) {
  const key = (L.num || 0) + '|' + (L.flag || ''); if (c.decKey === key && c.decTex) return c.decTex;
  const cv = c.decCv || (c.decCv = document.createElement('canvas')); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.clearRect(0, 0, 512, 256);
  if (L.num) { g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#111'; g.beginPath(); g.arc(128, 128, 106, 0, 7); g.stroke();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 800 ${L.num > 9 ? 128 : 150}px "Chakra Petch", "Arial Black", sans-serif`; g.fillText(String(L.num), 128, 136); }
  const F = FLAGS[L.flag]; if (F) { g.save(); g.translate(260, 0); g.scale(248 / 384, 1); g.beginPath(); g.rect(0, 0, 384, 256); g.clip(); F[1](g); g.restore(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(262, 2, 244, 252); }
  if (!c.decTex) c.decTex = new THREE.CanvasTexture(cv); c.decTex.needsUpdate = true; c.decKey = key; return c.decTex;
}
// Anbauteile: Carbon (feines Karomuster) oder in Wagenfarbe
let CARBON = null;
function carbonMat() {
  if (CARBON) return CARBON; const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const gr = g.createLinearGradient(x * 8, y * 8, x * 8 + ((x + y) % 2 ? 8 : 0), y * 8 + ((x + y) % 2 ? 0 : 8)); gr.addColorStop(0, '#1d1f24'); gr.addColorStop(1, '#3a3d45'); g.fillStyle = gr; g.fillRect(x * 8, y * 8, 8, 8); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); t.encoding = THREE.sRGBEncoding;
  return CARBON = new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
}
const kitBox = (sx, sy, sz, x, y, z, mat, rx = 0) => { const m = new THREE.Mesh(roundBox(sx, sy, sz, Math.min(sx, sy, sz) * 0.4), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; return m; };
function buildKit(c, L) {
  const bodies = [c.body, c.mg && c.mg.children[0]];
  for (const b of bodies) { const old = b && b.getObjectByName('hlKit'); if (old) { b.remove(old); if (b === c.body) old.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } }
  const D = GLB_DATA[c.kind], T = GLB_TUN[c.kind]; if (!c.glb || !D || !D.ready || !T) return;
  const k = L.kit || {}, spo = T.spo ? L.spo || 0 : 0; if (!(T.kit && (k.fs || k.sk || k.df || k.hs)) && !spo) return;
  const S = D.shape, cfg = GLB_CARS[c.kind], grp = new THREE.Group(); grp.name = 'hlKit';
  // Wagenfarbe: gewählte Lackfarbe, bei „Original“ der Grundton des Modells
  let pm = carbonMat();
  if (L.kitM && cfg.pl) { const kc = cfg.key ? cfg.key.map(v => v / Math.max(...cfg.key) * cfg.pl) : [cfg.pl, cfg.pl, cfg.pl];
    const col = L.paint === GLB_ORIG ? new THREE.Color(kc[0] ** 2, kc[1] ** 2, kc[2] ** 2) : lin(L.paint);
    pm = new THREE.MeshPhysicalMaterial({ color: col, metalness: L.fin === 1 ? 0.7 : 0.35, roughness: L.fin === 2 ? 0.75 : 0.3, clearcoat: L.fin === 2 ? 0 : 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 }); }
  const dark = darkMat;
  if (T.kit && k.fs) { const n = S.nose, w = n.hw * 1.8, y = Math.max(0.07, n.y - 0.005); grp.add(kitBox(w, 0.03, 0.26, 0, y, n.z + 0.1, pm));
    for (const sx of [-1, 1]) grp.add(kitBox(0.025, 0.08, 0.16, sx * w / 2, y + 0.035, n.z + 0.1, pm)); }
  if (T.kit && k.sk) { const len = (S.wh.y - S.wh.x) - 1.1, zc = (S.wh.x + S.wh.y) / 2;
    for (const sx of [-1, 1]) grp.add(kitBox(0.09, 0.1, len, sx * (S.hwS + 0.015), S.sill + 0.04, zc, pm)); }
  if (T.kit && k.df) { const t = S.tail, w = t.hw * 1.4, y = Math.max(0.08, t.y);
    grp.add(kitBox(w, 0.03, 0.3, 0, y, t.z - 0.18, pm, -0.22));
    for (let i = 0; i < 5; i++) grp.add(kitBox(0.02, 0.09, 0.26, (i - 2) * w / 5.5, y - 0.03, t.z - 0.17, dark, -0.22)); }
  if (T.kit && k.hs) { const h = S.hood, sl = Math.atan(h.sl || 0), w = Math.min(0.45, S.hwD * 0.45), l = Math.min(0.6, Math.max(0.35, h.len * 0.55));
    const sc = kitBox(w, 0.11, l, 0, h.y + 0.035, h.z + 0.05, pm, sl); grp.add(sc);
    grp.add(kitBox(w * 0.8, 0.07, 0.02, 0, h.y + 0.045 - (l / 2) * Math.sin(sl), h.z + 0.05 - l / 2 * Math.cos(sl) - 0.005, dark, sl)); }
  if (spo && T.spo === 'roof') { const R = S.roof, w = R.hw * 1.9;
    if (spo === 1) grp.add(kitBox(w, 0.035, 0.3, 0, R.y - 0.01, R.z + 0.1, pm, 0.18));
    else { grp.add(kitBox(w, 0.035, 0.32, 0, R.y + 0.12, R.z + 0.08, pm, 0.1)); for (const sx of [-1, 1]) { grp.add(kitBox(0.025, 0.16, 0.12, sx * w * 0.3, R.y + 0.05, R.z + 0.0, dark)); grp.add(kitBox(0.02, 0.12, 0.34, sx * w / 2, R.y + 0.1, R.z + 0.08, pm)); } } }
  if (spo && T.spo === 'deck') { const zt = S.bb[5], yd = S.deck.y, w = S.deck.hw * 1.95;
    if (spo === 1) grp.add(kitBox(w * 0.92, 0.05, 0.16, 0, yd + 0.02, zt - 0.14, pm, -0.25));
    else { const hgt = spo === 2 ? 0.22 : 0.36, ch = spo === 2 ? 0.3 : 0.38, ww = spo === 2 ? w : w * 1.08;
      grp.add(kitBox(ww, 0.035, ch, 0, yd + hgt, zt - 0.3, pm, -0.12));
      for (const sx of [-1, 1]) { grp.add(kitBox(0.03, hgt, 0.12, sx * ww * 0.3, yd + hgt / 2, zt - 0.28, dark)); grp.add(kitBox(0.02, 0.17, ch + 0.06, sx * ww / 2, yd + hgt + 0.02, zt - 0.3, pm)); } } }
  if (!grp.children.length) return;
  c.body.add(grp); if (bodies[1]) bodies[1].add(grp.clone());
}
const GLB_DATA = {}, GLB_ORIG = 0x3a3c42; // GLB_ORIG: Lackfarbe „Original“ (Textur unverändert)
// Kennzeichen mit dem Modellnamen (ohne Hersteller), z. B. „FURIA GT“
const BRANDS = ['Marlow & Pike', 'Valtrano', 'Brennholt', 'Ostwerk', 'Kaido', 'Aurex'];
const PLATE_GEO = new THREE.PlaneGeometry(0.46, 0.1);
function modelPlateMat(kind) {
  const d = DEALER.find(x => x.kind === kind), full = kind === 'proto_st' ? 'Ostwerk Kröte' : d ? d.car : '';
  let t = full; for (const b of BRANDS) if (t.startsWith(b + ' ')) { t = t.slice(b.length + 1); break; }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const x = cv.getContext('2d');
  x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 512, 112); x.strokeStyle = '#111'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 106);
  x.fillStyle = '#1d3fa8'; x.fillRect(6, 6, 52, 100); x.fillStyle = '#fff'; x.font = '700 26px "Chakra Petch", sans-serif'; x.textAlign = 'center'; x.fillText('HL', 32, 92);
  x.fillStyle = '#111'; let fs = 76; x.font = `700 ${fs}px "Chakra Petch", sans-serif`; const tx = t.toUpperCase();
  while (x.measureText(tx).width > 420 && fs > 30) { fs -= 4; x.font = `700 ${fs}px "Chakra Petch", sans-serif`; }
  x.textBaseline = 'middle'; x.fillText(tx, 284, 60);
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 });
}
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
    if (GLB_CARS[kind].warp) GLB_CARS[kind].warp(P, nv);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const L = new THREE.TextureLoader(), T = (u, srgb) => { const t = L.load(u); t.flipY = false; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
    const lt = GLB_CARS[kind].light;
    // Achsen und Radgröße aus dem Modell: dort bleiben Felgen und Reifen beim Umlackieren unberührt
    let zf = 0, nf = 0, zr = 0, nr = 0; for (let i = 0; i < nv; i++) { const y = P[i * 3 + 1], x = Math.abs(P[i * 3]), z = P[i * 3 + 2]; if (y < 0.12 && x > bb[3] * 0.5) { if (z < 0) { zf += z; nf++; } else { zr += z; nr++; } } }
    const wh = new THREE.Vector3(nf ? zf / nf : -1.4, nr ? zr / nr : 1.4, 0.37), cfg = GLB_CARS[kind];
    const S = D.shape = glbShape(P, nv, bb, wh);
    const tx = { map: T(f + '_c.jpg', true), mr: T(f + '_m.jpg'), nm: T(f + '_n.jpg') };
    D.mk = () => {
    const m = new THREE.MeshPhysicalMaterial({ map: tx.map, roughnessMap: tx.mr, metalnessMap: tx.mr, normalMap: tx.nm, roughness: 0.85, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 1.0, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.5, -0.5) });
    m.customProgramCacheKey = () => 'glb_' + kind;
    const u = m.userData.u = { uPaint: { value: new THREE.Color(1, 1, 1) }, uPaintOn: { value: 0 }, uTint: { value: 1 }, uPL: { value: cfg.pl || 1 }, uWh: { value: wh }, uKey: { value: cfg.key ? new THREE.Vector4(cfg.key[0] / Math.max(...cfg.key), cfg.key[1] / Math.max(...cfg.key), cfg.key[2] / Math.max(...cfg.key), 1) : new THREE.Vector4(0, 0, 0, 0) }, uHW: { value: bb[3] }, uBelt: { value: bb[4] * 0.55 },
      // Werkstatt: Zweitfarbe, Lackart, Felgen, Bremssättel, Startnummer und Flagge (Aufkleber werden auf die Seiten und die Haube projiziert)
      uAcc: { value: new THREE.Color(0x18181c) }, uTwo: { value: 0 }, uClean: { value: 0 }, uFin: { value: 0 }, uCan: { value: cfg.pl ? 1 : 0 }, uRimS: { value: 0 }, uRimR: { value: 0.8 }, uRimC: { value: new THREE.Color(0xc4c6cc) }, uRimOn: { value: 0 },
      uCal: { value: new THREE.Color(0xd01818) }, uCalOn: { value: 0 }, uWX: { value: S.wx }, uDec: { value: DEC_NONE }, uDecOn: { value: new THREE.Vector3() }, uDP: { value: new THREE.Vector4(S.door.z, S.door.y, S.door.s, S.hood.z) }, uDH: { value: S.hood.s } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      // Lackfarbe und Scheibentönung: graue Lackflächen der Textur umfärben (Schattierung bleibt), dunkle Scheiben oberhalb der Gürtellinie abdunkeln oder aufhellen
      sh.fragmentShader = 'uniform vec3 uPaint, uAcc, uRimC, uCal, uDecOn; uniform float uPaintOn, uTint, uPL, uHW, uBelt, uTwo, uClean, uFin, uCan, uRimS, uRimR, uRimOn, uCalOn, uWX, uDH; uniform vec3 uWh; uniform vec4 uKey, uDP; uniform sampler2D uDec;\nvarying vec3 vLP; varying vec3 vLN;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float hlW = 0.0; vec2 hlMR = vec2(0.0);
        { vec3 sc = sqrt(max(diffuseColor.rgb, 0.0)); float mx = max(sc.r, max(sc.g, sc.b)), sat = (mx - min(sc.r, min(sc.g, sc.b))) / max(mx, 0.001), ax = abs(vLP.x);
          float wd = min(length(vec2(vLP.y - uWh.z, vLP.z - uWh.x)), length(vec2(vLP.y - uWh.z, vLP.z - uWh.y))), inW = (ax > uHW - 0.45 && wd < uWh.z + 0.07) ? 1.0 : 0.0;
          float pm0 = (uKey.w > 0.0 ? (1.0 - smoothstep(0.1, 0.22, length(sc / max(mx, 0.001) - uKey.rgb))) * smoothstep(0.03, 0.08, mx) : (1.0 - smoothstep(0.08, 0.16, sat)) * (1.0 - smoothstep(0.1, 0.2, abs(mx - uPL))) * (1.0 - inW)) * uCan;
          float pm = pm0 * uPaintOn, lum = mx / uPL;
          // Dekor-Flecken: gelbe und gelbgrüne Farbtupfer der Modell-Textur im unteren Bereich (Schweller, Bremssättel) abdunkeln
          if (uClean > 0.5) { float yg = step(0.3, mx) * step(0.4, sat) * step(sc.r * 0.75, sc.g) * step(sc.b * 1.7, sc.r) * (1.0 - smoothstep(uBelt, uBelt + 0.08, vLP.y)); sc = mix(sc, vec3(mx * 0.3), yg); }
          sc = mix(sc, uPaint * lum, pm);
          float tw = 0.0; // Zweitfarbe: 1 Dach, 2 Rennstreifen, 3 Seitenstreifen, 4 unten
          if (uTwo > 0.5) { if (uTwo < 1.5) tw = step(uBelt + 0.22, vLP.y);
            else if (uTwo < 2.5) tw = 1.0 - smoothstep(0.07, 0.08, abs(ax - 0.17));
            else if (uTwo < 3.5) tw = step(0.45, abs(vLN.x)) * (1.0 - smoothstep(0.03, 0.04, abs(vLP.y - uBelt + 0.08)));
            else tw = 1.0 - step(uDP.y - uDP.z * 0.3, vLP.y); }
          sc = mix(sc, uAcc * lum, pm0 * tw);
          if (uFin > 0.5) { hlW = pm0; float fl = fract(sin(dot(floor(vLP * 160.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5; hlMR = uFin < 1.5 ? vec2(0.8, 0.3 + fl * 0.16) : vec2(0.05, 0.8); }
          // Felgen: eigenes Speichenmuster oder Originalfelge umfärben, Bremssättel in Wunschfarbe
          if (inW > 0.5 && uRimS + uRimOn + uCalOn > 0.5) {
            float zA = vLP.z < (uWh.x + uWh.y) * 0.5 ? uWh.x : uWh.y, dy = vLP.y - uWh.z, dz = (vLP.z - zA) * sign(vLP.x);
            float r = length(vec2(dy, dz)) / (uWh.z * uRimR);
            if (r < 1.0 && abs(vLN.x) > 0.25 && ax > uWX - 0.24) {
              if (uRimS > 0.5) {
                float a = atan(dy, dz), N = uRimS < 1.5 ? 5.0 : uRimS < 2.5 ? 10.0 : uRimS < 3.5 ? 8.0 : uRimS < 4.5 ? 9.0 : 5.0, st = 6.2832 / N, solid = (r > 0.9 || r < 0.2) ? 1.0 : 0.0;
                if (uRimS < 2.5) { float d = abs(fract(a / st) - 0.5) * st * r; solid = max(solid, step(d, uRimS < 1.5 ? mix(0.13, 0.08, r) : mix(0.06, 0.035, r))); }
                else if (uRimS < 3.5) { float d1 = abs(fract((a + r * 0.8) / st) - 0.5), d2 = abs(fract((a - r * 0.8) / st) - 0.5); solid = max(solid, step(min(d1, d2) * st * r, 0.035)); }
                else if (uRimS < 4.5) { float d = abs(fract((a + r * 1.5) / st) - 0.5); solid = max(solid, 1.0 - step(d, 0.17) * step(0.34, r) * step(r, 0.84)); }
                else { float d = abs(fract(a / st) - 0.5) * st * r; solid = max(solid, r < 0.55 ? step(d, 0.075) : step(abs(d - (r - 0.55) * 0.45), 0.038)); }
                if (r > 0.2 && r < 0.26) solid *= 0.55; // Nabenfuge
                float ca = atan(dy, vLP.z - zA), calM = step(abs(ca - 0.8), 0.5) * step(0.5, r) * step(r, 0.9);
                vec3 gap = (r > 0.3 && r < 0.88) ? vec3(0.17, 0.17, 0.18) * (0.8 + 0.4 * fract(r * 9.0)) : vec3(0.03);
                vec3 col = mix(mix(gap, uCalOn > 0.5 ? uCal : vec3(0.72, 0.07, 0.06), calM), uRimC * (0.75 + 0.5 * mx) * (r < 0.1 ? 0.6 : 1.0), solid);
                sc = col; hlW = solid; hlMR = vec2(0.85, 0.32);
              } else {
                float rimPx = (1.0 - smoothstep(0.15, 0.25, sat)) * smoothstep(0.16, 0.3, mx);
                if (uRimOn > 0.5) sc = mix(sc, uRimC * min(1.3, mx / 0.55), rimPx);
                if (uCalOn > 0.5) sc = mix(sc, uCal * (0.5 + mx), smoothstep(0.3, 0.45, sat) * smoothstep(0.15, 0.25, mx));
              }
            }
          }
          // Startnummer und Flagge an den Türen, Nummer auf der Haube
          if (uDecOn.x + uDecOn.y > 0.5 && abs(vLN.x) > 0.5 && ax > uHW - 0.4 && vLP.y < uBelt && inW < 0.5) {
            float sx = -sign(vLP.x);
            vec2 u1 = vec2(sx * (vLP.z - uDP.x) / uDP.z + 0.5, (vLP.y - uDP.y) / uDP.z + 0.5);
            if (uDecOn.x > 0.5 && u1.x > 0.0 && u1.x < 1.0 && u1.y > 0.0 && u1.y < 1.0) { vec4 d = texture2D(uDec, vec2(u1.x * 0.5, u1.y)); sc = mix(sc, d.rgb, d.a); hlW *= 1.0 - d.a; }
            vec2 u2 = vec2(sx * (vLP.z - uDP.x + uDP.z * 1.0) / (uDP.z * 0.72) + 0.5, (vLP.y - uDP.y - uDP.z * 0.1) / (uDP.z * 0.48) + 0.5);
            if (uDecOn.y > 0.5 && u2.x > 0.0 && u2.x < 1.0 && u2.y > 0.0 && u2.y < 1.0) { vec4 d = texture2D(uDec, vec2(0.5 + u2.x * 0.5, u2.y)); sc = mix(sc, d.rgb, d.a); hlW *= 1.0 - d.a; }
          }
          if (uDecOn.z > 0.5 && vLN.y > 0.5) { vec2 u3 = vec2(vLP.x / uDH + 0.5, -(vLP.z - uDP.w) / uDH + 0.5);
            if (u3.x > 0.0 && u3.x < 1.0 && u3.y > 0.0 && u3.y < 1.0) { vec4 d = texture2D(uDec, vec2(u3.x * 0.5, u3.y)); sc = mix(sc, d.rgb, d.a); hlW *= 1.0 - d.a; } }
          float gm = (1.0 - smoothstep(0.1, 0.2, sat)) * (1.0 - smoothstep(0.17, 0.28, mx)) * step(uBelt, vLP.y) * (1.0 - inW) * (1.0 - pm);
          sc *= mix(1.0, uTint, gm); diffuseColor.rgb = sc * sc; }`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, hlMR.x, hlW); roughnessFactor = mix(roughnessFactor, hlMR.y, hlW);');
      sh.vertexShader = 'varying vec3 vLP; varying vec3 vLN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position; vLN = normal;');
      if (!lt) return; const hd = lt.head, tl = lt.tail;
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ax = abs(vLP.x), y = vLP.y, z = vLP.z; vec3 dc = diffuseColor.rgb; float dmx = max(dc.r, max(dc.g, dc.b)), dmn = min(dc.r, min(dc.g, dc.b));
        float mRed = smoothstep(0.012, 0.06, dc.r - 1.5 * max(dc.g, dc.b)) * (1.0 - smoothstep(0.1, 0.18, max(dc.g, dc.b) / max(dc.r, 0.001))), mWht = smoothstep(0.25, 0.55, dmx) * (1.0 - smoothstep(0.35, 0.6, (dmx - dmn) / max(dmx, 0.001)));
        ${hd ? '' : '//'}if (z < ${hd ? (hd[0] + 0.35).toFixed(3) : 0} && y > ${hd ? (hd[1] - 0.15).toFixed(3) : 0} && y < ${hd ? (hd[2] + 0.15).toFixed(3) : 0} && ax > 0.2 && vLN.z < 0.3) totalEmissiveRadiance += vec3(3.0, 3.0, 3.3) * mWht;
        ${tl ? '' : '//'}if (z > ${tl ? (tl[0] - 0.35).toFixed(3) : 0} && y > ${tl ? (tl[1] - 0.15).toFixed(3) : 0} && y < ${tl ? (tl[2] + 0.15).toFixed(3) : 0} && ax > 0.15 && vLN.z > -0.3) totalEmissiveRadiance += vec3(4.0, 0.08, 0.12) * mRed;`);
    };
    return m; };
    // Kennzeichen: Fläche am Heck (und ggf. vorne) per Strahl suchen, Schild mit dem Modellnamen
    D.plates = []; { const tm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), pl = GLB_CARS[kind].plate || [];
      pl.forEach((y, i) => { if (y == null) return; const sg = i ? -1 : 1; rc.set(new THREE.Vector3(0, y, sg * 10), new THREE.Vector3(0, 0, -sg)); const h = rc.intersectObject(tm)[0];
        if (h) D.plates.push({ p: h.point.clone().add(new THREE.Vector3(0, 0, sg * 0.012)), back: sg > 0 }); }); }
    D.plateMat = modelPlateMat(kind);
    D.geo = geo; D.mat = D.mk(); D.ready = true;
    // Autos, die noch mit dem Platzhalter fahren, jetzt umbauen
    for (const c of [player, ...police, ...(typeof R !== 'undefined' && R.rivals || [])]) if (c && c.kind === kind && c.glbWait) { const L = c.lookL; swapMesh(c, kind); if (c === player) { const e = entryFor(SAVE.sel); if (e) applyLook(c, e.look); } else if (L) applyLook(c, L); }
  }).catch(e => { D.err = e; });
  return D.p;
}
function buildGlbCar(kind, body, g, r, add) {
  const D = GLB_DATA[kind];
  if (!D || !D.ready) { loadGlbCar(kind); r.glbWait = true; // Platzhalter: dunkle Silhouette, bis das Modell geladen ist
    const m = new THREE.MeshStandardMaterial({ color: lin(0x2a2c32), roughness: 0.5, metalness: 0.4 }); const b = new THREE.Mesh(roundBox(2.0, 0.8, 4.6, 0.3), m); b.position.y = 0.55; body.add(b); }
  else { r.glbWait = false; const m = D.mk(); r.glbU = m.userData.u; r.glbM = m; add(D.geo, m);
    for (const pp of D.plates) { const pm = add(PLATE_GEO, D.plateMat); pm.position.copy(pp.p); if (!pp.back) pm.rotation.y = Math.PI; } }
  // Felgen und Folierung stecken in der Textur; Lackfarbe und Tönung wirken über den Shader (applyLook)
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
  const shadow = add(SHADOW, shadowMat, g); shadow.position.y = 0.03; shadow.renderOrder = 2; shadow.userData.noMirror = true; r.shadowM = shadow;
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
  c.lookL = L; // merken, damit ein nachgeladenes Modell (Gegner) dieselbe Optik bekommt
  c.paint.color.copy(lin(L.paint));
  const show = (n, v) => { c.g.traverse(o => { if (o.name === n) o.visible = v; }); c.mg.traverse(o => { if (o.name === n) o.visible = v; }); };
  show('wing', L.wing === 2); show('lip', L.wing === 1);
  c.rm.color.copy(lin(RIM_COL[L.rims] || RIM_COL.silber)); c.rm.metalness = L.rims === 'schwarz' ? 0.5 : 1;
  c.gm.color.copy(lin([0x1c2634, 0x0b111c, 0x030406][L.tint || 0]));
  c.body.position.y = -[0, 0.015, 0.03][L.height || 0]; // tiefer, aber Reifen bleiben auf dem Asphalt
  const u = c.paint.userData.u; if (u) { u.uMode.value = L.livery; u.uAcc.value.copy(lin(L.accent)); }
  const junk = L.livery === 3; c.paint.roughness = junk ? 0.72 : 0.26; c.paint.clearcoat = junk ? 0 : 1; c.paint.metalness = junk ? 0.25 : 0.6;
  if (c.glbU) { const u = c.glbU; fillLook(L); u.uPaintOn.value = L.paint === GLB_ORIG || !GLB_CARS[c.kind].pl ? 0 : 1; u.uPaint.value.setHex(L.paint); u.uTint.value = [1.7, 1, 0.3][L.tint ?? 1];
    u.uAcc.value.setHex(L.accent ?? 0x18181c); u.uTwo.value = L.two || 0; u.uClean.value = L.clean && c.kind !== 'proto_bg' ? 1 : 0; u.uFin.value = L.fin || 0; u.uRimS.value = L.rimS || 0;
    const rc = RIM_COLS[L.rimC], cc = CAL_COLS[L.cal]; u.uRimOn.value = rc !== undefined ? 1 : 0; u.uRimC.value.setHex(rc ?? RIM_COLS.silber); u.uCalOn.value = cc !== undefined ? 1 : 0; u.uCal.value.setHex(cc ?? CAL_COLS.rot);
    u.uDecOn.value.set(L.num ? 1 : 0, L.flag ? 1 : 0, L.num && L.numP ? 1 : 0); u.uDec.value = L.num || L.flag ? decalTex(c, L) : DEC_NONE;
    if (c.glbM) c.glbM.clearcoat = L.fin === 2 ? 0.05 : 0.5;
    buildKit(c, L); }
}
function makeCar(color, police, rival = false, kind = 'coupe') {
  return { x: 0, z: 0, h: 0, speed: 0, lx: 0, lz: 0, nitro: 1, boost: false, drift: false, thr: 0, steer: 0, hb: false, nos: false,
    max: 55, lean: 0, pitch: 0, police, ...carMesh(color, police, rival, kind), state: 'patrol', tx: 0, tz: 0, wx: 0, wz: 0, rep: 0, stuck: 0, rev: 0, revS: 0, px: -999, pz: -999 };
}

const fwd = c => [-Math.sin(c.h), -Math.cos(c.h)];

// Sprung: in der Luft keine Lenkung und kein Gas, Schwerkraft zieht nach unten, Nase folgt der Flugbahn
function land(c, imp, gh) {
  c.air = false; c.y = gh; c.vy = 0; c.speed *= imp > 12 ? 0.85 : 0.96; c.bounce = Math.min(0.16, imp * 0.012);
  if (c === player) { G.shake = Math.min(0.6, 0.12 + imp * 0.04); sfx.land ? sfx.land(imp) : sfx.thud(Math.min(10, imp)); const [fx, fz] = fwd(c);
    for (let i = 0; i < 10; i++) emit('smoke', c.x + (Math.random() - 0.5) * 2.4, 0.3, c.z + (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 4 + fx * 3, 0.7, (Math.random() - 0.5) * 4 + fz * 3);
    if (imp > 9) sparks(c.x - fx * 1.5, c.z - fz * 1.5, Math.min(24, imp | 0)); }
}
function drive(c, dt) {
  if (c.air) {
    const [ax, az] = fwd(c); c.vy -= 22 * dt; c.y += c.vy * dt;
    c.x += (ax * c.speed + c.lx) * dt; c.z += (az * c.speed + c.lz) * dt; c.speed *= Math.exp(-0.05 * dt);
    c.tilt += (Math.max(-0.6, Math.min(0.6, Math.atan2(c.vy, Math.max(10, Math.abs(c.speed))))) - c.tilt) * (1 - Math.exp(-2.5 * dt));
    c.boost = false; c.drift = false;
    const gh = groundAt(c.x, c.z, c.y); if (c.y <= gh) land(c, -c.vy, gh);
    if (c.y < 3) collide(c, ax, az); return;
  }
  let [fx, fz] = fwd(c);
  c.boost = c.nos && c.nitro > 0 && c.thr > 0;
  c.nitro = c.boost ? Math.max(0, c.nitro - dt * 0.3 / (c.nosK || 1)) : Math.min(1, c.nitro + dt * 0.04 * (c.nosK || 1));
  const top = c.max * (c.boost ? 1.35 : 1);
  c.drift = Math.abs(c.steer) > 0.3 && c.speed > 14 && (c.hb || c.thr < 0);
  if (c.thr > 0) {
    if (c.speed < -0.5) c.speed += 38 * dt;
    else c.speed += 20 * (c.acc || 1) * (1 - Math.min(Math.max(c.speed / top, 0), 1) * 0.55 * (1 - (c.pull || 0))) * (1 + (c.launch || 0) * Math.max(0, 1 - c.speed / 25)) * (c.boost ? 1.9 : 1) * c.thr * dt;
  } else if (c.thr < 0) {
    if (c.speed > 0.5) c.speed -= 38 * (c.brk || 1) * (c.drift ? 0.25 : 1) * dt * -c.thr; else c.speed -= 10 * dt * -c.thr;
  } else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 4 * dt);
  if (c.hb) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 9 * dt);
  if (c.speed > top) c.speed = Math.max(top, c.speed - 14 * dt);
  c.speed = Math.max(c.speed, -12);
  // Spieler: Lenkung nimmt mit dem echten Tempo ab (nicht mit dem Höchsttempo des Autos), damit schnelle Autos ruhig bleiben
  const sf = Math.min(Math.abs(c.speed) / 9, 1), hs = c === player ? 1 / (1 + 0.7 * (c.speed / 32) ** 2) : 1 - 0.5 * Math.min(Math.abs(c.speed) / c.max, 1), dir = c.speed >= 0 ? 1 : -1;
  const vx = fx * c.speed + c.lx, vz = fz * c.speed + c.lz;
  c.h -= c.steer * 2.4 * (c.grip || 1) * (c.drift ? 1.45 : 1) * sf * hs * dir * dt;
  [fx, fz] = fwd(c);
  c.speed = vx * fx + vz * fz; c.lx = vx - fx * c.speed; c.lz = vz - fz * c.speed;
  const k = 1 - Math.exp(-(c.drift ? 1.6 : 9 * (c.grip || 1)) * dt); c.lx -= c.lx * k; c.lz -= c.lz * k;
  c.x += (fx * c.speed + c.lx) * dt; c.z += (fz * c.speed + c.lz) * dt;
  deckRail(c, fx, fz);
  { const g = (hillAt(c.x + fx * 2, c.z + fz * 2) - hillAt(c.x - fx * 2, c.z - fz * 2)) / 4; c.speed -= 9.8 * g * 0.75 * dt; } // bergauf langsamer, bergab schneller
  potholeHit(c, fx, fz);
  { const cy = c.y || 0, gh = groundAt(c.x, c.z, cy); // Rampe/Hochstraße: hochfahren, an der Kante abheben
    if (gh - cy > 0.7) { c.x -= (fx * c.speed + c.lx) * dt; c.z -= (fz * c.speed + c.lz) * dt; if (c === player && Math.abs(c.speed) > 4) { G.shake = 0.2; sfx.impact ? sfx.impact(Math.abs(c.speed) * 0.6, 'wall') : sfx.thud(4); } c.speed *= -0.25; c.lx = c.lz = 0; }
    else if (gh < cy - 0.15 && !(gh > 0 && gh > cy - 0.6 && deckAt(c.x, c.z, cy) === gh)) { c.air = true; c.vy = Math.max(c.vy || 0, 0); } // auf der Hochstraße bergab nicht abheben
    else { c.vy = (gh - cy) / dt; c.y = gh; }
    c.tilt = (c.tilt || 0) + ((gh > 0.02 ? Math.atan2(c.vy, Math.max(4, Math.abs(c.speed))) : 0) - (c.tilt || 0)) * (1 - Math.exp(-12 * dt)); }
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
// Feste Außenränder: jedes Auto ist ein gedrehtes Rechteck in seiner echten Größe (aus dem Modell gemessen).
// Vorher waren es Kreise mit 1,3 m Radius: hintereinander stehende Autos steckten bis zu 2 m ineinander.
const DIM_M = new THREE.Matrix4(), DIM_B = new THREE.Box3(), DIM_T = new THREE.Box3();
function carDims(c) {
  if (c.type && c.on !== undefined) return c.type === 'van' ? [2.65, 1.05] : c.type === 'hatch' ? [1.95, 0.92] : [2.25, 0.95]; // Verkehrsautos
  if (c.dimG === c.g && c.dimW === !!c.glbWait && c.dimK === c.kitV) return c.dim;
  c.dimG = c.g; c.dimW = !!c.glbWait; c.dimK = c.kitV;
  let hl = 2.3, hw = 1.0;
  if (c.g) { c.g.updateMatrixWorld(true); DIM_M.copy(c.g.matrixWorld).invert(); DIM_B.makeEmpty();
    c.g.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.noMirror || o === c.shadowM || o === c.pool || o === c.ug) return; let v = o; while (v && v !== c.g) { if (!v.visible) return; v = v.parent; }
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); DIM_T.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(DIM_M, o.matrixWorld)); DIM_B.union(DIM_T); });
    if (!DIM_B.isEmpty()) { hl = Math.max(-DIM_B.min.z, DIM_B.max.z); hw = Math.max(-DIM_B.min.x, DIM_B.max.x) * 0.94; } } // Außenspiegel zählen nicht ganz
  c.dim = [Math.min(3.0, Math.max(1.7, hl)), Math.min(1.25, Math.max(0.75, hw))]; return c.dim;
}
// Zwei gedrehte Rechtecke (Mitte, Fahrtrichtung, halbe Länge, halbe Breite): -> [nx, nz, Eindringtiefe] mit n von B nach A, oder null
function rectHit(ax, az, afx, afz, ahl, ahw, bx, bz, bfx, bfz, bhl, bhw) {
  const dx = ax - bx, dz = az - bz; let best = null;
  for (const [nx, nz] of [[afx, afz], [-afz, afx], [bfx, bfz], [-bfz, bfx]]) {
    const ra = ahl * Math.abs(afx * nx + afz * nz) + ahw * Math.abs(-afz * nx + afx * nz), rb = bhl * Math.abs(bfx * nx + bfz * nz) + bhw * Math.abs(-bfz * nx + bfx * nz);
    const d = dx * nx + dz * nz, o = ra + rb - Math.abs(d); if (o <= 0) return null;
    if (!best || o < best[2]) best = d >= 0 ? [nx, nz, o] : [-nx, -nz, o];
  }
  return best;
}
function carHit(a, b) { const [afx, afz] = fwd(a), [bfx, bfz] = fwd(b), A = carDims(a), B = carDims(b); return rectHit(a.x, a.z, afx, afz, A[0], A[1], b.x, b.z, bfx, bfz, B[0], B[1]); }
function collide(c, fx, fz) {
  // Karosserie als Rechteck in echter Größe: Seiten, Nase und Heck bleiben außerhalb von Wänden, Leitplanken, Häusern, Bäumen und geparkten Autos
  const [hl, hw] = carDims(c), cy = c.y || 0, r = hl + 0.5;
  for (const s of near(c.x - r, c.z - r, c.x + r, c.z + r)) {
    if (s.broken || (s.small && cy > 1.2) || (s.top !== undefined ? cy > s.top - 0.3 : cy > 3)) continue; // oben auf der Hochstraße stört nichts am Boden
    const h = rectHit(c.x, c.z, fx, fz, hl, hw, (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, 0, 1, (s.z1 - s.z0) / 2, (s.x1 - s.x0) / 2);
    if (!h) continue;
    const [dx, dz, pen] = h; c.blockedT = G.t;
    if (s.car) { c.x += dx * pen; c.z += dz * pen; pushCar(s, c, dx, dz, fx, fz); continue; }
    if (s.kind === 'fence' && Math.abs(c.speed) > 4) { breakFence(s, c, fx, fz); continue; } // Holzzaun bricht, Auto fährt durch
    if (s.kind === 'knock' && Math.abs(c.speed) > 3) { knockProp(s, c, fx, fz); continue; } // Mülleimer, Bank, Pfosten fliegen weg
    c.x += dx * pen; c.z += dz * pen;
    if (s.kind && c === player) natureHit(s, Math.abs(c.speed));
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
    G.shake = Math.min(0.5, 0.06 + imp * 0.025); sfx.impact ? sfx.impact(imp * 1.6, 'car') : sfx.thud(imp * 1.3);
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
  for (const t of touched) { propLOD1(t, player.x, player.z); if (PROP_LO[t]) propLOD1(PROP_LO[t], player.x, player.z); }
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
  const all = [player, ...(R.active ? R.rivals : []), ...police];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (Math.abs(a.x - b.x) > 7 || Math.abs(a.z - b.z) > 7 || Math.abs((a.y || 0) - (b.y || 0)) > 1.6) continue;
    const h = carHit(a, b); if (!h) continue; const [nx, nz, pen] = h, p = pen / 2 + 0.01;
    a.x += nx * p; a.z += nz * p; b.x -= nx * p; b.z -= nz * p;
    hit(a, nx, nz, ...fwd(a), b); hit(b, -nx, -nz, ...fwd(b), a);
  }
}
// Nachschieben: wer beim Schubsen in ein anderes Auto oder eine Wand gedrückt wurde, wird ohne neuen Aufprall wieder herausgeschoben
function solidFilter(s, cy) { return s.broken || (s.small && cy > 1.2) || (s.top !== undefined ? cy > s.top - 0.3 : cy > 3) ; }
function settleCars() {
  const mov = [player, ...(R.active ? R.rivals : []), ...police], tr = traffic.filter(c => c.on);
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < mov.length; i++) for (let j = i + 1; j < mov.length; j++) { const a = mov[i], b = mov[j];
      if (Math.abs(a.x - b.x) > 7 || Math.abs(a.z - b.z) > 7 || Math.abs((a.y || 0) - (b.y || 0)) > 1.6) continue; const h = carHit(a, b); if (!h) continue;
      const p = h[2] / 2 + 0.005; a.x += h[0] * p; a.z += h[1] * p; b.x -= h[0] * p; b.z -= h[1] * p; }
    for (const a of mov) { if ((a.y || 0) > 2.5) continue;
      for (const c of tr) { if (Math.abs(c.x - a.x) > 7 || Math.abs(c.z - a.z) > 7) continue; const h = carHit(a, c); if (!h) continue;
        if (c.wreck) { a.x += h[0] * h[2] * 0.5; a.z += h[1] * h[2] * 0.5; c.x -= h[0] * h[2] * 0.5; c.z -= h[1] * h[2] * 0.5; } else { a.x += h[0] * (h[2] + 0.005); a.z += h[1] * (h[2] + 0.005); } } }
    for (const c of tr) if (c.wreck) wreckSep(c, false);
    for (const a of mov) unwedge(a);
  }
}
// Aus Wänden und Hindernissen herausschieben. Steckt ein Auto zwischen zwei Hindernissen, wird die Richtung gewählt,
// in der es danach ganz frei ist (sonst würde es nur zwischen beiden hin- und hergeschoben und bliebe stecken).
function unwedge(a) {
  const [fx, fz] = fwd(a), [hl, hw] = carDims(a), cy = a.y || 0, r = hl + 3, list = [];
  for (const s of near(a.x - r, a.z - r, a.x + r, a.z + r)) if (!solidFilter(s, cy)) list.push(s);
  const box = s => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, 0, 1, (s.z1 - s.z0) / 2, (s.x1 - s.x0) / 2];
  const hits = (x, z) => { for (const s of list) if (rectHit(x, z, fx, fz, hl, hw, ...box(s))) return true; return false; };
  for (let it = 0; it < 3; it++) {
    let s0 = null; for (const s of list) if (rectHit(a.x, a.z, fx, fz, hl, hw, ...box(s))) { s0 = s; break; }
    if (!s0) return;
    const [bx, bz, bfx, bfz, bhl, bhw] = box(s0), cand = [];
    for (const [nx, nz] of [[fx, fz], [-fz, fx], [1, 0], [0, 1]]) {
      const ra = hl * Math.abs(fx * nx + fz * nz) + hw * Math.abs(-fz * nx + fx * nz), rb = bhl * Math.abs(bfx * nx + bfz * nz) + bhw * Math.abs(-bfz * nx + bfx * nz), d = (a.x - bx) * nx + (a.z - bz) * nz;
      cand.push([nx, nz, ra + rb - d + 0.003], [-nx, -nz, ra + rb + d + 0.003]); }
    cand.sort((p, q) => p[2] - q[2]);
    const free = cand.find(([nx, nz, m]) => m < 12 && !hits(a.x + nx * m, a.z + nz * m)) || cand[0];
    a.x += free[0] * free[2]; a.z += free[1] * free[2];
  }
}
function wreckSep(c, slow) { // Wrack rutscht nicht in andere Verkehrsautos und nicht in Wände
  for (const o of traffic) { if (o === c || !o.on || Math.abs(o.x - c.x) > 7 || Math.abs(o.z - c.z) > 7) continue; const h = carHit(c, o); if (!h) continue;
    const k = o.wreck ? 0.5 : 1; c.x += h[0] * (h[2] + 0.004) * k; c.z += h[1] * (h[2] + 0.004) * k; if (o.wreck) { o.x -= h[0] * (h[2] + 0.004) * 0.5; o.z -= h[1] * (h[2] + 0.004) * 0.5; }
    if (slow) { const [fx, fz] = fwd(c), vn = (fx * c.speed + c.lx) * h[0] + (fz * c.speed + c.lz) * h[1]; if (vn < 0) { c.speed *= 0.5; c.lx *= 0.5; c.lz *= 0.5; c.spinV = (c.spinV || 0) * 0.5; } } }
  unwedge(c);
}
// Ist hier Platz für ein Auto? (Spawn von Polizei und Verkehr)
function spotFree(x, z, h, hl = 2.6, hw = 1.1, skip = null) {
  const fx = -Math.sin(h), fz = -Math.cos(h);
  for (const o of [player, ...police, ...(R.active ? R.rivals : []), ...traffic]) {
    if (o === skip || o.on === false || Math.abs(o.x - x) > 9 || Math.abs(o.z - z) > 9) continue; const [ofx, ofz] = fwd(o), D = carDims(o);
    if (rectHit(x, z, fx, fz, hl + 0.6, hw + 0.4, o.x, o.z, ofx, ofz, D[0], D[1])) return false; }
  for (const s of near(x - 4, z - 4, x + 4, z + 4)) if (!s.broken && rectHit(x, z, fx, fz, hl, hw, (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, 0, 1, (s.z1 - s.z0) / 2, (s.x1 - s.x0) / 2)) return false;
  return true;
}

