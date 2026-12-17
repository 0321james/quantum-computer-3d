// The dilution-refrigerator "chandelier": plates, wiring, cryocooler, dilution unit, shields, frame
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, TEX, partMat, registerPart } from './materials.js';
import { buildQPU, PKG } from './chip.js';

const D = THREE.MathUtils.degToRad;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const P = (r, a, y) => new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
const UP = V(0, 1, 0);
const ONE = V(1, 1, 1);

export const STAGES = [
  { key: 's300', name: 'Top flange', temp: '300 K', r: 0.42, t: 0.03, gap: 0.26, mat: 'steel', thermal: 0xff4422 },
  { key: 's50', name: '50 K plate', temp: '50 K', r: 0.37, t: 0.016, gap: 0.26, mat: 'gold', thermal: 0xff9a22 },
  { key: 's4', name: '4 K plate', temp: '4 K', r: 0.33, t: 0.016, gap: 0.22, mat: 'gold', thermal: 0xffe040 },
  { key: 'still', name: 'Still', temp: '800 mK', r: 0.29, t: 0.014, gap: 0.19, mat: 'gold', thermal: 0x55e0ff },
  { key: 'cp', name: 'Cold plate', temp: '100 mK', r: 0.26, t: 0.014, gap: 0.17, mat: 'gold', thermal: 0x2f7dff },
  { key: 'mxc', name: 'Mixing chamber', temp: '10 mK', r: 0.23, t: 0.016, gap: 0, mat: 'gold', thermal: 0x7b4dff },
];
export const TOP_Y = 1.5;
export const FLOOR_Y = -1.25;
export const NLINES = 12;
export const lineAngle = k => D(45) + D(270) * k / (NLINES - 1);
export const ROLES = { drive: [0, 1, 2], flux: 3, readIn: 11, readOut: 6 };
const LINE_R = 0.0021;
const lineR = i => STAGES[i].r * 0.62;
const ROD_ANGLES = [30, 90, 150, 210, 270, 330].map(D);
const STEM = 0.21;
const CAP = { r: Math.hypot(0.07, 0.03), a: Math.atan2(0.03, -0.07) };
const RACK = { x: -2.4, z: -1.25, h: 2.0 };

function plateGeometry(R, t, holes) {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, 0, Math.PI * 2, false);
  for (const [x, y, r] of holes) {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  const bev = Math.min(0.0025, t * 0.2);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 160 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bev, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2.2 * R) + 0.5, p.getZ(i) / (2.2 * R) + 0.5);
  return g;
}

const cylY = (r, h, y0 = 0, seg = 32, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, h, seg); g.translate(0, y0 - h / 2, 0); return g; }; // top at y0
const helixPts = (r, a0, y0, y1, turns, n = 120) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(P(r, a0 + t * turns * Math.PI * 2, y0 + (y1 - y0) * t)); }
  return pts;
};

