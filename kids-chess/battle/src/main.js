import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { StylePass } from './style.js';
import { Actor } from './pieces.js';
import { FX } from './fx.js';
import { Sfx } from './audio.js';
import * as E from './engine.js';

/* global __WORKER_SRC__ */

// ------------------------------------------------------------------ settings
const SET = Object.assign({ style: 'retro', battles: true, speed: 'normal' }, JSON.parse(localStorage.getItem('battlechess.settings') || '{}'));
const saveSet = () => localStorage.setItem('battlechess.settings', JSON.stringify(SET));
const speedMul = () => (SET.speed === 'fast' ? 0.55 : 1);

// ------------------------------------------------------------------ renderer and scene
const isMobile = matchMedia('(pointer: coarse)').matches;
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#566173');
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 60);

scene.add(new THREE.HemisphereLight('#ffffff', '#5b5248', 1.05));
const sun = new THREE.DirectionalLight('#fff4e2', 2.3);
sun.position.set(4.5, 10, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
scene.add(sun);
const rim = new THREE.DirectionalLight('#c9d8ff', 0.7);
rim.position.set(-5, 4, -6);
scene.add(rim);

// ------------------------------------------------------------------ board
const TH = 0.08;
const sqPos = (r, c) => new THREE.Vector3(c - 3.5, TH, r - 3.5);
const tileMats = {
  light: new THREE.MeshStandardMaterial({ color: '#ebe1c6', roughness: 0.85 }),
  dark: new THREE.MeshStandardMaterial({ color: '#7f9169', roughness: 0.85 }),
  lightHi: new THREE.MeshStandardMaterial({ color: '#f6e98a', roughness: 0.85 }),
  darkHi: new THREE.MeshStandardMaterial({ color: '#bdb85c', roughness: 0.85 }),
  sel: new THREE.MeshStandardMaterial({ color: '#9fd3ff', roughness: 0.85 }),
};
const tiles = [];
const tileGeo = new THREE.BoxGeometry(0.985, TH, 0.985);
for (let r = 0; r < 8; r++) {
  tiles.push([]);
  for (let c = 0; c < 8; c++) {
    const m = new THREE.Mesh(tileGeo, (r + c) % 2 ? tileMats.dark : tileMats.light);
    m.position.set(c - 3.5, TH / 2, r - 3.5);
    m.receiveShadow = true;
    m.userData.sq = [r, c];
    scene.add(m);
    tiles[r].push(m);
  }
}
const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.32, 9.0), new THREE.MeshStandardMaterial({ color: '#6e4b2e', roughness: 0.7, flatShading: true }));
boardFrame.position.y = -0.16 + 0.001;
boardFrame.receiveShadow = true;
boardFrame.castShadow = true;
scene.add(boardFrame);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#4a5566', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.33;
ground.receiveShadow = true;
scene.add(ground);

// target markers: floating diamonds for empty squares, rings around pieces that can be captured
const markerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#7fc8ff', emissiveIntensity: 0.6, flatShading: true });
const ringMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff7a59', emissiveIntensity: 0.7, flatShading: true });
const markerHitGeo = new THREE.SphereGeometry(0.34, 8, 6);
const markerHitMat = new THREE.MeshBasicMaterial({ visible: false });
const markers = [];
for (let i = 0; i < 32; i++) {
  const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), markerMat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 6, 24), ringMat);
  const hit = new THREE.Mesh(markerHitGeo, markerHitMat);
  ring.rotation.x = Math.PI / 2;
  d.visible = ring.visible = hit.visible = false;
  scene.add(d, ring, hit);
  markers.push({ d, ring, hit });
}
const hintMarker = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), new THREE.MeshStandardMaterial({ color: '#fff7c0', emissive: '#ffcc33', emissiveIntensity: 0.9, flatShading: true }));
hintMarker.rotation.x = Math.PI;
hintMarker.visible = false;
scene.add(hintMarker);

// ------------------------------------------------------------------ post processing
const depthTex = new THREE.DepthTexture(1, 1);
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: depthTex });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const stylePass = new StylePass(camera);
composer.addPass(stylePass);
function applyStyle() {
  stylePass.uniforms.uMode.value = SET.style === 'retro' ? 1 : 0;
  document.body.classList.toggle('retro', SET.style === 'retro');
}
applyStyle();

// ------------------------------------------------------------------ camera rig
const canvasSize = () => ({ w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight });
const defaultEl = () => { const { w, h } = canvasSize(); return w < h ? 0.86 : 0.72; };
const view = { az: 0, el: defaultEl(), zoom: 1, targetAz: 0, targetEl: defaultEl(), targetZoom: 1, base: 12, side: 'w', battleZoom: 1 };
function fitCamera() {
  const { w, h } = canvasSize();
  camera.aspect = w / h;
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const ht = vt * camera.aspect;
  view.base = Math.max(5.5 / ht, 5.1 / vt);
  camera.updateProjectionMatrix();
}
const camBaseTarget = new THREE.Vector3(0, 0, 0.35);
const camTarget = new THREE.Vector3(0, 0, 0.35);
const camDesiredTarget = new THREE.Vector3(0, 0, 0.35);
function placeCamera(shake) {
  const d = view.base * view.zoom * view.battleZoom;
  const az = view.az + (view.side === 'b' ? Math.PI : 0);
  const tgt = camTarget.clone();
  camera.position.set(tgt.x + Math.sin(az) * Math.cos(view.el) * d, tgt.y + Math.sin(view.el) * d, tgt.z + Math.cos(az) * Math.cos(view.el) * d);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(tgt);
}
function resize() {
  const { w, h } = canvasSize();
  fitCamera();
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(w, h);
  stylePass.uniforms.uPixel.value = Math.max(1, Math.round(pixelRatio * (isMobile ? 1.5 : 1.5)));
}
window.addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ effects, sound, tweens
const overlay = document.getElementById('overlay');
const fx = new FX(scene, camera, overlay);
const sfx = new Sfx();
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* not supported */ } };

