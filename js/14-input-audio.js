// ---------------------------------------------------------------- Eingabe
const keys = { analog: 0, tilt: 0, gas: false, brake: false, left: false, right: false, nitro: false, drift: false };
const KM = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'drift' };
addEventListener('keydown', e => { if (KM[e.code]) { keys[KM[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', e => { if (KM[e.code]) keys[KM[e.code]] = false; });
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (_) {} }; // Android; iPhone-Safari kann nicht vibrieren
for (const b of document.querySelectorAll('.btn:not(.ped)')) {
  const k = b.dataset.k, on = v => { if (v && !keys[k]) buzz(8); keys[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} on(true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => on(false));
}
// Gas und Bremse: ein Daumen darf zwischen beiden Pedalen rutschen, ohne neu zu tippen
{ const ped = [$('bG'), $('bB')], held = new Map(); // pointerId -> 'gas' | 'brake'
  const hit = (x, y) => { for (const b of ped) { const r = b.getBoundingClientRect(); if (x > r.left - 14 && x < r.right + 14 && y > r.top - 24 && y < r.bottom + 14) return b.dataset.k; } return null; };
  const sync = () => { const v = new Set(held.values()); for (const b of ped) { const on = v.has(b.dataset.k); if (on && !keys[b.dataset.k]) buzz(8); keys[b.dataset.k] = on; b.classList.toggle('on', on); } };
  for (const b of ped) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} held.set(e.pointerId, b.dataset.k); sync(); });
    b.addEventListener('pointermove', e => { if (!held.has(e.pointerId)) return; const k = hit(e.clientX, e.clientY); if (k && k !== held.get(e.pointerId)) { held.set(e.pointerId, k); sync(); } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, e => { if (held.delete(e.pointerId)) sync(); });
  }
}
// Seite selbst nicht verschieben, aber Listen und Menüs, die länger als der Bildschirm sind, dürfen scrollen
const canScroll = el => { for (; el && el !== document.body; el = el.parentElement) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true; } return false; };
document.addEventListener('touchmove', e => { if (!canScroll(e.target)) e.preventDefault(); }, { passive: false });
// Lenkart: 'wisch' (Schiene mit Knopf unter dem Daumen), 'stick' (Controller-Stick unter dem Daumen), 'pfeile' (zwei Tasten)
let STEER = 'wisch'; try { STEER = localStorage.getItem('heatline_steer') || 'wisch'; } catch (_) {}
const sUI = $('steerUI'), sKnob = sUI.querySelector('.knob'), sFill = sUI.querySelector('.fill');
const steerHome = () => { const h = innerHeight, small = h < 440; return { x: 16 + (STEER === 'stick' ? (small ? 74 : 92) : (small ? 116 : 134)), y: h - (small ? 70 : 92) }; };
function placeSteer(x, y) { sUI.style.transform = `translate(${x}px,${y}px)`; }
function showSteer(v, dy) { // Wischen: v = -1..1 Einschlag; Stick: v und dy = Knopf-Versatz in px
  if (STEER === 'stick') { sKnob.style.transform = `translate(${v}px,${dy}px)`; }
  else { const px = v * 86; sKnob.style.transform = `translateX(${px}px)`; sFill.style.left = Math.min(0, px) + 'px'; sFill.style.width = Math.abs(px) + 'px'; }
}
function setSteer(m) {
  STEER = ['wisch', 'stick', 'pfeile'].includes(m) ? m : 'wisch'; try { localStorage.setItem('heatline_steer', STEER); } catch (_) {}
  document.body.classList.remove('st-wisch', 'st-stick', 'st-pfeile'); document.body.classList.add('st-' + STEER);
  sUI.classList.toggle('stick', STEER === 'stick'); sUI.classList.add('idle'); const h = steerHome(); placeSteer(h.x, h.y); showSteer(0, 0); keys.analog = 0;
  document.querySelectorAll('.st2').forEach(x => x.classList.toggle('sel', x.dataset.s === STEER));
}
for (const b of document.querySelectorAll('.st2')) b.addEventListener('click', () => setSteer(b.dataset.s));
addEventListener('resize', () => { if (sUI.classList.contains('idle')) { const h = steerHome(); placeSteer(h.x, h.y); } });
setSteer(STEER);
// Wisch-Lenkung und Stick: linke Bildschirmhälfte berühren und ziehen
{ let id = null, x0 = 0, y0 = 0;
  canvas.addEventListener('pointerdown', e => { if (STEER === 'pfeile' || e.clientX >= innerWidth * 0.5 || id !== null) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { canvas.setPointerCapture(id); } catch (_) {} sUI.classList.remove('idle'); placeSteer(x0, y0); showSteer(0, 0); });
  canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - x0;
    if (STEER === 'stick') { // runder Stick: kürzerer Weg (60 px bis Vollausschlag), Knopf bleibt im Kreis
      const dy = e.clientY - y0, len = Math.hypot(d, dy), k = len > 60 ? 60 / len : 1, a = Math.min(1, Math.max(0, Math.abs(d) - 3) / 57);
      keys.analog = Math.sign(d) * a ** 1.35; showSteer(d * k * 0.75, dy * k * 0.75);
    } else { const a = Math.min(1, Math.max(0, Math.abs(d) - 4) / 110); keys.analog = Math.sign(d) * a ** 1.5; showSteer(Math.sign(d) * a, 0); } }); // längerer Weg, in der Mitte feinfühliger
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, e => { if (e.pointerId === id) { id = null; keys.analog = 0; sUI.classList.add('idle'); const h = steerHome(); placeSteer(h.x, h.y); showSteer(0, 0); } });
}
// Lenken durch Neigen: nur wenn die Seite direkt im Browser läuft (im Claude-Fenster sind Bewegungssensoren gesperrt)
function onTilt(e) {
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  const v = ang === 90 ? e.beta : (ang === -90 || ang === 270) ? -e.beta : e.gamma;
  keys.tilt = v == null ? 0 : Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - 3) / 22) ** 1.5;
}
if (window.self === window.top && 'DeviceOrientationEvent' in window && isMobile) {
  const b = $('tiltBtn'); b.style.display = 'inline-block';
  b.addEventListener('click', async () => {
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0;
      addEventListener('deviceorientation', onTilt); b.textContent = 'Neigen aktiv ✓'; b.disabled = true;
    } catch (_) { b.textContent = 'Neigen nicht erlaubt'; }
  });
}
// Kein Zoomen (iPad-Safari ignoriert user-scalable=no): Pinch-Gesten, Doppeltippen und Zwei-Finger-Bewegungen abfangen
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
// (nicht bei Knöpfen und Menüs: ein aufliegender Daumen, z. B. beim Halten des aufgeklappten Geräts, würde sonst jedes Tippen verschlucken)
document.addEventListener('touchstart', e => { if (e.touches.length > 1 && !e.target.closest('.btn,button,a,input,select,label,#menu,#story,.tOpts,.list')) e.preventDefault(); }, { passive: false });
{ let lastT = 0; document.addEventListener('touchend', e => { const t = e.timeStamp; if (t - lastT < 320 && e.changedTouches.length === 1 && !e.target.closest('button,.btn,input,textarea,a,canvas')) e.preventDefault(); lastT = t; }, { passive: false }); }
// Falls Safari doch vergrößert hat (oder die Zoomstufe vom letzten Besuch behalten hat): Ansicht auf 100 % zurücksetzen
const unzoom = () => { const vv = window.visualViewport; if (!vv || vv.scale <= 1.01) return; const m = document.querySelector('meta[name=viewport]'), c = m.content;
  m.content = c.replace('maximum-scale=1', 'maximum-scale=1.01'); setTimeout(() => { m.content = c; window.scrollTo(0, 0); }, 60); };
