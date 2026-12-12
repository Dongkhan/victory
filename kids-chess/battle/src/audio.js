// Synthesized sound effects (Web Audio, no files). Short, soft and kid friendly.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.on = localStorage.getItem('battlechess.sound') !== '0';
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.7;
      this.out.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setOn(v) {
    this.on = v;
    localStorage.setItem('battlechess.sound', v ? '1' : '0');
  }
  ok() {
    return this.on && this.ctx;
  }
  tone(freq, dur, { type = 'sine', gain = 0.2, when = 0, slide = 0 } = {}) {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  hiss(dur, { gain = 0.2, when = 0, freq = 1200, q = 0.8, type = 'bandpass', sweep = 0 } = {}) {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }
  step() { this.hiss(0.05, { gain: 0.08, freq: 900 + Math.random() * 300, q: 2 }); }
  select() { this.tone(660, 0.08, { type: 'square', gain: 0.05 }); this.tone(990, 0.1, { type: 'square', gain: 0.04, when: 0.06 }); }
  whoosh() { this.hiss(0.22, { gain: 0.14, freq: 500, sweep: 4, q: 1.2 }); }
  clash() { this.hiss(0.18, { gain: 0.25, freq: 3000, q: 3 }); this.tone(1320, 0.35, { type: 'triangle', gain: 0.08 }); this.tone(1980, 0.25, { type: 'sine', gain: 0.05 }); }
  bonk() { this.tone(520, 0.18, { type: 'sine', gain: 0.28, slide: 0.45 }); }
  thud() { this.tone(110, 0.35, { type: 'sine', gain: 0.4, slide: 0.5 }); this.hiss(0.25, { gain: 0.2, freq: 300, type: 'lowpass' }); }
  magic() { [880, 1108, 1320, 1760].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', gain: 0.07, when: i * 0.05 })); }
  zap() { this.tone(1400, 0.25, { type: 'sawtooth', gain: 0.05, slide: 0.3 }); }
  poof() { this.hiss(0.4, { gain: 0.22, freq: 800, sweep: 0.3, q: 0.7 }); }
  boing() { this.tone(300, 0.3, { type: 'sine', gain: 0.18, slide: 2.2 }); }
  check() { this.tone(784, 0.14, { type: 'square', gain: 0.07 }); this.tone(784, 0.14, { type: 'square', gain: 0.07, when: 0.18 }); }
  promote() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.08, when: i * 0.07 })); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.45, { type: 'square', gain: 0.06, when: i * 0.13 })); this.tone(1046, 0.8, { type: 'triangle', gain: 0.08, when: 0.55 }); }
  lose() { [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.08, when: i * 0.18 })); }
  draw() { this.tone(523, 0.3, { type: 'triangle', gain: 0.08 }); this.tone(523, 0.4, { type: 'triangle', gain: 0.08, when: 0.3 }); }
}