const tweens = [];
const linear = (p) => p;
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const easeOut = (p) => 1 - (1 - p) * (1 - p);
function tween(dur, fn, ease = easeInOut) {
  return new Promise((res) => tweens.push({ t: 0, dur: Math.max(0.001, dur * speedMul()), fn, ease, res }));
}
const wait = (s) => tween(s, () => {});

// ------------------------------------------------------------------ actors on the board
let actors = []; // 8x8 grid of Actor | null
const allActors = new Set();
function clearActors() {
  for (const a of allActors) { scene.remove(a.root); a.dispose(); }
  allActors.clear();
  actors = Array.from({ length: 8 }, () => Array(8).fill(null));
}
function spawnActor(p, r, c, pop = false) {
  const a = new Actor(p.t, p.col);
  a.root.position.copy(sqPos(r, c));
  scene.add(a.root);
  allActors.add(a);
  actors[r][c] = a;
  if (pop) {
    a.root.scale.setScalar(0.01);
    const delay = Math.random() * 0.4;
    tween(0.35 + delay, (p) => a.root.scale.setScalar(Math.max(0.01, p < delay / (0.35 + delay) ? 0.01 : easeOut((p * (0.35 + delay) - delay) / 0.35) * 1.08 - Math.max(0, p - 0.9) * 0.8)), linear);
  }
  return a;
}
function syncActors(state, pop = false) {
  clearActors();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (state.board[r][c]) spawnActor(state.board[r][c], r, c, pop);
  scene.updateMatrixWorld(true);
}
function removeActor(a) {
  scene.remove(a.root);
  allActors.delete(a);
  a.dispose();
}
const faceAngle = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const chest = (a) => a.root.position.clone().add(new THREE.Vector3(0, a.rig.height * 0.6 + a.lift, 0));

// ------------------------------------------------------------------ movement and battle choreography
async function walkTo(a, to, speed = 2.1) {
  const from = a.root.position.clone();
  const dist = from.distanceTo(to);
  if (dist < 0.01) return;
  a.facing = faceAngle(from, to);
  await wait(0.15);
  a.walking = 1;
  let steps = 0;
  await tween(Math.max(0.4, dist / speed), (p) => {
    a.root.position.lerpVectors(from, to, p);
    const s = Math.floor(p * dist * 3.2);
    if (s !== steps) { steps = s; sfx.step(); }
  }, linear);
  a.walking = 0;
}
async function hopTo(a, to) {
  const from = a.root.position.clone();
  a.facing = faceAngle(from, to);
  await wait(0.15);
  a.set('body', 0.25, 0, 0);
  a.lift = -0.03;
  await wait(0.12);
  sfx.boing();
  a.set('legL', -1.1);
  a.set('legR', -0.6);
  a.set('armL', -2.4, 0, -0.4);
  const dur = 0.42 + from.distanceTo(to) * 0.1;
  await tween(dur, (p) => {
    a.root.position.lerpVectors(from, to, p);
    a.lift = Math.sin(p * Math.PI) * 0.85;
  }, linear);
  a.lift = 0;
  a.clear('legL', 'legR', 'armL');
  a.set('body', 0.3, 0, 0);
  sfx.step();
  fx.poof(a.root.position, 5);
  await wait(0.12);
  a.clear('body');
}
function lunge(a, dir, dist, dur) {
  const start = a.root.position.clone();
  return tween(dur, (p) => a.root.position.copy(start).addScaledVector(dir, Math.sin(p * Math.PI) * dist), linear);
}
function hit(v, dir, word, power = 1, sound = 'bonk') {
  v.setFlash(1.2);
  v.rate = 26;
  v.set('body', -0.55 * power, 0, (Math.random() - 0.5) * 0.4);
  const start = v.root.position.clone();
  tween(0.18, (p) => v.root.position.copy(start).addScaledVector(dir, Math.sin(p * Math.PI) * 0.1 * power), linear);
  setTimeout(() => { v.clear('body'); v.rate = 14; }, 220 * speedMul());
  fx.sparks(chest(v), 10 + Math.round(power * 6));
  fx.word(word, chest(v).add(new THREE.Vector3(0, 0.45, 0)), power > 0.9 ? 'big' : '');
  fx.kick(0.05 * power);
  sfx[sound]();
  buzz(30 + power * 25);
}