if (window.visualViewport) { visualViewport.addEventListener('resize', () => setTimeout(unzoom, 250)); }
addEventListener('load', unzoom); setTimeout(unzoom, 800);

// ---------------------------------------------------------------- Ton (Motor, Sirene)
// Motorklang: Zündimpulse je Zylinder durch Auspuff-Resonanzen, als nahtlose Schleife bei fester Drehzahl
const ENGINES = {
  //        Zyl.  Streuung  Takt  Resonanzen [Hz, Güte, Anteil]                         Rauschen Abkl.   Leerl. Drehz.  Turbo Knallen Helligk. Lautst.
  i4t:   {pitch: 1.3,  cyl: 4,  va: 0.07, jit: 0.015, res: [[160, 1.6, 1], [640, 2.2, 0.55], [2300, 3, 0.25]], nz: 0.45, tau: 0.0032, idle: 900, red: 7400, turbo: 1, pops: 0.6, bright: 1.1, vol: 0.9 },
  i4j:   {pitch: 1.2,  cyl: 4,  va: 0.16, jit: 0.03,  res: [[140, 1.3, 1], [520, 1.8, 0.6], [1800, 2, 0.35]], nz: 0.7, tau: 0.0036, idle: 800, red: 6400, turbo: 0.6, pops: 0.3, bright: 0.9, vol: 0.85 },
  i5t:   {pitch: 1.2,  cyl: 5,  va: 0.12, jit: 0.02,  res: [[150, 1.6, 1], [560, 2.2, 0.5], [1900, 3, 0.22]], nz: 0.4, tau: 0.0034, idle: 850, red: 7000, turbo: 1, pops: 0.7, bright: 1, vol: 0.95 },
  i6t:   {pitch: 1.15,  cyl: 6,  va: 0.05, jit: 0.01,  res: [[140, 1.8, 1], [700, 2.5, 0.5], [2600, 3.5, 0.2]], nz: 0.3, tau: 0.003, idle: 800, red: 7200, turbo: 1, pops: 0.5, bright: 1.15, vol: 0.95 },
  b6:    {pitch: 1.25,  cyl: 6,  va: 0.1, jit: 0.02,   res: [[170, 1.6, 1], [820, 2.4, 0.6], [2900, 3.5, 0.3]], nz: 0.35, tau: 0.0028, idle: 950, red: 8600, turbo: 0, pops: 0.8, bright: 1.3, vol: 1 },
  v6:    {pitch: 1.05,  cyl: 6,  va: 0.13, jit: 0.025, res: [[110, 1.4, 1], [460, 2, 0.5], [1600, 2.5, 0.2]], nz: 0.4, tau: 0.004, idle: 750, red: 6200, turbo: 0.7, pops: 0.2, bright: 0.85, vol: 1 },
  v8x:   {pitch: 0.92,  cyl: 8,  va: 0.22, jit: 0.04, pat: [0, 0.12, -0.08, 0.1, -0.1, 0.06, -0.06, 0.02], res: [[95, 1.3, 1], [380, 1.8, 0.55], [1300, 2.2, 0.2]], nz: 0.5, tau: 0.0045, idle: 700, red: 6600, turbo: 0, pops: 0.9, bright: 0.8, vol: 1.15 },
  v8big: {pitch: 0.82,  cyl: 8,  va: 0.25, jit: 0.045, pat: [0, 0.14, -0.1, 0.1, -0.12, 0.08, -0.06, 0.03], res: [[80, 1.2, 1], [320, 1.6, 0.5], [1100, 2, 0.18]], nz: 0.55, tau: 0.005, idle: 650, red: 5600, turbo: 0, pops: 0.4, bright: 0.7, vol: 1.15 },
  v8f:   {pitch: 1.1,  cyl: 8,  va: 0.06, jit: 0.012, res: [[180, 1.8, 1], [900, 2.6, 0.6], [3000, 3.5, 0.3]], nz: 0.35, tau: 0.0026, idle: 1000, red: 8800, turbo: 1, pops: 1, bright: 1.35, vol: 1.05 },
  v10:   {pitch: 1.25,  cyl: 10, va: 0.06, jit: 0.012, res: [[200, 1.8, 1], [1000, 2.6, 0.65], [3300, 3.5, 0.32]], nz: 0.3, tau: 0.0024, idle: 1000, red: 9000, turbo: 0, pops: 1, bright: 1.45, vol: 1.05 },
  v12:   {pitch: 1.38,  cyl: 12, va: 0.04, jit: 0.008, res: [[210, 2, 1], [1100, 2.8, 0.7], [3500, 3.8, 0.35]], nz: 0.25, tau: 0.0022, idle: 1000, red: 9200, turbo: 0, pops: 0.8, bright: 1.5, vol: 1.05 },
  m5:    {pitch: 1.0,  cyl: 8,  va: 0.16, jit: 0.03, pat: [0, 0.09, -0.06, 0.07, -0.08, 0.05, -0.04, 0.02], res: [[105, 1.4, 1], [410, 1.9, 0.75], [1250, 2.4, 0.32], [2600, 3, 0.12]], nz: 0.45, tau: 0.0042, idle: 750, red: 7200, turbo: 0.35, pops: 0.7, bright: 1.05, vol: 1.3, growl: 1 },
  ev:    { ev: true, vol: 1 }
};
const ENGINE_OF = { start: 'm5', coupe: 'm5', hatch: 'i4t', sedan: 'm5', suv: 'v6', muscle: 'v8x', super: 'v8f', v12: 'v12',
  proto_lm: 'v10', proto_wg: 'i5t', proto_pk: 'v8big', proto_sd: 'm5', proto_sp: 'b6', proto_sc: 'v10',
  proto_su: 'm5', proto_rd: 'i6t', proto_hb: 'i4t', proto_cp: 'v8x', proto_rs: 'i4t',
  proto_tr: 'v10', proto_bg: 'i4j', proto_hy: 'v12', proto_ep: 'v8f', proto_rm: 'v8big', proto_sw: 'm5', proto_st: 'i4j' };
