// Echte Fototextur als Detail, prozedurale Textur bleibt als großflächige Variation (Flicken, Risse, Fugen)
// Normalen, die in den Boden zeigen (kommen im Foto vereinzelt vor), flach machen: sie erzeugen unter Scheinwerfern grelle Glanzpunkte
function cleanNormal(t) { try { const im = t.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
  const D = g.getImageData(0, 0, cv.width, cv.height), d = D.data; for (let i = 0; i < d.length; i += 4) if (d[i + 2] < 170) { d[i] = 128 + (d[i] - 128) * 0.4; d[i + 1] = 128 + (d[i + 1] - 128) * 0.4; d[i + 2] = 200; }
  g.putImageData(D, 0, 0); const n = new THREE.CanvasTexture(cv); n.anisotropy = t.anisotropy; return n; } catch (e) { return t; } }
function photoMat(mat, P, rep, macro, macMean, gain, nScale) {
  const U = { uMacro: { value: macro }, uMacMean: { value: macMean }, uGain: { value: gain }, uRep: { value: rep } };
  mat.customProgramCacheKey = () => 'photo' + rep;
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform sampler2D uMacro;\nuniform float uMacMean, uGain, uRep;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 macC = pow(texture2D(uMacro, vUv / uRep).rgb, vec3(2.2)); diffuseColor.rgb *= clamp(dot(macC, vec3(0.333)) / uMacMean, 0.2, 2.2) * uGain;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = max(roughnessFactor, 0.6);') // keine winzigen Glanzpunkte im Scheinwerferlicht
      .replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n diffuseColor.a *= texture2D(alphaMap, vUv / uRep).g;\n#endif')
      // Asphalt und Pflaster leuchten nie selbst: überhelle Glanzpunkte grau machen und deckeln, sonst malt der Leuchteffekt bunte Punkte daraus (iPad)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float hlL = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(vec3(hlL), gl_FragColor.rgb, 0.3); if (hlL > 0.85) gl_FragColor.rgb = vec3(min(hlL, 1.0)); } // grauer Belag: kaum Eigenfarbe, so bleiben fehlerhafte Farbwerte vom Grafikchip unsichtbar'); };
  const L = new THREE.TextureLoader(), set = (url, k, srgb) => L.load(url, t => { if (k === 'normalMap') t = cleanNormal(t); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = anis; if (srgb) t.encoding = THREE.sRGBEncoding;
    mat[k] = t; if (k === 'normalMap') mat.normalScale.set(nScale, nScale); if (k === 'roughnessMap') mat.roughness = 1; mat.needsUpdate = true; });
  set(P.d, 'map', true); set(P.r, 'roughnessMap', false); set(P.n, 'normalMap', false);
}

