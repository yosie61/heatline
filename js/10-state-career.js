// ---------------------------------------------------------------- Spielzustand
const player = makeCar(0xff5a0a, false);
const police = [];
const G = { money: 0, heat: 0, prog: 0, bounty: 0, cool: 0, bust: 0, driftS: 0, spawnT: 0, shake: 0, t: 0 };
const escapeTime = () => 6 + G.heat * 1.5;
const copSpeed = () => 44 + G.heat * 2.8;
function resetPlayer() { [player.x, player.z] = inter(6, 6); player.x += 0.01; player.h = 0; player.speed = player.lx = player.lz = 0; player.nitro = 1; }
function spawnCop(chase) {
  const c = makeCar(0xeef0f6, true); if (typeof shadowCar === 'function') c.g.traverse(o => { if (o.isMesh && !o.userData.noMirror) o.castShadow = true; }); [c.x, c.z] = spawnAway(player.x, player.z, 60, 120);
  c.h = Math.atan2(-(player.x - c.x), -(player.z - c.z)); c.max = copSpeed(); setState(c, chase ? 'chase' : 'patrol'); police.push(c);
}
function setState(c, s) { c.state = s; c.rep = 0; if (s === 'patrol') [c.tx, c.tz] = nearestInter(c.x, c.z); }
function removeCop(c) { scene.remove(c.g); police.splice(police.indexOf(c), 1); }
function flash(t) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; clearTimeout(flash.t); flash.t = setTimeout(() => m.style.opacity = 0, 2200); }
function startPursuit() { G.heat = 1; G.prog = 0; G.cool = 0; flash('VERFOLGUNG!'); applyHeat(); }
function applyHeat() { for (const c of police) { c.max = copSpeed(); if (Math.hypot(c.x - player.x, c.z - player.z) < 160) setState(c, 'chase'); } }
function endPursuit() {
  G.heat = G.prog = G.bounty = G.cool = G.bust = 0;
  for (const c of police) { c.max = copSpeed(); setState(c, 'patrol'); }
  police.sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));
  while (police.length > 3) removeCop(police[0]);
}
function onCrash(other, impact) {
  G.shake = Math.min(0.4, Math.max(0.05, impact * 0.03)); sfx.thud(impact); if (impact > 4) sparks(player.x + fwd(player)[0] * 2, player.z + fwd(player)[1] * 2, Math.min(24, impact * 2 | 0));
  if (other && other.police && impact > 3) { if (!G.heat) startPursuit(); else { G.prog += 0.15; G.bounty += 50; } }
}