function engineLoop(E, rpm, sr, seed) {
  const cycles = 8, cycT = 120 / rpm, n = Math.round(cycles * cycT * sr), x = new Float32Array(n);
  let s = seed | 0 || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const amp = [], off = []; for (let c = 0; c < E.cyl; c++) { amp.push(1 + (R() * 2 - 1) * E.va); off.push((R() * 2 - 1) * E.jit + (E.pat ? E.pat[c] : 0)); }
  const plen = Math.round(sr * E.tau * 7), f0 = E.res[0][0] * 0.9;
  for (let k = 0; k < cycles; k++) for (let c = 0; c < E.cyl; c++) {
    const t0 = (k + (c + off[c]) / E.cyl) * cycT * sr, i0 = Math.floor(t0), fr = t0 - i0, a = amp[c] * (1 + (R() * 2 - 1) * 0.05);
    for (let i = 1; i < plen; i++) { const t = (i - fr) / sr, e = Math.exp(-t / E.tau); x[(i0 + i + n) % n] += a * e * (Math.sin(6.2832 * f0 * t) * 0.8 + E.nz * (R() * 2 - 1)); }
  }
  // Auspuff-Resonanzen (Bandpässe), zweimal durchlaufen, damit die Schleife nahtlos ist
  const y = new Float32Array(n);
  for (const [f, q, g] of E.res) {
    const w = 6.2832 * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const v = b0 * x[i] - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; if (pass) y[i] += v * g; }
  }
  let m = 0, dc = 0; for (let i = 0; i < n; i++) dc += y[i]; dc /= n;
  for (let i = 0; i < n; i++) { y[i] = Math.tanh((y[i] - dc) * 2.2); m = Math.max(m, Math.abs(y[i])); }
  for (let i = 0; i < n; i++) y[i] *= 0.9 / (m || 1);
  return y;
}
const sfx = { ctx: null, thud() {}, update() {} };
let SFX_VOL = 80; try { const v = localStorage.getItem('heatline_svol'); if (v !== null) SFX_VOL = Math.max(0, Math.min(100, +v || 0)); } catch (e) {}
const sfxLevel = () => 0.62 * Math.pow(SFX_VOL / 100, 1.5);
function startAudio() {
  if (sfx.ctx) { try { sfx.ctx.resume(); } catch (e) {} return; }
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(); sfx.ctx = A;
    const master = A.createGain(); master.gain.value = sfxLevel(); master.connect(A.destination); sfx.master = master;
    const noiseBuf = (() => { const n = A.sampleRate * 2 | 0, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; })();
    // Motor: zwei Schleifen (untere und obere Drehzahl), überblendet, Tonhöhe über die Abspielgeschwindigkeit
    const eTone = A.createBiquadFilter(); eTone.type = 'lowpass'; eTone.Q.value = 0.9; eTone.frequency.value = 1200;
    const eGain = A.createGain(); eGain.gain.value = 0;
    const eDrive = A.createGain(); eDrive.gain.value = 1; const eShape = A.createWaveShaper(); { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); } eShape.curve = c; eShape.oversample = '2x'; }
    const eBody = A.createBiquadFilter(); eBody.type = 'peaking'; eBody.frequency.value = 240; eBody.Q.value = 0.8; eBody.gain.value = 5; // Handylautsprecher: Grollen in die hörbaren Mitten holen
    eTone.connect(eDrive); eDrive.connect(eShape); eShape.connect(eBody); eBody.connect(eGain); eGain.connect(master);
    const gLo = A.createGain(), gHi = A.createGain(), gIdle = A.createGain(); gLo.connect(eTone); gHi.connect(eTone); gIdle.connect(eTone);
    // Echte V8-Aufnahmen (CC0, Freesound): Leerlauf, mittlere und hohe Drehzahl als Schleifen, siehe CREDITS.txt
    const SAMP = {}; let sampReady = false;
    Promise.all(['idle', 'low', 'high'].map(k => fetch('sfx/v8_' + k + '.wav').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => A.decodeAudioData(b, ok, no))).then(buf => { SAMP[k] = buf; })))
      .then(() => { sampReady = true; EN.kind = null; }).catch(() => {});
    // Elektro: Surren von Motor und Getriebe
    const evGain = A.createGain(); evGain.gain.value = 0; evGain.connect(master);
    const ev1 = A.createOscillator(), ev2 = A.createOscillator(), ev3 = A.createOscillator(); ev1.type = 'sine'; ev2.type = 'triangle'; ev3.type = 'sine';
    const evBp = A.createBiquadFilter(); evBp.type = 'bandpass'; evBp.Q.value = 1.2; evBp.frequency.value = 900;
    const ev2g = A.createGain(); ev2g.gain.value = 0.35; const ev3g = A.createGain(); ev3g.gain.value = 0.18;
    ev1.connect(evBp); ev2.connect(ev2g); ev2g.connect(evBp); ev3.connect(ev3g); ev3g.connect(evGain); evBp.connect(evGain); ev1.start(); ev2.start(); ev3.start();
    // Turbo: Pfeifen, das mit dem Ladedruck steigt
    const tbSrc = A.createBufferSource(); tbSrc.buffer = noiseBuf; tbSrc.loop = true; const tbBp = A.createBiquadFilter(); tbBp.type = 'bandpass'; tbBp.Q.value = 18; tbBp.frequency.value = 3000;
    const tbOsc = A.createOscillator(); tbOsc.type = 'sine'; const tbOg = A.createGain(); tbOg.gain.value = 0.25;
    const tbGain = A.createGain(); tbGain.gain.value = 0; tbSrc.connect(tbBp); tbBp.connect(tbGain); tbOsc.connect(tbOg); tbOg.connect(tbGain); tbGain.connect(master); tbSrc.start(); tbOsc.start();
    // Sirene
    // Sirene: echte Aufnahmen (Whelen Wail und Yelp, CC0), Wail auf Abstand, Yelp wenn die Polizei dicht dran ist
    const sg = A.createGain(); sg.gain.value = 0; const sPan = A.createStereoPanner ? A.createStereoPanner() : null;
    if (sPan) { sg.connect(sPan); sPan.connect(master); } else sg.connect(master);
    const gWail = A.createGain(), gYelp = A.createGain(); gWail.gain.value = 1; gYelp.gain.value = 0; gWail.connect(sg); gYelp.connect(sg);
    const SIR = { wail: null, yelp: null, yelpOn: false };
    for (const k of ['wail', 'yelp']) fetch('sfx/siren_' + k + '.wav').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => A.decodeAudioData(b, ok, no))).then(buf => {
      const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(k === 'wail' ? gWail : gYelp); s.start(0, Math.random() * buf.duration); SIR[k] = s; }).catch(() => {});
    const camR = new THREE.Vector3();
    const burst = (dur, f, q, vol, t0 = 0) => { const s = A.createBufferSource(), bp = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime + t0;
      s.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); };
    const EN = { kind: null, E: null, lo: null, hi: null, gear: 1, rpm: 800, load: 0, boost: 0, shiftT: 0, lastT: A.currentTime, thrWas: false };
    function setEngine(kind) {
      EN.kind = kind; const E = EN.E = ENGINES[ENGINE_OF[kind] || 'i6t'];
      for (const s of [EN.lo, EN.hi, EN.idle]) if (s) { try { s.stop(); s.disconnect(); } catch (e) {} }
      EN.lo = EN.hi = EN.idle = null; EN.gear = 1; EN.samp = false;
      if (E.ev) return;
      if (sampReady) { const loop = (b, g) => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(0, Math.random() * b.duration); return s; };
        EN.idle = loop(SAMP.idle, gIdle); EN.lo = loop(SAMP.low, gLo); EN.hi = loop(SAMP.high, gHi); EN.samp = true; return; }
      const mk = (rpm, g, seed) => { const d = engineLoop(E, rpm, A.sampleRate, seed), b = A.createBuffer(1, d.length, A.sampleRate); b.getChannelData(0).set(d);
        const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); return s; };
      EN.lo = mk(1000, gLo, 7); EN.hi = mk(3500, gHi, 11);
    }
    const TOPS = [0.16, 0.29, 0.43, 0.58, 0.76, 1.32]; sfx.en = EN; // langer 6. Gang: bei Höchstgeschwindigkeit dreht der Motor nicht am Begrenzer
    sfx.update = () => {
      const now = A.currentTime, dt = Math.max(0.001, Math.min(0.1, now - EN.lastT)); EN.lastT = now;
      if (EN.kind !== player.kind) setEngine(player.kind);
      const E = EN.E, s = Math.abs(player.speed), v = Math.min(1.1, s / (player.max || 60)), gas = player.thr > 0 || player.boost;
      if (E.ev) {
        eGain.gain.setTargetAtTime(0, now, 0.05); tbGain.gain.setTargetAtTime(0, now, 0.1);
        EN.load += ((gas ? 1 : 0) - EN.load) * Math.min(1, dt * 6);
        const f = 90 + s * 38;
        ev1.frequency.setTargetAtTime(f, now, 0.05); ev2.frequency.setTargetAtTime(f * 1.5, now, 0.05); ev3.frequency.setTargetAtTime(48 + s * 2, now, 0.05); evBp.frequency.setTargetAtTime(500 + f * 1.4, now, 0.08);
        evGain.gain.setTargetAtTime(0.012 + Math.min(1, s / 20) * (0.025 + EN.load * 0.04), now, 0.08);
      } else {
        evGain.gain.setTargetAtTime(0, now, 0.05);
        // Gang und Drehzahl
        let g = EN.gear; const red = E.red, idle = E.idle;
        const rpmIn = gg => v / TOPS[gg - 1] * red;
        if (player.speed < -0.5) g = 1;
        else { if (rpmIn(g) > red * 0.97 && g < 6) { g++; EN.shiftT = 0.18 * (1 - 0.2 * (player.gearL || 0)); if (gas) { burst(0.05, 1400, 1.5, 0.05); if (E.turbo) burst(0.25, 2800, 0.9, 0.05 * E.turbo); if (E.pops > 0.5) burst(0.07, 700, 1.2, 0.07 * E.pops, 0.03); } }
          else if (g > 1 && rpmIn(g) < red * (gas ? 0.5 : 0.36)) g--; }
        EN.gear = g;
        let target = Math.max(idle, rpmIn(g));
        if (g === 1 && gas && s < 6) target = Math.max(target, red * (0.42 + Math.random() * 0.03));
        if (player.drift && gas) target = Math.min(red * 1.02, target + red * 0.12);
        EN.shiftT -= dt;
        if (EN.shiftT > 0) target *= 0.93;
        target += Math.sin(now * 7.3) * 12; // leichtes Schwanken im Leerlauf
        EN.rpm += (target - EN.rpm) * Math.min(1, dt * (EN.shiftT > 0 ? 9 : 7));
        const rpm = EN.rpm, rn = Math.min(1, (rpm - idle) / (red - idle));
        const cruise = EN.gear === 6 && v > 0.9 && !player.boost ? Math.min(1, (v - 0.9) / 0.08) : 0; // gleichmäßig schnell: weniger Last, wie beim echten Auto
        const loadT = EN.shiftT > 0 ? 0.15 : gas ? 1 - cruise * 0.4 : 0; EN.load += (loadT - EN.load) * Math.min(1, dt * 10);
        // Gas weg bei hoher Drehzahl: Blubbern und Knallen im Auspuff, beim Turbo das Abblasen
        if (EN.thrWas && !gas && rpm > red * 0.5) {
          const pp = E.pops + 0.2 * (player.exh || 0); // Sport-Abgasanlage knallt mehr
          const n = Math.round(pp * (2 + Math.random() * 4)); for (let i = 0; i < n; i++) burst(0.05 + Math.random() * 0.05, 500 + Math.random() * 900, 1, (0.04 + Math.random() * 0.06) * pp, 0.08 + Math.random() * 0.7);
          if (E.turbo && EN.boost > 0.3) { burst(0.5, 2600, 0.8, 0.11 * E.turbo * EN.boost); burst(0.3, 5200, 1.5, 0.05 * E.turbo * EN.boost, 0.02); }
        }
        if (!EN.thrWas && gas && rpm < red * 0.75) { EN.load = 1.35; burst(0.12, 220, 0.9, 0.05 * E.vol); }
        EN.thrWas = gas;
        if (EN.samp) { // Aufnahmen: Tonhöhe folgt der Drehzahl, drei Schichten werden überblendet
          const pm = E.pitch || 1, r = rpm * pm, a = Math.min(1, Math.max(0, (r - 1050) / 600)), b = Math.min(1, Math.max(0, (r - 3600) / 1400));
          const li = Math.cos(a * 1.5708) * (1 - EN.load * 0.5), ll = Math.sin(a * 1.5708) * Math.cos(b * 1.5708), lh = Math.sin(a * 1.5708) * Math.sin(b * 1.5708);
          gIdle.gain.setTargetAtTime(li * 1.1, now, 0.04); gLo.gain.setTargetAtTime(ll * (0.8 + EN.load * 0.5), now, 0.04); gHi.gain.setTargetAtTime(lh * (0.75 + EN.load * 0.55), now, 0.04);
          EN.idle.playbackRate.setTargetAtTime(Math.max(0.6, r / 820), now, 0.03); EN.lo.playbackRate.setTargetAtTime(r / 2200, now, 0.03); EN.hi.playbackRate.setTargetAtTime(r / 5200, now, 0.03);
        } else {
        const x = Math.min(1, Math.max(0, (rpm - 2000) / 1300));
        gIdle.gain.setTargetAtTime(0, now, 0.03); gLo.gain.setTargetAtTime(Math.cos(x * 1.5708), now, 0.03); gHi.gain.setTargetAtTime(Math.sin(x * 1.5708), now, 0.03);
        if (EN.lo) { EN.lo.playbackRate.setTargetAtTime(rpm / 1000, now, 0.03); EN.hi.playbackRate.setTargetAtTime(rpm / 3500, now, 0.03); } }
        eTone.frequency.setTargetAtTime((350 + rn * 900 + EN.load * (900 + rn * 2600)) * E.bright, now, 0.04);
        eDrive.gain.setTargetAtTime(0.7 + EN.load * (0.6 + Math.min(rn, 0.6) * 0.5) * (E.growl ? 1.3 : 1), now, 0.05);
        eGain.gain.setTargetAtTime((EN.samp ? 0.5 : E.vol * 0.2) * (0.4 + 0.6 * Math.min(1, EN.load)) * (0.75 + 0.35 * rn), now, 0.04);
        // Turbo
        const bT = E.turbo ? (gas ? Math.min(1, Math.max(0, (rpm - red * 0.3) / (red * 0.35))) : 0) : 0;
        EN.boost += (bT - EN.boost) * Math.min(1, dt * (bT > EN.boost ? 1.8 : 6));
        tbBp.frequency.setTargetAtTime(1800 + EN.boost * 4200, now, 0.05); tbOsc.frequency.setTargetAtTime(2200 + EN.boost * 5200, now, 0.05);
        tbGain.gain.setTargetAtTime(E.turbo * EN.boost * Math.min(1, EN.load) * 0.075, now, 0.06);
      }
      let near = 999, nc = null; for (const c of police) if (c.state === 'chase') { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < near) { near = d; nc = c; } }
      if (G.heat && nc) {
        const k = Math.max(0, 1 - near / 220); sg.gain.setTargetAtTime(0.03 + 0.32 * k * k, now, 0.15);
        if (SIR.yelpOn ? near > 60 : near < 42) SIR.yelpOn = !SIR.yelpOn;
        gWail.gain.setTargetAtTime(SIR.yelpOn ? 0 : 1, now, 0.12); gYelp.gain.setTargetAtTime(SIR.yelpOn ? 1 : 0, now, 0.12);
        // Doppler: kommt die Polizei näher, klingt die Sirene etwas höher, fährt sie weg, tiefer
        const dx = (nc.x - player.x) / (near || 1), dz = (nc.z - player.z) / (near || 1), [cfx, cfz] = fwd(nc), [pfx, pfz] = fwd(player);
        const vr = (cfx * nc.speed - pfx * player.speed) * -dx + (cfz * nc.speed - pfz * player.speed) * -dz, rate = Math.max(0.85, Math.min(1.15, 1 + vr / 343 * 1.6));
        for (const s of [SIR.wail, SIR.yelp]) if (s) s.playbackRate.setTargetAtTime(rate, now, 0.1);
        if (sPan) { camR.setFromMatrixColumn(camera.matrixWorld, 0); const l = Math.hypot(camR.x, camR.z) || 1; sPan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (dx * camR.x + dz * camR.z) / l * 0.8)), now, 0.1); }
      } else { sg.gain.setTargetAtTime(0, now, 0.4); SIR.yelpOn = false; }
    };
    // Motor verstummt in Menüs, Pause und auf dem Titelbild
    setInterval(() => { if (!running) { eGain.gain.setTargetAtTime(0, A.currentTime, 0.1); evGain.gain.setTargetAtTime(0, A.currentTime, 0.1); tbGain.gain.setTargetAtTime(0, A.currentTime, 0.1); sg.gain.setTargetAtTime(0, A.currentTime, 0.1); } }, 200);
    document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend().catch(() => {}); else A.resume().catch(() => {}); });
    sfx.tick = (hi) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = hi ? 1320 : 880; g.gain.setValueAtTime(0.0001, A.currentTime); g.gain.exponentialRampToValueAtTime(0.12, A.currentTime + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + 0.16); o.connect(g); g.connect(master); o.start(); o.stop(A.currentTime + 0.18); };
    // ---- Aufprallgeräusche: alles im Spiel erzeugt (Blech, Glas, Holz, Schrammen, Landungen)
    const SR = A.sampleRate;
    const mkBuf = (dur, fill) => { const n = Math.round(dur * SR), b = A.createBuffer(1, n, SR), d = b.getChannelData(0); fill(d, n); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < n; i++) d[i] *= 0.9 / m; return b; };
    const bandpass = (x, f, q) => { const w = 6.2832 * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
    const rz = () => Math.random() * 2 - 1;
    // Blech: Krachen aus vielen kleinen Knacksern, durch die Eigentöne einer Karosserie
    const metalBuf = () => mkBuf(0.9, (d, n) => { const x = new Float32Array(n);
      for (let i = 0; i < n; i++) { const t = i / SR, env = Math.exp(-t / 0.09) + 0.25 * Math.exp(-t / 0.35); x[i] = rz() * env * 0.5 + (Math.random() < 0.012 * env + 0.002 ? rz() * 3 * env : 0); }
      const modes = [[180 + Math.random() * 60, 4, 1.2], [420 + Math.random() * 80, 9, 1], [730 + Math.random() * 120, 12, 0.8], [1150 + Math.random() * 200, 14, 0.7], [1900 + Math.random() * 300, 16, 0.5], [3100 + Math.random() * 500, 12, 0.35]];
      for (const [f, q, g] of modes) { const y = bandpass(x, f, q); for (let i = 0; i < n; i++) d[i] += y[i] * g; }
      for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.6 + x[i] * 0.15); });
    // Glas: heller Knall, danach rieselnde Scherben
    const glassBuf = () => mkBuf(1.2, (d, n) => {
      for (let i = 0; i < Math.round(0.03 * SR); i++) d[i] += rz() * Math.exp(-i / SR / 0.008) * 0.8;
      for (let k = 0; k < 70; k++) { const t0 = Math.pow(Math.random(), 1.8) * 1.0, i0 = Math.round(t0 * SR), f = 2500 + Math.random() * 6500, dec = 0.01 + Math.random() * 0.04, a = (0.25 + Math.random() * 0.75) * Math.exp(-t0 * 2.2);
        for (let i = 0; i < dec * 5 * SR && i0 + i < n; i++) { const t = i / SR; d[i0 + i] += a * Math.exp(-t / dec) * Math.sin(6.2832 * f * t) * 0.6; } }
      const y = bandpass(d, 5000, 0.6); for (let i = 0; i < n; i++) d[i] = d[i] * 0.6 + y[i] * 0.8; });
    // Holz: trockenes Knacken und Splittern
    const woodBuf = () => mkBuf(0.6, (d, n) => { const x = new Float32Array(n);
      for (let k = 0; k < 14; k++) { const i0 = Math.round(Math.pow(Math.random(), 2) * 0.35 * SR), a = Math.exp(-i0 / SR * 5) * (k ? 0.5 + Math.random() * 0.5 : 1.6); for (let i = 0; i < 120 && i0 + i < n; i++) x[i0 + i] += rz() * a * Math.exp(-i / 25); }
      for (const [f, q, g] of [[190, 6, 1], [480, 7, 0.8], [950, 6, 0.6], [2100, 4, 0.4]]) { const y = bandpass(x, f, q); for (let i = 0; i < n; i++) d[i] += y[i] * g; } });
    // Schrammen: raues Kratzen von Metall an Beton oder Leitplanke (Schleife)
    const scrapeBuf = mkBuf(2, (d, n) => { let e = 0; const x = new Float32Array(n);
      for (let i = 0; i < n; i++) { if (Math.random() < 0.004) e = 0.4 + Math.random() * 0.8; e *= 0.9993; x[i] = rz() * (0.35 + e); }
      for (const [f, q, g] of [[900, 3, 0.8], [1700, 5, 1], [2600, 8, 0.7], [4200, 6, 0.4]]) { const y = bandpass(x, f, q); for (let i = 0; i < n; i++) d[i] += y[i] * g; }
      const fade = Math.round(0.05 * SR); for (let i = 0; i < fade; i++) { const w = i / fade; d[i] = d[i] * w + d[n - fade + i] * (1 - w); } });
    const METAL = [metalBuf(), metalBuf(), metalBuf()], GLASS = [glassBuf(), glassBuf()], WOOD = [woodBuf(), woodBuf()];
    // Echte Aufprall-Aufnahmen (CC0, Freesound), siehe CREDITS.txt
    const CR = { light: [], mid: [], heavy: [] };
    for (const [k, f] of [['light', 1], ['light', 2], ['mid', 1], ['mid', 2], ['heavy', 1], ['heavy', 2]])
      fetch('sfx/crash_' + k + f + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => A.decodeAudioData(b, ok, no))).then(buf => CR[k].push(buf)).catch(() => {});
    const play = (buf, vol, rate = 1, lp = 0, t0 = 0) => { const s = A.createBufferSource(), g = A.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
      if (lp) { const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); f.connect(g); } else s.connect(g); g.connect(master); s.start(A.currentTime + t0); };
    const pick = a => a[Math.random() * a.length | 0];
    const boom = (vol, f0 = 180, f1 = 70, dur = 0.32) => { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.setTargetAtTime(0.0001, t + 0.02, dur / 3.5);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.1);
      burst(dur * 0.9, 280, 0.9, vol * 1.3); }; // Handylautsprecher geben kaum Bass wieder, darum auch ein Anteil um 250 Hz
    // Schrammen läuft dauernd mit, die Lautstärke kommt von den Berührungen
    const scSrc = A.createBufferSource(); scSrc.buffer = scrapeBuf; scSrc.loop = true; const scBp = A.createBiquadFilter(); scBp.type = 'peaking'; scBp.frequency.value = 2000; scBp.gain.value = 6;
    const scG = A.createGain(); scG.gain.value = 0; scSrc.connect(scBp); scBp.connect(scG); scG.connect(master); scSrc.start();
    let scT = 0, scV = 0, lastImp = 0, lastImpT = -1;
    sfx.scrape = v => { scV = Math.max(scV, Math.min(1, v / 25)); scT = A.currentTime; };
    setInterval(() => { const on = A.currentTime - scT < 0.12 && running; scG.gain.setTargetAtTime(on ? 0.05 + scV * 0.22 : 0, A.currentTime, on ? 0.03 : 0.08);
      scSrc.playbackRate.setTargetAtTime(0.75 + scV * 0.6, A.currentTime, 0.05); if (!on) scV = 0; }, 50);
    // Aufprall: Stärke bestimmt die Schichten (dumpfer Schlag, Blech, Glas, nachrieselnde Teile)
    sfx.impact = (imp, kind = 'wall') => {
      const now = A.currentTime; if (now - lastImpT < 0.14 && imp <= lastImp * 1.3) return; lastImpT = now; lastImp = imp;
      const k = Math.min(1, imp / 18);
      if (kind === 'wood') { play(pick(WOOD), 0.25 + k * 0.45, 0.85 + Math.random() * 0.3); boom(0.12 + k * 0.2, 90, 40, 0.2); return; }
      if (kind === 'soft') { boom(0.1 + k * 0.25, 90, 35, 0.3); burst(0.5, 900, 0.5, 0.04 + k * 0.08); return; }
      boom(Math.min(0.45, 0.1 + k * 0.4), kind === 'car' ? 110 : 140, 36, 0.22 + k * 0.2);
      const set = imp < 5 ? CR.light : imp < 11 ? CR.mid : CR.heavy, rate = (kind === 'rail' ? 1.08 : 1) * (0.92 + Math.random() * 0.16);
      if (set.length) { play(pick(set), Math.min(0.9, 0.3 + k * 0.6), rate, imp < 5 ? 2500 : 0);
        if (imp > 14 && CR.mid.length) play(pick(CR.mid), 0.3, 0.85, 1500, 0.05);
        if (imp > 15 && Math.random() < 0.12) play(pick(GLASS), 0.035, 1, 0, 0.05); }
      else play(pick(METAL), 0.12 + k * 0.4, 0.95, 1800);
    };
    // Landung nach Sprung: Federn schlagen durch, bei harter Landung setzt der Unterboden auf
    sfx.land = imp => { const k = Math.min(1, imp / 14); boom(0.15 + k * 0.4, 85, 30, 0.3 + k * 0.15); burst(0.12, 2400, 2, 0.02 + k * 0.05);
      if (imp > 8) { if (CR.light.length) play(pick(CR.light), 0.2 + k * 0.4, 0.8, 1500); sfx.scrape(10 + imp); } };
    sfx.wood = sp => sfx.impact(Math.min(18, sp * 0.4), 'wood');
    sfx.crunch = imp => sfx.impact(imp, 'car');
    sfx.thud = imp => boom(Math.min(0.35, 0.05 + imp * 0.03), 100, 40, 0.2); // Schlagloch, Kanten, kleine Stöße
  } catch (e) {}
}

