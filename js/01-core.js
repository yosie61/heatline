const $ = id => document.getElementById(id);
function showError(t) { const e = document.getElementById('err'); if (e) { e.textContent = 'Fehler: ' + t + ' Bitte mach einen Screenshot davon.'; e.style.display = 'block'; } }
window.addEventListener('error', ev => showError(String(ev.message || ev.error || 'unbekannt').slice(0, 200)));
if (typeof THREE === 'undefined') { $('start').querySelector('p').textContent = 'Die 3D-Bibliothek konnte nicht geladen werden. Bitte Seite neu laden.'; throw new Error('three missing'); }

const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1400);
let DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = lin(0x160a26);
scene.fog = new THREE.FogExp2(FOG, 0.0062);
const camera = new THREE.PerspectiveCamera(66, 1, 0.1, 900);
function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
const world = new THREE.Group(); scene.add(world); let coneMeshRef = null;
const mirror = new THREE.Group(); mirror.scale.y = -1; scene.add(mirror);
const unit = new THREE.BoxGeometry(1, 1, 1), M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color();
const anis = renderer.capabilities.getMaxAnisotropy();
function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = anis; return t;
}