const ATTACKS = {
  async p(a, v, dir) {
    a.rate = 20;
    a.set('weapon', Math.PI);
    for (let i = 0; i < 2; i++) {
      a.set('armR', -1.15, 0, 0.1);
      a.set('body', -0.18);
      await wait(0.24);
      sfx.whoosh();
      a.set('armR', -1.62, 0, 0.02);
      a.set('body', 0.28);
      lunge(a, dir, 0.16, 0.22);
      await wait(0.1);
      hit(v, dir, i ? '푹!' : '콕!', 0.75, 'bonk');
      await wait(0.28);
    }
  },
  async n(a, v, dir) {
    a.rate = 16;
    a.set('weapon', Math.PI);
    a.set('armR', -2.95, 0, 0.15);
    a.set('body', -0.22);
    await wait(0.38);
    sfx.whoosh();
    a.rate = 30;
    a.set('armR', -0.75, 0, -0.1);
    a.set('body', 0.38);
    lunge(a, dir, 0.14, 0.2);
    await wait(0.09);
    hit(v, dir, '쨍!', 1, 'clash');
    await wait(0.32);
    a.rate = 20;
    a.set('armR', -1.5, 0, 1.25);
    a.set('body', -0.1, 0.5);
    await wait(0.22);
    sfx.whoosh();
    a.rate = 30;
    a.set('armR', -1.5, 0, -0.7);
    a.set('body', 0.15, -0.6);
    await wait(0.08);
    hit(v, dir, '챙!', 0.9, 'clash');
    await wait(0.3);
  },
  async b(a, v, dir) {
    a.rate = 18;
    a.set('weapon', Math.PI);
    a.set('armR', -2.6, 0, 0.2);
    const f0 = a.facing;
    sfx.magic();
    await tween(0.5, (p) => { a.facing = f0 + p * Math.PI * 2; a.lift = Math.sin(p * Math.PI) * 0.2; });
    a.facing = f0;
    a.lift = 0;
    a.rate = 30;
    a.set('armR', -0.85, 0, 0);
    a.set('body', 0.35);
    await wait(0.1);
    hit(v, dir, '뿅!', 1, 'bonk');
    fx.sparks(chest(v).add(new THREE.Vector3(0, 0.3, 0)), 16);
    await wait(0.4);
  },
  async r(a, v, dir) {
    a.rate = 18;
    a.set('armR', -2.9, 0, 0.3);
    a.set('armL', -2.9, 0, -0.3);
    a.set('body', 0.2);
    await wait(0.2);
    a.set('body', -0.1);
    await tween(0.3, (p) => { a.lift = p * 0.75; }, easeOut);
    await tween(0.12, (p) => { a.lift = 0.75 * (1 - p); }, (p) => p * p);
    a.lift = 0;
    a.set('armR', -1.0, 0, 0.3);
    a.set('armL', -1.0, 0, -0.3);
    fx.kick(0.28);
    fx.poof(a.root.position.clone().addScaledVector(dir, 0.3), 12);
    sfx.thud();
    hit(v, dir, '쿵!', 1.2, 'bonk');
    tween(0.4, (p) => { v.lift = Math.sin(p * Math.PI) * 0.3; });
    await wait(0.42);
    a.clear('armL');
    a.rate = 30;
    a.set('armR', -1.6, 0, 0);
    lunge(a, dir, 0.18, 0.2);
    await wait(0.09);
    hit(v, dir, '퍽!', 0.8, 'bonk');
    await wait(0.3);
  },
  async q(a, v, dir) {
    a.rate = 16;
    a.set('weapon', Math.PI);
    a.set('armR', -2.7, 0, 0.3);
    a.set('armL', -2.2, 0, -0.5);
    sfx.magic();
    await wait(0.45);
    a.set('armR', -1.55, 0, 0);
    a.set('armL', -0.4, 0, -0.3);
    await wait(0.2);
    const tip = new THREE.Vector3();
    a.rig.weaponTip.getWorldPosition(tip);
    sfx.zap();
    await fx.bolt(tip, chest(v), 0.35 * speedMul());
    hit(v, dir, '반짝!', 1.1, 'magic');
    const f0 = v.facing;
    await tween(0.5, (p) => { v.facing = f0 + p * Math.PI * 2; v.lift = Math.sin(p * Math.PI) * 0.15; });
    v.facing = f0;
    v.lift = 0;
  },
  async k(a, v, dir) {
    a.rate = 18;
    a.set('weapon', Math.PI);
    a.set('armR', -1.45, 0, 1.3);
    a.set('body', 0, 0.45);
    await wait(0.3);
    sfx.whoosh();
    a.rate = 30;
    a.set('armR', -1.45, 0, -0.6);
    a.set('body', 0.1, -0.5);
    await wait(0.09);
    hit(v, dir, '꽝!', 1, 'bonk');
    await wait(0.3);
    a.rate = 18;
    a.set('armR', -2.9, 0, 0.1);
    a.set('body', -0.2, 0);
    await wait(0.28);
    a.rate = 30;
    a.set('armR', -0.8, 0, 0);
    a.set('body', 0.3, 0);
    await wait(0.09);
    hit(v, dir, '쿵!', 1, 'bonk');
    await wait(0.3);
  },
};

async function defeat(v) {
  v.rate = 10;
  fx.dizzy(v, 0.95 * speedMul());
  await tween(0.95, (p) => { v.set('body', -0.1, 0, Math.sin(p * 22) * 0.18); });
  v.set('body', -1.5, 0, 0);
  await wait(0.35);
  sfx.thud();
  fx.kick(0.06);
  await wait(0.25);
  sfx.poof();
  fx.poof(v.root.position.clone().add(new THREE.Vector3(0, 0.15, 0)), 22);
  await tween(0.28, (p) => v.root.scale.setScalar(Math.max(0.01, 1 - p)), linear);
  removeActor(v);
}

async function quickCapture(a, v, to) {
  await (a.type === 'n' ? hopTo(a, to) : walkTo(a, to.clone().addScaledVector(to.clone().sub(a.root.position).setY(0).normalize(), -0.45)));
  sfx.poof();
  fx.poof(v.root.position, 16);
  fx.word('뿅!', chest(v));
  removeActor(v);
  if (a.type !== 'n') await walkTo(a, to);
}

