function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.1, (now - last) / 1000); last = now;
  G.ts = (G.ts ?? 1) + (((now < (G.slowUntil || 0)) ? 0.3 : 1) - (G.ts ?? 1)) * Math.min(1, rawDt * 5); // Zeitlupe im Ziel (Filmgrafik)
  const dt = rawDt * G.ts;
  if (running) {
    acc += dt; while (acc >= 1 / 60) { for (const c of movers()) { c.ix = c.x; c.iz = c.z; c.ih = c.h; } step(1 / 60); acc -= 1 / 60; } sfx.update();
    carEffects(player, dt); sprayFx(player, dt); brushCheck(player, dt); for (const c of police) if (c.drift) carEffects(c, dt);
    adaptQuality(dt);
  }
  // Nicken beim Beschleunigen/Bremsen
  player.pitch += ((player.thr > 0 ? -0.025 : player.thr < 0 && player.speed > 2 ? 0.035 : 0) * Math.min(1, Math.abs(player.speed) / 10) - player.pitch) * Math.min(1, dt * 6);
  if ((G.lodT = (G.lodT || 0) - dt) <= 0) { G.lodT = 0.5; propLOD(player.x, player.z); tileCull(camera.position.x, camera.position.z); }
  skyGroup.position.set(camera.position.x, 0, camera.position.z); skyU.time.value = now / 1000 % 10000;
  if (sunL.intensity > 0) { const sw = warpAt(player.x, player.z); sunL.position.set(sw[0] + player.x + skyU.sun.value.x * 120, sw[1] + skyU.sun.value.y * 120, sw[2] + player.z + skyU.sun.value.z * 120); sunL.target.position.set(sw[0] + player.x, sw[1], sw[2] + player.z); }
  waterNormal.offset.set((now / 40000) % 1, (now / 55000) % 1);
  if (running && (G.distT = (G.distT || 0) - dt) <= 0) { G.distT = 0.5; const onHw = Math.min(Math.abs(player.x - WX0), Math.abs(player.x - WX1), Math.abs(player.z - WZ0), Math.abs(player.z - WZ1)) < ROAD / 2 + 1;
    const d0 = (player.y || 0) > 3 ? 'deck' : onHw ? 'hw' : districtAt(player.x, player.z), d = d0 === 'sea' && Math.abs(player.z - ISL.bz) < ROAD ? 'ibr' : d0 === 'ibeach' ? 'island' : d0, names = { island: 'Insel', ibr: 'Inselbrücke', down: 'Innenstadt', east: 'Ostviertel', harbor: 'Hafen', neu: 'Neustadt', sued: 'Südstadt', water: 'Brücke', land: 'Umland', hw: 'Autobahn', beach: 'Strand', deck: 'Hochstraße' }, CITY = { down: 1, east: 1, harbor: 1, neu: 1, sued: 1 };
    if (d !== 'water' && d !== 'out' && d !== 'sea' && d !== G.dist) { $('mapLoc').textContent = CITY[d] ? 'Heatcity · ' + names[d] : names[d]; G.dist = d; } }
  // Physik läuft fest mit 60 Hz; gezeichnet wird zwischen den letzten beiden Schritten interpoliert (flüssig bei 120 Hz und schwankender Bildrate)
  const al = running ? Math.min(1, acc * 60) : 1;
  for (const c of movers()) { if (c.ix === undefined || Math.hypot(c.x - c.ix, c.z - c.iz) > 8) { c.rx = c.x; c.rz = c.z; c.rh = c.h; continue; }
    c.rx = c.ix + (c.x - c.ix) * al; c.rz = c.iz + (c.z - c.iz) * al; c.rh = c.ih + Math.atan2(Math.sin(c.h - c.ih), Math.cos(c.h - c.ih)) * al; }
  syncMesh(player); police.forEach(syncMesh); if (R.active) for (const c of R.rivals) { syncMesh(c); if (c.drift) carEffects(c, dt); } renderTraffic(al); updateCopLights(); updateParts(dt);
  if (rain.visible) updateRain(dt); lightning(rawDt);
  if (running) updateCamera(dt); else if (document.body.classList.contains('title') || $('menu').classList.contains('pzm') ) showcaseCam(now); else if ($('mTune').style.display === 'block') tuneCam(now); else { camera.position.set(player.x + Math.sin(now / 4000) * 7, 2.2, player.z + Math.cos(now / 4000) * 7); camera.lookAt(player.x, 0.8, player.z); }
  hud(); updateGuide(now); updateSpots(now, dt);
  if (DBG_CAM) DBG_CAM();
  if (running) { const cp = camera.position, L = DECK_GRID.get(Math.floor(cp.x / CELL) * 1000 + Math.floor(cp.z / CELL)); // Kamera bleibt innerhalb der Leitwände
    if (L && (player.y || 0) > 0.3) { let best = null; for (const sg of L) { const P = deckProj(sg, cp.x, cp.z); if (Math.abs(P[2] - (player.y || 0)) > 2 || Math.abs(P[1]) > DECK_W / 2 + 6) continue; if (!best || Math.abs(P[1]) < Math.abs(best[1])) best = P; }
      if (best && Math.abs(best[1]) > DECK_W / 2 - 0.8) { const k = Math.abs(best[1]) - (DECK_W / 2 - 0.8); cp.x -= best[4] * k; cp.z -= best[5] * k; } } }
  warpCamera();
  if (composer) {
    grade.uniforms.speed.value = Math.min(1, Math.abs(player.speed) / 60); grade.uniforms.time.value = now / 1000 % 100;
    { const u = grade.uniforms.boost, tgt = player.boost ? Math.min(1, 0.55 + Math.abs(player.speed) / 80) : 0; u.value += (tgt - u.value) * Math.min(1, dt * (tgt > u.value ? 4 : 2.5)); if (u.value < 0.01 && !tgt) u.value = 0; } // weich ein- und ausblenden, bei hohem Tempo etwas stärker
    composer.render();
  } else { renderer.render(scene, camera);
    // niedrige Grafikstufe ohne Nachbearbeitung: Nitro-Verwischung als weicher Rand über dem Bild
    const fx = $('nitroFx'); if (fx) { const tgt = player.boost ? 1 : 0, v = (+fx.dataset.v || 0) + (tgt - (+fx.dataset.v || 0)) * Math.min(1, dt * (tgt ? 4 : 2.5)); fx.dataset.v = v; fx.style.opacity = v < 0.01 ? 0 : v.toFixed(2); } }
  unwarpCamera();
  brightnessCheck();
}
requestAnimationFrame(frame);
if (/[?&]dbg\b/.test(location.search)) window.HLeval = s => eval(s); // nur für Tests
