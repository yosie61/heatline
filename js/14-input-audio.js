// ---------------------------------------------------------------- Eingabe
const keys = { analog: 0, tilt: 0, gas: false, brake: false, left: false, right: false, nitro: false, drift: false };
const KM = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'drift' };
addEventListener('keydown', e => { if (KM[e.code]) { keys[KM[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', e => { if (KM[e.code]) keys[KM[e.code]] = false; });
for (const b of document.querySelectorAll('.btn')) {
  const k = b.dataset.k, on = v => { keys[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} on(true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => on(false));
}
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
// Wisch-Lenkung: linke Bildschirmhälfte berühren und seitlich ziehen
{ let id = null, x0 = 0;
  canvas.addEventListener('pointerdown', e => { if (e.clientX < innerWidth * 0.5 && id === null) { id = e.pointerId; x0 = e.clientX; try { canvas.setPointerCapture(id); } catch (_) {} } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === id) keys.analog = Math.max(-1, Math.min(1, (e.clientX - x0) / 70)); });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, e => { if (e.pointerId === id) { id = null; keys.analog = 0; } });
}
// Lenken durch Neigen: nur wenn die Seite direkt im Browser läuft (im Claude-Fenster sind Bewegungssensoren gesperrt)
function onTilt(e) {
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  const v = ang === 90 ? e.beta : (ang === -90 || ang === 270) ? -e.beta : e.gamma;
  keys.tilt = v == null ? 0 : Math.max(-1, Math.min(1, (Math.abs(v) < 3 ? 0 : v) / 22));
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
document.addEventListener('gesturestart', e => e.preventDefault());

// ---------------------------------------------------------------- Ton (Motor, Sirene)
const sfx = { ctx: null, thud() {}, update() {} };
function startAudio() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(); sfx.ctx = A;
    const master = A.createGain(); master.gain.value = 0.5; master.connect(A.destination);
    const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(master);
    const eg = A.createGain(); eg.gain.value = 0.07; eg.connect(lp);
    const o1 = A.createOscillator(), o2 = A.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; o1.connect(eg); o2.connect(eg); o1.start(); o2.start();
    const sg = A.createGain(); sg.gain.value = 0; sg.connect(master);
    const so = A.createOscillator(); so.type = 'triangle'; so.connect(sg); so.start();
    sfx.update = () => {
      const s = Math.abs(player.speed), gear = s / 14 % 1, f = 38 + gear * 70 + s * 0.9 + (player.boost ? 25 : 0);
      o1.frequency.setTargetAtTime(f, A.currentTime, 0.05); o2.frequency.setTargetAtTime(f * 0.5, A.currentTime, 0.05);
      eg.gain.setTargetAtTime(0.05 + Math.min(1, s / 50) * 0.05 + (player.thr > 0 ? 0.03 : 0), A.currentTime, 0.1);
      let near = 999; for (const c of police) if (c.state === 'chase') near = Math.min(near, Math.hypot(c.x - player.x, c.z - player.z));
      sg.gain.setTargetAtTime(G.heat ? Math.max(0, 0.06 * (1 - near / 120)) : 0, A.currentTime, 0.2);
      so.frequency.setTargetAtTime(Math.sin(G.t * 5) > 0 ? 900 : 650, A.currentTime, 0.03);
    };
    sfx.tick = (hi) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = hi ? 1320 : 880; g.gain.setValueAtTime(0.0001, A.currentTime); g.gain.exponentialRampToValueAtTime(0.12, A.currentTime + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + 0.16); o.connect(g); g.connect(master); o.start(); o.stop(A.currentTime + 0.18); };
    sfx.crunch = imp => { const n = A.sampleRate * 0.35 | 0, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5) * (Math.random() < 0.08 ? 2.5 : 1);
      const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); src.buffer = b; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
      g.gain.value = Math.min(0.5, 0.08 + imp * 0.02); src.connect(f); f.connect(g); g.connect(master); src.start(); };
    sfx.thud = imp => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 70; g.gain.value = Math.min(0.4, imp * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + 0.25); o.connect(g); g.connect(master); o.start(); o.stop(A.currentTime + 0.3); };
  } catch (e) {}
}