let inBattle = false;
async function battle(a, v, to) {
  const victimPos = v.root.position.clone();
  if (!SET.battles) return quickCapture(a, v, to);
  const dir = victimPos.clone().sub(a.root.position).setY(0).normalize();
  const approach = victimPos.clone().addScaledVector(dir, -0.62);
  inBattle = true;
  camDesiredTarget.set(victimPos.x * 0.45, 0.25, victimPos.z * 0.45);
  try {
    if (a.type === 'n') await hopTo(a, approach);
    else await walkTo(a, approach);
    a.facing = faceAngle(a.root.position, victimPos);
    v.facing = faceAngle(victimPos, a.root.position);
    fx.word('!', chest(v).add(new THREE.Vector3(0, 0.5, 0)), 'alert');
    tween(0.25, (p) => { v.lift = Math.sin(p * Math.PI) * 0.12; });
    await wait(0.35);
    await ATTACKS[a.type](a, v, dir);
    a.clear();
    a.rate = 14;
    await defeat(v);
    await walkTo(a, to, 1.7);
  } finally {
    inBattle = false;
  }
}

async function promote(a, type) {
  fx.beam(a.root.position, 1.3 * speedMul());
  sfx.promote();
  const f0 = a.facing;
  await tween(0.4, (p) => { a.root.scale.setScalar(Math.max(0.01, 1 - p)); a.facing = f0 + p * Math.PI * 3; }, linear);
  a.build(type);
  fx.sparks(chest(a), 20);
  await tween(0.45, (p) => { a.root.scale.setScalar(Math.max(0.01, easeOut(p) * 1.12 - Math.max(0, p - 0.8) * 0.6)); a.facing = f0 + Math.PI * 3 + p * Math.PI; }, linear);
  a.root.scale.setScalar(1);
  a.facing = f0;
  a.happy = true;
  await wait(0.8);
  a.happy = false;
}

// Animate a legal move m on the current board (before the engine applies it).
async function animateMove(m, state) {
  const [fr, fc] = m.from;
  const [tr, tc] = m.to;
  const a = actors[fr][fc];
  const to = sqPos(tr, tc);
  actors[fr][fc] = null;
  if (m.castle) {
    const rc = m.castle === 'K' ? 7 : 0;
    const nc = m.castle === 'K' ? 5 : 3;
    const rook = actors[fr][rc];
    actors[fr][rc] = null;
    const kingWalk = walkTo(a, to, 1.6);
    await wait(0.35);
    await Promise.all([kingWalk, walkTo(rook, sqPos(fr, nc), 1.6)]);
    actors[fr][nc] = rook;
    rook.facing = rook.restFacing;
    fx.word('캐슬링!', chest(a).add(new THREE.Vector3(0, 0.5, 0)));
  } else if (m.capture) {
    const vr = m.ep ? fr : tr;
    const v = actors[vr][tc];
    actors[vr][tc] = null;
    if (v) await battle(a, v, to);
    else await walkTo(a, to);
  } else if (a.type === 'n') {
    await hopTo(a, to);
  } else {
    await walkTo(a, to);
  }
  actors[tr][tc] = a;
  a.root.position.copy(to);
  a.facing = a.restFacing;
  if (m.promotion) await promote(a, m.promotion);
  void state;
}

// ------------------------------------------------------------------ AI worker (falls back to main thread)
let worker = null;
let reqId = 0;
const pending = new Map();
try {
  worker = new Worker(URL.createObjectURL(new Blob([__WORKER_SRC__], { type: 'text/javascript' })));
  worker.onmessage = (e) => {
    const r = pending.get(e.data.id);
    if (r) { pending.delete(e.data.id); r(e.data.move || null); }
  };
  worker.onerror = () => {
    worker = null;
    for (const [id, r] of pending) { pending.delete(id); r(undefined); }
  };
} catch (e) {
  worker = null;
}
function localAI(kind, state, level) {
  if (kind === 'move') return E.aiMove(state, level);
  const s = E.scoreMoves(state, 2);
  return s.length ? s[0].m : null;
}
function askAI(kind, state, level) {
  return new Promise((resolve) => {
    if (!worker) { setTimeout(() => resolve(localAI(kind, state, level)), 30); return; }
    const id = ++reqId;
    pending.set(id, (mv) => resolve(mv === undefined ? localAI(kind, state, level) : mv));
    worker.postMessage({ id, kind, state, level });
  });
}

// ------------------------------------------------------------------ game controller
const ui = {
  status: document.getElementById('status'),
  oppFace: document.getElementById('opp-face'),
  oppName: document.getElementById('opp-name'),
  caught: document.getElementById('caught'),
  clock: document.getElementById('clock'),
  start: document.getElementById('dlg-start'),
  promo: document.getElementById('dlg-promo'),
  end: document.getElementById('dlg-end'),
  endTitle: document.getElementById('end-title'),
  endSub: document.getElementById('end-sub'),
  levels: document.getElementById('levels'),
};
let GM = null;
let aiTimer = null;
let selectedActor = null;
let level = +(localStorage.getItem('battlechess.level') || 1);
let humanColor = localStorage.getItem('battlechess.color') || 'w';
const GLYPH = { p: '♟\uFE0E', n: '♞\uFE0E', b: '♝\uFE0E', r: '♜\uFE0E', q: '♛\uFE0E', k: '♚\uFE0E' };
const NAME = { p: '병사', n: '기사', b: '비숍', r: '성탑', q: '여왕', k: '왕' };
const colName = (c) => (c === 'w' ? '흰 말' : '검은 말');

