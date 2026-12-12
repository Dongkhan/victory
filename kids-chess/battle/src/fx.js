// Small effects: particles, dizzy stars, magic bolt, light beam, comic word popups, screen shake.
import * as THREE from 'three';

export class FX {
  constructor(scene, camera, overlay) {
    this.scene = scene;
    this.camera = camera;
    this.overlay = overlay;
    this.items = [];
    this.shake = 0;
    this.mats = {
      dust: new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 1, flatShading: true }),
      spark: new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffcc55', emissiveIntensity: 2, flatShading: true }),
      star: new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffbb00', emissiveIntensity: 1.2, flatShading: true }),
      bolt: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#b98cff', emissiveIntensity: 2.5 }),
      beam: new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    };
    this.geo = {
      dust: new THREE.IcosahedronGeometry(0.06, 0),
      spark: new THREE.OctahedronGeometry(0.035, 0),
      star: new THREE.OctahedronGeometry(0.045, 0),
      bolt: new THREE.SphereGeometry(0.06, 10, 8),
      beam: new THREE.CylinderGeometry(0.32, 0.32, 3, 16, 1, true),
    };
  }

  spawn(kind, pos, vel, life, size = 1, extra = {}) {
    const m = new THREE.Mesh(this.geo[kind], this.mats[kind]);
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.items.push({ m, vel: vel.clone(), life, max: life, size, ...extra });
    return m;
  }

  poof(pos, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * (0.6 + Math.random()), 0.4 + Math.random() * 1.2, Math.sin(a) * (0.6 + Math.random()));
      this.spawn('dust', pos.clone().add(new THREE.Vector3(0, 0.15 + Math.random() * 0.3, 0)), v, 0.6 + Math.random() * 0.4, 0.8 + Math.random() * 1.3, { drag: 3.5, grav: -0.6 });
    }
  }

  sparks(pos, n = 12) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(1.5 + Math.random() * 2);
      this.spawn('spark', pos, v, 0.35 + Math.random() * 0.25, 1, { drag: 2, grav: 3, spin: 10 });
    }
  }

  dizzy(actor, dur = 1.1) {
    const stars = [];
    for (let i = 0; i < 3; i++) stars.push(this.spawn('star', actor.root.position, new THREE.Vector3(), dur, 1, { orbit: actor, phase: (i / 3) * Math.PI * 2, spin: 6 }));
    return stars;
  }

  bolt(from, to, dur = 0.35) {
    return new Promise((resolve) => {
      const m = this.spawn('bolt', from, new THREE.Vector3(), dur, 1, { path: { from: from.clone(), to: to.clone() }, done: resolve, trail: 0 });
      m.renderOrder = 2;
    });
  }

  beam(pos, dur = 1.2) {
    const m = new THREE.Mesh(this.geo.beam, this.mats.beam.clone());
    m.position.copy(pos).add(new THREE.Vector3(0, 1.5, 0));
    this.scene.add(m);
    this.items.push({ m, vel: new THREE.Vector3(), life: dur, max: dur, size: 1, beam: true });
  }

  word(text, pos, cls = '') {
    const el = document.createElement('div');
    el.className = `pop ${cls}`;
    el.textContent = text;
    this.overlay.appendChild(el);
    const v = pos.clone().project(this.camera);
    el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`;
    setTimeout(() => el.remove(), 1100);
  }

  kick(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt, t) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const k = Math.max(0, it.life / it.max);
      if (it.path) {
        const p = 1 - k;
        it.m.position.lerpVectors(it.path.from, it.path.to, p);
        it.m.position.y += Math.sin(p * Math.PI) * 0.35;
        it.trail -= dt;
        if (it.trail <= 0) {
          it.trail = 0.025;
          this.spawn('spark', it.m.position, new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5), 0.3, 0.8, { drag: 1 });
        }
      } else if (it.orbit) {
        const a = it.orbit.root.position;
        const h = it.orbit.rig.height + 0.08 + it.orbit.lift;
        const ang = t * 7 + it.phase;
        it.m.position.set(a.x + Math.cos(ang) * 0.2, a.y + h + Math.sin(t * 9 + it.phase) * 0.02, a.z + Math.sin(ang) * 0.2);
      } else if (it.beam) {
        it.m.material.opacity = 0.6 * Math.sin(k * Math.PI);
        it.m.scale.set(0.6 + 0.4 * k, 1, 0.6 + 0.4 * k);
        it.m.rotation.y += dt * 2;
      } else {
        it.vel.y -= (it.grav || 0) * dt;
        it.vel.multiplyScalar(Math.exp(-(it.drag || 0) * dt));
        it.m.position.addScaledVector(it.vel, dt);
        if (it.m.position.y < 0.02) {
          it.m.position.y = 0.02;
          it.vel.y = Math.abs(it.vel.y) * 0.3;
        }
      }
      if (it.spin) it.m.rotation.y += it.spin * dt;
      if (!it.beam) it.m.scale.setScalar(it.size * Math.min(1, k * 2.5));
      if (it.life <= 0) {
        this.scene.remove(it.m);
        if (it.beam) it.m.material.dispose();
        if (it.done) it.done();
        this.items.splice(i, 1);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
}
