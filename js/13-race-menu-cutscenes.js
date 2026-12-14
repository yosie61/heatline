// Renn-Menü: Rivalen-Fortschritt, Event-Raster nach Typ (wischbar, Seiten), Detailbox, Stadtkarte mit Strecke
const EV_ICON = {
  sprint: '<svg viewBox="0 0 48 48"><path d="M6 36h22a7 7 0 0 0 0-14H18a7 7 0 0 1 0-14h18" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M36 4v12M36 4h8l-2 3 2 3h-8" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>',
  circuit: '<svg viewBox="0 0 48 48"><rect x="7" y="11" width="34" height="26" rx="13" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 5l7 6-7 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
  speed: '<svg viewBox="0 0 48 48"><path d="M8 34a16 16 0 1 1 32 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M24 34l9-11" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="34" r="3.5" fill="currentColor"/><path d="M38 6l-5 8h5l-5 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>',
  time: '<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="15" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 27V18M20 5h8M24 5v7" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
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
  else { const r = routeFor(e), km = (routeLen(r) * 1.35 * (e.type === 'circuit' ? 2 : 1) / 1000).toFixed(1);
    rows = [['Preisgeld', (done ? Math.round(e.reward / 2) + ' $ (Wiederholung)' : e.reward + ' $')], ['Strecke', km + ' km' + (e.type === 'circuit' ? ' · 2 Runden' : '')],
      e.type === 'speed' ? ['Ziel', `Schnitt ${e.target} km/h an allen Blitzern`] : e.type === 'time' ? ['Ziel', 'Vor Ablauf der Zeit ins Ziel'] : ['Gegner', `${e.name} „${e.nick}“ · ${e.car}`],
      ['Polizei', RISK[e.risk]]];
    drawEvMap(r); }
  if (e.duel) drawEvMap(null);
  $('evName').textContent = e.duel ? 'Heatlist-Duell' : TYPE_NAME[e.type] + ' · ' + e.spot;
  $('evRows').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  const fn = e.duel || e.type === 'sprint' || e.type === 'circuit' ? e.name : null; $('evFace').innerHTML = fn ? faceSvg(fn, 'evf') : ''; $('evFace').style.display = fn ? '' : 'none';
  $('evGo').textContent = e.duel ? (q.ready ? 'Herausfordern' : 'Gesperrt') : 'Starten'; $('evGo').disabled = e.duel && !q.ready;
  $('evGo').onclick = () => startEvent(e);
  $('evNav').style.display = R.active ? 'none' : ''; $('evNav').onclick = () => { const sp = spotList().find(x => x.e && x.e.id === (e.duel ? 'duel' : e.id)); if (sp) { setNav(sp); resume(); } };
}
function startEvent(e) { if (e.duel) { if (qualOf().ready) startRace(curRival()); return; } startRace(e); }
function drawEvMap(r) {
  const cv = $('evMap'), g = cv.getContext('2d'), W = cv.width, H = cv.height, sc = Math.min(W / EXTX, H / EXTZ) * 0.95;
  g.clearRect(0, 0, W, H); g.save(); g.translate((W - EXTX * sc) / 2, (H - EXTZ * sc) / 2); g.scale(sc, sc);
  g.lineCap = 'round'; g.lineWidth = ROAD * 0.9; g.strokeStyle = 'rgba(190,175,255,0.28)'; g.beginPath(); for (const q of roadSegs) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } g.stroke();
  g.strokeStyle = 'rgba(80,140,255,0.35)'; g.beginPath(); for (const q of roadSegs) if (q[4]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } g.stroke();
  if (r) { g.strokeStyle = '#3fe0ff'; g.lineWidth = 9; g.shadowColor = '#3fe0ff'; g.shadowBlur = 12; g.beginPath(); r.nodes.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); g.shadowBlur = 0;
    const [ex, ez] = r.nodes[r.nodes.length - 1]; g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ez, 14, 0, 7); g.fill(); g.fillStyle = '#ff3fa4'; g.beginPath(); g.arc(ex, ez, 8, 0, 7); g.fill(); }
  g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(player.x, player.z, 16, 0, 7); g.fill();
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
const CLIPS = {intro_2: 'clips/intro_2.mp4', intro_3: 'clips/intro_3.mp4'};
const VOICE = { Rosa: [1.1, 1], Du: [0.75, 0.95], Tarik: [1.15, 1.12], Bea: [1.25, 1.1], Lea: [1.15, 1.02], Okan: [0.9, 1.05], Jonas: [0.65, 0.92], Fenja: [1.3, 1.08],
  Mira: [1.1, 0.98], Bruno: [0.55, 0.88], Emre: [0.85, 1.05], Selin: [1.05, 1], Kaja: [1.0, 0.9], Malik: [0.8, 0.95], Viktor: [0.7, 0.88], Hanna: [0.95, 1], 'Der Graf': [0.6, 0.85] };