function newGame() {
  if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
  const lv = E.LEVELS.find((l) => l.id === level) || E.LEVELS[0];
  const vs2p = level === 0;
  GM = { state: E.startState(), posCounts: {}, hist: [], lv, level, vs2p, human: vs2p ? 'w' : humanColor, busy: false, ended: false, sel: null, targets: [], last: null };
  GM.posCounts[E.posKey(GM.state)] = 1;
  view.side = vs2p ? 'w' : GM.human;
  view.targetAz = 0;
  view.targetEl = defaultEl();
  syncActors(GM.state, true);
  setLast(null);
  hideMarkers();
  hintMarker.visible = false;
  ui.oppFace.textContent = vs2p ? '👭' : lv.face;
  ui.oppName.textContent = vs2p ? '친구랑' : lv.nm;
  updateCaught();
  setStatus();
  const g = GM;
  if (!GM.vs2p && GM.human === 'b') aiTimer = setTimeout(() => { aiTimer = null; if (g === GM && !g.ended && !g.busy && g.state.turn !== g.human) aiTurn(); }, 900);
}

function setStatus(extra) {
  if (!GM) return;
  const turn = GM.state.turn;
  let t;
  if (GM.ended) t = '게임 끝';
  else if (GM.thinking) t = `${GM.lv.face} ${GM.lv.nm}가 생각하는 중...`;
  else if (GM.vs2p) t = `${colName(turn)} 차례`;
  else t = turn === GM.human ? '내 차례예요. 말을 눌러 보세요' : `${GM.lv.nm} 차례`;
  ui.status.textContent = extra ? `${extra}  ${t}` : t;
}
function updateCaught() {
  const by = { w: [], b: [] };
  for (const h of GM.hist) if (h.cap) by[h.mover].push(h.cap);
  const fmt = (list) => list.sort().map((t) => GLYPH[t]).join('');
  ui.caught.innerHTML = `<span class="w">${fmt(by.w)}</span><span class="b">${fmt(by.b)}</span>`;
}
function setLast(m) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) tiles[r][c].material = (r + c) % 2 ? tileMats.dark : tileMats.light;
  if (!m) return;
  for (const [r, c] of [m.from, m.to]) tiles[r][c].material = (r + c) % 2 ? tileMats.darkHi : tileMats.lightHi;
}
function hideMarkers() {
  for (const mk of markers) {
    mk.d.visible = mk.ring.visible = mk.hit.visible = false;
    mk.hit.userData.sq = null;
  }
}
function showTargets(targets) {
  hideMarkers();
  const seen = new Set();
  let i = 0;
  for (const m of targets) {
    const key = m.to.join();
    if (seen.has(key) || i >= markers.length) continue;
    seen.add(key);
    const p = sqPos(m.to[0], m.to[1]);
    const mk = markers[i++];
    mk.hit.visible = true;
    mk.hit.userData.sq = [m.to[0], m.to[1]];
    if (m.capture && !m.ep) {
      mk.ring.visible = true;
      mk.ring.position.set(p.x, TH + 0.04, p.z);
      mk.hit.position.set(p.x, TH + 0.16, p.z);
    } else {
      mk.d.visible = true;
      mk.d.position.set(p.x, 0.32, p.z);
      mk.d.userData.base = 0.32;
      mk.hit.position.set(p.x, 0.28, p.z);
    }
    mk.hit.updateMatrixWorld(true);
  }
}
function deselect() {
  if (selectedActor) { selectedActor.happy = false; selectedActor.facing = selectedActor.restFacing; }
  selectedActor = null;
  GM.sel = null;
  GM.targets = [];
  hideMarkers();
  setLast(GM.last);
}
function canPick() {
  return GM && !GM.busy && !GM.ended && (GM.vs2p || GM.state.turn === GM.human);
}

function onSquare(r, c) {
  sfx.unlock();
  if (!canPick()) return;
  hintMarker.visible = false;
  const hitMove = GM.targets.filter((m) => m.to[0] === r && m.to[1] === c);
  if (hitMove.length) {
    if (hitMove.some((m) => m.promotion)) {
      askPromotion(GM.state.turn).then((t) => play(hitMove.find((m) => m.promotion === t)));
    } else play(hitMove[0]);
    return;
  }
  const p = GM.state.board[r][c];
  if (p && p.col === GM.state.turn) {
    deselect();
    GM.sel = [r, c];
    GM.targets = E.legalMoves(GM.state).filter((m) => m.from[0] === r && m.from[1] === c);
    selectedActor = actors[r][c];
    if (selectedActor) {
      selectedActor.happy = true;
      selectedActor.facing = faceAngle(selectedActor.root.position, camera.position);
    }
    tiles[r][c].material = tileMats.sel;
    showTargets(GM.targets);
    sfx.select();
    if (!GM.targets.length) setStatus('이 말은 지금 움직일 수 없어요.');
    else setStatus(`${NAME[p.t]} 선택!`);
  } else if (GM.sel) {
    deselect();
    setStatus();
  }
}

