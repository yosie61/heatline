// Titelbild: wischbares Karussell (Karriere, Rennen, Heatlist, Garage, Freie Fahrt, Optionen)
let T_SEL = 0; const T_ITEMS = [...document.querySelectorAll('#tTrack .tItem')];
function layoutCar(items, sel, dots) {
  const n = items.length;
  items.forEach((el, k) => { let d = k - sel; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
    el.style.transform = `translateX(${d * 125}px) scale(${d ? 0.72 : 1})`; el.style.opacity = Math.abs(d) > 1 ? 0 : d ? 0.55 : 1; el.style.pointerEvents = Math.abs(d) > 1 ? 'none' : ''; el.classList.toggle('on', !d); el.tabIndex = d ? -1 : 0; });
  dots.innerHTML = items.map((_, k) => `<i class="${k === sel ? 'on' : ''}"></i>`).join('');
}
function swipeable(track, step) { let sx = null, swiped = false;
  track.addEventListener('pointerdown', e => { sx = e.clientX; });
  track.addEventListener('pointerup', e => { swiped = sx != null && Math.abs(e.clientX - sx) > 40; if (swiped) step(e.clientX < sx ? 1 : -1); sx = null; }, true);
  track.addEventListener('click', e => { if (swiped) { e.stopPropagation(); swiped = false; } }, true); }
// Pausenmenü: gleiches Karussell wie das Titelbild
const P_ALL = [...document.querySelectorAll('#pTrack .tItem')]; let P_SEL = 0, P_ITEMS = P_ALL;
function renderPause() {
  P_ALL.forEach(el => el.style.display = ((el.dataset.a === 'quit' || el.dataset.a === 'restart') && !R.active) || (el.dataset.a === 'nav' && R.active) ? 'none' : '');
  P_ITEMS = P_ALL.filter(el => el.style.display !== 'none'); P_SEL = Math.min(P_SEL, P_ITEMS.length - 1);
  layoutCar(P_ITEMS, P_SEL, $('pDots'));
}
function pauseStep(d) { P_SEL = (P_SEL + d + P_ITEMS.length) % P_ITEMS.length; renderPause(); }
function pauseAction(a) {
  if (a === 'resume') return resume(); if (a === 'opts') return showPanel('mOpt');
  if (a === 'nav') return showPanel('mNav'); if (a === 'races') return showPanel('mStreet'); if (a === 'heat') return showPanel('mHeat'); if (a === 'garage') return showPanel('mGar');
  if (a === 'restart') { const rv = R.rv, rt = R.rt; endRace(null); if (rt && rv) { rv.route = rt; rv.routeAt = [player.x, player.z]; } closeMenus(); return startRace(rv); }
  if (a === 'quit') { endRace(null); return resume(); }
  if (a === 'title') { if (R.active) endRace(null); closeMenus(); $('start').style.display = ''; document.body.classList.add('title'); T_SEL = 0; renderTitle(); }
}
P_ALL.forEach(el => el.addEventListener('click', () => { const k = P_ITEMS.indexOf(el); if (k !== P_SEL) { P_SEL = k; renderPause(); } else pauseAction(el.dataset.a); }));
$('pPrev').addEventListener('click', () => pauseStep(-1)); $('pNext').addEventListener('click', () => pauseStep(1)); swipeable($('pTrack'), pauseStep);
addEventListener('keydown', e => { if ($('mMain').style.display !== 'block' || $('menu').style.display !== 'grid') return;
  if (e.code === 'ArrowRight') pauseStep(1); if (e.code === 'ArrowLeft') pauseStep(-1); if (e.code === 'Enter') pauseAction(P_ITEMS[P_SEL].dataset.a); });
function renderTitle() {
  layoutCar(T_ITEMS, T_SEL, $('tDots'));
  const e = SAVE.story ? entryFor(SAVE.sel) : null;
  $('tCareer').textContent = !SAVE.story ? 'Neu: frisch aus der Haft, mit einer Schrottkarre' : SAVE.beaten >= HL ? 'Du bist die Nummer 1' : `Weiter: Platz ${HL - SAVE.beaten} jagen`;
  $('tStat').innerHTML = SAVE.story ? `<b>${G.money} $</b> · ${e ? e.car : ''}<br>Heatlist: ${SAVE.beaten}/${HL} besiegt` : 'Neue Karriere: Tippe auf <b>Karriere</b>';
}
function titleStep(d) { T_SEL = (T_SEL + d + T_ITEMS.length) % T_ITEMS.length; renderTitle(); }
function titleAction(a) {
  if (a === 'opts') { $('tOpts').classList.add('open'); return; }
  const fresh = !SAVE.story;
  goPlay(false);
  if (fresh) return; // neue Karriere beginnt immer mit der Geschichte
  const panel = { races: 'mStreet', heat: 'mHeat', garage: 'mGar' }[a];
  if (panel) { openMenu(); showPanel(panel); }
}
function goPlay(fresh) { document.body.classList.remove('title'); if (fresh || !SAVE.story) newStory(); $('start').style.display = 'none'; running = true; last = performance.now(); startAudio(); G.intro = 0;
  if (!story('intro')) { flash('Fahr los!'); setTimeout(storyCheck, 800); } }