// ---------------------------------------------------------------- Himmel und Berge (folgen der Kamera)
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const skyU = { day: { value: 0 }, time: { value: 0 }, sun: { value: new THREE.Vector3(-0.5, 0.55, -0.65).normalize() }, photo: { value: null }, hasPhoto: { value: 0 } };
// Foto-Himmel (CC0, Poly Haven), obere Hälfte des Panoramas; Sonne sitzt dort, wo sie im Foto steht
new THREE.TextureLoader().load(PHOTO.sky, t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping;
  skyU.photo.value = t; skyU.hasPhoto.value = 1; skyU.sun.value.set(0.554, 0.743, 0.375).normalize(); });
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(860, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float day, time, hasPhoto; uniform vec3 sun; uniform sampler2D photo; varying vec3 p;
      float h3(vec3 q){ return fract(sin(dot(q, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1,311.7))) * 43758.5453); }
      float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(h2(i), h2(i+vec2(1.0,0.0)), f.x), mix(h2(i+vec2(0.0,1.0)), h2(i+vec2(1.0,1.0)), f.x), f.y); }
      float fbm(vec2 x){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(x); x *= 2.03; a *= 0.5; } return v; }
      void main(){
        float y = abs(p.y); // unter dem Horizont: der Himmel gespiegelt (sichtbar nur durch nasse Straße und Wasser)
        vec3 night = mix(vec3(0.27,0.03,0.15), vec3(0.03,0.01,0.05), smoothstep(0.0, 0.18, y)); night = mix(night, vec3(0.002,0.001,0.006), smoothstep(0.18, 0.7, y));
        vec3 dayc = mix(vec3(0.70,0.80,0.92), vec3(0.10,0.30,0.78), pow(smoothstep(-0.02, 0.6, y), 0.7));
        vec3 c = mix(night, dayc, day);
        float sd = max(dot(normalize(p), sun), 0.0);
        c += day * (vec3(1.0,0.85,0.6) * pow(sd, 900.0) * 6.0 + vec3(1.0,0.8,0.55) * pow(sd, 12.0) * 0.35);
        if (y > 0.0) {
          vec2 uv = p.xz / (y + 0.1) * 1.1 + vec2(time * 0.006, time * 0.002);
          float f = fbm(uv) * 0.75 + fbm(uv * 3.1 + 7.0) * 0.25;
          float cl = smoothstep(0.40, 0.70, f) * smoothstep(0.0, 0.10, y);
          float f2 = fbm(uv + sun.xz * 0.25) * 0.75 + fbm((uv + sun.xz * 0.25) * 3.1 + 7.0) * 0.25;
          float lit = clamp(0.55 + (f - f2) * 4.0, 0.0, 1.0);
          float thick = smoothstep(0.55, 0.95, f);
          vec3 cday = mix(vec3(0.50,0.55,0.64), vec3(1.0,0.98,0.95), lit) * (1.0 - thick * 0.35) * (0.95 + 0.35 * pow(sd, 6.0));
          cday = mix(cday, vec3(0.78,0.84,0.92), smoothstep(0.25, 0.0, y) * 0.6);
          vec3 cnight = vec3(0.07, 0.03, 0.09) + vec3(0.12, 0.03, 0.08) * (1.0 - y);
          c = mix(c, mix(cnight, cday, day), cl * mix(0.6, 0.92, day));
          float st = step(0.9975, h3(floor(p * 420.0))) * smoothstep(0.1, 0.5, y) * (1.0 - cl) * (1.0 - day);
          c += vec3(st * 1.5);
        }
        if (hasPhoto > 0.5 && day > 0.01) {
          float yy = clamp(y, 0.0, 1.0), row = (1.0 - asin(yy) / 1.5707963) * 512.0;
          vec3 ph = pow(texture2D(photo, vec2(atan(p.z, p.x) / 6.2831853 + 0.5, 1.0 - row / 520.0)).rgb, vec3(2.2)) * 1.05;
          c = mix(c, ph, day);
        }
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  sky.renderOrder = -10; skyGroup.add(sky); scene.userData.sky = sky;
  // Bergkette am Horizont: Felsgrate mit Wald am Fuß, dahinter Dunst; davor bewaldete Hügel
  const hsh = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
  const vn = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hsh(i) * (1 - u) + hsh(i + 1) * u; };
  const ridge = (a, sd) => { let v = 0, amp = 1, fr = 1; for (let o = 0; o < 6; o++) { const n = 1 - Math.abs(vn(a * 6 * fr + sd + o * 17) * 2 - 1); v += n * n * amp; amp *= 0.5; fr *= 2.1; } return v / 1.9; };
  // 2D-Rauschen (Wert-Rauschen) für echte Bergmassive mit Graten und Rinnen statt einzelner Spitzen
  const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const n2 = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return (h2(ix, iy) * (1 - ux) + h2(ix + 1, iy) * ux) * (1 - uy) + (h2(ix, iy + 1) * (1 - ux) + h2(ix + 1, iy + 1) * ux) * uy; };
  const ridged = (x, y, oct) => { let v = 0, amp = 0.5, f = 1, w = 1; for (let o = 0; o < oct; o++) { let n = 1 - Math.abs(n2(x * f + o * 31.7, y * f + o * 17.3) * 2 - 1); n *= n * w; w = Math.min(1, n * 2); v += n * amp; amp *= 0.5; f *= 2.05; } return v; };
  const pos = [], col = [], uvs = [], idx = [];
  // Ein Gebirgsband: Kreisring von R0 (vorne, Talboden) bis R1 (hinten); s = Bogenlänge, damit das Rauschen überall gleich groß ist
  const band = (R0, R1, K, M, hMax, scale, seedX, lowOnly) => {
    const base = pos.length / 3, C = 2 * Math.PI * R1;
    for (let k = 0; k <= K; k++) for (let m = 0; m <= M; m++) {
      const a = k / K * Math.PI * 2, t = m / M, R = R0 + (R1 - R0) * t, sArc = (k % K) / K * C; // Naht schließen
      const ea = Math.min(a, Math.PI * 2 - a), sea = Math.min(1, Math.max(0, (ea - 0.45) / 0.6)); // Richtung Osten (Meer): keine Berge
      const env = Math.pow(Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), 1.3) * (lowOnly ? 1 : 0.55 + 0.45 * n2(sArc / 900 + seedX, 3.1)) * sea * sea * (3 - 2 * sea);
      let h = (0.22 + 0.78 * ridged(sArc / scale + seedX, t * (R1 - R0) / scale, 6)) * hMax * env;
      if (m === M) h *= 0.85; // hinterste Reihe minimal tiefer, keine harte Kante gegen den Himmel
      const y = -20 + h;
      pos.push(Math.cos(a) * R, y, Math.sin(a) * R); uvs.push(sArc / 110, y / 110); col.push(1, 1, 1);
    }
    for (let k = 0; k < K; k++) for (let m = 0; m < M; m++) { const A = base + k * (M + 1) + m, B = A + M + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); }
    return [base, pos.length / 3];
  };
  const far = band(600, 790, 360, 14, 300, 260, 3, false), near = band(470, 590, 280, 8, 70, 120, 11, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // Farben nach Höhe und Steilheit: Wald unten, Almwiesen, Fels, Schnee oben auf flacheren Stellen; dahinter Dunst
  { const P = g.attributes.position.array, N = g.attributes.normal.array, Cc = g.attributes.color ? null : null, out = new Float32Array(P.length);
    const HZ = [0.64, 0.72, 0.84], SUN = [0.554, 0.743, 0.375].map(x => x / 1.0002), lerp = (c, d, f) => c.map((x, i) => x + (d[i] - x) * f), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let v = 0; v < P.length / 3; v++) {
      const y = P[v * 3 + 1] + 20, up = Math.abs(N[v * 3 + 1]), isFar = v < far[1], jit = h2(v * 0.37, 1.7) * 0.06;
      const forest = [0.10 + jit * 0.5, 0.17 + jit, 0.09], meadow = [0.30 + jit, 0.36 + jit, 0.18], rock = [0.42 + jit, 0.41 + jit, 0.39 + jit], snow = [0.92, 0.94, 0.97];
      let c;
      if (!isFar) c = lerp(forest, meadow, sm(0.85, 0.95, up) * 0.4);
      else { const tl = 70 + h2(v * 0.11, 9.3) * 40; // Baumgrenze schwankt
        c = lerp(forest, meadow, sm(tl - 20, tl + 10, y)); c = lerp(c, rock, Math.max(sm(tl, tl + 60, y), sm(0.8, 0.55, up) * sm(20, 60, y)));
        const sl = 135 + h2(v * 0.07, 4.1) * 35; c = lerp(c, snow, sm(sl, sl + 25, y) * sm(0.45, 0.75, up)); }
      // Licht fest eingebacken (Sonne aus dem Himmelsfoto): keine schwarzen Kanten an den Graten
      const nl = Math.max(0, N[v * 3] * SUN[0] + N[v * 3 + 1] * SUN[1] + N[v * 3 + 2] * SUN[2]), L = 0.5 + 0.25 * up + 0.55 * nl;
      c = c.map(x => x * L);
      c = lerp(c, HZ, isFar ? 0.42 + 0.15 * sm(0, 250, y) : 0.22); // Luftperspektive
      out.set(c, v * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3)); }
  const mrock = new THREE.TextureLoader().load(NAT.mrock, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = anis; t.needsUpdate = true; });
  const mountMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: mrock, fog: false, side: THREE.DoubleSide });
  mountMat.depthWrite = false; // Kulisse: wird zuerst gezeichnet, die Spielwelt liegt immer davor (größere Welt schneidet sonst in die Berge)
  const mountains = new THREE.Mesh(g, mountMat); mountains.renderOrder = -9; skyGroup.add(mountains); scene.userData.mountMat = mountMat;
}
const hemi = new THREE.HemisphereLight(0x8a80ff, 0x302040, 0.85); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xaab4ff, 0.5); moon.position.set(-1, 2, 1); scene.add(moon);
// Sonne mit weichen Schatten rund um das Auto (nur im Tag-Modus)
const sunL = new THREE.DirectionalLight(0xfff0dc, 0); sunL.castShadow = false;
sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.camera.left = sunL.shadow.camera.bottom = -45; sunL.shadow.camera.right = sunL.shadow.camera.top = 45;
sunL.shadow.camera.near = 1; sunL.shadow.camera.far = 260; sunL.shadow.bias = -0.0008; sunL.shadow.normalBias = 0.4;
scene.add(sunL); scene.add(sunL.target);

