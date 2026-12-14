function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (running) {
    acc += dt; while (acc >= 1 / 60) { for (const c of movers()) { c.ix = c.x; c.iz = c.z; c.ih = c.h; } step(1 / 60); acc -= 1 / 60; } sfx.update();
    carEffects(player, dt); for (const c of police) if (c.drift) carEffects(c, dt);
    adaptQuality(dt);
  }
  // Nicken beim Beschleunigen/Bremsen
  player.pitch += ((player.thr > 0 ? -0.025 : player.thr < 0 && player.speed > 2 ? 0.035 : 0) * Math.min(1, Math.abs(player.speed) / 10) - player.pitch) * Math.min(1, dt * 6);
  if ((G.lodT = (G.lodT || 0) - dt) <= 0) { G.lodT = 0.5; propLOD(player.x, player.z); }
  skyGroup.position.set(camera.position.x, 0, camera.position.z); skyU.time.value = now / 1000 % 10000;
  if (sunL.intensity > 0) { sunL.position.set(player.x + skyU.sun.value.x * 120, skyU.sun.value.y * 120, player.z + skyU.sun.value.z * 120); sunL.target.position.set(player.x, 0, player.z); }
  waterNormal.offset.set((now / 40000) % 1, (now / 55000) % 1);
  if (running && (G.distT = (G.distT || 0) - dt) <= 0) { G.distT = 0.5; const d = districtAt(player.x, player.z), names = { down: 'Innenstadt', east: 'Ostviertel', harbor: 'Hafen', water: 'Brücke' };
    if (d !== 'water' && d !== 'out' && d !== G.dist) { if (G.dist) flash(names[d]); G.dist = d; } }
  // Physik läuft fest mit 60 Hz; gezeichnet wird zwischen den letzten beiden Schritten interpoliert (flüssig bei 120 Hz und schwankender Bildrate)
  const al = running ? Math.min(1, acc * 60) : 1;
  for (const c of movers()) { if (c.ix === undefined || Math.hypot(c.x - c.ix, c.z - c.iz) > 8) { c.rx = c.x; c.rz = c.z; c.rh = c.h; continue; }
    c.rx = c.ix + (c.x - c.ix) * al; c.rz = c.iz + (c.z - c.iz) * al; c.rh = c.ih + Math.atan2(Math.sin(c.h - c.ih), Math.cos(c.h - c.ih)) * al; }
  syncMesh(player); police.forEach(syncMesh); if (R.active && R.rival) { syncMesh(R.rival); if (R.rival.drift) carEffects(R.rival, dt); } updateCopLights(); updateParts(dt);
  if (rain.visible) updateRain(dt);
  if (running) updateCamera(dt); else if (document.body.classList.contains('title') || $('menu').classList.contains('pzm')) showcaseCam(now); else { camera.position.set(player.x + Math.sin(now / 4000) * 7, 2.2, player.z + Math.cos(now / 4000) * 7); camera.lookAt(player.x, 0.8, player.z); }
  hud(); updateGuide(now); updateSpots(now, dt);
  if (composer) {
    grade.uniforms.speed.value = Math.min(1, Math.abs(player.speed) / 60); grade.uniforms.time.value = now / 1000 % 100;
    grade.uniforms.boost.value += ((player.boost ? 1 : 0) - grade.uniforms.boost.value) * Math.min(1, dt * 5);
    composer.render();
  } else renderer.render(scene, camera);
  brightnessCheck();
}
requestAnimationFrame(frame);
