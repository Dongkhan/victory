// Procedural "living" chess pieces: low-poly characters with a simple joint rig.
// Every model faces +Z. Joints: body (pivot at feet), head, armL, armR, legL, legR.
import * as THREE from 'three';

const G = {};
const geo = (key, make) => G[key] || (G[key] = make());
const box = (w, h, d) => geo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const sph = (r, ws = 12, hs = 8) => geo(`s${r}_${ws}`, () => new THREE.SphereGeometry(r, ws, hs));
const cyl = (rt, rb, h, s = 12) => geo(`c${rt}_${rb}_${h}_${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const cone = (r, h, s = 12) => geo(`k${r}_${h}_${s}`, () => new THREE.ConeGeometry(r, h, s));
const lathe = (key, pts, s = 16) => geo(`l${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s));
const torus = (r, t, arc = Math.PI * 2) => geo(`t${r}_${t}_${arc}`, () => new THREE.TorusGeometry(r, t, 6, 16, arc));

export const PALETTE = {
  w: { body: '#efe8d8', cloth: '#bcd0ec', metal: '#cfd3db', trim: '#e3b23c', skin: '#f3cba4', hair: '#d9a441', eye: '#1d1d24', stone: '#e6e1d3' },
  b: { body: '#3b3c4b', cloth: '#7a2638', metal: '#5d6273', trim: '#c98f2a', skin: '#c9946c', hair: '#2a1f1a', eye: '#0d0d10', stone: '#55586a' },
};

function makeMats(col) {
  const p = PALETTE[col];
  const m = (c, rough = 0.75, metal = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, flatShading: true });
  return {
    body: m(p.body), cloth: m(p.cloth), metal: m(p.metal, 0.35, 0.6), trim: m(p.trim, 0.4, 0.5),
    skin: m(p.skin, 0.8), hair: m(p.hair, 0.9), eye: m(p.eye, 0.4), stone: m(p.stone, 0.95),
    glow: new THREE.MeshStandardMaterial({ color: '#fff4c2', emissive: '#ffd36b', emissiveIntensity: 1.6, roughness: 0.3 }),
  };
}

