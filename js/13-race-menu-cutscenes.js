// Renn-Menü: Rivalen-Fortschritt, Event-Raster nach Typ (wischbar, Seiten), Detailbox, Stadtkarte mit Strecke
const EV_ICON = {
  sprint: '<svg viewBox="0 0 48 48"><path d="M6 36h22a7 7 0 0 0 0-14H18a7 7 0 0 1 0-14h18" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M36 4v12M36 4h8l-2 3 2 3h-8" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>',
  circuit: '<svg viewBox="0 0 48 48"><rect x="7" y="11" width="34" height="26" rx="13" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 5l7 6-7 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
  speed: '<svg viewBox="0 0 48 48"><path d="M8 34a16 16 0 1 1 32 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M24 34l9-11" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="34" r="3.5" fill="currentColor"/><path d="M38 6l-5 8h5l-5 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>',
  time: '<svg viewBox="0 0 48 48"><path d="M10 42V8M38 42V8" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M10 9h28v10H10z" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="3"/><path d="M18 33l5 5 9-11" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  trial: '<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="15" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 27V18M20 5h8M24 5v7" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
  elim: '<svg viewBox="0 0 48 48"><circle cx="9" cy="24" r="5" fill="currentColor"/><circle cx="21" cy="24" r="5" fill="currentColor"/><circle cx="33" cy="24" r="5" fill="currentColor"/><path d="M38 15l9 18M47 15l-9 18" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>',
  drag: '<svg viewBox="0 0 48 48"><path d="M6 16h28M6 32h28" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M30 8l10 8-10 8M30 24l10 8-10 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
  pursuit: '<svg viewBox="0 0 48 48"><rect x="8" y="20" width="32" height="14" rx="5" fill="none" stroke="currentColor" stroke-width="4"/><path d="M14 20l4-7h12l4 7" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><rect x="16" y="5" width="7" height="5" rx="1.5" fill="#ff3b4e"/><rect x="25" y="5" width="7" height="5" rx="1.5" fill="#3f7bff"/><circle cx="15" cy="37" r="3.5" fill="currentColor"/><circle cx="33" cy="37" r="3.5" fill="currentColor"/></svg>',
  duel: '<svg viewBox="0 0 48 48"><path d="M8 34l4-20 8 9 4-13 4 13 8-9 4 20z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M10 40h28" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>'
};
const RISK = ['gering', 'mittel', 'hoch'];
let EV_SEL = 0, EV_PAGE = 0;
function eventList() {
  const t = Math.min(SAVE.beaten, HL - 1), list = streetRaces(t).slice();
  if (SAVE.beaten < HL) list.push(Object.assign({ duel: true }, curRival()));
  return list;
}
function renderStreet() {
  const t = Math.min(SAVE.beaten, HL - 1), won = SAVE.sw[t] || [], q = qualOf(), list = eventList(), per = 8, pages = Math.ceil(list.length / per);
  EV_SEL = Math.min(EV_SEL, list.length - 1); EV_PAGE = Math.floor(EV_SEL / per);
  // Rivalen-Balken
  const prog = SAVE.beaten >= HL ? 1 : Math.min(1, (Math.min(q.wins, QUAL_N) / QUAL_N) * 0.6 + Math.min(1, q.have / q.need) * 0.4);
  $('evRival').innerHTML = SAVE.beaten >= HL ? '<b>Heatlist erobert</b><span>Du bist die Nummer 1</span>' :
    `<div class="fc">${faceSvg(q.rv.name, 'evr')}</div><div class="tx"><b>Nächster Rivale: #${q.rv.n} ${q.rv.name} „${q.rv.nick}“</b><span>Quali-Siege ${Math.min(q.wins, QUAL_N)}/${QUAL_N} · Auto ${kmh(q.have)}/${kmh(q.need)} km/h</span></div>`;
  $('evRival').classList.toggle('wf', SAVE.beaten < HL);
  $('evBar').style.width = (prog * 100).toFixed(0) + '%';
  // Raster
  const G_ = $('evGrid'); G_.innerHTML = '';
  list.slice(EV_PAGE * per, EV_PAGE * per + per).forEach((e, k) => { const idx = EV_PAGE * per + k, b = document.createElement('button');
    const done = !e.duel && won.includes(e.id), lock = e.duel && !q.ready;
    b.className = 'ev' + (idx === EV_SEL ? ' sel' : '') + (done ? ' done' : '') + (e.duel ? ' duel' : '') + (lock ? ' lock' : '');
    b.innerHTML = EV_ICON[e.duel ? 'duel' : e.type] + (done ? '<i>✓</i>' : '') + (e.duel ? `<em>#${e.n}</em>` : '');
    b.setAttribute('aria-label', e.duel ? 'Heatlist-Duell' : TYPE_NAME[e.type]);
    b.addEventListener('click', () => { if (EV_SEL === idx) return startEvent(e); EV_SEL = idx; renderStreet(); }); G_.appendChild(b); });
  $('evPage').textContent = `${EV_PAGE + 1}/${pages}`;
  // Detailbox
  const e = list[EV_SEL], done = !e.duel && won.includes(e.id);
  let rows;
  if (e.duel) rows = [['Gegner', `#${e.n} ${e.name} „${e.nick}“`], ['Auto', `${e.car} · ${kmh(e.max)} km/h`], ['Preis', `${e.reward} $ + ${e.car}`], ['Status', q.ready ? 'Bereit' : 'Noch nicht qualifiziert']];
  else { const r = routeFor(e), laps = r && r.loop ? LAPS[e.type] || 1 : 1, km = r ? (routeLen(r) * 1.35 * laps / 1000).toFixed(e.type === 'drag' ? 2 : 1) : '', best = (SAVE.best || {})[e.id];
    const goal = { speed: ['Ziel', `Schnitt ${e.target} km/h an allen Blitzern`], time: ['Ziel', 'Jedes Tor gibt Zeit dazu: vor Ablauf ins Ziel'],
      trial: ['Ziel', r ? `Unter ${trialTarget(e, r)} s ins Ziel` + (best ? ` · Bestzeit ${best.toFixed(1)} s` : '') : ''], pursuit: ['Ziel', 'Polizei in 2 Minuten abhängen, nicht erwischen lassen'],
      elim: ['Gegner', '3 Fahrer · nach jeder Runde fliegt der Letzte raus'], drag: ['Gegner', `${e.name} „${e.nick}“ · Gas kurz vor LOS = perfekter Start`] }[e.type] || ['Gegner', `${e.name} „${e.nick}“ · ${e.car}`];
    rows = [['Preisgeld', (done ? Math.round(e.reward / 2) + ' $ (Wiederholung)' : e.reward + ' $')], r ? ['Strecke', (e.type === 'drag' ? Math.round(routeLen(r) * 1.35) + ' m Gerade' : km + ' km') + (laps > 1 ? ' · ' + laps + ' Runden' : '')] : ['Start', 'Sofort, mitten in der Stadt'],
      goal, ['Polizei', e.type === 'pursuit' ? 'Stufe ' + (1 + Math.min(1, e.risk)) + ', steigt mit der Zeit' : RISK[e.risk]]];
    drawEvMap(r); }
  if (e.duel) drawEvMap(null);
  $('evName').textContent = e.duel ? 'Heatlist-Duell' : TYPE_NAME[e.type] + ' · ' + e.spot;
  $('evRows').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  const fn = e.duel || ['sprint', 'circuit', 'elim', 'drag'].includes(e.type) ? e.name : null; $('evFace').innerHTML = fn ? faceSvg(fn, 'evf') : ''; $('evFace').style.display = fn ? '' : 'none';
  $('evGo').textContent = e.duel ? (q.ready ? 'Herausfordern' : 'Gesperrt') : 'Starten'; $('evGo').disabled = e.duel && !q.ready;
  $('evGo').onclick = () => startEvent(e);
  $('evNav').style.display = R.active ? 'none' : ''; $('evNav').onclick = () => { const sp = spotList().find(x => x.e && x.e.id === (e.duel ? 'duel' : e.id)); if (sp) { setNav(sp); resume(); } };
}
function startEvent(e) { if (e.duel) { if (qualOf().ready) startRace(curRival()); return; } startRace(e); }
// Stadtkarte im Luftbild-Stil: einmal vorgezeichnet (1 Pixel = 1 Meter), für Rennkarte und Minikarte
let MAP_BASE = null; const MB = { x0: WX0 - 260, z0: WZ0 - 260, x1: ISL.x1 + 200, z1: WZ1 + 260 };
function rrPath(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// Straßennetz, Gelände und Häuser von oben auf g (Weltkoordinaten, Ausschnitt x0..x1 / z0..z1). Gibt die Viertel-Summen für die Namen zurück.
function paintMap(g, x0, z0, x1, z1) {
  const COL = { sea: '#0c2b45', water: '#12416a', beach: '#8a7d55', ibeach: '#8a7d55', island: '#24381f', land: '#22341f', down: '#2b2933', east: '#292b33', harbor: '#272c30', neu: '#2b2d38', sued: '#2e2a2b' };
  const ci0 = Math.floor(x0 / CELL), ci1 = Math.ceil(x1 / CELL), cj0 = Math.floor(z0 / CELL), cj1 = Math.ceil(z1 / CELL), cnt = {};
  for (let i = ci0; i < ci1; i++) for (let j = cj0; j < cj1; j++) { const d = district(i, j); if (d === 'out') continue;
    g.fillStyle = COL[d] || COL.land; g.fillRect(i * CELL - 0.5, j * CELL - 0.5, CELL + 1, CELL + 1);
    if (d === 'land' && ((i * 7 + j * 3) % 5 < 2)) { g.fillStyle = (i + j) % 2 ? 'rgba(120,140,60,0.22)' : 'rgba(90,120,50,0.18)'; g.fillRect(i * CELL + 6, j * CELL + 6, CELL - 12, CELL - 12); } // Felder
    if (COL[d] && d !== 'land' && d !== 'water' && d !== 'sea' && d !== 'beach' && d !== 'ibeach') { const c = cnt[d] || (cnt[d] = [0, 0, 0]); c[0] += i; c[1] += j; c[2]++; } }
  const seaX = (I1 + BEACH) * CELL, coast = z => seaX + 22 * Math.sin(z * 0.011) + 11 * Math.sin(z * 0.029 + 1.3); // geschwungene Küste
  g.fillStyle = COL.sea; g.beginPath(); g.moveTo(seaX - 40, z0); for (let z = z0; z <= z1 + 12; z += 12) g.lineTo(coast(z) - 40, z); g.lineTo(x1, z1); g.lineTo(x1, z0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(180,220,255,0.18)'; g.lineWidth = 5; g.beginPath(); for (let z = z0; z <= z1 + 12; z += 12) g.lineTo(coast(z) - 40, z); g.stroke();
  g.fillStyle = '#12416a'; for (const q of waterQuads) { rrPath(g, q[0], q[1], q[2] - q[0], q[3] - q[1], 5); g.fill(); }
  g.fillStyle = COL.ibeach; rrPath(g, ISL.x0 + ROAD / 2 - 6, ISL.z0 + ROAD / 2 - 6, ISL.x1 - ISL.x0 - ROAD + 12, ISL.z1 - ISL.z0 - ROAD + 12, 90); g.fill(); // Insel über dem Meer (rund)
  g.fillStyle = COL.island; rrPath(g, (ISL.i0 + 1) * CELL, (ISL.j0 + 1) * CELL, (ISL.i1 - ISL.i0 - 1) * CELL, (ISL.j1 - ISL.j0 - 1) * CELL, 70); g.fill();
  g.fillStyle = '#2d5a2b'; for (const t of solids) if (t.kind === 'tree') { g.beginPath(); g.arc((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, 2.6, 0, 7); g.fill(); } // Bäume und Parks
  const road = (cond, width, col) => { g.lineWidth = width; g.strokeStyle = col; g.beginPath(); for (const r of roadSegs) if (cond(r)) { g.moveTo(r[0], r[1]); g.lineTo(r[2], r[3]); } g.stroke(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  road(r => r[5] !== 'hw', ROAD + 2.5, '#2a2a30'); road(r => r[5] === 'land', ROAD - 1, '#8f897c'); road(r => r[5] === 'city', ROAD - 1, '#a9a5b8'); // Straßen mit Rand
  road(r => r[5] === 'hw', ROAD + 6, '#3a2a10'); road(r => r[5] === 'hw', ROAD + 1, '#c99a3c'); // Autobahn
  g.lineCap = 'round'; g.lineJoin = 'round'; for (const [lw, col] of [[DECK_W + 5, '#3a2a10'], [DECK_W, '#e2a640']]) { g.lineWidth = lw; g.strokeStyle = col; for (const P of DECKS) { g.beginPath(); P.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); } }
  for (const [x, z, fx, fz, hh] of MAP_BLD) { const l = Math.min(1, hh / 70); // Dächer von oben, hohe Häuser heller mit längerem Schatten
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x - fx / 2 + 1.5 + l * 3, z - fz / 2 + 1.5 + l * 3, fx, fz);
    const v = 58 + l * 70 | 0; g.fillStyle = `rgb(${v},${v - 4},${v + 12})`; g.fillRect(x - fx / 2, z - fz / 2, fx, fz);
    g.fillStyle = `rgba(255,255,255,${0.06 + l * 0.1})`; g.fillRect(x - fx / 2 + fx * 0.2, z - fz / 2 + fz * 0.2, fx * 0.6, fz * 0.6); }
  return cnt;
}
function mapBase() {
  if (MAP_BASE) return MAP_BASE;
  const cv = document.createElement('canvas'), w = Math.ceil(MB.x1 - MB.x0), h = Math.ceil(MB.z1 - MB.z0); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.translate(-MB.x0, -MB.z0);
  g.fillStyle = '#1a2a1c'; g.fillRect(MB.x0, MB.z0, w, h);
  MB.labels = paintMap(g, MB.x0, MB.z0, MB.x1, MB.z1); MAP_BASE = cv; return cv;
}
// Satellitenansicht aus der eigenen Stadtkarte: Gelände mit Rauschen, dunkles Wasser, Wälder und Felder, Dächer von oben, Straßen als dünne gelbe Linien.
// Alles in Weltkoordinaten gezeichnet (g ist bereits verschoben und skaliert), sc = Pixel pro Einheit für gleich dünne Linien bei jedem Zoom.
const satHash = (a, b, c) => { let x = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c || 0) | 0, 2147483647); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const satNoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = satHash(xi, zi), b = satHash(xi + 1, zi), c = satHash(xi, zi + 1), d = satHash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const satFbm = (x, z) => satNoise(x / 90, z / 90) * 0.5 + satNoise(x / 30, z / 30) * 0.3 + satNoise(x / 11, z / 11) * 0.2;
const satMix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
const satCss = (c, k) => `rgb(${Math.max(0, Math.min(255, c[0] * (k || 1))) | 0},${Math.max(0, Math.min(255, c[1] * (k || 1))) | 0},${Math.max(0, Math.min(255, c[2] * (k || 1))) | 0})`;
let SAT_GRAIN = null;
function paintSat(g, x0, z0, x1, z1, sc) {
  const ST = 8, dc = new Map(), dist = (i, j) => { const k = i * 1000 + j; let d = dc.get(k); if (d === undefined) dc.set(k, d = district(i, j)); return d; };
  const C = { sea: [8, 24, 30], water: [14, 40, 48], beach: [176, 160, 120], ibeach: [176, 160, 120], island: [58, 74, 48], down: [62, 58, 54], east: [60, 58, 55], harbor: [82, 86, 88], neu: [58, 62, 52], sued: [64, 58, 50] };
  const FOREST = [24, 48, 28], MEADOW = [56, 84, 44], FIELD = [104, 104, 56], DRY = [118, 104, 70], ROCK = [112, 106, 98], SNOW = [214, 218, 222];
  const gx0 = Math.floor(x0 / ST) * ST, gz0 = Math.floor(z0 / ST) * ST;
  for (let x = gx0; x < x1; x += ST) for (let z = gz0; z < z1; z += ST) {
    const i = Math.floor((x + ST / 2) / CELL), j = Math.floor((z + ST / 2) / CELL), d = dist(i, j); if (d === 'out') { g.fillStyle = satCss(C.sea); g.fillRect(x, z, ST + 0.6, ST + 0.6); continue; }
    const n = satFbm(x, z), n2 = satNoise(x / 5, z / 5); let c;
    if (d === 'land') {
      const west = i <= -6, f = satNoise(x / 140 + 7, z / 140), fieldCell = !west && satHash(i, j, 3) < 0.28;
      if (west) { c = satMix(satMix(FOREST, MEADOW, n), satMix(ROCK, DRY, n2), Math.max(0, Math.min(1, (satNoise(x / 70, z / 70) - 0.42) * 3))); if (i <= -9 && n > 0.62) c = satMix(c, SNOW, Math.min(1, (n - 0.62) * 5)); }
      else if (fieldCell) { const strip = Math.floor((x + z * 0.3) / 14) % 2; c = satMix(strip ? FIELD : DRY, MEADOW, n * 0.7); }
      else c = satMix(FOREST, MEADOW, Math.min(1, n * 1.3 + f * 0.3 - 0.2));
      const k = 0.88 + n2 * 0.24; c = [c[0] * k, c[1] * k, c[2] * k];
    } else { c = C[d] || C.down; const k = 0.88 + n2 * 0.22 + (d === 'sea' || d === 'water' ? n * 0.25 : 0); c = [c[0] * k, c[1] * k, c[2] * k]; }
    g.fillStyle = satCss(c); g.fillRect(x, z, ST + 0.6, ST + 0.6); }
  g.fillStyle = satCss(C.water); for (const q of waterQuads) if (q[2] > x0 && q[0] < x1 && q[3] > z0 && q[1] < z1) g.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]);
  g.fillStyle = satCss(C.ibeach); g.fillRect(ISL.x0 + ROAD / 2 - 6, ISL.z0 + ROAD / 2 - 6, ISL.x1 - ISL.x0 - ROAD + 12, ISL.z1 - ISL.z0 - ROAD + 12);
  g.fillStyle = satCss(C.island); g.fillRect((ISL.i0 + 1) * CELL, (ISL.j0 + 1) * CELL, (ISL.i1 - ISL.i0 - 1) * CELL, (ISL.j1 - ISL.j0 - 1) * CELL);
  // Bäume: weiche dunkle Kronen mit hellem Punkt
  for (const t of solids) if (t.kind === 'tree') { const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2; if (x < x0 || x > x1 || z < z0 || z > z1) continue; const r = 2.4 + satHash(x, z, 5) * 1.6;
    g.fillStyle = 'rgba(8,24,12,0.55)'; g.beginPath(); g.arc(x + 0.8, z + 0.9, r, 0, 7); g.fill(); g.fillStyle = satCss([34 + satHash(x, z, 6) * 26, 76 + satHash(x, z, 7) * 30, 38]); g.beginPath(); g.arc(x, z, r * 0.86, 0, 7); g.fill(); }
  // Asphaltbänder unter den Straßen, damit die Häuserblöcke an Straßen ausgerichtet wirken
  g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(30,29,31,0.82)'; g.lineWidth = ROAD * 0.82; g.beginPath(); let any = false;
  for (const r of roadSegs) if (r[5] !== 'hw' && Math.max(r[0], r[2]) > x0 - 20 && Math.min(r[0], r[2]) < x1 + 20 && Math.max(r[1], r[3]) > z0 - 20 && Math.min(r[1], r[3]) < z1 + 20) { g.moveTo(r[0], r[1]); g.lineTo(r[2], r[3]); any = true; } if (any) g.stroke();
  // Dächer von oben: Farbvarianten, weicher Schatten
  const ROOFS = [[138, 133, 128], [111, 106, 102], [163, 154, 140], [123, 127, 133], [140, 111, 90], [176, 167, 154], [95, 99, 104], [150, 120, 100]];
  for (const [x, z, fx, fz, hh] of MAP_BLD) { if (x < x0 - 30 || x > x1 + 30 || z < z0 - 30 || z > z1 + 30) continue; const l = Math.min(1, hh / 70), rc = ROOFS[(satHash(x, z, 9) * ROOFS.length) | 0], k = 0.72 + l * 0.5;
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(x - fx / 2 + 2 + l * 4, z - fz / 2 + 2 + l * 4, fx, fz);
    g.fillStyle = satCss(rc, k); g.fillRect(x - fx / 2, z - fz / 2, fx, fz);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x - fx / 2, z - fz / 2, fx, Math.min(1.2, fz)); g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x - fx / 2 + fx * 0.25, z - fz / 2 + fz * 0.25, fx * 0.5, fz * 0.5); }
  // Straßen: dünne, leuchtend gelbe Linien (Autobahnen und Brücken etwas kräftiger)
  const yel = (w, col, blur, cond) => { g.lineWidth = w / sc; g.strokeStyle = col; g.shadowColor = 'rgba(255,200,40,0.9)'; g.shadowBlur = blur; g.beginPath();
    for (const r of roadSegs) if (cond(r) && Math.max(r[0], r[2]) > x0 - 20 && Math.min(r[0], r[2]) < x1 + 20 && Math.max(r[1], r[3]) > z0 - 20 && Math.min(r[1], r[3]) < z1 + 20) { g.moveTo(r[0], r[1]); g.lineTo(r[2], r[3]); } g.stroke(); g.shadowBlur = 0; };
  g.lineCap = 'round'; yel(2.4, '#ffd34a', 6, r => r[5] !== 'hw'); yel(3.6, '#ffc21a', 8, r => r[5] === 'hw');
  g.lineWidth = 3.6 / sc; g.strokeStyle = '#ffc21a'; for (const P of DECKS) { g.beginPath(); P.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); }
  // feines Korn über alles (Luftbild-Rauschen)
  if (!SAT_GRAIN) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cg = cv.getContext('2d'), im = cg.createImageData(128, 128);
    for (let k = 0; k < im.data.length; k += 4) { const v = Math.random() < 0.5 ? 0 : 255; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 22; } cg.putImageData(im, 0, 0); SAT_GRAIN = cv; }
  try { const pat = g.createPattern(SAT_GRAIN, 'repeat'); pat.setTransform(new DOMMatrix().scale(1 / sc)); g.fillStyle = pat; g.fillRect(x0, z0, x1 - x0, z1 - z0); } catch (e) {}
}
// Karte im Rennmenü: mit Strecke auf die Strecke gezoomt (scharf gezeichnet), Start/Ziel und Fahrtrichtung markiert; ohne Strecke die ganze Karte
let FULL_SAT = null;
function drawEvMap(r) {
  const cv = $('evMap'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const NAMES = { down: 'Innenstadt', east: 'Ostviertel', harbor: 'Hafen', neu: 'Neustadt', sued: 'Südstadt', island: 'Insel' };
  const label = (t, x, z, px, col) => { g.font = `800 ${px}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.16; g.strokeStyle = 'rgba(8,4,20,0.92)'; g.strokeText(t, x, z); g.fillStyle = col || '#e8f6ff'; g.fillText(t, x, z); };
  if (!r) { // ganze Karte (einmal als Bild gezeichnet und zwischengespeichert)
    const EW = ISL.x1 + 60 - WX0, EH = WZ1 - WZ0, sc = Math.min(W / EW, H / EH) * 0.95, tx = (W - EW * sc) / 2 - WX0 * sc, tz = (H - EH * sc) / 2 - WZ0 * sc;
    if (!FULL_SAT || FULL_SAT.k !== W + 'x' + H) { const o = document.createElement('canvas'); o.width = W; o.height = H; const og = o.getContext('2d'); og.fillStyle = '#08181d'; og.fillRect(0, 0, W, H); og.translate(tx, tz); og.scale(sc, sc);
      paintSat(og, -tx / sc, -tz / sc, (W - tx) / sc, (H - tz) / sc, sc); o.k = W + 'x' + H; FULL_SAT = o; }
    g.drawImage(FULL_SAT, 0, 0); g.save(); g.translate(tx, tz); g.scale(sc, sc); mapBase();
    for (const d in MB.labels) { const [a, b, n] = MB.labels[d]; label(trStr(NAMES[d]).toUpperCase(), (a / n + 0.5) * CELL, (b / n + 0.5) * CELL, 46); }
    g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(player.x, player.z, 16, 0, 7); g.fill(); g.restore(); return; }
  // Ausschnitt um die Strecke, mindestens 520 Einheiten, im Seitenverhältnis der Karte
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of r.nodes) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = 90, asp = W / H; let w = Math.max(520, x1 - x0 + pad * 2), h = Math.max(520, z1 - z0 + pad * 2); if (w / h < asp) w = h * asp; else h = w / asp;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sc = W / w, vx0 = cx - w / 2, vz0 = cz - h / 2, vx1 = cx + w / 2, vz1 = cz + h / 2;
  g.save(); g.translate(-vx0 * sc, -vz0 * sc); g.scale(sc, sc);
  g.fillStyle = '#08181d'; g.fillRect(vx0, vz0, w, h); paintSat(g, vx0, vz0, vx1, vz1, sc); const cnt = MB.labels || (mapBase(), MB.labels);
  g.fillStyle = 'rgba(4,2,12,0.18)'; g.fillRect(vx0, vz0, w, h); // leicht abdunkeln, damit die Strecke leuchtet
  g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => { g.beginPath(); r.nodes.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); };
  path(); g.strokeStyle = 'rgba(6,3,16,0.92)'; g.lineWidth = 15 / sc; g.stroke();
  path(); g.strokeStyle = '#3fe0ff'; g.lineWidth = 8 / sc; g.shadowColor = '#3fe0ff'; g.shadowBlur = 16; g.stroke(); g.shadowBlur = 0;
  path(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2.2 / sc; g.stroke();
  // Fahrtrichtung: kleine Pfeile alle ca. 85 Einheiten entlang der Strecke
  let acc = 40; for (let k = 1; k < r.nodes.length; k++) { const [ax, az] = r.nodes[k - 1], [bx, bz] = r.nodes[k], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
    for (; acc < L; acc += 85) { const px = ax + dx * acc, pz = az + dz * acc; g.save(); g.translate(px, pz); g.rotate(Math.atan2(dz, dx)); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath();
      g.fillStyle = '#fff'; g.strokeStyle = 'rgba(6,3,16,0.9)'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); } acc -= L; }
  // Viertelnamen nur, wenn sie im Ausschnitt liegen
  for (const d in cnt) { const [a, b, n] = cnt[d], x = (a / n + 0.5) * CELL, z = (b / n + 0.5) * CELL; if (NAMES[d] && Math.hypot(x - r.nodes[0][0], z - r.nodes[0][1]) > 110 && x > vx0 + 80 && x < vx1 - 80 && z > vz0 + 40 && z < vz1 - 40) label(trStr(NAMES[d]).toUpperCase(), x, z, 24 / sc, 'rgba(232,246,255,0.8)'); }
  // Start und Ziel
  const [sx, sz] = r.nodes[0], [ex, ez] = r.nodes[r.nodes.length - 1], marker = (x, z, col, t, dz2) => { g.fillStyle = 'rgba(6,3,16,0.9)'; g.beginPath(); g.arc(x, z, 20, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, z, 14, 0, 7); g.fill(); label(t, x, z + dz2, 27 / sc, col); };
  if (r.loop) marker(sx, sz, '#7dffa8', trStr('START / ZIEL'), -38);
  else { marker(sx, sz, '#7dffa8', trStr('START'), -38); g.fillStyle = 'rgba(6,3,16,0.9)'; g.beginPath(); g.arc(ex, ez, 20, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ez, 14, 0, 7); g.fill(); g.fillStyle = '#111';
    for (let a = 0; a < 4; a++) { g.beginPath(); g.arc(ex, ez, 14, a * 1.5708, a * 1.5708 + 0.7854); g.lineTo(ex, ez); g.fill(); } label(trStr('ZIEL'), ex, ez - 38, 27 / sc, '#fff'); }
  if (player.x > vx0 && player.x < vx1 && player.z > vz0 && player.z < vz1 && Math.hypot(player.x - sx, player.z - sz) > 45) { g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(player.x, player.z, 11, 0, 7); g.fill(); }
  g.restore();
}
function evStep(d) { const n = eventList().length; EV_SEL = (EV_SEL + d + n) % n; renderStreet(); }
function evPage(d) { const n = eventList().length, pages = Math.ceil(n / 8); EV_SEL = Math.min(n - 1, ((EV_PAGE + d + pages) % pages) * 8); renderStreet(); }
// Zwischenszenen: Sprecher, Text, Weiter
const STORY = {
  intro: [['', 'Fünf Jahre. Heute geht das Tor der Haftanstalt auf. Draußen regnet es, und genau eine Person wartet.'],
    ['Rosa', 'Da bist du ja. Die Stadt hat sich verändert, die Heatlist nicht. Der Graf steht immer noch ganz oben.'],
    ['Du', 'Der Graf hat mich damals stehen lassen, als die Polizei kam. Er ist abgehauen, ich hab gesessen. Ich hol mir zurück, was mir gehört.'],
    ['Rosa', 'Mit leeren Taschen? Ich hab dir was besorgt. Die Kröte. Rostig, laut, aber sie fährt.'],
    ['Rosa', 'Hör zu, so läuft das. Du fährst Straßenrennen für Geld. Im Menü unter Rennen, oder du lässt dich mit dem Navi zu den Leuchtsäulen in der Stadt führen.'],
    ['Rosa', 'Mit dem Geld kommst du in meine Werkstatt. Motor, Turbo, Nitro. Ohne Tuning hast du gegen die Heatlist keine Chance.'],
    ['Rosa', 'Und lass dich nicht von der Polizei erwischen. Jede Festnahme kostet dich dreihundert Dollar.'],
    ['Rosa', 'Wenn du dich qualifiziert hast und die Kröte schnell genug ist, forderst du Tarik heraus. Nummer 15. Dann arbeitest du dich nach oben.']],
  firstWin: [['Rosa', 'Nicht schlecht für eine Rostlaube. Steck das Geld in Motor und Turbo, sonst lacht dich Tarik aus.']],
  slow: [['Rosa', 'Die Quali hast du. Aber mit dieser Kiste hängen sie dich auf der Geraden ab. Rüste in der Garage auf, dann darfst du ran.']],
  ready8: [['Tarik', 'Du bist der Typ aus dem Knast? In der grünen Rostbüchse? Ich hab in der Zeit, in der du gesessen hast, jede Kurve dieser Stadt gelernt.'], ['Tarik', 'Komm schon. Das wird kurz und peinlich. Für dich.']],
  near8: [['Tarik', 'Ein Sieg noch, und du darfst gegen mich ran? Ich zitter schon. Nicht.']],
  beat8: [['Tarik', 'Okay … okay. Nimm den Funke R. Aber Kobalt wird dich nicht so nett behandeln.'], ['Rosa', 'Einer weg, vierzehn noch. Für jeden nächsten Gegner brauchst du wieder zwei Siege in Straßenrennen.']],
  ready7: [['Lea', 'Ich hab gehört, du fährst wieder. Hoffentlich hast du im Knast nicht verlernt, wie man bremst.'], ['Lea', 'Ich bremse nämlich nie. Ich warte nur, bis du es tust.']],
  near7: [['Lea', 'Du kommst näher. Ich hab deine letzten Rennen gesehen. Du lenkst zu spät ein.']],
  beat7: [['Lea', 'Respekt. Okan und Jonas werden nicht so leicht. Der fährt nur geradeaus, aber das richtig schnell.']],
  ready6: [['Jonas', 'Acht Zylinder gegen deinen Schrott. Ich hab Autos verschrottet, die mehr wert waren als deins.'], ['Jonas', 'Wenn du neben mir auftauchst, drück ich dich in die Leitplanke. Nichts Persönliches.']],
  near6: [['Jonas', 'Die Leute sagen, du willst zu mir. Ich hoffe, du hast eine gute Versicherung.']],
  beat6: [['Rosa', 'Die Leute reden über dich. Der Graf hat deinen Namen schon gehört, glaub mir.']],
  ready5: [['Mira', 'Du bist jetzt also das Gesprächsthema der Stadt. Wie süß.'], ['Mira', 'Heute Nacht reden sie über was anderes. Darüber, wie ich dich vorgeführt habe.']],
  near5: [['Mira', 'Ein Sieg fehlt dir noch. Genieß ihn. Es wird dein letzter für eine Weile.']],
  beat5: [['Mira', 'Gut gefahren. Pass auf Emre auf, der fährt dir ins Heck, wenn du ihn lässt.']],
  ready4: [['Emre', 'Die halbe Heatlist geschafft und schon so wichtig? Ich hol dich zurück auf den Boden.'], ['Emre', 'Ich fahr dir ins Heck, bis dein Kofferraum auf dem Rücksitz liegt.']],
  near4: [['Emre', 'Ich hab deinen Namen auf meine Motorhaube geschrieben. Damit ich weiß, wen ich gleich überhole.']],
  beat4: [['Rosa', 'Noch sechs. Selin, Kaja, Malik, Viktor, Hanna und dann er. Bleib ruhig.']],
  ready3: [['Kaja', 'Kalt bleiben gewinnt Rennen. Ich hab noch nie geschwitzt. Nicht ein einziges Mal.'], ['Kaja', 'Deine Hände zittern schon. Ich seh das von hier.']],
  near3: [['Kaja', 'Du bist fast da. Ich hoffe, du hast warme Sachen dabei. Bei mir wird es kalt.']],
  beat3: [['Kaja', 'Viktor hat damals mit dem Grafen gefahren. Frag ihn mal, wer die Polizei gerufen hat.']],
  ready2: [['Viktor', 'Du willst die alte Geschichte wissen? Ich kenne sie. Jedes Detail.'], ['Viktor', 'Schlag mich, dann erzähl ich sie dir. Aber du schlägst mich nicht.']],
  near2: [['Viktor', 'Du willst die Wahrheit? Komm her und hol sie dir. Wenn du dich traust.']],
  beat2: [['Viktor', 'Der Graf hat die Polizei selbst gerufen. Du warst ihm zu schnell geworden. So einfach war das.'], ['Du', 'Dann wird es Zeit, dass er mich wieder sieht.']],
  readyn14: [['Bea', 'Bordstein nennen sie mich, weil ich keinen auslasse. Weder Kanten noch Gegner.'], ['Bea', 'Deine Felgen tun mir jetzt schon leid. Du dir hoffentlich auch.']],
  nearn14: [['Bea', 'Ich hab gehört, du willst zu mir. Ich hab schon einen Platz an der Bordsteinkante für dich reserviert.']],
  beatn14: [['Bea', 'Na gut, fahren kannst du. Lea wartet schon auf dich.']],
  readyn12: [['Okan', 'Hörst du das Pfeifen? Das ist mein Turbo. Das letzte, was du von mir hörst, bevor ich weg bin.'], ['Okan', 'Mach dir keine Sorgen, ich warte im Ziel auf dich. Mit Tee.']],
  nearn12: [['Okan', 'Noch ein Rennen, dann bist du dran. Ich hab meinen Lader extra für dich hochgedreht.']],
  beatn12: [['Okan', 'Der Lader hat versagt, nicht ich. Merk dir das.']],
  readyn10: [['Fenja', 'Ich hab Funken unterm Auto und keine Angst vor Kurven. Und du?'], ['Fenja', 'Ich seh es in deinen Augen. Du hast Angst. Gut so.']],
  nearn10: [['Fenja', 'Fast qualifiziert? Schön. Ich mag es, wenn sie sich Hoffnung machen.']],
  beatn10: [['Fenja', 'Saubere Linie. Mira wird dich trotzdem auseinandernehmen.']],
  readyn8: [['Bruno', 'Mein Wagen wiegt zwei Tonnen. Deiner wiegt nach dem Rennen gar nichts mehr.'], ['Bruno', 'Geh mir aus dem Weg. Oder ich gehe durch dich durch.']],
  nearn8: [['Bruno', 'Du kommst? Gut. Ich hab lange nichts mehr plattgefahren.']],
  beatn8: [['Bruno', 'Auf der Geraden hätte ich dich gehabt. Nächstes Mal.']],
  readyn6: [['Selin', 'Seitenwind kommt immer dann, wenn du nicht damit rechnest.'], ['Selin', 'Du wirst mich nicht kommen sehen. Nur gehen.']],
  nearn6: [['Selin', 'Du fährst wie jemand, der was beweisen muss. Solche Fahrer machen Fehler.']],
  beatn6: [['Selin', 'Kaja ist kälter als ich. Viel Glück.']],
  readyn4: [['Malik', 'Ich zieh die Gegner an wie ein Magnet. Und dann lass ich sie hängen.'], ['Malik', 'Nimm es nicht persönlich. Du bist nur der nächste auf einer langen Liste.']],
  nearn4: [['Malik', 'Ich beobachte dich schon eine Weile. Du hast eine Schwäche. Ich weiß jetzt welche.']],
  beatn4: [['Malik', 'Viktor weiß mehr über damals, als er zugibt. Frag ihn.']],
  readyn2: [['Hanna', 'Ich bin die Letzte vor dem Grafen. Und ich bin der Grund, warum keiner bis zu ihm kommt.'], ['Hanna', 'Dreh um, solange du noch fahren kannst.']],
  nearn2: [['Hanna', 'Der Graf hat mir gesagt, ich soll dich aufhalten. Ich mache immer, was er sagt.']],
  beatn2: [['Hanna', 'Geh. Er wartet schon auf dich.'], ['Rosa', 'Nur noch einer. Der Graf.']],
  ready1: [['Der Graf', 'Fünf Jahre. Und du kommst zurück, als wäre nichts gewesen. Bewundernswert. Und dumm.'], ['Der Graf', 'Ein letztes Rennen. Dann verschwindest du wieder. Diesmal für immer.']],
  near1: [['Der Graf', 'Ich hab dich damals schon einmal verschwinden lassen. Glaubst du wirklich, ich kann das nicht noch mal?']],
  beat1: [['Der Graf', '…'], ['Rosa', 'Das war’s. Du bist die Nummer 1. Die ganze Stadt hat es gesehen.'], ['Du', 'Fünf Jahre gegen ein Rennen. Jetzt sind wir quitt.'],
    ['', 'Ende der Geschichte. Du kannst weiter frei fahren, Rennen gewinnen und deine Autos tunen.']],
};
let storyQ = null, storyWasRunning = false, storyKey = '', storyLine = 0;
// Zwischensequenzen: großes Porträt mit Kamerafahrt, Untertitel zum Mitlesen, Stimme per Sprachausgabe.
// Liegt für eine Zeile ein Videoclip vor (CLIPS['ready8_1'] = 'clips/ready8_1.mp4'), wird stattdessen der Clip abgespielt.
// Clips (englisch gesprochen, 480 px) für Intro und alle Heatlist-Gegner #15 bis #1; Zeilen ohne Clip (z. B. Sieg-Szenen) nutzen Foto, Untertitel und Computerstimme.
const CLIPS = {intro_2: 'clips/intro_2.mp4', intro_3: 'clips/intro_3.mp4', intro_4: 'clips/intro_4.mp4', intro_5: 'clips/intro_5.mp4', intro_6: 'clips/intro_6.mp4', intro_7: 'clips/intro_7.mp4', intro_8: 'clips/intro_8.mp4', near8_1: 'clips/near8_1.mp4', ready8_1: 'clips/ready8_1.mp4', ready8_2: 'clips/ready8_2.mp4', nearn14_1: 'clips/nearn14_1.mp4', readyn14_1: 'clips/readyn14_1.mp4', readyn14_2: 'clips/readyn14_2.mp4', near7_1: 'clips/near7_1.mp4', ready7_1: 'clips/ready7_1.mp4', ready7_2: 'clips/ready7_2.mp4', nearn12_1: 'clips/nearn12_1.mp4', readyn12_1: 'clips/readyn12_1.mp4', readyn12_2: 'clips/readyn12_2.mp4', near6_1: 'clips/near6_1.mp4', ready6_1: 'clips/ready6_1.mp4', ready6_2: 'clips/ready6_2.mp4', nearn10_1: 'clips/nearn10_1.mp4', readyn10_1: 'clips/readyn10_1.mp4', readyn10_2: 'clips/readyn10_2.mp4', near5_1: 'clips/near5_1.mp4', ready5_1: 'clips/ready5_1.mp4', ready5_2: 'clips/ready5_2.mp4', nearn8_1: 'clips/nearn8_1.mp4', readyn8_1: 'clips/readyn8_1.mp4', readyn8_2: 'clips/readyn8_2.mp4', near4_1: 'clips/near4_1.mp4', ready4_1: 'clips/ready4_1.mp4', ready4_2: 'clips/ready4_2.mp4', nearn6_1: 'clips/nearn6_1.mp4', readyn6_1: 'clips/readyn6_1.mp4', readyn6_2: 'clips/readyn6_2.mp4', near3_1: 'clips/near3_1.mp4', ready3_1: 'clips/ready3_1.mp4', ready3_2: 'clips/ready3_2.mp4', nearn4_1: 'clips/nearn4_1.mp4', readyn4_1: 'clips/readyn4_1.mp4', readyn4_2: 'clips/readyn4_2.mp4', near2_1: 'clips/near2_1.mp4', ready2_1: 'clips/ready2_1.mp4', ready2_2: 'clips/ready2_2.mp4', nearn2_1: 'clips/nearn2_1.mp4', readyn2_1: 'clips/readyn2_1.mp4', readyn2_2: 'clips/readyn2_2.mp4', near1_1: 'clips/near1_1.mp4', ready1_1: 'clips/ready1_1.mp4', ready1_2: 'clips/ready1_2.mp4'};
const VOICE = { Rosa: [1.1, 1], Du: [0.75, 0.95], Tarik: [1.15, 1.12], Bea: [1.25, 1.1], Lea: [1.15, 1.02], Okan: [0.9, 1.05], Jonas: [0.65, 0.92], Fenja: [1.3, 1.08],
  Mira: [1.1, 0.98], Bruno: [0.55, 0.88], Emre: [0.85, 1.05], Selin: [1.05, 1], Kaja: [1.0, 0.9], Malik: [0.8, 0.95], Viktor: [0.7, 0.88], Hanna: [0.95, 1], 'Der Graf': [0.6, 0.85] };
const FEM = new Set(['Rosa', 'Bea', 'Lea', 'Fenja', 'Mira', 'Selin', 'Kaja', 'Hanna']);
let deVoices = [];
function loadVoices() { try { deVoices = speechSynthesis.getVoices().filter(v => v.lang && v.lang.slice(0, 2).toLowerCase() === speechLang().slice(0, 2)); } catch (e) {} }
try { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
function voiceFor(who) { if (!deVoices.length) return null; const f = deVoices.filter(v => /anna|petra|helena|katja|marlene|vicki|female|frau|google deutsch|samantha|zira|susan|karen|moira|fiona|victoria|hazel|aria|jenny/i.test(v.name)), m = deVoices.filter(v => /markus|yannick|hans|stefan|conrad|male|mann|daniel|david|alex|mark|guy|james|george|ryan/i.test(v.name));
  return (FEM.has(who) ? f[0] : m[0]) || deVoices[0]; }
function sayLine(who, txt, done) {
  try { speechSynthesis.cancel(); } catch (e) {}
  if (SAVE.mute || !window.speechSynthesis || !who) { done && setTimeout(done, 300); return; }
  const u = new SpeechSynthesisUtterance(txt), [pi, ra] = VOICE[who] || [1, 1]; u.lang = speechLang(); u.pitch = pi; u.rate = ra; const v = voiceFor(who); if (v) u.voice = v;
  u.onstart = () => { $('stFace').classList.add('talk'); $('stWave').classList.add('on'); };
  u.onend = u.onerror = () => { $('stFace').classList.remove('talk'); $('stWave').classList.remove('on'); done && done(); };
  try { speechSynthesis.speak(u); } catch (e) { done && done(); }
}
function typeText(txt) { const el = $('stTxt'); clearInterval(typeText.t); let i = 0; el.textContent = ''; typeText.full = txt;
  typeText.t = setInterval(() => { i += 2; el.textContent = txt.slice(0, i); if (i >= txt.length) { clearInterval(typeText.t); typeText.t = 0; } }, 28); }
// Untertitel zu einem Clip: Der Ton der Clips ist Englisch. Standard ist die ganze Zeile in der gewählten Sprache (aus den Story-Texten).
// Liegt zusätzlich eine WebVTT-Datei <clip>.<sprache>.vtt neben dem Clip (z. B. clips/ready8_1.de.vtt), werden stattdessen deren Zeitmarken genutzt.
function clipSubs(v, src) {
  const tr = document.createElement('track'); tr.kind = 'subtitles'; tr.srclang = LANG; tr.src = src.replace(/\.mp4$/, '.' + LANG + '.vtt'); v.appendChild(tr); tr.track.mode = 'hidden';
  tr.addEventListener('load', () => { const cs = tr.track.cues; if (!cs || !cs.length) return; const el = $('stTxt'), full = el.textContent; el.textContent = '';
    tr.track.addEventListener('cuechange', () => { const a = tr.track.activeCues; el.textContent = a && a.length ? [...a].map(c => c.text).join('\n') : ''; }); });
}
function storyStop() { try { speechSynthesis.cancel(); } catch (e) {} clearInterval(typeText.t); const v = $('stFace').querySelector('video'); if (v) v.pause(); $('stFace').classList.remove('talk'); $('stWave').classList.remove('on'); }
function story(key, force) {
  if ((!SAVE.story && !force) || !STORY[key] || (SAVE.seen[key] && !force)) return false;
  SAVE.seen[key] = 1; save(); storyQ = STORY[key].slice(); storyKey = key; storyLine = 0; $('story').classList.toggle('cine', /^(intro|near|ready|beat)/.test(key)); $('stMute').textContent = SAVE.mute ? '🔇' : '🔊'; storyWasRunning = running && !R.active; running = false;
  $('story').style.display = 'grid'; document.body.classList.add('paused'); storyNext(); return true;
}
function storyNext() {
  storyStop();
  if (!storyQ || !storyQ.length) { $('story').style.display = 'none'; storyQ = null;
    if ($('menu').style.display !== 'grid') { document.body.classList.remove('paused'); running = true; last = performance.now(); }
    setTimeout(storyCheck, 300); return; }
  const [who, txt0] = storyQ.shift(), txt = storyText(storyKey, STORY[storyKey].length - storyQ.length, txt0); $('stWho').textContent = who; $('stWho').style.display = who ? '' : 'none'; const fk = who && (FACES[who] ? who : FACES[who.split(' ')[0]] ? who.split(' ')[0] : null); storyLine++; const clip = CLIPS[storyKey + '_' + storyLine];
  $('story').classList.toggle('clip', !!clip); $('stFace').innerHTML = clip ? `<video src="${clip}" playsinline autoplay></video>` : fk ? faceSvg(fk, 'st') : ''; $('stFace').style.display = clip || fk ? '' : 'none';
  if ($('story').classList.contains('cine')) { if (clip) { $('stTxt').textContent = txt; const v = $('stFace').querySelector('video'); v.muted = !!SAVE.mute; clipSubs(v, clip); v.play().catch(() => {}); } else { typeText(txt); sayLine(who === 'Du' ? 'Du' : fk, txt); } } else $('stTxt').textContent = txt;
  $('stTxt').classList.toggle('narr', !who);
}
// prüft nach Rennen, Tuning oder Kauf, ob ein Story-Ereignis fällig ist
function storyCheck() {
  if (!SAVE.story || storyQ || R.active || SAVE.beaten >= HL) return;
  const q = qualOf();
  if (q.wins >= 1 && story('firstWin')) return;
  if (q.wins >= QUAL_N && !q.fast && story('slow')) return;
  if (!q.ready && q.wins >= QUAL_N - 1 && story('near' + q.rv.id)) return;
  if (q.ready && story('ready' + q.rv.id)) { flash(q.rv.name + ' wartet: ☰ → Heatlist'); return; }
}
function newStory() {
  for (const k of Object.keys(SAVE)) delete SAVE[k];
  Object.assign(SAVE, { beaten: 0, owned: ['junk'], sel: 'junk', money: 0, cars: {}, story: true, seen: {}, sw: {} });
  G.money = 0; useCar('junk'); save();
}

// Menü (Pause), Heatlist und Garage
function openMenu() { if (!$('start').style.display || $('start').style.display !== 'none') return; running = false; $('menu').style.display = 'grid'; document.body.classList.add('paused'); $('mQuit').style.display = R.active ? '' : 'none'; showPanel('mMain');
  document.querySelectorAll('.md2').forEach(x => x.classList.toggle('sel', (x.dataset.m === 'day') === DAY));
  document.querySelectorAll('.q2').forEach(x => x.classList.toggle('sel', x.dataset.q === QUAL)); }
function closeMenus() { document.body.classList.remove('pzmode'); $('menu').style.display = 'none'; document.body.classList.remove('paused'); }
function resume() { closeMenus(); running = true; last = performance.now(); setTimeout(storyCheck, 600); }
function showPanel(id) { for (const p of ['mMain', 'mScenes', 'mNav', 'mHeat', 'mGar', 'mTune', 'mShop', 'mStreet', 'mOpt']) $(p).style.display = p === id ? 'block' : 'none';
  $('menu').classList.toggle('side', id === 'mTune' || id === 'mGar' || id === 'mShop'); $('menu').classList.toggle('wide', id === 'mStreet'); $('menu').classList.toggle('pzm', id === 'mMain'); document.body.classList.toggle('pzmode', id === 'mMain'); if (id === 'mMain') renderPause();
  if (id === 'mMain') $('goal').innerHTML = goalText(); if (id === 'mStreet') renderStreet(); if (id === 'mNav') renderNav(); if (id === 'mScenes') renderScenes(); if (id === 'mHeat') renderHeat(); if (id === 'mGar') renderGarage(); if (id === 'mTune') renderTune(); if (id === 'mShop') renderShop(); }
function renderHeat() {
  const L = $('hlList'); L.innerHTML = '';
  for (const rv of RIVALS) {
    const beaten = SAVE.beaten >= HL + 1 - rv.n, open = SAVE.beaten === HL - rv.n, q = open && qualOf(), ok = q && q.ready;
    const row = document.createElement('div'); row.className = 'hr' + (beaten ? ' won' : open ? ' open' : '');
    row.innerHTML = `<div class="fc">${faceSvg(rv.name, 'hl' + rv.n)}<b>#${rv.n}</b></div><span class="nm">${rv.name} „${rv.nick}“<small>${rv.car} (${CAR_KINDS[rv.kind].name}) · ${kmh(rv.max)} km/h · Preis ${rv.reward} $</small>` +
      (open && !ok ? `<small class="req">Quali-Siege ${q.wins}/${QUAL_N} ${q.wins >= QUAL_N ? '✓' : '(☰ → Rennen)'} · Dein Auto ${kmh(q.have)}/${kmh(q.need)} km/h ${q.fast ? '✓' : '(Garage → Tuning)'}</small>` : '') + `</span>`;
    const b = document.createElement('button'); b.className = 'mb sm';
    b.textContent = beaten ? 'Besiegt ✓' : ok ? 'Herausfordern' : open ? 'Nicht qualifiziert' : 'Gesperrt'; b.disabled = !ok;
    if (ok) b.addEventListener('click', () => startRace(rv));
    row.appendChild(b); L.appendChild(row);
  }
  $('hlInfo').textContent = SAVE.beaten >= HL ? 'Du bist die Nummer 1 der Heatlist!' : `Besiege die Fahrer von unten nach oben. Vor jeder Herausforderung: ${QUAL_N} Straßenrennen gewinnen und ein ausreichend schnelles Auto fahren. Jeder Sieg bringt Geld und das Auto des Rivalen.`;
}
function renderGarage() {
  const L = $('garList'); L.innerHTML = '';
  for (const id of SAVE.owned) { const e = entryFor(id); if (!e) continue; const st = statsOf(e);
    const row = document.createElement('div'); row.className = 'hr' + (SAVE.sel === id ? ' open' : '');
    row.innerHTML = `<i class="dot" style="background:#${e.look.paint.toString(16).padStart(6, '0')}"></i><span class="nm">${e.car}<small>${CAR_KINDS[e.kind].name} · ${kmh(st.max)} km/h · Beschl. ${Math.round(st.acc * 100)} %</small></span>`;
    const b = document.createElement('button'); b.className = 'mb sm'; b.textContent = SAVE.sel === id ? 'Gewählt' : 'Fahren'; b.disabled = SAVE.sel === id;
    b.addEventListener('click', () => { useCar(id); renderGarage(); });
    row.appendChild(b); L.appendChild(row); }
}
function renderShop() {
  const L = $('shopList'); L.innerHTML = ''; $('shopMoney').textContent = 'Kontostand: ' + G.money + ' $';
  for (const d of DEALER) { const own = SAVE.owned.includes(d.id);
    const row = document.createElement('div'); row.className = 'hr';
    row.innerHTML = `<i class="dot" style="background:#${d.color.toString(16).padStart(6, '0')}"></i><span class="nm">${d.car}<small>${CAR_KINDS[d.kind].name} · ${kmh(d.max)} km/h · Beschl. ${Math.round(d.acc * 100)} %</small></span>`;
    const b = document.createElement('button'); b.className = 'mb sm'; b.textContent = own ? 'Gekauft ✓' : d.price + ' $'; b.disabled = own || G.money < d.price;
    b.addEventListener('click', () => { G.money -= d.price; SAVE.owned.push(d.id); useCar(d.id); save(); flash(d.car + ' gekauft!'); renderShop(); });
    row.appendChild(b); L.appendChild(row); }
}
let TUNE_TAB = 'perf';
for (const b of document.querySelectorAll('#tuneTabs .chip')) b.addEventListener('click', () => { TUNE_TAB = b.dataset.t; renderTune(); $('tuneBody').scrollTop = 0; });
function renderTune() {
  const e = entryFor(SAVE.sel), st = statsOf(e), L = fillLook(e.look), T = GLB_TUN[e.kind] || {}, cfg = GLB_CARS[e.kind] || {}; $('tuneTitle').textContent = e.car;
  const bar = (n, v, t) => `<span>${n}</span><i><b style="width:${Math.max(4, Math.min(100, v))}%"></b></i><span>${t}</span>`;
  $('tuneStats').innerHTML = `Kontostand <b>${G.money} $</b><span class="bars">${bar('Spitze', (st.max - 40) / 0.4, kmh(st.max) + ' km/h')}${bar('Beschleunigung', (st.acc - 0.7) * 100, Math.round(st.acc * 100) + ' %')}${bar('Grip', (st.grip - 0.8) * 120, Math.round(st.grip * 100) + ' %')}${bar('Bremsen', (st.brk - 0.8) * 100, Math.round(st.brk * 100) + ' %')}</span>`;
  for (const b of document.querySelectorAll('#tuneTabs .chip')) b.classList.toggle('sel', b.dataset.t === TUNE_TAB);
  const B = $('tuneBody'); B.innerHTML = '';
  const head = t => { const h = document.createElement('h3'); h.textContent = t; B.appendChild(h); };
  const note = t => { const n = document.createElement('p'); n.className = 'optTxt'; n.textContent = t; B.appendChild(n); };
  const upd = () => { applyLook(player, e.look); save(); renderTune(); };
  // Auswahl-Zeile: Chips mit Text, Farbe (Zahl) oder Flagge
  const chips = (label, items, cur, set, kind) => { const row = document.createElement('div'); row.className = 'hr col'; row.innerHTML = `<span class="nm">${label}</span>`;
    const w = document.createElement('div'); w.className = 'chips';
    for (const [v, t] of items) { const c = document.createElement('button'); c.className = 'chip' + ((typeof cur === 'function' ? cur(v) : v === cur) ? ' sel' : '') + (kind === 'flag' && v ? ' flag' : '');
      if (kind === 'color' && t === undefined) { c.style.background = '#' + v.toString(16).padStart(6, '0'); c.setAttribute('aria-label', 'Farbe'); } else c.textContent = t;
      c.addEventListener('click', () => { set(v); upd(); }); w.appendChild(c); }
    row.appendChild(w); B.appendChild(row); return row; };
  const glb = !!GLB_CARS[e.kind];
  if (TUNE_TAB === 'perf') {
    for (const pt of PERF) { if (pt.g) head(pt.g); const lv = e.tune[pt.k] || 0, cost = lv < 3 ? partCost(pt, lv) : 0;
      const ef = []; if (pt.max) ef.push('+' + Math.max(1, Math.round(kmh(e.max) * pt.max)) + ' km/h'); if (pt.acc) ef.push('+' + Math.round(pt.acc * 1000) / 10 + ' % Beschl.');
      if (pt.pull) ef.push('zieht oben besser'); if (pt.launch) ef.push('+' + Math.round(pt.launch * 100) + ' % beim Anfahren'); if (pt.brk) ef.push('+' + Math.round(pt.brk * 100) + ' % Bremskraft');
      if (pt.nk) ef.push('Nitro +' + Math.round(pt.nk * 100) + ' %'); if (pt.k === 'nos') ef.push('Nitro +30 %'); if (pt.k === 'tires') ef.push('+7 % Grip'); if (pt.k === 'susp') ef.push('+4 % Grip, ruhiger');
      const row = document.createElement('div'); row.className = 'hr';
      row.innerHTML = `<span class="nm">${pt.name} <span class="lv">${'■'.repeat(lv)}${'□'.repeat(3 - lv)}</span><small>${pt.info}</small><span class="eff">pro Stufe: ${ef.join(', ')}</span></span>`;
      const b = document.createElement('button'); b.className = 'mb sm'; b.textContent = lv >= 3 ? 'Maximal' : 'Stufe ' + (lv + 1) + ' · ' + cost + ' $'; b.disabled = lv >= 3 || G.money < cost;
      b.addEventListener('click', () => { G.money -= cost; e.tune[pt.k] = lv + 1; Object.assign(player, statsOf(e)); save(); renderTune(); });
      row.appendChild(b); B.appendChild(row); }
    return;
  }
  if (TUNE_TAB === 'look') {
    if (!glb) { chips('Lackfarbe', PAINTS.map(c => [c]), L.paint, v => L.paint = v, 'color'); chips('Folierungsfarbe', PAINTS.map(c => [c]), L.accent, v => L.accent = v, 'color'); for (const o of LOOK_OPTS) chips(o.name, o.opts, L[o.k], v => L[o.k] = v); return; }
    head('Farbe');
    if (cfg.pl) {
      chips('Hauptfarbe', [[GLB_ORIG, 'Original']].concat(PAINTS.map(c => [c])), L.paint, v => L.paint = v, 'color');
      chips('Lackart', [[0, 'Standard'], [1, 'Metallic'], [2, 'Matt']], L.fin, v => L.fin = v);
      chips('Zweitfarbe', [[0, 'Keine'], [1, 'Dach'], [2, 'Rennstreifen'], [3, 'Seitenstreifen'], [4, 'Unten']], L.two, v => L.two = v);
      if (L.two) chips('Farbe der Zweitfarbe', PAINTS.map(c => [c]), L.accent, v => L.accent = v, 'color');
    } else note('Dieser Rennwagen hat eine feste Lackierung. Nummern, Flaggen, Felgen und Scheiben lassen sich trotzdem ändern.');
    chips('Scheiben', LOOK_OPTS.find(o => o.k === 'tint').opts, L.tint, v => L.tint = v);
    chips('Gelbgrüne Flecken unten', [[1, 'Entfernen'], [0, 'Original']], L.clean, v => L.clean = v);
    head('Nummern & Flaggen');
    const row = document.createElement('div'); row.className = 'hr col'; row.innerHTML = '<span class="nm">Startnummer</span>';
    const nb = document.createElement('div'); nb.className = 'chips numBox';
    const mk = (t, f) => { const c = document.createElement('button'); c.className = 'chip'; c.textContent = t; c.addEventListener('click', () => { f(); upd(); }); nb.appendChild(c); return c; };
    mk('Keine', () => L.num = 0).classList.toggle('sel', !L.num); mk('−10', () => L.num = Math.max(1, (L.num || 1) - 10)); mk('−', () => L.num = Math.max(1, (L.num || 2) - 1));
    const v = document.createElement('b'); v.textContent = L.num || '–'; nb.appendChild(v); mk('+', () => L.num = Math.min(99, (L.num || 0) + 1)); mk('+10', () => L.num = Math.min(99, (L.num || 0) + 10));
    row.appendChild(nb); B.appendChild(row);
    if (L.num) chips('Nummer auch auf der Haube', [[0, 'Nein'], [1, 'Ja']], L.numP, v => L.numP = v);
    chips('Flagge (an den Türen)', [['', 'Keine']].concat(Object.entries(FLAGS).map(([k, f]) => [k, f[0]])), L.flag, v => L.flag = v, 'flag');
    return;
  }
  if (!glb) { note('Für dieses Auto gibt es keine Anbauteile.'); return; }
  head('Karosserie');
  if (T.kit) {
    const K = L.kit, kits = { 0: [0, 0, 0, 0], 1: [1, 1, 0, 0], 2: [1, 1, 1, 1] }, cur = [K.fs, K.sk, K.df, K.hs].join();
    chips('Karosserie-Kit', [[0, 'Serie'], [1, 'Street'], [2, 'Race']], v => kits[v].join() === cur, v => { [K.fs, K.sk, K.df, K.hs] = kits[v]; });
    chips('Einzelteile', [['fs', 'Frontsplitter'], ['sk', 'Seitenschweller'], ['df', 'Heckdiffusor'], ['hs', 'Lufthutze']], v => !!K[v], v => K[v] = K[v] ? 0 : 1);
  } else note(T.race ? 'Rennwagen: Die Karosserie bleibt ab Werk, sie ist schon voll auf Abtrieb gebaut.' : 'Für dieses Modell gibt es keinen Karosserie-Kit.');
  if (T.spo === 'roof') chips('Spoiler', [[0, 'Ohne'], [1, 'Dachspoiler'], [2, 'Großer Dachflügel']], L.spo, v => L.spo = v);
  else if (T.spo === 'deck') chips('Spoiler', [[0, 'Ohne'], [1, 'Abrisskante'], [2, 'GT-Flügel'], [3, 'Großer Flügel']], L.spo, v => L.spo = v);
  else note(T.wing || T.race ? 'Spoiler: Dieses Auto hat ab Werk einen Heckflügel.' : 'Spoiler: passt bei diesem Modell nicht.');
  if ((T.kit || T.spo) && cfg.pl) chips('Farbe der Anbauteile', [[0, 'Carbon'], [1, 'Wagenfarbe']], L.kitM, v => L.kitM = v);
  head('Räder & Bremsen');
  chips('Felgen', [[0, 'Original'], [1, '5 Speichen'], [2, 'Vielspeiche'], [3, 'Kreuzspeiche'], [4, 'Turbine'], [5, 'Y-Speiche']], L.rimS, v => { L.rimS = v; if (v && L.rimC === 'orig') L.rimC = 'silber'; });
  const RN = { silber: 'Silber', schwarz: 'Schwarz', gunmetal: 'Anthrazit', gold: 'Gold', bronze: 'Bronze', weiss: 'Weiß', rot: 'Rot', blau: 'Blau', neon: 'Neongrün' };
  chips('Felgenfarbe', (L.rimS ? [] : [['orig', 'Original']]).concat(Object.keys(RIM_COLS).map(k => [k, RN[k]])), L.rimC, v => L.rimC = v);
  const CN = { rot: 'Rot', gelb: 'Gelb', orange: 'Orange', blau: 'Blau', gruen: 'Grün', silber: 'Silber', schwarz: 'Schwarz' };
  chips('Bremssättel', [['orig', 'Original']].concat(Object.keys(CAL_COLS).map(k => [k, CN[k]])), L.cal, v => L.cal = v);
  note('Stärkere Bremsklötze gibt es unter Leistung → Bremsen.');
  head('Fahrwerk');
  chips('Fahrwerkshöhe', LOOK_OPTS.find(o => o.k === 'height').opts, L.height, v => L.height = v);
}