// Lautstärke von Motor und Effekten (Optionen)
{ const sync = () => { document.querySelectorAll('.sfxVol').forEach(r => r.value = SFX_VOL); document.querySelectorAll('.sfxPct').forEach(e => e.textContent = SFX_VOL ? SFX_VOL + ' %' : 'aus'); };
  document.querySelectorAll('.sfxVol').forEach(r => r.addEventListener('input', () => { SFX_VOL = +r.value; try { localStorage.setItem('heatline_svol', SFX_VOL); } catch (e) {} sync();
    if (sfx.master) sfx.master.gain.setTargetAtTime(sfxLevel(), sfx.ctx.currentTime, 0.05); }));
  sync(); }

// ---------------------------------------------------------------- Musik
// Lizenzfreie Tracks von Kevin MacLeod (incompetech.com, CC BY 4.0), siehe CREDITS.txt.
// Menü: ruhig; freie Fahrt: treibend; Verfolgung und Rennen: schnell. Startet erst nach der ersten Berührung (iOS).
const music = (() => {
  // Playlists (gemischt): ruhiger R&B im Menü, Hip-Hop und Club-Rap beim Fahren, Trap und Club bei Jagd und Rennen
  const M = n => 'music/' + n + '.mp3';
  const LISTS = {
    menu: ['rnb_broken', 'rnb_seduction', 'rnb_fireplace_vibe', 'rnb_slow_jam', 'hh_dayum'].map(M),
    fahrt: ['rnb_cipher', 'hh_mta', 'hh_griphop', 'hh_bewitched', 'club_crunk_knight', 'club_basic_implosion', 'club_rocket_power', 'club_wepa'].map(M),
    jagd: ['trap_dangerous_world', 'trap_a_trap_beat', 'trap_lewis_and_dekalb', 'club_over_loaded', 'club_tokyo', 'club_whiskey_thoughts', 'hh_griphop'].map(M)
  };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ORD = {}; for (const k in LISTS) ORD[k] = shuffle(LISTS[k]);
  // Eigene Musik (z. B. Spotify): Ist die Spielmusik aus, mischen sich die Spielgeräusche nur dazu und halten sie nicht an (iOS Safari)
  // Die Audio-Sitzung wird nicht mehr umgestellt: „ambient“ hat auf dem iPhone auch die Effekte stumm geschaltet. Mischen mit Spotify kommt später in der App.
  // iOS schaltet reinen Web-Audio-Ton im Lautlos-Modus stumm. „playback“ (wie ein Video) lässt Effekte und Musik immer hörbar,
  // für ältere iOS-Versionen spielt zusätzlich ein stummer Audio-Schnipsel in Dauerschleife.
  const setSession = () => { try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} };
  let keepAlive = null;
  const startKeepAlive = () => { if (keepAlive) return; try { const sr = 8000, n = sr, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    keepAlive = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); keepAlive.loop = true; keepAlive.setAttribute('playsinline', ''); keepAlive.play().catch(() => { keepAlive = null; }); } catch (e) { keepAlive = null; } };
  const BASE = 0.55, FADE = 1.6;
  let on = true, vol = 60;
  try { const v = localStorage.getItem('heatline_mvol'); if (v !== null) vol = Math.max(0, Math.min(100, +v || 0)); on = localStorage.getItem('heatline_mon') !== '0'; } catch (e) {}
  setSession();
  let A = null, out = null, decks = [], cur = -1, mood = null, idx = { menu: 0, fahrt: 0, jagd: 0 }, pos = {}, heatHold = 0, unlocked = false;
  const level = () => on ? BASE * Math.pow(vol / 100, 1.6) : 0;
  function mkDeck() { const el = new Audio(); el.preload = 'none'; el.setAttribute('playsinline', ''); const d = { el, g: null, src: '' };
    if (A) { try { const n = A.createMediaElementSource(el); d.g = A.createGain(); d.g.gain.value = 0; n.connect(d.g); d.g.connect(out); } catch (e) { d.g = null; } }
    el.addEventListener('ended', () => { if (decks[cur] === d && mood && !d.ending) next(); });
    return d; }
  function setGain(d, v, t) { if (d.g) { const g = d.g.gain, now = A.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + t); } else d.el.volume = Math.max(0, Math.min(1, v)); }
  function play(m, force) {
    if (!unlocked || (!force && m === mood)) return; mood = m; if (!decks.length) return;
    const old = decks[cur]; if (old) { if (old.src) pos[old.src] = old.el.currentTime || 0; setGain(old, 0, FADE); const el = old.el; setTimeout(() => { if (decks[cur] !== old) el.pause(); }, FADE * 1000 + 100); }
    if (!on) return;
    cur = (cur + 1) % 2; const d = decks[cur], src = ORD[m][idx[m] % ORD[m].length]; d.ending = false;
    if (d.src !== src) { d.el.src = src; d.src = src; }
    const t0 = pos[src] || 0, seek = () => { try { if (Math.abs(d.el.currentTime - t0) > 1) d.el.currentTime = t0; } catch (e) {} };
    if (t0) { if (d.el.readyState >= 1) seek(); else d.el.addEventListener('loadedmetadata', seek, { once: true }); }
    d.el.play().catch(() => {}); setGain(d, 0, 0); setGain(d, level() * duck(), FADE);
  }
  // nächster Titel der Playlist, mit Überblendung; nach einem Durchlauf neu gemischt
  function next() { const d = decks[cur]; if (d) { d.ending = true; pos[d.src] = 0; }
    idx[mood]++; if (idx[mood] >= ORD[mood].length) { const last = ORD[mood][ORD[mood].length - 1]; idx[mood] = 0; ORD[mood] = shuffle(LISTS[mood]); if (ORD[mood][0] === last && ORD[mood].length > 1) ORD[mood].push(ORD[mood].shift()); }
    play(mood, true); }
  function duck() { return $('story').style.display === 'grid' ? 0.3 : document.body.classList.contains('paused') && !document.body.classList.contains('title') ? 0.6 : 1; }
  function want() {
    if (document.body.classList.contains('title') || $('start').style.display !== 'none') return 'menu';
    if (G.heat || R.active) heatHold = 8; // nach der Jagd noch ein paar Sekunden weiter treibend
    return heatHold > 0 ? 'jagd' : 'fahrt';
  }
  function tick() {
    if (!unlocked) return; if (heatHold > 0 && running) heatHold -= 0.5;
    const m = want(); if (m !== mood) play(m); else { const d = decks[cur]; if (d && on) { setGain(d, level() * duck(), 0.4);
      if (!d.ending && !d.el.paused && d.el.duration > 10 && d.el.duration - d.el.currentTime < FADE + 0.6) next(); } }
  }
  function unlock() {
    if (unlocked) return; unlocked = true; setInterval(tick, 500); setSession(); startKeepAlive();
    if (on) startPlayer(); // Musik aus: gar keinen Spieler starten, sonst hält iOS die eigene Musik (Spotify) an
  }
  function startPlayer() {
    if (decks.length) return; setSession();
    try { A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.connect(A.destination); if (A.state === 'suspended') A.resume(); } catch (e) { A = null; }
    decks = [mkDeck(), mkDeck()];
    // iOS: beide Spieler einmal innerhalb der Berührung anstoßen, damit sie später ohne Berührung weiterspielen dürfen
    for (const d of decks) { d.el.src = LISTS.menu[0]; d.src = LISTS.menu[0]; const pr = d.el.play(); if (pr && pr.then) pr.then(() => { if (decks[cur] !== d) d.el.pause(); }).catch(() => {}); }
    play(want(), true);
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(ev, unlock, { capture: true, passive: true });
  // iOS: nach Anrufen, App-Wechsel oder Spotify kann der Ton „unterbrochen“ bleiben, bei der nächsten Berührung wieder anwerfen
  document.addEventListener('visibilitychange', () => { if (keepAlive) { if (document.hidden) keepAlive.pause(); else keepAlive.play().catch(() => {}); } });
  // iOS lässt Audio nur bei touchend/click starten (nicht bei pointerdown): darum hier nochmal versuchen, bis der Halter läuft
  const wake = () => { setSession(); if (!keepAlive) startKeepAlive(); else if (keepAlive.paused) keepAlive.play().catch(() => {}); for (const c of [A, sfx.ctx]) if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {});
    const d = decks[cur]; if (on && d && d.el.paused && mood) d.el.play().catch(() => {}); };
  for (const ev of ['touchend', 'click']) addEventListener(ev, wake, { capture: true, passive: true });
  // Testmodus: kleine Ton-Anzeige zur Fehlersuche auf dem Handy
  if (/[?&]test\b/.test(location.search)) { const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;font:11px monospace;color:#0f0;background:rgba(0,0,0,.6);padding:2px 5px;pointer-events:none';
    document.body.appendChild(el); setInterval(() => { const d = decks[cur]; el.textContent = 'Ton: Effekte ' + (sfx.ctx ? sfx.ctx.state : '–') + ' · Musik ' + (on ? 'an' : 'aus') + ' ' + (A ? A.state : '–') + (d ? (d.el.paused ? ' pausiert' : ' läuft') + ' ' + (d.el.error ? 'Fehler ' + d.el.error.code : '') : '') + ' · Sitzung ' + (navigator.audioSession ? navigator.audioSession.type : 'n/a') + ' · Halter ' + (keepAlive ? (keepAlive.paused ? 'pausiert' : 'läuft') : 'aus'); }, 500); }
  document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) A.suspend().catch(() => {}); else A.resume().catch(() => {}); });
  function sync() {
    document.querySelectorAll('.mus').forEach(b => b.classList.toggle('sel', (b.dataset.mus === '1') === on));
    document.querySelectorAll('.musVol:not(.sfxVol)').forEach(r => { r.value = vol; r.disabled = !on; });
    document.querySelectorAll('.musPct:not(.sfxPct)').forEach(e => e.textContent = on ? vol + ' %' : 'aus');
  }
  function store() { try { localStorage.setItem('heatline_mvol', vol); localStorage.setItem('heatline_mon', on ? '1' : '0'); } catch (e) {} setSession(); }
  document.querySelectorAll('.mus').forEach(b => b.addEventListener('click', () => { const was = on; on = b.dataset.mus === '1'; store(); sync();
    if (!unlocked) return; if (on && !decks.length) { startPlayer(); return; } if (on && !was) play(mood || want(), true); else if (!on) { const d = decks[cur]; if (d) { setGain(d, 0, 0.5); setTimeout(() => { if (!on) d.el.pause(); }, 600); } } }));
  document.querySelectorAll('.musVol:not(.sfxVol)').forEach(r => r.addEventListener('input', () => { vol = +r.value; store(); sync(); const d = decks[cur]; if (d && on) setGain(d, level() * duck(), 0.1); }));
  sync();
  return { get mood() { return mood; }, get on() { return on; }, get vol() { return vol; }, decks: () => decks.map(d => ({ src: d.src, paused: d.el.paused, t: d.el.currentTime, g: d.g ? d.g.gain.value : d.el.volume })) };
})();
window.__music = music; window.__sfx = sfx;

