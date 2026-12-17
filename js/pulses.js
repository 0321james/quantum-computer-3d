// Microwave control & readout pulses traveling along coaxial lines + on-chip quantum visual FX
import * as THREE from 'three';
import { TEX } from './materials.js';
import { ROLES } from './cryostat.js';

export class PulseSystem {
  constructor(scene, cryostat) {
    this.scene = scene;
    this.cryo = cryostat;
    this.pulses = [];
    this.ripples = [];
    this.links = [];
    this.group = new THREE.Group();
    this.group.name = 'quantum-fx';
    scene.add(this.group);

    this.headGeo = new THREE.SphereGeometry(0.0052, 16, 12);
    this.ringGeo = new THREE.RingGeometry(0.0005, 0.0012, 32);
    this.ringGeo.rotateX(-Math.PI / 2);

    // Entanglement arcs between qubit pairs (0-1, 1-2, 0-2)
    this.arcPairs = [[0, 1], [1, 2], [0, 2]];
    this.arcMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.8, 1.0, 3.2),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.arcMeshes = this.arcPairs.map(() => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), this.arcMat.clone());
      m.visible = false;
      this.group.add(m);
      return m;
    });
    this.entanglementStrength = [0, 0, 0];
  }

  /**
   * Launch a microwave pulse along coax line `k`.
   * @param {number} k - Line index (0..NLINES-1)
   * @param {object} opts - { dir: 1 (down) | -1 (up), color: hex, duration: sec, onArrive: fn }
   */
  send(k, { dir = 1, color = 0x46d9ff, duration = 1.15, onArrive = null } = {}) {
    const col = new THREE.Color(color);
    const hdr = col.clone().multiplyScalar(3.2);
    const head = new THREE.Mesh(this.headGeo, new THREE.MeshBasicMaterial({ color: hdr }));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX.glow,
      color: hdr,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sprite.scale.set(0.055, 0.055, 1);
    head.add(sprite);

    // Glowing trail made of 28 samples behind the pulse head
    const N = 28;
    const positions = new Float32Array(N * 3);
    const colors = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const trail = new THREE.Line(geo, new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    trail.frustumCulled = false;

    this.group.add(head, trail);
    const segLens = this.cryo.segmentLengths(k);
    const totalLen = segLens.reduce((a, b) => a + b, 0) || 1;
    const cum = [0];
    for (const L of segLens) cum.push(cum[cum.length - 1] + L / totalLen);

    this.pulses.push({
      k, dir, col, duration, t: 0, onArrive, fired: false,
      head, trail, N, cum,
    });
  }

  /** Trigger an expanding electromagnetic ripple on qubit `q` on the silicon die. */
  ripple(q, color = 0x46d9ff) {
    const pos = new THREE.Vector3();
    this.cryo.qpu.qubitAnchors[q].getWorldPosition(pos);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(3.0),
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(pos);
    mesh.position.y += 0.00025;
    this.group.add(mesh);
    this.ripples.push({ mesh, mat, t: 0, duration: 0.75 });
  }

  /** Send a drive pulse to qubit q (5 GHz XY microwave pulse). */
  drive(q, color, onArrive) {
    const line = ROLES.drive[q];
    this.send(line, {
      dir: 1,
      color,
      duration: 1.05,
      onArrive: () => {
        this.ripple(q, color);
        if (onArrive) onArrive();
      },
    });
  }

  /** Send a two-qubit entangling cross-resonance pulse (control drives target frequency). */
  entangle(ctl, tgt, onArrive) {
    this.send(ROLES.drive[ctl], {
      dir: 1,
      color: 0xffb347,
      duration: 1.05,
      onArrive: () => {
        this.ripple(ctl, 0xffb347);
        this.ripple(tgt, 0xbb7dff);
        if (onArrive) onArrive();
      },
    });
    this.send(ROLES.drive[tgt], { dir: 1, color: 0xbb7dff, duration: 1.05 });
  }

  /** Full readout round-trip: probe goes down readIn → interacts with resonators → returns up readOut via HEMT. */
  measure(qubits, onCollapse, onDone) {
    this.send(ROLES.readIn, {
      dir: 1,
      color: 0x38f2c2,
      duration: 0.95,
      onArrive: () => {
        qubits.forEach(q => this.ripple(q, 0x38f2c2));
        if (onCollapse) onCollapse();
        // Return signal amplified through TWPA + HEMT up to room-temp digitizer
        this.send(ROLES.readOut, {
          dir: -1,
          color: 0xffd166,
          duration: 1.0,
          onArrive: () => {
            if (onDone) onDone();
          },
        });
      },
    });
  }

  /** Map normalized arc-length fraction u in [0,1] to uniform-speed point on line k. */
  sampleUniform(p, u, out) {
    const clamped = THREE.MathUtils.clamp(u, 0, 1);
    const cum = p.cum;
    const segs = this.cryo.linePaths[p.k];
    let idx = 0;
    while (idx < segs.length - 1 && clamped > cum[idx + 1]) idx++;
    const span = (cum[idx + 1] - cum[idx]) || 1e-6;
    const local = THREE.MathUtils.clamp((clamped - cum[idx]) / span, 0, 1);
    segs[idx].curve.getPoint(local, out);
    return out.applyMatrix4(segs[idx].obj.matrixWorld);
  }

  /** Update pairwise entanglement arc strength from current statevector. */
  setEntanglement(sim) {
    // Simple mutual-correlation proxy: compute connected ZZ + XX + YY correlation magnitude
    const probs = sim.probs();
    const blochs = [0, 1, 2].map(q => sim.bloch(q));
    this.arcPairs.forEach(([a, b], idx) => {
      // Purity drop of both qubits + joint correlation
      const lenA = Math.hypot(blochs[a].x, blochs[a].y, blochs[a].z);
      const lenB = Math.hypot(blochs[b].x, blochs[b].y, blochs[b].z);
      let ez = 0;
      for (let i = 0; i < sim.N; i++) {
        const sa = ((i >> a) & 1) ? -1 : 1;
        const sb = ((i >> b) & 1) ? -1 : 1;
        ez += sa * sb * probs[i];
      }
      const connZ = Math.abs(ez - blochs[a].z * blochs[b].z);
      const mixed = Math.min(1 - lenA, 1 - lenB);
      this.entanglementStrength[idx] = THREE.MathUtils.clamp(Math.max(connZ, mixed * 1.1), 0, 1);
    });
  }

  update(dt, time) {
    const tmp = new THREE.Vector3();
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.t += dt;
      const u = p.t / p.duration;
      const headS = p.dir > 0 ? Math.min(u, 1) : Math.max(1 - u, 0);

      if (u >= 1 && !p.fired) {
        p.fired = true;
        if (p.onArrive) p.onArrive();
      }

      const fade = u <= 1 ? 1 : Math.max(0, 1 - (u - 1) * 4.5);
      this.sampleUniform(p, headS, tmp);
      p.head.position.copy(tmp);
      p.head.visible = u <= 1.02;

      const pos = p.trail.geometry.attributes.position;
      const col = p.trail.geometry.attributes.color;
      const trailSpan = 0.14;
      for (let j = 0; j < p.N; j++) {
        const frac = j / (p.N - 1);
        const s = p.dir > 0 ? headS - frac * trailSpan : headS + frac * trailSpan;
        this.sampleUniform(p, s, tmp);
        pos.setXYZ(j, tmp.x, tmp.y, tmp.z);
        const intensity = Math.pow(1 - frac, 1.8) * fade * 2.4;
        col.setXYZ(j, p.col.r * intensity, p.col.g * intensity, p.col.b * intensity);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;

      if (fade <= 0.01) {
        this.group.remove(p.head, p.trail);
        p.head.material.dispose();
        p.head.children[0].material.dispose();
        p.trail.geometry.dispose();
        p.trail.material.dispose();
        this.pulses.splice(i, 1);
      }
    }

    // Ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.t += dt;
      const u = r.t / r.duration;
      if (u >= 1) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const s = 1 + u * 6.5;
      r.mesh.scale.set(s, s, s);
      r.mat.opacity = (1 - u) * (1 - u) * 0.9;
    }

    // Entanglement arcs above the chip
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), mid = new THREE.Vector3();
    this.arcPairs.forEach(([a, b], idx) => {
      const strength = this.entanglementStrength[idx];
      const mesh = this.arcMeshes[idx];
      if (strength < 0.08) {
        mesh.visible = false;
        return;
      }
      this.cryo.qpu.qubitAnchors[a].getWorldPosition(pA);
      this.cryo.qpu.qubitAnchors[b].getWorldPosition(pB);
      pA.y += 0.0004;
      pB.y += 0.0004;
      mid.copy(pA).add(pB).multiplyScalar(0.5);
      const span = pA.distanceTo(pB);
      mid.y += span * (0.42 + 0.05 * Math.sin(time * 3.2 + idx));
      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      if (mesh.geometry) mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(curve, 24, 0.00018 * (0.6 + 0.4 * strength), 6, false);
      mesh.material.opacity = strength * (0.55 + 0.25 * Math.sin(time * 4.5 + idx * 1.4));
      mesh.visible = true;
    });
  }
}