async function play(m) {
  const g = GM;
  deselect();
  g.busy = true;
  const mover = g.state.turn;
  const capType = m.ep ? 'p' : (g.state.board[m.to[0]][m.to[1]] || {}).t || null;
  g.hist.push({ state: JSON.stringify(g.state), pc: JSON.stringify(g.posCounts), last: g.last, mover, cap: capType });
  setStatus();
  try {
    await animateMove(m, g.state);
  } catch (err) {
    if (g === GM) {
      syncActors(g.state);
      g.busy = false;
    }
    throw err;
  }
  if (g !== GM) return; // a new game started meanwhile
  g.state = E.makeMove(g.state, m);
  g.last = m;
  const key = E.posKey(g.state);
  g.posCounts[key] = (g.posCounts[key] || 0) + 1;
  setLast(m);
  updateCaught();
  const res = E.gameResult(g.state, g.posCounts);
  if (res.over) { g.busy = false; await endGame(res); return; }
  if (res.reason === 'check') await announceCheck();
  g.busy = false;
  setStatus(res.reason === 'check' ? '체크!' : '');
  if (!g.vs2p && g.state.turn !== g.human) aiTurn();
}

async function announceCheck() {
  const k = E.findKing(GM.state.board, GM.state.turn);
  const a = k && actors[k.r][k.c];
  sfx.check();
  buzz(60);
  if (!a) return;
  fx.word('체크!', chest(a).add(new THREE.Vector3(0, 0.6, 0)), 'big alert');
  a.rate = 22;
  await tween(0.6, (p) => a.set('head', 0, Math.sin(p * 25) * 0.5, 0));
  a.clear('head');
  a.rate = 14;
}

async function aiTurn() {
  const g = GM;
  if (!g || g.ended || g.busy) return;
  g.busy = true;
  g.thinking = true;
  setStatus();
  const t0 = performance.now();
  const m = await askAI('move', g.state, g.level);
  const left = 650 - (performance.now() - t0);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
  if (g !== GM) return;
  g.thinking = false;
  if (!m) { g.busy = false; return; }
  g.busy = false;
  await play(m);
}

function askPromotion(col) {
  return new Promise((resolve) => {
    ui.promo.querySelectorAll('button').forEach((b) => {
      b.textContent = `${GLYPH[b.dataset.t]} ${NAME[b.dataset.t]}`;
      b.onclick = () => { ui.promo.classList.remove('show'); resolve(b.dataset.t); };
    });
    ui.promo.dataset.col = col;
    ui.promo.classList.add('show');
  });
}

async function endGame(res) {
  const g = GM;
  g.ended = true;
  setStatus();
  let title = '비겼어요!';
  let sub = '멋진 대국이었어요.';
  const loser = g.state.turn;
  if (res.reason === 'checkmate') {
    const k = E.findKing(g.state.board, loser);
    const ka = k && actors[k.r][k.c];
    if (ka) {
      fx.word('체크메이트!', chest(ka).add(new THREE.Vector3(0, 0.6, 0)), 'big alert');
      fx.dizzy(ka, 1.4);
      await wait(1.0);
      ka.set('body', -1.5, 0, 0.2);
      sfx.thud();
      fx.kick(0.15);
    }
    for (const a of allActors) if (a.col !== loser) a.happy = true;
    const humanWon = g.vs2p ? null : loser !== g.human;
    if (g.vs2p) { title = `${colName(loser === 'w' ? 'b' : 'w')} 승리!`; sub = '체크메이트! 둘 다 정말 잘했어요.'; sfx.win(); }
    else if (humanWon) { title = '이겼어요! 🎉'; sub = `${g.lv.nm}를 체크메이트로 이겼어요!`; sfx.win(); }
    else { title = '아쉬워요!'; sub = `${g.lv.nm}가 이겼어요. 다시 도전해 볼까요?`; sfx.lose(); }
  } else {
    sub = { stalemate: '스테일메이트: 둘 곳이 없어서 비겼어요.', material: '남은 말로는 외통을 만들 수 없어서 비겼어요.', fifty: '50수 동안 잡기도 폰 이동도 없어서 비겼어요.', repetition: '같은 모양이 3번 나와서 비겼어요.' }[res.reason] || sub;
    sfx.draw();
  }
  await wait(1.2);
  ui.endTitle.textContent = title;
  ui.endSub.textContent = sub;
  ui.end.classList.add('show');
}

function undo() {
  if (!GM || GM.busy || GM.hist.length === 0) return;
  let n = GM.vs2p ? 1 : 2;
  if (!GM.vs2p && GM.hist.length && GM.hist[GM.hist.length - 1].mover === GM.human) n = 1;
  let h;
  for (let i = 0; i < n && GM.hist.length; i++) h = GM.hist.pop();
  if (!GM.vs2p && h.mover !== GM.human && GM.hist.length === 0 && GM.human === 'b') {
    // only the AI's first move is left: keep it
    GM.hist.push(h);
    return;
  }
  GM.state = JSON.parse(h.state);
  GM.posCounts = JSON.parse(h.pc);
  GM.last = h.last;
  GM.ended = false;
  ui.end.classList.remove('show');
  syncActors(GM.state);
  deselect();
  updateCaught();
  setStatus('한 수 물렀어요.');
  fx.poof(new THREE.Vector3(0, 0.2, 0), 1);
}

async function hint() {
  if (!canPick()) return;
  GM.busy = true;
  setStatus('힌트를 찾는 중...');
  const m = await askAI('hint', GM.state, 2);
  GM.busy = false;
  if (!m) return;
  const a = actors[m.from[0]][m.from[1]];
  const p = sqPos(m.to[0], m.to[1]);
  hintMarker.position.set(p.x, 0.75, p.z);
  hintMarker.visible = true;
  onSquare(m.from[0], m.from[1]);
  if (a) fx.word('나요!', chest(a).add(new THREE.Vector3(0, 0.5, 0)));
  setStatus('반짝이는 말을 화살표 칸으로 옮겨 봐요.');
}