export class Cryostat {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'cryostat';
    scene.add(this.root);
    this.pickables = [];
    this.stageGroups = [];
    this.gapGroups = [];
    this.linePaths = Array.from({ length: NLINES }, () => []);
    this.flowRefs = [];
    this.labelAnchors = [];
    this.cans = [];
    this.clipPlanes = [new THREE.Plane(), new THREE.Plane()];
    this.shieldMode = 'open';
    this.cutaway = false;
    this.shieldProgress = 0;
    this.shieldTarget = 0;
    this.lidOpen = 0;
    this.lidTarget = 0;
    this.leds = [];
    this.time = 0;
    this.explode = 1;
    this.build();
    this.setExplode(1);
  }

  add(mesh, part, parent, cast = true, receive = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (part) {
      mesh.userData.part = part;
      registerPart(part).meshes.push(mesh);
    }
    parent.add(mesh);
    return mesh;
  }

  build() {
    STAGES.forEach(s => {
      const sg = new THREE.Group(); sg.name = 'stage-' + s.key; this.root.add(sg); this.stageGroups.push(sg);
      const gg = new THREE.Group(); gg.name = 'gap-' + s.key; this.root.add(gg); this.gapGroups.push(gg);
      registerPart(s.key).thermal = s.thermal;
    });
    this.computeConnectors();
    STAGES.forEach((s, i) => this.buildPlate(i));
    for (let i = 0; i < STAGES.length - 1; i++) this.buildRods(i);
    this.buildQPUStem();
    this.buildLines();
    this.buildPulseTube();
    this.buildDilutionUnit();
    this.buildTopHardware();
    this.buildShields();
    this.buildFrame();
    this.buildRack();
    this.buildFlow();
    this.root.traverse(o => { if (o.isMesh && o.userData.part) this.pickables.push(o); });
  }

  // ------------------------------------------------------------------ plates
  buildPlate(i) {
    const s = STAGES[i], sg = this.stageGroups[i];
    const holes = [];
    for (let k = 0; k < NLINES; k++) { const a = lineAngle(k), r = lineR(i); holes.push([r * Math.cos(a), -r * Math.sin(a), 0.0034]); }
    if (i <= 2) holes.push([0, 0, 0.034]);
    if (i === 3) holes.push([0, 0, 0.0095]);
    if (i <= 2) { const c = P(CAP.r, CAP.a, 0); holes.push([c.x, -c.z, 0.0045]); }
    if (i === 0) holes.push([0.22, 0, 0.034]);
    if (i === 1) holes.push([0.22, 0, 0.025]);
    this.add(new THREE.Mesh(plateGeometry(s.r, s.t, holes), partMat(s.mat, s.key)), s.key, sg);

    // rim bolts
    const boltGeo = new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 6);
    const n = Math.round((2 * Math.PI * s.r) / 0.042);
    const bolts = new THREE.InstancedMesh(boltGeo, partMat('steel', s.key), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + 0.07;
      bolts.setMatrixAt(j, m.compose(P(s.r - 0.013, a, s.t + 0.002), q.setFromAxisAngle(UP, -a), ONE));
    }
    this.add(bolts, s.key, sg, true, false);

    // feed-through nuts on top / attenuators below
    if (i > 0) {
      const nut = new THREE.CylinderGeometry(0.0046, 0.0046, 0.004, 6);
      const nuts = new THREE.InstancedMesh(nut, partMat('goldSmooth', 'coax'), NLINES);
      const inputs = [...Array(NLINES).keys()].filter(k => k !== ROLES.readOut);
      const att = new THREE.CylinderGeometry(0.0043, 0.0043, 0.02, 20);
      const atts = new THREE.InstancedMesh(att, partMat(i < 3 ? 'steelLinear' : 'goldSmooth', 'atten'), inputs.length);
      for (let k = 0; k < NLINES; k++) nuts.setMatrixAt(k, m.compose(P(lineR(i), lineAngle(k), s.t + 0.002), q.identity(), ONE));
      inputs.forEach((k, j) => atts.setMatrixAt(j, m.compose(P(lineR(i), lineAngle(k), -0.012), q.identity(), ONE)));
      this.add(nuts, 'coax', sg, false);
      this.add(atts, 'atten', sg);
    }

    // RuOx thermometer + wiring block
    const th = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.009), partMat('copper', s.key));
    th.position.copy(P(s.r - 0.045, D(8), s.t + 0.003));
    th.rotation.y = -D(8);
    this.add(th, s.key, sg);

    // label anchor
    const la = new THREE.Object3D();
    la.position.copy(P(s.r + 0.005, D(112), s.t / 2));
    sg.add(la);
    this.labelAnchors.push({ obj: la, temp: s.temp, name: s.name });
  }

  buildRods(i) {
    const g = STAGES[i].gap, gg = this.gapGroups[i];
    const rr = STAGES[i + 1].r * 0.86;
    const rodMat = partMat(i === 0 ? 'steelLinear' : 'goldSmooth', 'rods');
    const rodGeo = cylY(0.0065, g, 0, 20);
    const clampGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.012, 24);
    ROD_ANGLES.forEach(a => {
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.copy(P(rr, a, 0));
      this.add(rod, 'rods', gg);
      const c1 = new THREE.Mesh(clampGeo, rodMat); c1.position.copy(P(rr, a, -0.006));
      this.add(c1, 'rods', this.stageGroups[i]);
      const c2 = new THREE.Mesh(clampGeo, rodMat); c2.position.copy(P(rr, a, STAGES[i + 1].t + 0.006));
      this.add(c2, 'rods', this.stageGroups[i + 1]);
    });
  }

  // ------------------------------------------------------------------ wiring
  computeConnectors() {
    const h = PKG.half;
    this.conn = [];
    for (let k = 0; k < NLINES; k++) {
      const a = lineAngle(k), c = Math.cos(a), s = Math.sin(a);
      let p, n;
      if (Math.abs(c) > Math.abs(s) + 1e-3) {
        n = V(Math.sign(c), 0, 0);
        p = V(Math.sign(c) * h, PKG.baseH / 2, THREE.MathUtils.clamp((h * s) / Math.abs(c), -0.03, 0.03));
      } else {
        n = V(0, 0, Math.sign(s));
        p = V(THREE.MathUtils.clamp((h * c) / Math.abs(s), -0.03, 0.03), PKG.baseH / 2, Math.sign(s) * h);
      }
      p.add(n.clone().multiplyScalar(PKG.connLen));
      this.conn.push({ k, angle: a, conn: { p, n } });
    }
  }

  gapCurve(i, k) {
    const a = lineAngle(k), rt = lineR(i), rb = lineR(i + 1), g = STAGES[i].gap, d = 0.1;
    return new THREE.CatmullRomCurve3([
      P(rt, a, 0), P(rt, a, -0.1 * g), P(rt + 0.02, a + d * 0.5, -0.32 * g), P((rt + rb) / 2 + 0.028, a + d, -0.52 * g),
      P(rb + 0.016, a + d * 0.5, -0.72 * g), P(rb, a, -0.9 * g), P(rb, a, -g),
    ], false, 'centripetal');
  }

  flexCurve(k) {
    const a = lineAngle(k), r0 = lineR(0), t = STAGES[0].t, off = (k - 5.5) * 0.011;
    const rackTop = RACK.h + FLOOR_Y - TOP_Y;
    return new THREE.CatmullRomCurve3([
      V(RACK.x + 0.1 + off * 0.5, rackTop + 0.01, RACK.z + off * 0.8),
      V(RACK.x + 0.12 + off * 0.5, rackTop + 0.2, RACK.z + 0.02 + off * 0.8),
      V(-1.9, 0.42, -0.95 + off),
      V(-1.1, 0.66, -0.5 + off),
      V(-0.47, 0.6, -0.12 + off * 1.4),
      V(-0.22, 0.44, off * 0.9),
      P(r0, a, t + 0.2), P(r0, a, t + 0.06), P(r0, a, t + 0.018),
    ], false, 'centripetal');
  }

  stemCurve(k) {
    const a = lineAngle(k), rb = lineR(5), c = this.conn[k].conn;
    const cp = c.p.clone().add(V(0, -STEM, 0));
    return new THREE.CatmullRomCurve3([
      P(rb, a, 0), P(rb, a, -0.1), P(rb * 0.94, a, -0.15),
      cp.clone().add(c.n.clone().multiplyScalar(0.032)).setY(cp.y + 0.014),
      cp.clone().add(c.n.clone().multiplyScalar(0.01)), cp,
    ], false, 'centripetal');
  }

  buildLines() {
    const coax = partMat('silver', 'coax'), coaxCu = partMat('copper', 'coax');
    const blue = partMat('cableBlue', 'cables'), grey = partMat('cableGrey', 'cables');
    for (let k = 0; k < NLINES; k++) {
      const mat = k === ROLES.readOut ? coaxCu : coax;
      const fc = this.flexCurve(k);
      this.add(new THREE.Mesh(new THREE.TubeGeometry(fc, 220, 0.0034, 10), k === ROLES.readOut || k === ROLES.readIn ? grey : blue), 'cables', this.stageGroups[0]);
      this.linePaths[k].push({ curve: fc, obj: this.stageGroups[0] });
      for (let i = 0; i < STAGES.length - 1; i++) {
        const c = this.gapCurve(i, k);
        this.add(new THREE.Mesh(new THREE.TubeGeometry(c, 90, LINE_R, 8), mat), 'coax', this.gapGroups[i]);
        this.linePaths[k].push({ curve: c, obj: this.gapGroups[i] });
      }
      const sc = this.stemCurve(k);
      this.add(new THREE.Mesh(new THREE.TubeGeometry(sc, 70, LINE_R, 8), mat), 'coax', this.stageGroups[5]);
      this.linePaths[k].push({ curve: sc, obj: this.stageGroups[5] });
    }
    // readout chain: HEMT on 4 K, isolator on MXC, TWPA below MXC
    const ar = lineAngle(ROLES.readOut);
    const hemt = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.022), partMat('goldSmooth', 'hemt'));
    hemt.position.copy(P(lineR(2), ar, STAGES[2].t + 0.014));
    hemt.rotation.y = -ar;
    this.add(hemt, 'hemt', this.stageGroups[2]);
    const fins = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.024), partMat('copper', 'hemt'));
    fins.position.copy(P(lineR(2), ar, STAGES[2].t + 0.03)); fins.rotation.y = -ar;
    this.add(fins, 'hemt', this.stageGroups[2]);
    this.hemt = hemt;
    const iso = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.018), partMat('aluminum', 'iso'));
    iso.position.copy(P(lineR(5), ar, STAGES[5].t + 0.009)); iso.rotation.y = -ar;
    this.add(iso, 'iso', this.stageGroups[5]);
    const isoMag = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.0185, 20), partMat('black', 'iso'));
    isoMag.position.copy(P(lineR(5), ar, STAGES[5].t + 0.009));
    this.add(isoMag, 'iso', this.stageGroups[5]);
    const twpa = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.02), partMat('goldSmooth', 'iso'));
    twpa.position.copy(P(lineR(5), ar, -0.045)); twpa.rotation.y = -ar;
    this.add(twpa, 'iso', this.stageGroups[5]);
  }

  // ------------------------------------------------------------------ QPU
  buildQPUStem() {
    const sg = this.stageGroups[5];
    const stemMat = partMat('goldSmooth', 'stem');
    [0, 106, 180, 254].map(D).forEach(a => {
      const rod = new THREE.Mesh(cylY(0.0055, STEM, 0, 20), stemMat);
      rod.position.copy(P(0.075, a, 0));
      this.add(rod, 'stem', sg);
    });
    const bp = new THREE.Mesh(cylY(0.095, 0.01, -STEM, 64), partMat('gold', 'stem'));
    this.add(bp, 'stem', sg);
    const q = buildQPU(this.conn, ROLES);
    q.group.position.y = -STEM;
    sg.add(q.group);
    this.qpu = q;
    const la = new THREE.Object3D();
    la.position.set(-0.06, -STEM + 0.01, 0.04);
    sg.add(la);
    this.labelAnchors.push({ obj: la, temp: '10 mK', name: 'Quantum processor' });
  }

  // ------------------------------------------------------------------ cryocooler
  buildPulseTube() {
    const g0 = STAGES[0].gap, g1 = STAGES[1].gap, x = 0.22;
    const steel = partMat('steelLinear', 'pt'), cu = partMat('copper', 'pt');
    const regen0 = new THREE.Mesh(cylY(0.03, g0, 0, 40), steel); regen0.position.set(x, 0, 0);
    const tube0 = new THREE.Mesh(cylY(0.011, g0, 0, 20), steel); tube0.position.set(x, 0, 0.046);
    this.add(regen0, 'pt', this.gapGroups[0]); this.add(tube0, 'pt', this.gapGroups[0]);
    const regen1 = new THREE.Mesh(cylY(0.021, g1, 0, 40), steel); regen1.position.set(x, 0, 0);
    const tube1 = new THREE.Mesh(cylY(0.0085, g1, 0, 20), steel); tube1.position.set(x, 0, 0.036);
    this.add(regen1, 'pt', this.gapGroups[1]); this.add(tube1, 'pt', this.gapGroups[1]);
    const fl1 = new THREE.Mesh(cylY(0.055, 0.022, 0, 48), cu); fl1.position.set(x, 0, 0.01);
    this.add(fl1, 'pt', this.stageGroups[1]);
    const fl2 = new THREE.Mesh(cylY(0.044, 0.024, STAGES[2].t + 0.024, 48), cu); fl2.position.set(x, 0, 0.008);
    this.add(fl2, 'pt', this.stageGroups[2]);
    // copper braids (thermal links) from cold heads to plate
    const braidGeo = new THREE.TorusGeometry(0.03, 0.005, 8, 24, Math.PI);
    [this.stageGroups[1], this.stageGroups[2]].forEach((sg, j) => {
      const b = new THREE.Mesh(braidGeo, cu);
      b.position.set(x - 0.07, j ? STAGES[2].t + 0.002 : -0.002, 0);
      b.rotation.set(j ? 0 : Math.PI, Math.PI / 2, 0);
      this.add(b, 'pt', sg);
    });
    // motor head on top
    const t = STAGES[0].t, sg0 = this.stageGroups[0];
    const head = new THREE.Mesh(cylY(0.066, 0.022, t + 0.022, 48), partMat('steel', 'pt')); head.position.x = x;
    const motor = new THREE.Mesh(cylY(0.05, 0.13, t + 0.152, 48), partMat('aluminum', 'pt')); motor.position.x = x;
    const cap = new THREE.Mesh(cylY(0.052, 0.03, t + 0.182, 48), partMat('black', 'pt')); cap.position.x = x;
    [head, motor, cap].forEach(m => this.add(m, 'pt', sg0));
    const hoseMat = partMat('hose', 'pt');
    [-0.022, 0.022].forEach((dz, j) => {
      const c = new THREE.CatmullRomCurve3([V(x, t + 0.17, dz), V(x + 0.03, t + 0.24, dz), V(x + 0.2, t + 0.42, dz * 2), V(x + 0.7, t + 0.5, 0.15 + dz * 3), V(x + 2.6, t + 0.1, 0.8 + j * 0.1), V(x + 3.4, FLOOR_Y - TOP_Y + 0.04, 0.9 + j * 0.1)], false, 'centripetal');
      this.add(new THREE.Mesh(new THREE.TubeGeometry(c, 160, 0.011, 12), hoseMat), 'pt', sg0);
    });
  }

  // ------------------------------------------------------------------ dilution unit
  buildDilutionUnit() {
    const steel = partMat('steelLinear', 'dil'), cu = partMat('copper', 'dil'), ag = partMat('silver', 'dil');
    const capMat = partMat('copper', 'dil');
    const cp = P(CAP.r, CAP.a, 0);
    const fr = this.flowRefs;
    // down: condensing line (He-3 returns)
    fr.push([this.stageGroups[0], V(cp.x, STAGES[0].t + 0.1, cp.z)]);
    for (let i = 0; i < 3; i++) {
      const g = STAGES[i].gap;
      const pump = new THREE.Mesh(cylY(0.03, g, 0, 48), steel);
      this.add(pump, 'dil', this.gapGroups[i]);
      const capT = new THREE.Mesh(cylY(0.0025, g, 0, 10), capMat); capT.position.set(cp.x, 0, cp.z);
      this.add(capT, 'dil', this.gapGroups[i]);
      fr.push([this.gapGroups[i], V(cp.x, 0, cp.z)], [this.gapGroups[i], V(cp.x, -g, cp.z)]);
      if (i > 0) {
        const anchor = new THREE.Mesh(cylY(0.042, 0.014, 0, 48), cu);
        this.add(anchor, 'dil', this.stageGroups[i]);
      }
    }
    // still → cold plate: still pot + heat exchanger spiral
    const g3 = STAGES[3].gap, g4 = STAGES[4].gap;
    const still = new THREE.Mesh(cylY(0.062, 0.05, 0, 64), cu);
    this.add(still, 'dil', this.gapGroups[3]);
    const stillCap = new THREE.Mesh(cylY(0.066, 0.006, -0.05, 64), partMat('goldSmooth', 'dil'));
    this.add(stillCap, 'dil', this.gapGroups[3]);
    this.add(new THREE.Mesh(cylY(0.008, g3, 0, 16), ag), 'dil', this.gapGroups[3]);
    const hx3 = [P(CAP.r, CAP.a, 0), P(CAP.r, CAP.a, -0.056), ...helixPts(0.045, CAP.a, -0.066, -g3 + 0.006, 5)];
    const hx3c = new THREE.CatmullRomCurve3(hx3, false, 'centripetal');
    this.add(new THREE.Mesh(new THREE.TubeGeometry(hx3c, 400, 0.0032, 8), ag), 'dil', this.gapGroups[3]);
    hx3.filter((_, j) => j % 6 === 0).forEach(p => fr.push([this.gapGroups[3], p]));
    // cold plate → MXC
    const a4 = CAP.a + 5 * Math.PI * 2;
    const hx4 = [...helixPts(0.045, a4, -0.006, -g4 + 0.06, 4, 96), P(0.02, a4 + 8 * Math.PI, -g4 + 0.048)];
    const hx4c = new THREE.CatmullRomCurve3(hx4, false, 'centripetal');
    this.add(new THREE.Mesh(new THREE.TubeGeometry(hx4c, 320, 0.0032, 8), ag), 'dil', this.gapGroups[4]);
    hx4.filter((_, j) => j % 6 === 0).forEach(p => fr.push([this.gapGroups[4], p]));
    this.add(new THREE.Mesh(cylY(0.008, g4 - 0.045, 0, 16), ag), 'dil', this.gapGroups[4]);
    [0, Math.PI].forEach(a => {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.022), ag);
      blk.position.copy(P(0.1, a + 0.3, -g4 * 0.45)); blk.rotation.y = -(a + 0.3);
      this.add(blk, 'dil', this.gapGroups[4]);
    });
    // mixing chamber pot on MXC plate
    const t5 = STAGES[5].t;
    const mxc = new THREE.Mesh(cylY(0.05, 0.045, t5 + 0.045, 64), cu);
    this.add(mxc, 'dil', this.stageGroups[5]);
    const mxcCap = new THREE.Mesh(cylY(0.054, 0.006, t5 + 0.051, 64), partMat('goldSmooth', 'dil'));
    this.add(mxcCap, 'dil', this.stageGroups[5]);
    // up: dilute phase pumped back through still to room temperature
    fr.push([this.stageGroups[5], V(0, t5 + 0.02, 0)], [this.gapGroups[4], V(0, -g4 * 0.5, 0)], [this.gapGroups[4], V(0, 0, 0)],
      [this.gapGroups[3], V(0, -g3 * 0.5, 0)], [this.gapGroups[3], V(0, -0.025, 0)]);
    for (let i = 2; i >= 0; i--) fr.push([this.gapGroups[i], V(0, -STAGES[i].gap, 0)], [this.gapGroups[i], V(0, 0, 0)]);
    fr.push([this.stageGroups[0], V(0, STAGES[0].t + 0.4, 0)], [this.stageGroups[0], V(cp.x * 0.5, STAGES[0].t + 0.25, cp.z * 0.5)]);
  }

  // ------------------------------------------------------------------ room-temperature top
  buildTopHardware() {
    const sg = this.stageGroups[0], t = STAGES[0].t;
    // hermetic SMA bulkheads
    const geo = mergeGeometries([cylY(0.0058, 0.016, t + 0.016, 6), cylY(0.0036, 0.008, t + 0.024, 20)]);
    const inst = new THREE.InstancedMesh(geo, partMat('goldSmooth', 's300'), NLINES);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let k = 0; k < NLINES; k++) inst.setMatrixAt(k, m.compose(P(lineR(0), lineAngle(k), 0), q.identity(), ONE));
    this.add(inst, 's300', sg);
    // still pumping line + elbow
    const pump = partMat('steelLinear', 'dil');
    const pc = new THREE.CatmullRomCurve3([V(0, t, 0), V(0, t + 0.66, 0), V(0, t + 0.74, -0.03), V(0, t + 0.77, -0.11), V(0, t + 0.78, -0.6), V(0, t + 0.78, -4)], false, 'centripetal');
    this.add(new THREE.Mesh(new THREE.TubeGeometry(pc, 200, 0.036, 24), pump), 'dil', sg);
    [0.03, 0.3, 0.6].forEach(y => {
      const col = new THREE.Mesh(cylY(0.046, 0.018, t + y + 0.018, 32), partMat('steel', 'dil'));
      this.add(col, 'dil', sg);
    });
    // KF ports with blank caps
    [[0.345, 200], [0.345, 255], [0.33, 25]].forEach(([r, a]) => {
      const p = P(r, D(a), 0);
      const port = new THREE.Mesh(cylY(0.018, 0.05, t + 0.05, 24), partMat('steel', 's300')); port.position.set(p.x, 0, p.z);
      const clamp = new THREE.Mesh(cylY(0.026, 0.012, t + 0.056, 24), partMat('aluminum', 's300')); clamp.position.set(p.x, 0, p.z);
      this.add(port, 's300', sg); this.add(clamp, 's300', sg);
    });
  }

  // ------------------------------------------------------------------ shields
  buildShields() {
    registerPart('shield'); registerPart('mushield');
    const defs = [
      { stage: 0, r: 0.405, mat: 'aluminum', margin: 0.12 },
      { stage: 1, r: 0.352, mat: 'can50', margin: 0.09 },
      { stage: 2, r: 0.313, mat: 'copper', margin: 0.06 },
      { stage: 3, r: 0.274, mat: 'goldSmooth', margin: 0.035 },
    ];
    const setup = m => { m.side = THREE.DoubleSide; m.clippingPlanes = this.clipPlanes; m.clipIntersection = true; m.clipShadows = true; return m; };
    defs.forEach(d => {
      const mat = setup(partMat(d.mat, 'shield' + d.stage));
      registerPart('shield' + d.stage);
      const g = new THREE.Group(); this.root.add(g);
      const wallGeo = new THREE.CylinderGeometry(d.r, d.r, 1, 160, 1, true);
      wallGeo.translate(0, -0.5, 0);
      const wall = new THREE.Mesh(wallGeo, mat);
      const capGeo = new THREE.CircleGeometry(d.r, 160); capGeo.rotateX(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, mat);
      const lip = new THREE.Mesh(cylY(d.r + 0.012, 0.016, 0, 160), mat);
      [wall, cap, lip].forEach(o => { this.add(o, 'shield' + d.stage, g); o.userData.shield = true; });
      g.visible = false;
      this.cans.push({ ...d, g, wall, cap, lip });
    });
    // magnetic (mu-metal) shield around the processor
    const mu = setup(partMat('mu', 'mushield'));
    const g = new THREE.Group(); this.stageGroups[5].add(g);
    const wallGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 128, 1, true); wallGeo.translate(0, -0.5, 0);
    const wall = new THREE.Mesh(wallGeo, mu);
    const capGeo = new THREE.CircleGeometry(0.16, 128); capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, mu);
    [wall, cap].forEach(o => { this.add(o, 'mushield', g); o.userData.shield = true; });
    g.position.y = -0.004;
    g.visible = false;
    this.mu = { g, wall, cap, h: STEM + 0.03 };
  }

  setShieldMode(mode) {
    this.shieldMode = mode;
    this.shieldTarget = mode === 'open' ? 0 : 1;
    this.cutaway = mode === 'cutaway';
  }

  // ------------------------------------------------------------------ frame & lab
  buildFrame() {
    const g = new THREE.Group(); this.root.add(g);
    const mat = partMat('frame', 'frame');
    const H = 0.5, w = 0.06, topY = TOP_Y + 0.55, midY = TOP_Y - 0.04;
    const legH = topY + w / 2 - FLOOR_Y - 0.03;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(w, legH, w), mat);
      leg.position.set(x * H, FLOOR_Y + 0.03 + legH / 2, z * H);
      this.add(leg, 'frame', g);
      const foot = new THREE.Mesh(cylY(0.04, 0.03, FLOOR_Y + 0.03, 24), partMat('rubber', 'frame'));
      foot.position.set(x * H, 0, z * H);
      this.add(foot, 'frame', g);
    });
    [topY, midY, FLOOR_Y + 0.3].forEach(y => {
      [1, -1].forEach(s => {
        const bx = new THREE.Mesh(new THREE.BoxGeometry(2 * H + w, w, w), mat); bx.position.set(0, y, s * H);
        const bz = new THREE.Mesh(new THREE.BoxGeometry(w, w, 2 * H + w), mat); bz.position.set(s * H, y, 0);
        this.add(bx, 'frame', g); this.add(bz, 'frame', g);
      });
    });
    // brackets carrying the top flange
    [0, 90, 180, 270].map(D).forEach(a => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.07), mat);
      b.position.copy(P(0.445, a, TOP_Y - 0.01)); b.rotation.y = -a;
      this.add(b, 'frame', g);
    });
    // floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), MAT.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    this.root.add(floor);
  }

  buildRack() {
    const g = new THREE.Group();
    g.position.set(RACK.x, FLOOR_Y, RACK.z);
    g.rotation.y = -Math.atan2(-RACK.z, -RACK.x);
    this.root.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, RACK.h, 0.62), partMat('black', 'rack'));
    body.position.y = RACK.h / 2;
    this.add(body, 'rack', g);
    // waveform screen texture
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#02060a'; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#1a3a4a'; x.lineWidth = 1;
    for (let i = 0; i < 512; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); }
    x.strokeStyle = '#46d9ff'; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < 512; i++) {
      const env = Math.exp(-(((i % 170) - 85) ** 2) / 500);
      const y = 64 + Math.sin(i * 0.55) * 46 * env;
      i ? x.lineTo(i, y) : x.moveTo(i, y);
    }
    x.stroke();
    const scr = new THREE.CanvasTexture(c); scr.colorSpace = THREE.SRGBColorSpace;
    const units = [0.12, 0.09, 0.18, 0.09, 0.12, 0.09, 0.18, 0.12];
    let y = 1.85;
    const panel = partMat('frame', 'rack');
    units.forEach((h, i) => {
      const u = new THREE.Mesh(new THREE.BoxGeometry(0.02, h - 0.008, 0.56), panel);
      u.position.set(0.32, y - h / 2, 0);
      this.add(u, 'rack', g);
      if (h >= 0.12) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.2, h * 0.55), new THREE.MeshBasicMaterial({ map: scr, color: new THREE.Color(1.6, 1.6, 1.6) }));
        s.position.set(0.3301 + 0.001, y - h / 2, -0.12); s.rotation.y = Math.PI / 2;
        g.add(s);
      }
      for (let j = 0; j < 6; j++) {
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.008), new THREE.MeshBasicMaterial({ color: 0x000000 }));
        led.position.set(0.3315, y - h / 2, 0.08 + j * 0.03); led.rotation.y = Math.PI / 2;
        led.userData.base = j % 3 === 0 ? new THREE.Color(0.2, 3, 0.6) : new THREE.Color(0.3, 1.6, 4);
        led.userData.phase = Math.random() * 10; led.userData.rate = 0.5 + Math.random() * 3;
        g.add(led); this.leds.push(led);
      }
      y -= h;
    });
  }

  // ------------------------------------------------------------------ He-3 flow particles
  buildFlow() {
    const N = 220;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new THREE.PointsMaterial({ size: 0.014, map: TEX.glow, color: new THREE.Color(0.4, 2.4, 4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.flow = new THREE.Points(geo, mat);
    this.flow.frustumCulled = false;
    this.flow.visible = false;
    this.flowU = Float32Array.from({ length: N }, (_, i) => i / N + Math.random() * 0.002);
    this.scene.add(this.flow);
  }

  rebuildFlowCurve() {
    const pts = this.flowRefs.map(([o, p]) => p.clone().applyMatrix4(o.matrixWorld));
    this.flowCurve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    this.flowCurve.arcLengthDivisions = 1500;
    this.flowCurve.updateArcLengths();
  }

  // ------------------------------------------------------------------ layout
  setExplode(f) {
    this.explode = f;
    let y = TOP_Y;
    STAGES.forEach((s, i) => {
      if (i > 0) y = y - STAGES[i - 1].gap * f - s.t;
      this.stageGroups[i].position.y = y;
      this.gapGroups[i].position.y = y;
      this.gapGroups[i].scale.y = f;
    });
    this.mxcY = y;
    this.bottomY = y - STEM - 0.04;
    this.root.updateMatrixWorld(true);
    this.rebuildFlowCurve();
    this.layoutShields();
  }

  layoutShields() {
    const p = this.shieldProgress;
    this.cans.forEach((c, idx) => {
      const top = this.stageGroups[c.stage].position.y;
      const full = top - (this.bottomY - c.margin);
      const local = THREE.MathUtils.clamp(p * 1.6 - idx * 0.2, 0, 1);
      const e = local * local * (3 - 2 * local);
      const h = Math.max(full * e, 0.0001);
      c.g.position.y = top;
      c.wall.scale.y = h;
      c.cap.position.y = -h;
      c.g.visible = e > 0.001;
    });
    const e = THREE.MathUtils.clamp(p * 1.6 - 0.8, 0, 1);
    this.mu.wall.scale.y = Math.max(this.mu.h * e, 0.0001);
    this.mu.cap.position.y = -this.mu.h * e;
    this.mu.g.visible = e > 0.001;
  }

  // ------------------------------------------------------------------ per-frame
  update(dt, camera) {
    this.time += dt;
    // shields
    if (Math.abs(this.shieldProgress - this.shieldTarget) > 1e-4) {
      const dir = Math.sign(this.shieldTarget - this.shieldProgress);
      this.shieldProgress = THREE.MathUtils.clamp(this.shieldProgress + dir * dt * 0.7, 0, 1);
      this.layoutShields();
    }
    // cutaway wedge facing the camera
    const [p1, p2] = this.clipPlanes;
    if (this.cutaway) {
      const phi = Math.atan2(camera.position.z, camera.position.x), al = D(55);
      const n1 = phi + al + Math.PI / 2, n2 = phi - al - Math.PI / 2;
      p1.normal.set(Math.cos(n1), 0, Math.sin(n1)); p1.constant = 0;
      p2.normal.set(Math.cos(n2), 0, Math.sin(n2)); p2.constant = 0;
    } else {
      p1.normal.set(1, 0, 0); p1.constant = 100;
      p2.normal.set(1, 0, 0); p2.constant = 100;
    }
    // lid
    if (Math.abs(this.lidOpen - this.lidTarget) > 1e-4) {
      this.lidOpen = THREE.MathUtils.clamp(this.lidOpen + Math.sign(this.lidTarget - this.lidOpen) * dt * 1.2, 0, 1);
      const e = this.lidOpen * this.lidOpen * (3 - 2 * this.lidOpen);
      this.qpu.lid.position.y = this.qpu.lidRestY + e * 0.06;
      this.qpu.lid.position.x = -e * 0.012;
      this.qpu.lid.rotation.z = e * 0.35;
    }
    // He-3 flow
    if (this.flow.visible) {
      const pos = this.flow.geometry.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < this.flowU.length; i++) {
        this.flowU[i] = (this.flowU[i] + dt * 0.035) % 1;
        this.flowCurve.getPointAt(this.flowU[i], v);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
    }
    // rack LEDs
    for (const l of this.leds) {
      const on = Math.sin(this.time * l.userData.rate + l.userData.phase) > 0.3;
      l.material.color.copy(on ? l.userData.base : l.userData.base.clone().multiplyScalar(0.05));
    }
  }

  // ------------------------------------------------------------------ helpers
  pointOnLine(k, s, out) {
    const segs = this.linePaths[k];
    const n = segs.length;
    const x = THREE.MathUtils.clamp(s, 0, 0.99999) * n;
    const i = Math.floor(x);
    segs[i].curve.getPoint(x - i, out);
    return out.applyMatrix4(segs[i].obj.matrixWorld);
  }

  segmentLengths(k) {
    const v = new THREE.Vector3(), w = new THREE.Vector3();
    return this.linePaths[k].map(({ curve, obj }) => {
      let L = 0;
      curve.getPoint(0, w).applyMatrix4(obj.matrixWorld);
      for (let i = 1; i <= 16; i++) { curve.getPoint(i / 16, v).applyMatrix4(obj.matrixWorld); L += v.distanceTo(w); w.copy(v); }
      return L;
    });
  }

  chipWorld(out = new THREE.Vector3()) { return this.qpu.chipCenter.getWorldPosition(out); }
}
