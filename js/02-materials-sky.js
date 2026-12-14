// Echte Fototextur als Detail, prozedurale Textur bleibt als großflächige Variation (Flicken, Risse, Fugen)
function photoMat(mat, P, rep, macro, macMean, gain, nScale) {
  const U = { uMacro: { value: macro }, uMacMean: { value: macMean }, uGain: { value: gain }, uRep: { value: rep } };
  mat.customProgramCacheKey = () => 'photo' + rep;
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform sampler2D uMacro;\nuniform float uMacMean, uGain, uRep;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 macC = pow(texture2D(uMacro, vUv / uRep).rgb, vec3(2.2)); diffuseColor.rgb *= clamp(dot(macC, vec3(0.333)) / uMacMean, 0.2, 2.2) * uGain;')
      .replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n diffuseColor.a *= texture2D(alphaMap, vUv / uRep).g;\n#endif'); };
  const L = new THREE.TextureLoader(), set = (url, k, srgb) => L.load(url, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = anis; if (srgb) t.encoding = THREE.sRGBEncoding;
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
        float y = p.y;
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
  const pos = [], col = [], HAZE = [0.56, 0.66, 0.8];
  const ring = (R, K, hFn, cFn, haze) => {
    const rows = [0, 0.3, 0.6, 0.85, 1];
    for (let k = 0; k < K; k++) {
      const a0 = k / K * Math.PI * 2, a1 = (k + 1) / K * Math.PI * 2, h0 = hFn(a0), h1 = hFn(a1);
      for (let r = 0; r < rows.length - 1; r++) {
        const V = (a, h, t) => { const rad = R - 50 * (1 - t), y = -20 + (h + 20) * t; const c = cFn(t, h, a); return [[Math.cos(a) * rad, y, Math.sin(a) * rad], c.map((x, i) => x * (1 - haze) + HAZE[i] * haze)]; };
        const q = [V(a0, h0, rows[r]), V(a1, h1, rows[r]), V(a1, h1, rows[r + 1]), V(a0, h0, rows[r + 1])];
        for (const i of [0, 2, 1, 0, 3, 2]) { pos.push(...q[i][0]); col.push(...q[i][1]); }
      }
    }
  };
  ring(740, 420, a => 40 + 190 * Math.pow(ridge(a, 3), 1.6), (t, h, a) => {
    const n = vn(a * 300 + t * 9) * 0.08, rock = [0.30 + n, 0.31 + n, 0.30 + n], forest = [0.07, 0.13 + n * 0.5, 0.07];
    const c = t < 0.45 ? forest : t < 0.7 ? forest.map((x, i) => x + (rock[i] - x) * (t - 0.45) / 0.25) : rock;
    return h > 175 && t > 0.92 ? [0.85, 0.87, 0.9] : c; }, 0.42);
  ring(560, 300, a => 18 + 45 * ridge(a, 11), (t, h, a) => { const n = vn(a * 500 + t * 5) * 0.05; return [0.06 + n, 0.12 + n, 0.06]; }, 0.22);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const mountMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mountains = new THREE.Mesh(g, mountMat); skyGroup.add(mountains); scene.userData.mountMat = mountMat;
}
const hemi = new THREE.HemisphereLight(0x8a80ff, 0x302040, 0.85); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xaab4ff, 0.5); moon.position.set(-1, 2, 1); scene.add(moon);
// Sonne mit weichen Schatten rund um das Auto (nur im Tag-Modus)
const sunL = new THREE.DirectionalLight(0xfff0dc, 0); sunL.castShadow = false;
sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.camera.left = sunL.shadow.camera.bottom = -45; sunL.shadow.camera.right = sunL.shadow.camera.top = 45;
sunL.shadow.camera.near = 1; sunL.shadow.camera.far = 260; sunL.shadow.bias = -0.0008; sunL.shadow.normalBias = 0.4;
scene.add(sunL); scene.add(sunL.target);

