// Minimal exact state-vector simulator (n qubits, little-endian: qubit q ↔ bit q of the basis index)
const S2 = Math.SQRT1_2;
const c = (re, im = 0) => [re, im];

// 2x2 unitaries [a, b, c, d] for [[a, b], [c, d]] plus the equivalent Bloch-sphere rotation
export const GATES = {
  H: { m: [c(S2), c(S2), c(S2), c(-S2)], axis: [S2, 0, S2], angle: Math.PI, pulse: true },
  X: { m: [c(0), c(1), c(1), c(0)], axis: [1, 0, 0], angle: Math.PI, pulse: true },
  Y: { m: [c(0), c(0, -1), c(0, 1), c(0)], axis: [0, 1, 0], angle: Math.PI, pulse: true },
  Z: { m: [c(1), c(0), c(0), c(-1)], axis: [0, 0, 1], angle: Math.PI, pulse: false },
  S: { m: [c(1), c(0), c(0), c(0, 1)], axis: [0, 0, 1], angle: Math.PI / 2, pulse: false },
  T: { m: [c(1), c(0), c(0), c(S2, S2)], axis: [0, 0, 1], angle: Math.PI / 4, pulse: false },
  SX: { m: [c(0.5, 0.5), c(0.5, -0.5), c(0.5, -0.5), c(0.5, 0.5)], axis: [1, 0, 0], angle: Math.PI / 2, pulse: true },
};

export class QuantumSim {
  constructor(n = 3) {
    this.n = n;
    this.N = 1 << n;
    this.re = new Float64Array(this.N);
    this.im = new Float64Array(this.N);
    this.reset();
  }
  reset() { this.re.fill(0); this.im.fill(0); this.re[0] = 1; }

  apply1(q, [a, b, cc, d]) {
    const bit = 1 << q, re = this.re, im = this.im;
    for (let i = 0; i < this.N; i++) {
      if (i & bit) continue;
      const j = i | bit;
      const r0 = re[i], i0 = im[i], r1 = re[j], i1 = im[j];
      re[i] = a[0] * r0 - a[1] * i0 + b[0] * r1 - b[1] * i1;
      im[i] = a[0] * i0 + a[1] * r0 + b[0] * i1 + b[1] * r1;
      re[j] = cc[0] * r0 - cc[1] * i0 + d[0] * r1 - d[1] * i1;
      im[j] = cc[0] * i0 + cc[1] * r0 + d[0] * i1 + d[1] * r1;
    }
  }
  gate(name, q) { this.apply1(q, GATES[name].m); }

  cnot(ctl, tgt) {
    const cb = 1 << ctl, tb = 1 << tgt;
    for (let i = 0; i < this.N; i++) {
      if ((i & cb) && !(i & tb)) {
        const j = i | tb;
        [this.re[i], this.re[j]] = [this.re[j], this.re[i]];
        [this.im[i], this.im[j]] = [this.im[j], this.im[i]];
      }
    }
  }

  probs() { return Array.from({ length: this.N }, (_, i) => this.re[i] ** 2 + this.im[i] ** 2); }
  phase(i) { return Math.atan2(this.im[i], this.re[i]); }
  prob1(q) { let p = 0; for (let i = 0; i < this.N; i++) if (i & (1 << q)) p += this.re[i] ** 2 + this.im[i] ** 2; return p; }

  measure(q) {
    const p1 = this.prob1(q);
    const r = Math.random() < p1 ? 1 : 0;
    const norm = Math.sqrt(r ? p1 : 1 - p1) || 1;
    for (let i = 0; i < this.N; i++) {
      if (((i >> q) & 1) !== r) { this.re[i] = 0; this.im[i] = 0; } else { this.re[i] /= norm; this.im[i] /= norm; }
    }
    return r;
  }

  // reduced single-qubit Bloch vector (length < 1 when entangled)
  bloch(q) {
    const bit = 1 << q;
    let r00 = 0, r11 = 0, xr = 0, xi = 0;
    for (let i = 0; i < this.N; i++) {
      if (i & bit) continue;
      const j = i | bit;
      const ar = this.re[i], ai = this.im[i], br = this.re[j], bi = this.im[j];
      r00 += ar * ar + ai * ai;
      r11 += br * br + bi * bi;
      xr += ar * br + ai * bi;      // Re(a·b*)
      xi += ai * br - ar * bi;      // Im(a·b*)
    }
    return { x: 2 * xr, y: -2 * xi, z: r00 - r11 };
  }

  sample(shots) {
    const p = this.probs(), counts = new Array(this.N).fill(0);
    for (let s = 0; s < shots; s++) {
      let r = Math.random(), i = 0;
      while (i < this.N - 1 && r >= p[i]) { r -= p[i]; i++; }
      counts[i]++;
    }
    return counts;
  }

  label(i) { let s = ''; for (let q = 0; q < this.n; q++) s += (i >> q) & 1; return s; } // q0 first
}