// ------------------------------------------------------------------ input: tap to play, drag to orbit, pinch to zoom
const raycaster = new THREE.Raycaster();
const pointers = new Map();
let pinch0 = 0;
let zoom0 = 1;
function actorSq(a) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (actors[r][c] === a) return [r, c];
  return null;
}
function hasLegalMove(r, c) {
  if (!GM) return false;
  const p = GM.state.board[r][c];
  if (!p || p.col !== GM.state.turn) return false;
  return E.legalMoves(GM.state).some((m) => m.from[0] === r && m.from[1] === c);
}
function pick(x, y) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const ndc = new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);

  const th = raycaster.intersectObjects(tiles.flat(), false);
  const tileSq = th.length ? th[0].object.userData.sq : null;

  // 1) When a piece is selected, prioritize its legal destinations (markers, capturable enemies, target tiles)
  if (GM && GM.sel && GM.targets.length) {
    const isTarget = (r, c) => GM.targets.some((m) => m.to[0] === r && m.to[1] === c);

    const activeMarkers = markers.filter((mk) => mk.hit.visible).map((mk) => mk.hit);
    if (activeMarkers.length) {
      const mh = raycaster.intersectObjects(activeMarkers, false);
      if (mh.length && mh[0].object.userData.sq) return mh[0].object.userData.sq;
    }

    const capHits = [];
    for (const m of GM.targets) {
      if (!m.capture) continue;
      const vr = m.ep ? m.from[0] : m.to[0];
      const va = actors[vr][m.to[1]];
      if (va) capHits.push({ hit: va.hit, sq: m.to });
    }
    if (capHits.length) {
      const ch = raycaster.intersectObjects(capHits.map((c) => c.hit), false);
      if (ch.length) {
        const found = capHits.find((c) => c.hit === ch[0].object);
        if (found) return found.sq;
      }
    }

    if (tileSq && isTarget(tileSq[0], tileSq[1])) return tileSq;
  }

  // 2) Piece selection: prevent tall/immovable pieces from stealing taps aimed at pieces behind/in front of them
  const turn = GM ? GM.state.turn : null;
  const hits = raycaster.intersectObjects([...allActors].map((a) => a.hit), false);
  const hitInfo = [];
  for (const h of hits) {
    const a = h.object.userData.actor;
    const sq = actorSq(a);
    if (!sq) continue;
    if (hitInfo.some((item) => item.sq[0] === sq[0] && item.sq[1] === sq[1])) continue;
    hitInfo.push({ sq, actor: a, localY: h.point.y - TH });
  }

  if (tileSq && GM) {
    const tp = GM.state.board[tileSq[0]][tileSq[1]];
    if (tp && tp.col === turn) {
      if (!hitInfo.length) return tileSq;
      const first = hitInfo[0];
      if (first.sq[0] === tileSq[0] && first.sq[1] === tileSq[1]) return tileSq;
      const firstMovable = hasLegalMove(first.sq[0], first.sq[1]);
      const tileMovable = hasLegalMove(tileSq[0], tileSq[1]);
      if ((tileMovable && !firstMovable) || first.localY > first.actor.rig.height * 0.5) return tileSq;
    }
  }

  if (hitInfo.length) {
    const first = hitInfo[0];
    if (!hasLegalMove(first.sq[0], first.sq[1])) {
      const movableOwn = hitInfo.find((h) => hasLegalMove(h.sq[0], h.sq[1]));
      if (movableOwn) return movableOwn.sq;
    }
    return first.sq;
  }

  return tileSq;
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
    zoom0 = view.targetZoom;
    for (const p of pointers.values()) p.moved = true;
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > (isMobile ? 14 : 10)) p.moved = true;
  if (pointers.size === 1 && p.moved) {
    view.targetAz = THREE.MathUtils.clamp(view.targetAz - dx * 0.006, -0.9, 0.9);
    view.targetEl = THREE.MathUtils.clamp(view.targetEl + dy * 0.004, 0.55, 1.35);
  } else if (pointers.size === 2 && pinch0 > 0) {
    const [a, b] = [...pointers.values()];
    view.targetZoom = THREE.MathUtils.clamp(zoom0 * (pinch0 / Math.hypot(a.x - b.x, a.y - b.y)), 0.6, 1.35);
  }
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch0 = 0;
  if (e.type === 'pointerup' && !p.moved && performance.now() - p.t < 700) {
    const sq = pick(e.clientX, e.clientY);
    if (sq) onSquare(sq[0], sq[1]);
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.targetZoom = THREE.MathUtils.clamp(view.targetZoom + e.deltaY * 0.0008, 0.6, 1.35); }, { passive: false });
window.addEventListener('blur', () => pointers.clear());
window.addEventListener('app-pause', () => { pointers.clear(); if (sfx.ctx) sfx.ctx.suspend(); });
window.addEventListener('app-resume', () => { if (sfx.ctx && sfx.on) sfx.ctx.resume(); });