function step(dt) {
  G.t += dt; updateParkedCars(dt);
  player.thr = (keys.gas ? 1 : 0) - (keys.brake ? 1 : 0); player.steer = Math.max(-1, Math.min(1, (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + keys.analog + keys.tilt));
  player.nos = keys.nitro; player.hb = keys.drift;
  drive(player, dt);
  for (const c of police) { aiControl(c, dt); drive(c, dt); }
  if (R.active && R.rival) { if (R.count <= 0) aiControl(R.rival, dt); drive(R.rival, dt); }
  carPairs();
  if (R.active) { raceStep(dt); return; }

  if (!G.heat) {
    for (const c of police) if (Math.hypot(c.x - player.x, c.z - player.z) < 45 && Math.abs(player.speed) > 25 && los(c.x, c.z, player.x, player.z)) { startPursuit(); break; }
  } else {
    G.bounty += dt * 12 * G.heat;
    if (G.heat < 5 && (G.prog += dt / 25) >= 1) { G.prog = 0; G.heat++; applyHeat(); flash('Fahndungsstufe ' + G.heat + '!'); }
    let seen = false, close = false;
    for (const c of police) { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < 75 && los(c.x, c.z, player.x, player.z)) seen = true; if (d < 8) close = true; }
    G.cool = seen ? 0 : G.cool + dt;
    if (G.cool >= escapeTime()) { const r = Math.floor(G.bounty) + 250 * G.heat; G.money += r; flash('Entkommen! +' + r + ' $'); endPursuit(); }
    else if (close && Math.abs(player.speed) < 3) { if ((G.bust += dt) >= 2.5) busted(); }
    else G.bust = Math.max(0, G.bust - dt * 2);
  }
  if (player.drift) G.driftS += dt * Math.abs(player.speed) * 2;
  else if (G.driftS > 0) { const g = Math.floor(G.driftS); if (g >= 20) { G.money += g; flash('Drift +' + g + ' $'); } G.driftS = 0; }
  const want = G.heat ? Math.min(2 + G.heat, 7) : R.active ? (G.raceRisk || 0) * 2 : 3;
  if ((G.spawnT -= dt) <= 0 && police.length < want) { G.spawnT = 2; spawnCop(G.heat > 0); }
}
function busted() {
  if (R.active) endRace(false);
  const f = Math.min(G.money, 300); G.money -= f; flash('GESCHNAPPT! Geldstrafe -' + f + ' $'); endPursuit(); resetPlayer();
  for (const c of police) { [c.x, c.z] = spawnAway(player.x, player.z, 80, 200); c.speed = 0; setState(c, 'patrol'); }
}
// ---------------------------------------------------------------- Karriere: Heatlist (eigene Rivalen, Rennen, Autos gewinnen)
const RIVALS = [
  { n: 15, id: 8, name: 'Tarik', nick: 'Zündfunke', kind: 'hatch', color: 0x2bd46a, accent: 0x111114, livery: 2, wing: 1, max: 51, acc: 0.98, reward: 1500, car: 'Funke R' },
  { n: 14, id: 'n14', name: 'Bea', nick: 'Bordstein', kind: 'hatch', color: 0xff7a1a, accent: 0x111114, livery: 1, wing: 2, max: 52.5, acc: 1.0, reward: 2000, car: 'Bordstein T' },
  { n: 13, id: 7, name: 'Lea', nick: 'Kobalt', kind: 'coupe', color: 0x1f6bff, accent: 0xf0f0f0, livery: 1, wing: 2, max: 54, acc: 1.02, reward: 2500, car: 'Kobalt S' },
  { n: 12, id: 'n12', name: 'Okan', nick: 'Turbolader', kind: 'sedan', color: 0x6a2bd4, accent: 0xf0f0f0, livery: 2, wing: 1, max: 55, acc: 1.035, reward: 3000, car: 'Lader 2.0' },
  { n: 11, id: 6, name: 'Jonas', nick: 'Bolzen', kind: 'muscle', color: 0xffc21a, accent: 0x111114, livery: 2, wing: 1, max: 56, acc: 1.05, reward: 3500, car: 'Bolzen GT' },
  { n: 10, id: 'n10', name: 'Fenja', nick: 'Funkenflug', kind: 'coupe', color: 0x18d8c0, accent: 0x18181c, livery: 1, wing: 2, max: 57, acc: 1.065, reward: 4200, car: 'Funkenflug C' },
  { n: 9, id: 5, name: 'Mira', nick: 'Neon', kind: 'sedan', color: 0xff2f8f, accent: 0x18181c, livery: 1, wing: 2, max: 58, acc: 1.08, reward: 5000, car: 'Neon RS' },
  { n: 8, id: 'n8', name: 'Bruno', nick: 'Brecher', kind: 'suv', color: 0x3a4a2a, accent: 0xffb02e, livery: 2, wing: 0, max: 59, acc: 1.095, reward: 6000, car: 'Brecher XL' },
  { n: 7, id: 4, name: 'Emre', nick: 'Sturmfront', kind: 'coupe', color: 0x8a909c, accent: 0xd0202a, livery: 1, wing: 2, max: 60, acc: 1.11, reward: 7000, car: 'Sturm GTR' },
  { n: 6, id: 'n6', name: 'Selin', nick: 'Seitenwind', kind: 'sedan', color: 0xb8e02a, accent: 0x111114, livery: 1, wing: 2, max: 61, acc: 1.125, reward: 8000, car: 'Seitenwind S' },
  { n: 5, id: 3, name: 'Kaja', nick: 'Frost', kind: 'muscle', color: 0xe6f2ff, accent: 0x1f6bff, livery: 2, wing: 1, max: 62, acc: 1.14, reward: 9000, car: 'Frost SR' },
  { n: 4, id: 'n4', name: 'Malik', nick: 'Magnet', kind: 'coupe', color: 0xc0c4cc, accent: 0x2b6bff, livery: 2, wing: 2, max: 63, acc: 1.155, reward: 10500, car: 'Magnet GT' },
  { n: 3, id: 2, name: 'Viktor', nick: 'Schatten', kind: 'super', color: 0x1a1b20, accent: 0xff5a0a, livery: 1, wing: 2, max: 64, acc: 1.17, reward: 12000, car: 'Schatten X' },
  { n: 2, id: 'n2', name: 'Hanna', nick: 'Hammerhai', kind: 'super', color: 0x2a6a9a, accent: 0xf0f0f0, livery: 2, wing: 2, max: 65.5, acc: 1.185, reward: 15000, car: 'Hammerhai R' },
  { n: 1, id: 1, name: 'Anton', nick: 'Der Graf', kind: 'super', color: 0x9a0f1a, accent: 0x111114, livery: 1, wing: 2, max: 67, acc: 1.2, reward: 20000, car: 'Graf Spezial' },
];
const HL = RIVALS.length;
const DEALER = [
  { id: 'd_hatch', kind: 'hatch', car: 'Pfeil 1.8T', color: 0xf2f2f2, price: 4000, max: 54, acc: 1.08 },
  { id: 'd_sedan', kind: 'sedan', car: 'Linie Q', color: 0x22262e, price: 6000, max: 56, acc: 1.05 },
  { id: 'd_suv', kind: 'suv', car: 'Gipfel X', color: 0x3d5a3a, price: 7000, max: 53, acc: 1.06 },
  { id: 'd_muscle', kind: 'muscle', car: 'Donner V8', color: 0xc81e1e, price: 9000, max: 59, acc: 1.12 },
  { id: 'd_super', kind: 'super', car: 'Komet SF', color: 0xffc21a, price: 25000, max: 66, acc: 1.2 },
  { id: 'd_v12', kind: 'v12', car: 'Falke V12', color: 0x1f6bff, price: 32000, max: 68, acc: 1.24 },
  { id: 'd_lm', kind: 'proto_lm', car: 'Prototyp LM (Arbeitstitel)', color: 0x3a3c42, price: 40000, max: 70, acc: 1.27 }, 
  { id: 'd_wg', kind: 'proto_wg', car: 'Sport-Kombi (Arbeitstitel)', color: 0x3a3c42, price: 15000, max: 62, acc: 1.14 },
  { id: 'd_sc', kind: 'proto_sc', car: 'Supersportler (Arbeitstitel)', color: 0x3a3c42, price: 36000, max: 69, acc: 1.25 }, // Namen, Preise und Werte sind Platzhalter
];
const PARTS = [
  { k: 'eng', name: 'Motor', info: 'Höchstgeschwindigkeit' }, { k: 'turbo', name: 'Turbo', info: 'Beschleunigung' },
  { k: 'nos', name: 'Nitro', info: 'Nitro hält länger, lädt schneller' }, { k: 'tires', name: 'Reifen', info: 'Grip und Lenkung' },
  { k: 'susp', name: 'Fahrwerk', info: 'Kurvenstabilität' },
];
const PART_COST = [1000, 2500, 5000];
const PAINTS = [0xff5a0a, 0xd0202a, 0xff2f8f, 0x8a3cff, 0x1f6bff, 0x1fc8ff, 0x2bd46a, 0xffc21a, 0xf2f2f2, 0x8a909c, 0x1a1b20, 0x0d2a4a];
const LOOK_OPTS = [
  { k: 'livery', name: 'Folierung', opts: [[0, 'Keine'], [1, 'Flanke'], [2, 'Streifen'], [3, 'Rostlook']] },
  { k: 'wing', name: 'Spoiler', opts: [[0, 'Ohne'], [1, 'Lippe'], [2, 'Flügel']] },
  { k: 'rims', name: 'Felgen', opts: [['silber', 'Silber'], ['schwarz', 'Schwarz'], ['gold', 'Gold'], ['bronze', 'Bronze'], ['weiss', 'Weiß']] },
  { k: 'tint', name: 'Scheiben', opts: [[0, 'Hell'], [1, 'Getönt'], [2, 'Schwarz']] },
  { k: 'height', name: 'Fahrwerkshöhe', opts: [[0, 'Serie'], [1, '−3,5 cm'], [2, '−7 cm']] },
];
const defLook = (color, kind) => ({ paint: color, accent: 0x18181c, livery: 1, wing: kind === 'coupe' || kind === 'super' ? 2 : kind === 'muscle' ? 1 : 0, rims: 'silber', tint: 1, height: 0 });
const newEntry = (kind, car, color, max, acc) => ({ kind, car, max, acc, tune: { eng: 0, turbo: 0, nos: 0, tires: 0, susp: 0 }, look: defLook(color, kind) });
const SAVE = { beaten: 0, owned: ['start'], sel: 'start', money: 0, cars: {}, story: false, seen: {}, sw: {} };
// Testmodus (Adresse mit ?test): eigener Spielstand, alle Autos in der Garage, viel Geld. Der normale Spielstand bleibt unberührt.
const TEST = /[?&]test\b/.test(location.search), SAVE_KEY = TEST ? 'heatline_test' : 'heatline_save';
try { Object.assign(SAVE, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
if (TEST) { for (const id of [...DEALER.map(d => d.id), ...RIVALS.map(r => 'r' + r.id)]) if (!SAVE.owned.includes(id)) SAVE.owned.push(id); SAVE.money = Math.max(SAVE.money || 0, 999999); }
// alte Spielstände (Heatlist mit 8 Fahrern) auf 15 umrechnen
if (SAVE.story && SAVE.hl !== 15) { const pos = [0, 2, 4, 6, 8, 10, 12, 14], b = SAVE.beaten || 0, nb = b >= 8 ? 15 : b ? pos[b - 1] + 1 : 0, sw = {}; if (SAVE.sw && SAVE.sw[b]) sw[nb] = SAVE.sw[b]; SAVE.beaten = nb; SAVE.sw = sw; SAVE.hl = 15; }
else SAVE.hl = 15;
// Zwischensequenzen neu: Einstieg und die Szenen des aktuellen Gegners einmal erneut zeigen
if (SAVE.story && SAVE.cineV !== 1) { SAVE.seen = SAVE.seen || {}; const rv = RIVALS[Math.min(SAVE.beaten || 0, RIVALS.length - 1)]; for (const k of ['intro', 'near' + rv.id, 'ready' + rv.id]) delete SAVE.seen[k]; SAVE.cineV = 1; }
else SAVE.cineV = 1;
SAVE.cars = SAVE.cars || {}; SAVE.seen = SAVE.seen || {}; SAVE.sw = SAVE.sw || {};
function entryFor(id) {
  if (SAVE.cars[id]) return SAVE.cars[id];
  let e = null;
  if (id === 'start') e = newEntry('coupe', 'Heatline Coupé', 0xff5a0a, 55, 1);
  if (id === 'junk') { e = newEntry('hatch', 'Kröte', 0x5f6e4c, 42, 0.8); e.tk = { eng: 2.6, turbo: 1.8 }; Object.assign(e.look, { livery: 3, wing: 0, rims: 'schwarz', tint: 0 }); }
  const rv = RIVALS.find(r => 'r' + r.id === id); if (rv) { e = newEntry(rv.kind, rv.car, rv.color, rv.max + 1, rv.acc + 0.02); Object.assign(e.look, { accent: rv.accent, livery: rv.livery, wing: rv.wing }); }
  const d = DEALER.find(x => x.id === id); if (d) e = newEntry(d.kind, d.car, d.color, d.max, d.acc);
  if (e) SAVE.cars[id] = e; return e;
}
function save() { SAVE.money = G.money; try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
G.money = SAVE.money || 0;
const statsOf = e => ({ max: e.max * (1 + 0.04 * e.tune.eng * (e.tk ? e.tk.eng : 1)), acc: e.acc * (1 + 0.08 * e.tune.turbo * (e.tk ? e.tk.turbo : 1)), nosK: 1 + 0.3 * e.tune.nos, grip: 1 + 0.07 * e.tune.tires + 0.04 * e.tune.susp, stab: 1 - 0.15 * e.tune.susp });
const kmh = m => Math.round(m * 3.6 * 1.35);
function swapMesh(c, kind) {
  scene.remove(c.g); mirror.remove(c.mg);
  const m = carMesh(0xffffff, false, c !== player, kind); Object.assign(c, m); shadowCar(c);
}
function useCar(id) {
  const e = entryFor(id); if (!e) return; SAVE.sel = id;
  if (player.kind !== e.kind) swapMesh(player, e.kind);
  applyLook(player, e.look); Object.assign(player, statsOf(e)); save();
}
useCar(SAVE.sel);

