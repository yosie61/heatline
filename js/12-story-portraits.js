// ---------------------------------------------------------------- Story-Modus: aus der Haft zurück an die Spitze der Heatlist
const QUAL_N = 6;
// Porträts im Comic-Neon-Stil, komplett als Vektorgrafik erzeugt (keine fremden Bilder)
const SKIN = { a: ['#f6d2b8', '#d9a98a'], b: ['#e8b48f', '#c48b67'], c: ['#c98d62', '#a46c45'], d: ['#9a6440', '#7a4a2c'], e: ['#6e4428', '#52301a'] };
function fshade(hex, f) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join(''); }
function portrait(p, uid) {
  const id = 'f' + (uid || Math.random().toString(36).slice(2, 8)), [sk, sd] = SKIN[p.skin || 'b'], hc = p.hair || '#2a1a12', hd = fshade(hc, -0.35), hl = fshade(hc, 0.35);
  const ac = p.accent || '#ff3fa4', jk = p.jacket || '#1b1830', jd = fshade(jk, -0.4), eye = p.eye || '#3a2a1a';
  const brow = { calm: ['M72 96 Q84 90 94 94', 'M106 94 Q116 90 128 96'], angry: ['M72 92 Q84 94 95 100', 'M105 100 Q116 94 128 92'], sly: ['M72 95 Q84 90 94 95', 'M106 92 Q116 86 128 90'], up: ['M72 92 Q84 84 94 89', 'M106 89 Q116 84 128 92'] }[p.brow || 'calm'];
  const mouth = { smile: '<path d="M86 141 Q100 152 114 141" fill="none" stroke="#5a2a22" stroke-width="3" stroke-linecap="round"/>',
    smirk: '<path d="M88 143 Q102 146 114 137" fill="none" stroke="#5a2a22" stroke-width="3" stroke-linecap="round"/>',
    flat: '<path d="M89 143 L111 143" fill="none" stroke="#5a2a22" stroke-width="3" stroke-linecap="round"/>',
    grin: '<path d="M84 139 Q100 156 116 139 Z" fill="#fff" stroke="#5a2a22" stroke-width="2.5" stroke-linejoin="round"/>',
    frown: '<path d="M88 146 Q100 139 112 146" fill="none" stroke="#5a2a22" stroke-width="3" stroke-linecap="round"/>' }[p.mouth || 'flat'];
  const lips = p.lips ? `<path d="M88 142 Q100 ${p.mouth === 'smile' ? 150 : 147} 112 142 Q100 139 88 142Z" fill="${p.lips}" opacity=".85"/>` : '';
  const eyes = p.shades ? '' : [82, 118].map(x => `<path d="M${x - 11} 111 Q${x} 102 ${x + 11} 111 Q${x} 118 ${x - 11} 111Z" fill="#fff"/><circle cx="${x + (p.look || 0)}" cy="110.5" r="5" fill="${eye}"/><circle cx="${x + (p.look || 0)}" cy="110.5" r="2.4" fill="#111"/><circle cx="${x + 1.6 + (p.look || 0)}" cy="108.8" r="1.2" fill="#fff"/><path d="M${x - 12} 110 Q${x} 100 ${x + 12} 110" fill="none" stroke="#1a1010" stroke-width="${p.lash ? 3 : 2}" stroke-linecap="round"/>`).join('');
  // Haare hinten (lange Frisuren) und vorne
  const back = { long: `<path d="M50 104 Q44 42 100 42 Q156 42 150 104 L156 186 Q100 200 44 186Z" fill="${hd}"/>`,
    bob: `<path d="M50 104 Q46 44 100 44 Q154 44 150 104 L150 150 Q140 158 128 150 L72 150 Q60 158 50 150Z" fill="${hd}"/>`,
    pony: `<path d="M140 80 Q176 96 166 150 Q160 176 150 186 Q156 150 146 118Z" fill="${hd}"/>`,
    curly: [[60, 70], [80, 52], [104, 48], [126, 56], [142, 76], [148, 100], [52, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="${hd}"/>`).join('') }[p.style] || '';
  const front = {
    buzz: `<path d="M58 100 Q56 54 100 52 Q144 54 142 100 Q136 76 100 72 Q64 76 58 100Z" fill="${hc}" opacity=".9"/>`,
    slick: `<path d="M56 102 Q52 48 104 46 Q148 48 145 98 Q138 70 108 66 Q80 66 64 84Z" fill="${hc}"/><path d="M74 62 Q100 54 132 66" fill="none" stroke="${hl}" stroke-width="3" opacity=".7"/>`,
    side: `<path d="M56 104 Q50 46 102 46 Q150 46 146 100 Q142 74 120 68 Q90 70 70 88 Q62 94 56 104Z" fill="${hc}"/><path d="M82 58 Q110 52 136 70" fill="none" stroke="${hl}" stroke-width="3" opacity=".6"/>`,
    bob: `<path d="M54 112 Q50 48 100 48 Q150 48 146 112 Q142 84 126 74 Q100 88 72 76 Q58 88 54 112Z" fill="${hc}"/>`,
    long: `<path d="M54 116 Q50 46 102 46 Q150 48 146 112 Q140 78 116 70 Q92 72 76 64 Q64 84 54 116Z" fill="${hc}"/>`,
    pony: `<path d="M56 104 Q52 48 100 48 Q148 48 144 102 Q136 70 100 68 Q70 70 56 104Z" fill="${hc}"/>`,
    spiky: `<path d="M58 98 L54 64 L70 74 L72 44 L88 64 L98 36 L108 62 L124 42 L126 70 L144 60 L142 98 Q132 74 100 72 Q66 74 58 98Z" fill="${hc}"/>`,
    curly: [[68, 74], [86, 62], [104, 60], [122, 64], [136, 80], [62, 92], [140, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${hc}"/>`).join(''),
    bald: `<path d="M70 66 Q100 54 130 66" fill="none" stroke="#fff" stroke-width="4" opacity=".25"/>`,
  }[p.style] || '';
  const streak = p.streak ? `<path d="M70 78 Q80 64 98 60 L102 66 Q84 70 76 84Z" fill="${p.streak}"/>` : '';
  const beard = p.beard === 'full' ? `<path d="M58 112 Q60 170 100 174 Q140 170 142 112 Q138 140 124 146 Q112 136 100 138 Q88 136 76 146 Q62 140 58 112Z" fill="${hc}"/>`
    : p.beard === 'goatee' ? `<path d="M90 150 Q100 170 110 150 Q100 156 90 150Z" fill="${hc}"/><path d="M84 138 Q100 132 116 138" fill="none" stroke="${hc}" stroke-width="4" stroke-linecap="round"/>`
    : p.beard === 'stubble' ? `<path d="M60 118 Q62 166 100 170 Q138 166 140 118 Q134 148 100 152 Q66 148 60 118Z" fill="${hc}" opacity=".28"/>` : '';
  const shades = p.shades ? `<path d="M66 104 H96 Q96 120 82 121 Q68 120 66 104Z M104 104 H134 Q132 120 118 121 Q104 120 104 104Z" fill="#0c0c14"/><path d="M96 106 H104" stroke="#0c0c14" stroke-width="3"/><path d="M70 108 L84 108" stroke="${ac}" stroke-width="2.5" opacity=".9"/><path d="M108 108 L122 108" stroke="${ac}" stroke-width="2.5" opacity=".9"/>` : '';
  const glasses = p.glasses ? [82, 118].map(x => `<rect x="${x - 13}" y="102" width="26" height="17" rx="6" fill="none" stroke="#1a1a22" stroke-width="2.5"/>`).join('') + '<path d="M95 109 H105" stroke="#1a1a22" stroke-width="2.5"/>' : '';
  const freck = p.freckles ? [[74, 124], [80, 128], [86, 125], [114, 125], [120, 128], [126, 124]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${sd}"/>`).join('') : '';
  const scar = p.scar ? '<path d="M124 96 L132 124" stroke="#b86a5a" stroke-width="2.5" stroke-linecap="round"/>' : '';
  const ear = p.earring ? `<circle cx="58" cy="132" r="3.5" fill="none" stroke="${p.earring}" stroke-width="2"/>` : '';
  const band = p.bandana ? `<path d="M54 86 Q100 60 146 86 L146 74 Q100 46 54 74Z" fill="${p.bandana}"/><circle cx="70" cy="78" r="2" fill="#fff" opacity=".7"/><circle cx="96" cy="66" r="2" fill="#fff" opacity=".7"/><circle cx="124" cy="72" r="2" fill="#fff" opacity=".7"/><path d="M146 80 L164 92 L156 74Z" fill="${p.bandana}"/>` : '';
  const cap = p.cap ? `<path d="M54 92 Q52 46 100 44 Q148 46 146 92 Q100 76 54 92Z" fill="${p.cap}"/><path d="M54 92 Q100 76 146 92 Q172 96 176 106 Q140 92 100 94 Q70 94 54 92Z" fill="${fshade(p.cap, -0.35)}"/><circle cx="100" cy="48" r="3" fill="${fshade(p.cap, -0.35)}"/>` : '';
  const hood = p.hood ? `<path d="M40 210 Q36 120 52 84 Q66 36 100 34 Q134 36 148 84 Q164 120 160 210Z" fill="${jd}"/><path d="M48 200 Q46 128 58 96 Q72 52 100 50 Q128 52 142 96 Q154 128 152 200Z" fill="#08060f" opacity=".55"/>` : '';
  const headset = p.headset ? `<path d="M56 100 Q56 46 100 46 Q144 46 144 100" fill="none" stroke="#2a2a34" stroke-width="5"/><rect x="48" y="96" width="12" height="24" rx="5" fill="#2a2a34"/><path d="M54 118 Q60 146 84 148" fill="none" stroke="#2a2a34" stroke-width="3"/><circle cx="86" cy="148" r="3.5" fill="${ac}"/>` : '';
  const collar = { hoodie: `<path d="M64 186 Q100 214 136 186 L140 200 Q100 226 60 200Z" fill="${jd}"/><path d="M92 200 L90 236 M108 200 L110 236" stroke="#ddd" stroke-width="2.5" opacity=".7"/>`,
    jacket: `<path d="M78 180 L100 222 L122 180 L132 190 L100 240 L68 190Z" fill="${jd}"/><path d="M86 182 L100 214 L114 182" fill="${p.shirt || '#e8e6f0'}"/>`,
    overall: `<path d="M70 200 L74 240 M130 200 L126 240" stroke="${jd}" stroke-width="10"/><circle cx="74" cy="206" r="4" fill="#c9c9d2"/><circle cx="126" cy="206" r="4" fill="#c9c9d2"/>`,
    suit: `<path d="M80 180 L100 240 L120 180Z" fill="${p.shirt || '#f2f0f6'}"/><path d="M94 196 L100 190 L106 196 L102 240 L98 240Z" fill="${p.tie || ac}"/><path d="M78 180 L96 232 L70 196Z M122 180 L104 232 L130 196Z" fill="${jd}"/>`,
    turtle: `<path d="M80 172 Q100 182 120 172 L124 194 Q100 204 76 194Z" fill="${jd}"/>` }[p.collar || 'jacket'];
  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" class="face"><defs><radialGradient id="${id}g" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="${ac}" stop-opacity=".75"/><stop offset=".55" stop-color="${fshade(ac, -0.6)}" stop-opacity=".55"/><stop offset="1" stop-color="#0b0618"/></radialGradient>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="${sk}"/><stop offset=".7" stop-color="${sk}"/><stop offset="1" stop-color="${sd}"/></linearGradient>
<clipPath id="${id}c"><rect width="200" height="240" rx="22"/></clipPath></defs><g clip-path="url(#${id}c)">
<rect width="200" height="240" fill="url(#${id}g)"/>${[0, 1, 2, 3, 4].map(k => `<path d="M${-60 + k * 70} 240 L${20 + k * 70} 0" stroke="${ac}" stroke-width="10" opacity=".07"/>`).join('')}
${hood}${back}
<path d="M18 240 Q24 194 66 182 Q84 176 100 176 Q116 176 134 182 Q176 194 182 240Z" fill="${jk}"/><path d="M150 190 Q176 200 182 240 L170 240 Q166 206 146 194Z" fill="${ac}" opacity=".45"/>
<path d="M86 146 H114 V186 Q100 194 86 186Z" fill="${sd}"/>
<ellipse cx="57" cy="118" rx="7" ry="11" fill="${sd}"/><ellipse cx="143" cy="118" rx="7" ry="11" fill="${sk}"/>
<path d="M58 102 Q58 162 100 168 Q142 162 142 102 Q142 56 100 56 Q58 56 58 102Z" fill="url(#${id}s)"/>
<path d="M136 80 Q146 104 140 136 Q132 158 112 166" fill="none" stroke="${ac}" stroke-width="3" opacity=".55"/>
${p.blush ? `<ellipse cx="74" cy="130" rx="8" ry="4" fill="#ff7a8a" opacity=".3"/><ellipse cx="126" cy="130" rx="8" ry="4" fill="#ff7a8a" opacity=".3"/>` : ''}
${freck}${beard}${eyes}${shades}${glasses}
<path d="${brow[0]}" fill="none" stroke="${p.browC || hd}" stroke-width="5" stroke-linecap="round"/><path d="${brow[1]}" fill="none" stroke="${p.browC || hd}" stroke-width="5" stroke-linecap="round"/>
<path d="M100 112 Q97 126 92 130 Q98 134 104 131" fill="none" stroke="${sd}" stroke-width="2.6" stroke-linecap="round"/>
${lips}${mouth}${scar}${ear}${front}${streak}${band}${cap}${headset}${collar}
</g><rect x="1.5" y="1.5" width="197" height="237" rx="21" fill="none" stroke="${ac}" stroke-width="3" opacity=".8"/></svg>`;
}
// Feste Gesichter: Rosa, du selbst und die Heatlist
const FACES = {
  Rosa: { skin: 'b', style: 'pony', hair: '#7a2418', eye: '#3d6b3a', brow: 'up', mouth: 'smile', lips: '#c0505a', freckles: 1, bandana: '#d8263a', earring: '#ffd34a', jacket: '#2f4f7a', collar: 'overall', accent: '#3dff8a', lash: 1 },
  Du: { skin: 'c', style: 'buzz', hair: '#1a120c', brow: 'calm', mouth: 'flat', hood: 1, jacket: '#2a2a36', collar: 'hoodie', accent: '#3fe0ff', beard: 'stubble', look: 1 },
  Tarik: { skin: 'c', style: 'spiky', hair: '#1c1410', brow: 'up', mouth: 'grin', jacket: '#1f9e52', collar: 'hoodie', accent: '#2bd46a', headset: 1 },
  Lea: { skin: 'a', style: 'bob', hair: '#1c1c2a', streak: '#3a7dff', eye: '#2a5aa8', brow: 'sly', mouth: 'smirk', lips: '#a04060', jacket: '#1f3f9a', accent: '#1f6bff', lash: 1, earring: '#cfd8ff' },
  Jonas: { skin: 'b', style: 'buzz', hair: '#5a3a1a', brow: 'angry', mouth: 'flat', beard: 'full', cap: '#e8a810', jacket: '#3a3020', accent: '#ffc21a', collar: 'jacket', shirt: '#222' },
  Mira: { skin: 'd', style: 'long', hair: '#1a0e14', streak: '#ff2f8f', eye: '#5a3020', brow: 'sly', mouth: 'smile', lips: '#c0306a', jacket: '#3a0f2a', accent: '#ff2f8f', lash: 1, earring: '#ff8fc8', blush: 1 },
  Emre: { skin: 'c', style: 'slick', hair: '#14100e', brow: 'angry', mouth: 'smirk', beard: 'stubble', scar: 1, jacket: '#3a3c44', accent: '#d0202a', collar: 'jacket', shirt: '#d0202a' },
  Kaja: { skin: 'a', style: 'side', hair: '#e8eef8', browC: '#b8c4d8', eye: '#5aa8e8', brow: 'calm', mouth: 'flat', lips: '#9a7088', jacket: '#dfe8f6', accent: '#7ac8ff', collar: 'turtle', lash: 1 },
  Viktor: { skin: 'b', style: 'slick', hair: '#0e0e12', brow: 'angry', mouth: 'flat', shades: 1, beard: 'stubble', hood: 1, jacket: '#141418', collar: 'hoodie', accent: '#ff5a0a' },
  'Der Graf': { skin: 'a', style: 'slick', hair: '#b8b8c0', browC: '#8a8a94', eye: '#4a3a2a', brow: 'sly', mouth: 'smirk', beard: 'goatee', jacket: '#1a0a10', collar: 'suit', tie: '#9a0f1a', accent: '#c0182a', glasses: 0 },
};
FACES.Anton = FACES['Der Graf'];
Object.assign(FACES, {
  Bea: { skin: 'a', style: 'pony', hair: '#d8b060', eye: '#3a6a9a', brow: 'up', mouth: 'grin', lips: '#c05060', freckles: 1, cap: '#ff7a1a', jacket: '#2a2a36', collar: 'hoodie', accent: '#ff7a1a', lash: 1 },
  Okan: { skin: 'c', style: 'side', hair: '#14100e', brow: 'sly', mouth: 'smirk', beard: 'full', jacket: '#2a1a4a', collar: 'jacket', shirt: '#111', accent: '#8a4aff', earring: '#ffd34a' },
  Fenja: { skin: 'a', style: 'curly', hair: '#b0401a', eye: '#3d6b3a', brow: 'up', mouth: 'smile', lips: '#c0505a', freckles: 1, jacket: '#0e3a38', collar: 'turtle', accent: '#18d8c0', lash: 1, blush: 1 },
  Bruno: { skin: 'b', style: 'bald', hair: '#4a3020', brow: 'angry', mouth: 'frown', beard: 'full', jacket: '#2e3a22', collar: 'jacket', shirt: '#444', accent: '#ffb02e', scar: 1 },
  Selin: { skin: 'c', style: 'long', hair: '#2a1810', eye: '#4a3020', brow: 'sly', mouth: 'smirk', lips: '#a03a4a', jacket: '#2a3a10', collar: 'jacket', shirt: '#b8e02a', accent: '#b8e02a', lash: 1, earring: '#e8e8f0' },
  Malik: { skin: 'e', style: 'buzz', hair: '#0e0a08', brow: 'calm', mouth: 'smile', beard: 'goatee', glasses: 1, jacket: '#3a3e48', collar: 'turtle', accent: '#2b6bff' },
  Hanna: { skin: 'b', style: 'bob', hair: '#101418', streak: '#5ab8ff', eye: '#3a5a7a', brow: 'angry', mouth: 'flat', lips: '#8a3a4a', jacket: '#16324a', collar: 'jacket', shirt: '#e8f0f8', accent: '#5ab8ff', lash: 1 },
});
// Eigene Bilder: Dateiname je Person (z. B. FACE_IMG.Rosa = 'faces/rosa.jpg') ersetzt das gezeichnete Porträt
// Straßenfahrer: Gesicht aus dem Namen ableiten (immer gleich für denselben Namen)
function faceFor(name) {
  if (FACES[name]) return FACES[name];
  const r = k => { let h = 2166136261 ^ (k * 2654435761); for (const ch of name + k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % 9973; };
  const fem = /a$|e$|i$|na$|ya$|ia$/i.test(name) && !/^(Ole|Rico|Lukas|Mats|Noah|Can|Kemal|Ferhat|Sven|Tim|Benno|Darius)$/.test(name);
  const styles = fem ? ['bob', 'long', 'pony', 'curly', 'side'] : ['buzz', 'slick', 'side', 'spiky', 'curly', 'bald'];
  const hairs = ['#1a120c', '#3a2414', '#6a4020', '#b07a3a', '#d8b060', '#2a1a2a', '#8a2a18'], acc = ['#ff3fa4', '#3fe0ff', '#ffb02e', '#7a5aff', '#3dff8a', '#ff5a3a'];
  return { skin: 'abcde'[r(1) % 5], style: styles[r(2) % styles.length], hair: hairs[r(3) % hairs.length], brow: ['calm', 'angry', 'sly', 'up'][r(4) % 4], mouth: ['smile', 'smirk', 'flat', 'grin'][r(5) % 4],
    beard: !fem && r(6) % 3 === 0 ? ['stubble', 'full', 'goatee'][r(7) % 3] : '', cap: r(8) % 6 === 0 ? acc[r(9) % 6] : '', glasses: r(10) % 7 === 0, earring: r(1) % 4 === 0 ? '#ffd34a' : '',
    lips: fem ? '#b04a5a' : '', lash: fem, jacket: ['#1b1830', '#2a2a36', '#3a1a2a', '#1a2a3a', '#2a3020'][r(2) % 5], collar: ['jacket', 'hoodie', 'turtle'][r(3) % 3], accent: acc[r(4) % 6] };
}
const faceImg = n => FACE_IMG[n] || (n === 'Anton' ? FACE_IMG['Der Graf'] : n === 'Der Graf' ? FACE_IMG.Anton : null);
const faceSvg = (name, uid) => faceImg(name) ? `<img class="face" src="${faceImg(name)}" alt="${name}">` : portrait(faceFor(name), uid);

const DRIVERS = [['Benno', 'Kurbel'], ['Sina', 'Funkel'], ['Darius', 'Blech'], ['Nele', 'Kupplung'], ['Ole', 'Rampe'], ['Yara', 'Glut'], ['Mats', 'Zylinder'], ['Ilka', 'Schlitz'],
  ['Kemal', 'Drehzahl'], ['Paula', 'Asphalt'], ['Rico', 'Querstand'], ['Dana', 'Leitplanke'], ['Ferhat', 'Kickdown'], ['Juna', 'Laterne'], ['Sven', 'Ölspur'], ['Merve', 'Blitzer'],
  ['Lukas', 'Abgas'], ['Ayla', 'Kreisel'], ['Tim', 'Kolben'], ['Rabia', 'Spurwechsel'], ['Noah', 'Zündung'], ['Lina', 'Nachtschicht'], ['Can', 'Gully'], ['Greta', 'Brücke']];
const SPOTS = ['Hafenrunde', 'Lagerhallen-Sprint', 'Tunnelstrecke', 'Brückenduell', 'Industriering', 'Nachtmarkt-Runde', 'Kanal-Sprint', 'Bahnhofsschleife'];
// Ortsnamen passend zum Renntyp: Runden heißen Runde/Ring/Schleife, Sprints Sprint/Strecke, Blitzer-Jagden nach Radar, Verfolgungen nach Flucht
const SPOT_NAMES = { sprint: ['Lagerhallen-Sprint', 'Kanal-Sprint', 'Tunnelstrecke', 'Brückensprint'], circuit: ['Hafenrunde', 'Industriering', 'Nachtmarkt-Runde', 'Bahnhofsschleife'],
  elim: ['Industriering', 'Hafenrunde', 'Bahnhofsschleife', 'Nachtmarkt-Runde'], speed: ['Blitzer-Allee', 'Radarkorridor', 'Stadtautobahn', 'Ringstraße'],
  time: ['Passstraße', 'Bergsee', 'Almweg', 'Gipfelkurven'], trial: ['Passstraße', 'Bergsee', 'Almweg', 'Gipfelkurven'], drag: ['Küstengerade', 'Strandautobahn'],
  pursuit: ['Fluchtroute', 'Hinterhof-Jagd', 'Stadtflucht', 'Nachtjagd'] };
const SKINDS = ['proto_hb', 'proto_sd', 'proto_cp', 'proto_rm', 'proto_su', 'proto_pk', 'proto_rd', 'proto_rs'];
// die ersten acht wie bisher (gespeicherte Siege bleiben gültig), danach die neuen Renntypen
const EV_TYPES = ['sprint', 'circuit', 'speed', 'time', 'sprint', 'circuit', 'speed', 'sprint', 'elim', 'trial', 'drag', 'pursuit'];
const EV_CACHE = {};
function streetRaces(t) {
  if (EV_CACHE[t]) return EV_CACHE[t];
  const out = [];
  for (let i = 0; i < EV_TYPES.length; i++) { const [name, nick] = DRIVERS[(t * 8 + i) % DRIVERS.length], k = (t * 3 + i) % 8, type = EV_TYPES[i], risk = (t + i) % 3;
    const e = { street: true, t, id: 's' + t + '_' + i, type, risk, spot: SPOT_NAMES[type][(t + i * 3) % SPOT_NAMES[type].length], name, nick, kind: SKINDS[k], color: PAINTS[(t * 5 + i * 7) % PAINTS.length],
      accent: 0x18181c, livery: i % 3, wing: i % 3 === 2 ? 2 : 0, rims: 'silber', max: 42.5 + t * 1.5 + (i % 3) * 1.4, acc: 0.85 + t * 0.026 + (i % 3) * 0.028,
      reward: Math.round((500 + t * 260 + (i % 4) * 150) * ({ circuit: 1.3, elim: 1.6, drag: 0.8, pursuit: 1.2 }[type] || 1) * (1 + (type === 'pursuit' ? 0 : risk) * 0.15) / 50) * 50, car: CAR_KINDS[SKINDS[k]].name,
      len: type === 'sprint' ? 22 + (i % 3) * 4 : type === 'time' || type === 'trial' ? 20 : 16, target: 0, pace: 26 + t * 1.2 };
    if (type === 'speed') e.target = kmh(27 + t * 1.4); // Durchschnitt an allen Blitzern
    out.push(e); }
  return EV_CACHE[t] = out;
}
const curRival = () => RIVALS[Math.min(SAVE.beaten, HL - 1)];
function qualOf() {
  const rv = curRival(), wins = (SAVE.sw[SAVE.beaten] || []).length, have = player.max, need = rv.max;
  return { rv, wins, have, need, fast: have >= need - 0.01, ready: wins >= QUAL_N && have >= need - 0.01 };
}
function goalText() {
  if (!SAVE.story) return '';
  if (SAVE.beaten >= HL) return '<b>Ziel erreicht:</b> Du bist die Nummer 1 der Heatlist.';
  const q = qualOf();
  if (q.wins < QUAL_N) return `<b>Nächstes Ziel:</b> ${QUAL_N - q.wins} Straßenrennen gewinnen, um ${q.rv.name} (#${q.rv.n}) herausfordern zu dürfen.`;
  if (!q.fast) return `<b>Nächstes Ziel:</b> Auto auf ${kmh(q.need)} km/h bringen (jetzt ${kmh(q.have)}). Garage → Tuning, oder ein schnelleres Auto kaufen.`;
  return `<b>Nächstes Ziel:</b> ${q.rv.name} „${q.rv.nick}“ (#${q.rv.n}) in der Heatlist herausfordern.`;
}