// ------------------------------------------------------------------ menus and dialogs
const $ = (id) => document.getElementById(id);
function syncButtons() {
  $('btn-style').textContent = SET.style === 'retro' ? '화면: 1988' : '화면: 컬러';
  $('btn-sound').textContent = sfx.on ? '소리: 켬' : '소리: 끔';
  $('opt-style').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === SET.style));
  $('opt-color').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === humanColor));
  $('opt-battle').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(SET.battles)));
  $('opt-speed').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === SET.speed));
  ui.levels.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.id === level));
}
ui.levels.innerHTML = E.LEVELS.map((l) => `<button data-id="${l.id}"><span class="face">${l.face}</span><b>${l.nm}</b><small>${l.ds}</small></button>`).join('');
ui.levels.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  level = +b.dataset.id;
  localStorage.setItem('battlechess.level', level);
  sfx.unlock();
  sfx.select();
  syncButtons();
});
function optGroup(id, fn) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    fn(b.dataset.v);
    sfx.unlock();
    sfx.select();
    syncButtons();
  });
}
optGroup('opt-style', (v) => { SET.style = v; saveSet(); applyStyle(); });
optGroup('opt-color', (v) => { humanColor = v; localStorage.setItem('battlechess.color', v); });
optGroup('opt-battle', (v) => { SET.battles = v === 'true'; saveSet(); });
optGroup('opt-speed', (v) => { SET.speed = v; saveSet(); });
$('btn-go').addEventListener('click', () => {
  sfx.unlock();
  ui.start.classList.remove('show');
  document.body.classList.add('playing');
  newGame();
});
$('btn-new').addEventListener('click', () => { if (GM && GM.busy) return; ui.end.classList.remove('show'); syncButtons(); ui.start.classList.add('show'); });
$('btn-again').addEventListener('click', () => { ui.end.classList.remove('show'); newGame(); });
$('btn-menu').addEventListener('click', () => { ui.end.classList.remove('show'); syncButtons(); ui.start.classList.add('show'); });
$('btn-undo').addEventListener('click', undo);
$('btn-hint').addEventListener('click', hint);
$('btn-style').addEventListener('click', () => { SET.style = SET.style === 'retro' ? 'color' : 'retro'; saveSet(); applyStyle(); syncButtons(); });
$('btn-sound').addEventListener('click', () => { sfx.unlock(); sfx.setOn(!sfx.on); syncButtons(); });
$('btn-view').addEventListener('click', () => { view.targetAz = 0; view.targetEl = view.targetEl > 1.05 ? defaultEl() : 1.24; view.targetZoom = 1; });
syncButtons();

function tickClock() {
  const d = new Date();
  const h = d.getHours();
  ui.clock.textContent = `${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}`;
}
tickClock();
setInterval(tickClock, 10000);

// idle board behind the start window
GM = { state: E.startState(), posCounts: {}, hist: [], lv: E.LEVELS[0], level: 1, vs2p: false, human: 'w', busy: true, ended: false, sel: null, targets: [], last: null };
syncActors(GM.state, true);

// ------------------------------------------------------------------ main loop
const timer = new THREE.Timer();
timer.connect(document);
let frameTimes = [];
let downgrades = 0;
function frame(now) {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const p = Math.min(1, tw.t / tw.dur);
    tw.fn(tw.ease(p));
    if (p >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  for (const a of allActors) a.update(dt, t);
  fx.update(dt, t);
  for (const mk of markers) if (mk.d.visible) { mk.d.rotation.y = t * 2; mk.d.position.y = 0.32 + Math.sin(t * 4) * 0.05; }
  for (const mk of markers) if (mk.ring.visible) mk.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
  if (hintMarker.visible) { hintMarker.position.y = 0.75 + Math.sin(t * 5) * 0.08; hintMarker.rotation.y = t * 2; }
  const idle = !document.body.classList.contains('playing');
  if (idle) view.targetAz = Math.sin(t * 0.15) * 0.5;
  const k = 1 - Math.exp(-6 * dt);
  view.az += (view.targetAz - view.az) * k;
  view.el += (view.targetEl - view.el) * k;
  view.zoom += (view.targetZoom - view.zoom) * k;
  const bzTarget = inBattle ? 0.8 : 1;
  view.battleZoom += (bzTarget - view.battleZoom) * (1 - Math.exp(-4.5 * dt));
  if (!inBattle) camDesiredTarget.set(0, 0, view.side === 'b' ? -camBaseTarget.z : camBaseTarget.z);
  camTarget.lerp(camDesiredTarget, 1 - Math.exp(-4.5 * dt));
  placeCamera(fx.shake);
  composer.render(dt);

  frameTimes.push(dt);
  if (frameTimes.length >= 90) {
    const avg = frameTimes.reduce((s, v) => s + v, 0) / frameTimes.length;
    frameTimes = [];
    if (adaptive && avg > 0.026 && pixelRatio > 1 && downgrades < 3) { pixelRatio = Math.max(1, pixelRatio * 0.8); downgrades++; resize(); }
  }
  requestAnimationFrame(frame);
}
const adaptive = !location.search.includes('noadapt');
requestAnimationFrame(frame);

// hooks for automated checks
window.__chess = {
  get: () => ({ turn: GM.state.turn, busy: GM.busy, ended: GM.ended, hist: GM.hist.length, actors: allActors.size, pieces: GM.state.board.flat().filter(Boolean).length, status: ui.status.textContent, worker: !!worker }),
  tap: (r, c) => onSquare(r, c),
  uci: (s) => { const m = E.legalMoves(GM.state).find((x) => E.moveUci(x) === s.slice(0, 4) && (!x.promotion || x.promotion === (s[4] || 'q'))); if (m) play(m); return !!m; },
  load: (fen, human = 'w', lvl = 1) => { level = lvl; humanColor = human; newGame(); if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } GM.state = E.parseFEN(fen); GM.posCounts = {}; syncActors(GM.state); setStatus(); },
  setPR: (v) => { pixelRatio = v; resize(); },
  look: (az, el) => { view.targetAz = az; view.targetEl = el; },
};
