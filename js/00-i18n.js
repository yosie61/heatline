// ---------------------------------------------------------------- Mehrsprachigkeit (i18n)
// Quelltexte im Code und in index.html bleiben Deutsch. Jede weitere Sprache ist eine Datei js/i18n/<code>.js, die
// I18N.<code> = { ui: {...}, words: {...}, story: {...} } setzt (siehe js/i18n/en.js). Neue Sprache: Datei anlegen,
// per <script> in index.html einhängen, fertig; sie erscheint dann automatisch in den Optionen.
//   ui:    deutscher Text -> Übersetzung. {0}, {1} sind Platzhalter (auch in zusammengesetzten Texten aus dem Spiel).
//   words: einzelne Wörter (Spitznamen, Autonamen), die überall im Text ersetzt werden.
//   story: Zeilen-ID (z. B. ready8_2 = Szene ready8, Zeile 2) -> übersetzter Text.
// Die DOM-Übersetzung läuft automatisch: Texte werden per MutationObserver übersetzt, sobald das Spiel sie setzt.
const I18N = { de: { name: 'Deutsch', speech: 'de-DE' } };
const LANG_KEY = 'heatline_lang', SUBS_KEY = 'heatline_subs';
let LANG = 'de', SUBS = true;
const i18nCache = {};
function i18nDetect() {
  let l = null; try { l = localStorage.getItem(LANG_KEY); } catch (e) {}
  if (!l || !I18N[l]) { const nav = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']); l = null;
    for (const n of nav) { const c = String(n).slice(0, 2).toLowerCase(); if (I18N[c]) { l = c; break; } } }
  return l || 'en'; // nicht unterstützte Browsersprache -> Englisch
}
const LETTERS = /[A-Za-zÄÖÜäöüß]{2}/;
function i18nPack() { return LANG === 'de' ? null : I18N[LANG]; }
function i18nCompile(pk) {
  if (pk._c) return pk._c;
  const exact = new Map(), pats = [];
  for (const k in (pk.ui || {})) { if (/\{\d\}/.test(k)) pats.push([new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '((?:(?!\\s·\\s).)+?)') + '$'), pk.ui[k], (k.match(/\{\d\}/g) || []).map(x => +x[1])]); else exact.set(k, pk.ui[k]); }
  pats.sort((a, b) => b[0].source.length - a[0].source.length);
  const w = Object.keys(pk.words || {}).sort((a, b) => b.length - a.length);
  return pk._c = { exact, pats, wre: w.length ? new RegExp('(' + w.map(x => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|') + ')', 'g') : null };
}
function matchPat(seg, c) {
  for (const [re, out, order] of c.pats) { const m = re.exec(seg); if (m) return out.replace(/\{(\d)\}/g, (_, d) => { const i = order.indexOf(+d); return i < 0 ? '' : trStr(m[i + 1]); }); }
}
function trSeg(seg, pk, c) {
  let r = c.exact.get(seg); if (r === undefined) { r = matchPat(seg, c); if (r === undefined) r = seg; }
  return c.wre ? r.replace(c.wre, x => pk.words[x]) : r;
}
function trStr(s) {
  const pk = i18nPack(); if (!pk || typeof s !== 'string') return s;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2]; if (!core || !LETTERS.test(core)) return s;
  const c = i18nCompile(pk); let r = c.exact.get(core);
  if (r === undefined) { r = matchPat(core, c); if (r !== undefined && c.wre) r = r.replace(c.wre, x => pk.words[x]); }
  if (r === undefined) r = core.split(/(\s*·\s*|,\s+)/).map(p => LETTERS.test(p) ? trSeg(p, pk, c) : p).join('');
  return m[1] + r + m[3];
}
// trStr('Deutscher Text') übersetzt Texte, die nicht im DOM landen (Canvas, Sprachausgabe)
function storyText(key, line, de) { const pk = i18nPack(); return pk && pk.story && pk.story[key + '_' + line] || de; }
function speechLang() { return (I18N[LANG] && I18N[LANG].speech) || 'en-US'; }
// ---- DOM
const I18N_ORIG = new WeakMap(), I18N_MINE = new WeakMap(), I18N_ATTR = ['aria-label', 'title'];
function i18nSkip(n) { const p = n.parentNode; return !p || p.id === 'stTxt' || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TITLE'; }
function i18nNode(n) {
  if (n.nodeType === 3) { if (i18nSkip(n)) return; const mine = I18N_MINE.get(n); if (mine !== undefined && mine === n.data) return;
    I18N_ORIG.set(n, n.data); const r = trStr(n.data); if (r !== n.data) { I18N_MINE.set(n, r); n.data = r; } return; }
  if (n.nodeType !== 1) return;
  i18nAttrs(n); for (let k = n.firstChild; k; k = k.nextSibling) i18nNode(k);
}
function i18nAttrs(el) {
  for (const a of I18N_ATTR) { if (!el.hasAttribute || !el.hasAttribute(a)) continue; const o = el.__i18n || (el.__i18n = {}), v = el.getAttribute(a);
    if (o['m' + a] === v) continue; o[a] = v; const r = trStr(v); o['m' + a] = r; if (r !== v) el.setAttribute(a, r); }
}
// komplette Neu-Übersetzung aus dem deutschen Original (bei Sprachwechsel)
function i18nRetranslate(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 3) { if (i18nSkip(n)) continue; const o = I18N_ORIG.has(n) ? I18N_ORIG.get(n) : n.data; I18N_ORIG.set(n, o); const r = trStr(o); I18N_MINE.set(n, r); n.data = r; }
    else if (n.__i18n) { for (const a of I18N_ATTR) if (n.__i18n[a] !== undefined) { const r = trStr(n.__i18n[a]); n.__i18n['m' + a] = r; n.setAttribute(a, r); } }
    else i18nAttrs(n);
  }
}
let i18nObs = null;
function i18nStart() {
  if (i18nObs || LANG === 'de') return;
  i18nObs = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(i18nNode); else if (m.type === 'characterData') i18nNode(m.target); else if (m.type === 'attributes') i18nAttrs(m.target); } });
  i18nObs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTR });
}
function i18nApply() {
  document.documentElement.lang = LANG;
  const pk = i18nPack(); document.title = pk ? trStr('Heatline Prototyp') : 'Heatline Prototyp';
  if (LANG !== 'de') i18nStart();
  i18nRetranslate(document.body);
  document.querySelectorAll('.lg2').forEach(b => b.classList.toggle('sel', b.dataset.l === LANG));
  document.querySelectorAll('.sub2').forEach(b => b.classList.toggle('sel', (b.dataset.sub === '1') === SUBS));
}
function setLang(l) {
  if (!I18N[l]) return; LANG = l; try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  try { speechSynthesis.cancel(); } catch (e) {}
  i18nApply(); if (typeof loadVoices === 'function') loadVoices();
  // Texte, die das Spiel nur beim Aufbau setzt, neu aufbauen
  if (typeof renderTitle === 'function') try { renderTitle(); } catch (e) {}
  if (typeof renderPause === 'function') try { renderPause(); } catch (e) {}
}
function setSubs(on) { SUBS = !!on; try { localStorage.setItem(SUBS_KEY, on ? '1' : '0'); } catch (e) {}
  document.querySelectorAll('.sub2').forEach(b => b.classList.toggle('sel', (b.dataset.sub === '1') === SUBS)); document.body.classList.toggle('nosubs', !SUBS); }
// Sprach- und Untertitel-Zeile in beide Options-Karten einsetzen (vor dem „Fertig“-Knopf)
function i18nInit() {
  LANG = i18nDetect(); try { SUBS = localStorage.getItem(SUBS_KEY) !== '0'; } catch (e) {}
  document.body.classList.toggle('nosubs', !SUBS);
  document.querySelectorAll('.optCard').forEach(card => {
    const row = document.createElement('div'); row.className = 'optRow'; row.innerHTML = '<span>Sprache</span><div class="optCh langCh">' + Object.keys(I18N).map(k => `<button class="lg2" data-l="${k}">${I18N[k].name}</button>`).join('') + '</div>';
    const row2 = document.createElement('div'); row2.className = 'optRow'; row2.innerHTML = '<span>Untertitel</span><div class="optCh"><button class="lg2 sub2" data-sub="1">An</button><button class="lg2 sub2" data-sub="0">Aus</button></div>';
    const done = card.querySelector('.optDone'); card.insertBefore(row, done); card.insertBefore(row2, done); });
  document.querySelectorAll('.lg2').forEach(b => b.addEventListener('click', () => { if (b.dataset.l) setLang(b.dataset.l); else setSubs(b.dataset.sub === '1'); }));
  i18nApply();
}