$('go').addEventListener('click', () => goPlay(false)); $('goNew').addEventListener('click', () => { if ($('goNew').dataset.ok) goPlay(true); else { $('goNew').dataset.ok = 1; $('goNew').textContent = 'Sicher? Spielstand wird gelöscht. Nochmal tippen'; } });
document.body.classList.add('title'); renderTitle(); document.querySelectorAll('.q2').forEach(x => x.classList.toggle('sel', x.dataset.q === QUAL));
T_ITEMS.forEach((el, k) => el.addEventListener('click', () => { if (k !== T_SEL) { T_SEL = k; renderTitle(); } else titleAction(el.dataset.a); }));
$('tPrev').addEventListener('click', () => titleStep(-1)); $('tNext').addEventListener('click', () => titleStep(1)); $('tOptClose').addEventListener('click', () => $('tOpts').classList.remove('open')); $('tOptX').addEventListener('click', () => $('tOpts').classList.remove('open'));
$('tOpts').addEventListener('click', e => { if (e.target === $('tOpts')) $('tOpts').classList.remove('open'); });
swipeable($('tTrack'), titleStep);
addEventListener('keydown', e => { if (!document.body.classList.contains('title') || $('tOpts').classList.contains('open')) return;
  if (e.code === 'ArrowRight') titleStep(1); if (e.code === 'ArrowLeft') titleStep(-1); if (e.code === 'Enter') titleAction(T_ITEMS[T_SEL].dataset.a); });
$('stNext').addEventListener('click', () => { if (typeText.t) { clearInterval(typeText.t); typeText.t = 0; $('stTxt').textContent = typeText.full; return; } storyNext(); });
function renderScenes() {
  const L = $('scList'); L.innerHTML = '';
  const row = (who, title, keys) => { const r = document.createElement('div'); r.className = 'hr';
    r.innerHTML = `<div class="fc">${faceSvg(who, 'sc' + who.replace(/ /g, ''))}</div><span class="nm">${title}</span>`;
    for (const [k, lab] of keys) { if (!STORY[k]) continue; const n = STORY[k].length, has = STORY[k].some((_, i) => CLIPS[k + '_' + (i + 1)]);
      const b = document.createElement('button'); b.className = 'mb sm'; b.style.marginLeft = '6px'; b.textContent = (has ? '🎬 ' : '▶ ') + lab; b.addEventListener('click', () => story(k, true)); r.appendChild(b); }
    L.appendChild(r); };
  row('Rosa', 'Karriere-Start<small>Rosa erklärt, wie alles läuft</small>', [['intro', 'Abspielen']]);
  for (const rv of RIVALS) row(rv.name, `#${rv.n} ${rv.name} „${rv.nick}“<small>Drohung, Herausforderung, Sieg</small>`, [['near' + rv.id, 'Drohung'], ['ready' + rv.id, 'Duell'], ['beat' + rv.id, 'Sieg']]);
}
$('stSkip').addEventListener('click', () => { storyQ = []; storyNext(); });
$('stMute').addEventListener('click', () => { SAVE.mute = !SAVE.mute; save(); $('stMute').textContent = SAVE.mute ? '🔇' : '🔊'; if (SAVE.mute) storyStop(); }); $('mStreetB').addEventListener('click', () => showPanel('mStreet'));
$('navOff').addEventListener('click', () => { setNav(null); renderNav(); });
$('evPrev').addEventListener('click', () => evPage(-1)); $('evNext').addEventListener('click', () => evPage(1));
{ let sx = null; const gw = document.querySelector('.evGridWrap');
  gw.addEventListener('pointerdown', e => { sx = e.clientX; }); gw.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 50) evPage(e.clientX < sx ? 1 : -1); sx = null; }); }
addEventListener('keydown', e => { if ($('mStreet').style.display !== 'block') return; if (e.code === 'ArrowRight') evStep(1); if (e.code === 'ArrowLeft') evStep(-1); if (e.code === 'Enter') $('evGo').click(); });
$('pause').addEventListener('click', openMenu);
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { $('menu').style.display === 'grid' ? resume() : openMenu(); } });
$('mResume').addEventListener('click', resume);
$('mHeatB').addEventListener('click', () => showPanel('mHeat')); $('mTuneB').addEventListener('click', () => showPanel('mTune')); $('mShopB').addEventListener('click', () => showPanel('mShop'));
$('tuneBack').addEventListener('click', () => showPanel('mGar')); $('shopBack').addEventListener('click', () => showPanel('mGar')); $('mGarB').addEventListener('click', () => showPanel('mGar'));
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => showPanel('mMain'));
$('mQuit').addEventListener('click', () => { endRace(null); resume(); });
for (const b of document.querySelectorAll('.md2')) b.addEventListener('click', () => { setMode(b.dataset.m === 'day'); document.querySelectorAll('.md2,.md').forEach(x => x.classList.toggle('sel', x.dataset.m === b.dataset.m)); });