function add(parent, g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(g, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.scale.set(sx, sy, sz);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function joint(parent, x, y, z) {
  const j = new THREE.Group();
  j.position.set(x, y, z);
  parent.add(j);
  return j;
}
function eyes(head, m, r, y, z, gap, brows = false) {
  add(head, sph(r * 0.32, 8, 6), m.eye, -gap, y, z);
  add(head, sph(r * 0.32, 8, 6), m.eye, gap, y, z);
  if (brows) {
    add(head, box(r * 0.9, r * 0.18, r * 0.2), m.eye, -gap, y + r * 0.55, z, 0, 0, 0.35);
    add(head, box(r * 0.9, r * 0.18, r * 0.2), m.eye, gap, y + r * 0.55, z, 0, 0, -0.35);
  }
}
function legs(rig, m, mat, hipY, gap, len, r) {
  rig.legL = joint(rig.body, -gap, hipY, 0);
  rig.legR = joint(rig.body, gap, hipY, 0);
  for (const L of [rig.legL, rig.legR]) {
    add(L, cyl(r, r * 0.9, len, 8), mat, 0, -len / 2, 0);
    add(L, box(r * 2.2, r * 1.2, r * 3.2), m.metal, 0, -len + r * 0.5, r * 0.6);
  }
}
function arms(rig, mat, shoulderY, gap, len, r, handMat) {
  rig.armL = joint(rig.body, -gap, shoulderY, 0);
  rig.armR = joint(rig.body, gap, shoulderY, 0);
  for (const A of [rig.armL, rig.armR]) {
    add(A, cyl(r, r * 0.85, len, 8), mat, 0, -len / 2, 0);
    add(A, sph(r * 1.25, 8, 6), handMat, 0, -len, 0);
  }
  rig.handR = joint(rig.armR, 0, -len, 0);
  rig.handL = joint(rig.armL, 0, -len, 0);
}

// ---------------------------------------------------------------- the six characters
function pawn(rig, m) {
  const b = rig.body;
  legs(rig, m, m.cloth, 0.17, 0.055, 0.15, 0.035);
  add(b, cyl(0.12, 0.15, 0.2, 10), m.cloth, 0, 0.27, 0);
  add(b, cyl(0.152, 0.152, 0.035, 10), m.trim, 0, 0.2, 0);
  rig.head = joint(b, 0, 0.45, 0);
  add(rig.head, sph(0.1), m.skin, 0, 0, 0);
  add(rig.head, sph(0.112, 12, 6), m.metal, 0, 0.02, -0.005, 0, 0, 0, 1, 0.85, 1);
  add(rig.head, cyl(0.125, 0.125, 0.02, 12), m.metal, 0, 0.0, 0);
  add(rig.head, box(0.02, 0.07, 0.03), m.metal, 0, -0.02, 0.1);
  eyes(rig.head, m, 0.1, -0.015, 0.088, 0.035);
  arms(rig, m.cloth, 0.35, 0.155, 0.15, 0.03, m.skin);
  // spear in the right hand, small round shield on the left
  rig.weapon = joint(rig.handR, 0, 0, 0.02);
  add(rig.weapon, cyl(0.012, 0.012, 0.62, 6), m.body, 0, 0.12, 0);
  add(rig.weapon, cone(0.035, 0.1, 6), m.metal, 0, 0.47, 0);
  rig.weaponTip = joint(rig.weapon, 0, 0.47, 0);
  add(rig.handL, cyl(0.1, 0.1, 0.025, 12), m.trim, 0, 0.03, 0.05, Math.PI / 2, 0, 0);
  rig.height = 0.6;
}

function knight(rig, m) {
  const b = rig.body;
  legs(rig, m, m.metal, 0.22, 0.07, 0.2, 0.045);
  add(b, cyl(0.15, 0.17, 0.26, 10), m.metal, 0, 0.35, 0);
  add(b, cyl(0.175, 0.175, 0.04, 10), m.trim, 0, 0.24, 0);
  add(b, box(0.24, 0.16, 0.05), m.cloth, 0, 0.36, 0.13);
  // horse head helmet
  rig.head = joint(b, 0, 0.55, 0);
  add(rig.head, box(0.17, 0.2, 0.2), m.body, 0, 0.04, 0);
  add(rig.head, box(0.13, 0.12, 0.2), m.body, 0, -0.01, 0.15, 0.25, 0, 0);
  add(rig.head, box(0.135, 0.04, 0.04), m.eye, 0, -0.04, 0.25, 0.25, 0, 0);
  add(rig.head, cone(0.035, 0.09, 4), m.body, -0.055, 0.18, -0.03);
  add(rig.head, cone(0.035, 0.09, 4), m.body, 0.055, 0.18, -0.03);
  add(rig.head, box(0.04, 0.2, 0.2), m.trim, 0, 0.1, -0.06, -0.3, 0, 0);
  eyes(rig.head, m, 0.09, 0.07, 0.07, 0.085);
  arms(rig, m.metal, 0.45, 0.19, 0.18, 0.04, m.metal);
  rig.weapon = joint(rig.handR, 0, 0, 0.02);
  add(rig.weapon, box(0.03, 0.05, 0.03), m.body, 0, 0.02, 0);
  add(rig.weapon, box(0.12, 0.02, 0.03), m.trim, 0, 0.05, 0);
  add(rig.weapon, box(0.035, 0.36, 0.012), m.metal, 0, 0.24, 0);
  rig.weaponTip = joint(rig.weapon, 0, 0.42, 0);
  add(rig.handL, box(0.16, 0.22, 0.025), m.cloth, 0, 0.02, 0.06);
  add(rig.handL, box(0.05, 0.16, 0.03), m.trim, 0, 0.02, 0.075);
  rig.height = 0.85;
}

function bishop(rig, m) {
  const b = rig.body;
  rig.robe = true;
  legs(rig, m, m.cloth, 0.12, 0.05, 0.1, 0.03);
  for (const L of [rig.legL, rig.legR]) L.visible = false;
  add(b, lathe('bishopRobe', [[0.0, 0.0], [0.2, 0.0], [0.17, 0.2], [0.12, 0.42], [0.1, 0.5], [0.0, 0.52]]), m.cloth, 0, 0, 0);
  add(b, cyl(0.125, 0.125, 0.04, 12), m.trim, 0, 0.38, 0);
  add(b, box(0.05, 0.36, 0.02), m.trim, 0, 0.2, 0.15, -0.12, 0, 0);
  rig.head = joint(b, 0, 0.6, 0);
  add(rig.head, sph(0.1), m.skin, 0, 0, 0);
  add(rig.head, cone(0.075, 0.12, 8), m.body, 0, -0.1, 0.05, Math.PI + 0.3, 0, 0);
  add(rig.head, lathe('mitre', [[0.0, 0.0], [0.1, 0.0], [0.11, 0.08], [0.07, 0.2], [0.0, 0.27]], 10), m.body, 0, 0.05, 0);
  add(rig.head, box(0.025, 0.2, 0.02), m.trim, 0, 0.16, 0.085, -0.2, 0, 0);
  add(rig.head, sph(0.025, 6, 4), m.trim, 0, 0.33, 0);
  eyes(rig.head, m, 0.1, 0.01, 0.088, 0.035);
  arms(rig, m.cloth, 0.46, 0.14, 0.17, 0.035, m.skin);
  rig.weapon = joint(rig.handR, 0, 0, 0.02);
  add(rig.weapon, cyl(0.013, 0.013, 0.7, 6), m.trim, 0, 0.18, 0);
  add(rig.weapon, torus(0.05, 0.013, Math.PI * 1.4), m.trim, 0.04, 0.55, 0, 0, 0, -0.5);
  rig.weaponTip = joint(rig.weapon, 0, 0.55, 0);
  rig.height = 0.95;
}

function rook(rig, m) {
  const b = rig.body;
  legs(rig, m, m.stone, 0.15, 0.09, 0.13, 0.055);
  add(b, cyl(0.19, 0.21, 0.42, 10), m.stone, 0, 0.36, 0);
  add(b, cyl(0.22, 0.22, 0.06, 10), m.stone, 0, 0.58, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(b, box(0.08, 0.08, 0.07), m.stone, Math.sin(a) * 0.18, 0.65, Math.cos(a) * 0.18, 0, a, 0);
  }
  add(b, box(0.42, 0.025, 0.02), m.body, 0, 0.25, 0.2);
  add(b, box(0.05, 0.08, 0.02), m.eye, 0, 0.18, 0.205);
  // the tower itself is the face
  rig.head = joint(b, 0, 0.44, 0.185);
  eyes(rig.head, m, 0.11, 0, 0.0, 0.065, true);
  add(rig.head, box(0.09, 0.02, 0.02), m.eye, 0, -0.07, 0.0);
  arms(rig, m.stone, 0.45, 0.24, 0.17, 0.05, m.stone);
  rig.weapon = joint(rig.handR, 0, 0, 0);
  rig.weaponTip = rig.handR;
  rig.height = 0.75;
}

function queen(rig, m) {
  const b = rig.body;
  rig.robe = true;
  legs(rig, m, m.cloth, 0.12, 0.05, 0.1, 0.03);
  for (const L of [rig.legL, rig.legR]) L.visible = false;
  add(b, lathe('queenGown', [[0.0, 0.0], [0.23, 0.0], [0.2, 0.12], [0.12, 0.36], [0.09, 0.46], [0.11, 0.56], [0.0, 0.58]]), m.cloth, 0, 0, 0);
  add(b, cyl(0.1, 0.13, 0.05, 12), m.trim, 0, 0.37, 0);
  add(b, torus(0.105, 0.02), m.trim, 0, 0.56, 0, Math.PI / 2, 0, 0);
  rig.head = joint(b, 0, 0.67, 0);
  add(rig.head, sph(0.1), m.skin, 0, 0, 0);
  add(rig.head, sph(0.115, 12, 8), m.hair, 0, 0.02, -0.03, 0, 0, 0, 1, 1, 0.9);
  add(rig.head, sph(0.06, 8, 6), m.hair, 0, -0.02, -0.11);
  add(rig.head, cyl(0.085, 0.075, 0.06, 10), m.trim, 0, 0.1, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(rig.head, cone(0.02, 0.06, 4), m.trim, Math.sin(a) * 0.075, 0.16, Math.cos(a) * 0.075);
  }
  add(rig.head, sph(0.022, 6, 4), m.glow, 0, 0.11, 0.085);
  eyes(rig.head, m, 0.1, 0.0, 0.088, 0.035);
  arms(rig, m.cloth, 0.52, 0.12, 0.17, 0.03, m.skin);
  rig.weapon = joint(rig.handR, 0, 0, 0.02);
  add(rig.weapon, cyl(0.011, 0.011, 0.3, 6), m.trim, 0, 0.1, 0);
  add(rig.weapon, sph(0.045, 10, 8), m.glow, 0, 0.27, 0);
  rig.weaponTip = joint(rig.weapon, 0, 0.27, 0);
  rig.height = 1.0;
}

function king(rig, m) {
  const b = rig.body;
  rig.robe = true;
  legs(rig, m, m.cloth, 0.12, 0.05, 0.1, 0.03);
  for (const L of [rig.legL, rig.legR]) L.visible = false;
  add(b, lathe('kingRobe', [[0.0, 0.0], [0.24, 0.0], [0.22, 0.2], [0.18, 0.4], [0.14, 0.56], [0.0, 0.6]]), m.cloth, 0, 0, 0);
  add(b, box(0.36, 0.5, 0.03), m.trim, 0, 0.3, -0.17, 0.12, 0, 0);
  add(b, torus(0.15, 0.04), m.body, 0, 0.56, 0, Math.PI / 2, 0, 0);
  add(b, cyl(0.19, 0.2, 0.05, 12), m.trim, 0, 0.3, 0);
  rig.head = joint(b, 0, 0.7, 0);
  add(rig.head, sph(0.11), m.skin, 0, 0, 0);
  add(rig.head, cone(0.09, 0.17, 8), m.hair, 0, -0.12, 0.05, Math.PI + 0.25, 0, 0);
  add(rig.head, box(0.11, 0.025, 0.03), m.hair, 0, -0.025, 0.1);
  add(rig.head, cyl(0.1, 0.09, 0.07, 10), m.trim, 0, 0.11, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(rig.head, box(0.03, 0.07, 0.02), m.trim, Math.sin(a) * 0.09, 0.17, Math.cos(a) * 0.09, 0, a, 0);
  }
  add(rig.head, box(0.025, 0.09, 0.025), m.trim, 0, 0.24, 0);
  add(rig.head, box(0.07, 0.025, 0.025), m.trim, 0, 0.25, 0);
  eyes(rig.head, m, 0.11, 0.01, 0.097, 0.04);
  arms(rig, m.cloth, 0.52, 0.17, 0.18, 0.04, m.skin);
  rig.weapon = joint(rig.handR, 0, 0, 0.02);
  add(rig.weapon, cyl(0.014, 0.014, 0.4, 6), m.trim, 0, 0.12, 0);
  add(rig.weapon, sph(0.04, 8, 6), m.trim, 0, 0.33, 0);
  add(rig.weapon, box(0.02, 0.06, 0.02), m.trim, 0, 0.39, 0);
  rig.weaponTip = joint(rig.weapon, 0, 0.33, 0);
  rig.height = 1.05;
}

const BUILDERS = { p: pawn, n: knight, b: bishop, r: rook, q: queen, k: king };
const JOINTS = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'weapon'];

// ---------------------------------------------------------------- Actor: one living piece
export class Actor {
  constructor(type, col) {
    this.col = col;
    this.root = new THREE.Group();
    this.mats = makeMats(col);
    this.seed = Math.random() * 100;
    this.facing = col === 'w' ? Math.PI : 0;
    this.restFacing = this.facing;
    this.walking = 0; // 0..1 blend
    this.walkPhase = 0;
    this.lift = 0;
    this.override = {}; // joint -> {x,y,z} target rotations set by actions
    this.rate = 14;
    this.happy = false;
    this.flash = 0;
    this.scale = 1.16;
    this.build(type);
    this.root.rotation.y = this.facing;
  }

  build(type) {
    if (this.rig) this.root.remove(this.rig.body);
    this.type = type;
    const rig = { body: new THREE.Group() };
    this.root.add(rig.body);
    BUILDERS[type](rig, this.mats);
    this.rig = rig;
    this.rest = {};
    for (const j of JOINTS) if (rig[j]) this.rest[j] = rig[j].rotation.clone();
    // weapons rest slightly forward
    if (rig.armR) this.rest.armR.set(-0.35, 0, 0.08);
    if (rig.armL) this.rest.armL.set(-0.25, 0, -0.08);
    rig.armR.rotation.copy(this.rest.armR);
    rig.armL.rotation.copy(this.rest.armL);
    // invisible hit box for tapping (tapered to match silhouette so tall pieces do not block pieces in front)
    if (this.hit) this.root.remove(this.hit);
    rig.height *= this.scale;
    const hitH = rig.height * 0.86;
    this.hit = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.29, hitH, 8), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.position.y = hitH / 2;
    this.hit.userData.actor = this;
    this.root.add(this.hit);
  }

  set(j, x, y = 0, z = 0) {
    this.override[j] = { x, y, z };
  }
  clear(...js) {
    if (!js.length) this.override = {};
    for (const j of js) delete this.override[j];
  }

  setFlash(v) {
    this.flash = v;
  }

  update(dt, t) {
    const r = this.rig;
    const s = this.seed;
    const k = 1 - Math.exp(-this.rate * dt);
    // facing (shortest turn)
    let d = this.facing - this.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * (1 - Math.exp(-9 * dt));

    const w = this.walking;
    if (w > 0) this.walkPhase += dt * 11;
    const sw = Math.sin(this.walkPhase);
    const breathe = Math.sin(t * 2.2 + s) * 0.5 + 0.5;
    const target = {};
    const R = this.rest;
    target.body = {
      x: (this.robeSway || 0) + Math.sin(t * 0.9 + s) * 0.02 + (r.robe ? sw * 0.06 * w : 0),
      y: Math.sin(t * 0.5 + s * 2) * 0.06,
      z: Math.sin(t * 1.3 + s) * 0.025 + sw * 0.05 * w,
    };
    target.head = { x: Math.sin(t * 0.7 + s) * 0.08, y: Math.sin(t * 0.43 + s * 3) * 0.45 * (1 - w), z: 0 };
    target.armR = { x: R.armR.x + Math.sin(t * 1.7 + s) * 0.05 - sw * 0.45 * w, y: 0, z: R.armR.z + breathe * 0.04 };
    target.armL = { x: R.armL.x + Math.sin(t * 1.5 + s + 1) * 0.05 + sw * 0.45 * w, y: 0, z: R.armL.z - breathe * 0.04 };
    target.legL = { x: sw * 0.7 * w, y: 0, z: 0 };
    target.legR = { x: -sw * 0.7 * w, y: 0, z: 0 };
    target.weapon = { x: 0, y: 0, z: 0 };
    if (this.happy) {
      target.armL = { x: -2.6 + Math.sin(t * 12) * 0.3, y: 0, z: -0.3 };
      target.head.y = 0;
      target.head.x = -0.2;
    }
    for (const j of JOINTS) {
      const node = r[j];
      if (!node) continue;
      const tg = this.override[j] || target[j];
      node.rotation.x += (tg.x - node.rotation.x) * k;
      node.rotation.y += (tg.y - node.rotation.y) * k;
      node.rotation.z += (tg.z - node.rotation.z) * k;
    }
    const hopping = this.happy ? Math.abs(Math.sin(t * 7)) * 0.12 : 0;
    r.body.position.y = this.lift + hopping + Math.abs(sw) * 0.035 * w + breathe * 0.006;
    r.body.scale.set(this.scale, this.scale * (1 + breathe * 0.02), this.scale);
    // hurt flash on every material of this piece
    if (this.flash > 0 || this._flashOn) {
      const f = Math.max(0, this.flash);
      for (const key in this.mats) {
        if (key === 'glow') continue;
        this.mats[key].emissive.setRGB(f, f, f);
      }
      this._flashOn = f > 0;
      this.flash = Math.max(0, this.flash - dt * 5);
    }
  }

  dispose() {
    for (const key in this.mats) this.mats[key].dispose();
    this.hit.geometry.dispose();
  }
}