const FEM = new Set(['Rosa', 'Bea', 'Lea', 'Fenja', 'Mira', 'Selin', 'Kaja', 'Hanna']);
let deVoices = [];
function loadVoices() { try { deVoices = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)); } catch (e) {} }
try { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
function voiceFor(who) { if (!deVoices.length) return null; const f = deVoices.filter(v => /anna|petra|helena|katja|marlene|vicki|female|frau|google deutsch/i.test(v.name)), m = deVoices.filter(v => /markus|yannick|hans|stefan|conrad|male|mann/i.test(v.name));
  return (FEM.has(who) ? f[0] : m[0]) || deVoices[0]; }
function sayLine(who, txt, done) {
  try { speechSynthesis.cancel(); } catch (e) {}
  if (SAVE.mute || !window.speechSynthesis || !who) { done && setTimeout(done, 300); return; }
  const u = new SpeechSynthesisUtterance(txt), [pi, ra] = VOICE[who] || [1, 1]; u.lang = 'de-DE'; u.pitch = pi; u.rate = ra; const v = voiceFor(who); if (v) u.voice = v;
  u.onstart = () => { $('stFace').classList.add('talk'); $('stWave').classList.add('on'); };
  u.onend = u.onerror = () => { $('stFace').classList.remove('talk'); $('stWave').classList.remove('on'); done && done(); };
  try { speechSynthesis.speak(u); } catch (e) { done && done(); }
}
function typeText(txt) { const el = $('stTxt'); clearInterval(typeText.t); let i = 0; el.textContent = ''; typeText.full = txt;
  typeText.t = setInterval(() => { i += 2; el.textContent = txt.slice(0, i); if (i >= txt.length) { clearInterval(typeText.t); typeText.t = 0; } }, 28); }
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
  const [who, txt] = storyQ.shift(); $('stWho').textContent = who; $('stWho').style.display = who ? '' : 'none'; const fk = who && (FACES[who] ? who : FACES[who.split(' ')[0]] ? who.split(' ')[0] : null); storyLine++; const clip = CLIPS[storyKey + '_' + storyLine];
  $('stFace').innerHTML = clip ? `<video src="${clip}" playsinline autoplay></video>` : fk ? faceSvg(fk, 'st') : ''; $('stFace').style.display = clip || fk ? '' : 'none';
  if ($('story').classList.contains('cine')) { typeText(txt); if (clip) { const v = $('stFace').querySelector('video'); v.muted = !!SAVE.mute; v.play().catch(() => {}); } else sayLine(who === 'Du' ? 'Du' : fk, txt); } else $('stTxt').textContent = txt;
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
function renderTune() {
  const e = entryFor(SAVE.sel), st = statsOf(e); $('tuneTitle').textContent = e.car;
  $('tuneStats').textContent = `${kmh(st.max)} km/h · Beschleunigung ${Math.round(st.acc * 100)} % · Grip ${Math.round(st.grip * 100)} % · Kontostand ${G.money} $`;
  const P = $('tuneParts'); P.innerHTML = '';
  for (const pt of PARTS) { const lv = e.tune[pt.k], cost = PART_COST[lv];
    const row = document.createElement('div'); row.className = 'hr';
    row.innerHTML = `<span class="nm">${pt.name} <span class="lv">${'■'.repeat(lv)}${'□'.repeat(3 - lv)}</span><small>${pt.info}</small></span>`;
    const b = document.createElement('button'); b.className = 'mb sm'; b.textContent = lv >= 3 ? 'Maximal' : 'Stufe ' + (lv + 1) + ' · ' + cost + ' $'; b.disabled = lv >= 3 || G.money < cost;
    b.addEventListener('click', () => { G.money -= cost; e.tune[pt.k]++; Object.assign(player, statsOf(e)); save(); renderTune(); });
    row.appendChild(b); P.appendChild(row); }
  const O = $('tuneLook'); O.innerHTML = '';
  const chips = (label, items, cur, set, isColor) => { const row = document.createElement('div'); row.className = 'hr col'; row.innerHTML = `<span class="nm">${label}</span>`;
    const w = document.createElement('div'); w.className = 'chips';
    for (const [v, t] of items) { const c = document.createElement('button'); c.className = 'chip' + (v === cur ? ' sel' : '');
      if (isColor) { c.style.background = '#' + v.toString(16).padStart(6, '0'); c.setAttribute('aria-label', 'Farbe'); } else c.textContent = t;
      c.addEventListener('click', () => { set(v); applyLook(player, e.look); save(); renderTune(); }); w.appendChild(c); }
    row.appendChild(w); O.appendChild(row); };
  chips('Lackfarbe', PAINTS.map(c => [c]), e.look.paint, v => e.look.paint = v, true);
  chips('Folierungsfarbe', PAINTS.map(c => [c]), e.look.accent, v => e.look.accent = v, true);
  for (const o of LOOK_OPTS) chips(o.name, o.opts, e.look[o.k], v => e.look[o.k] = v);
}

