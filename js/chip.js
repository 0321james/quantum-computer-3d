// Quantum processor: package, PCB, wirebonds and a procedurally drawn 3-transmon chip
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, partMat, registerPart } from './materials.js';

const D = THREE.MathUtils.degToRad;
const Y = new THREE.Vector3(0, 1, 0);

export const CHIP = { W: 0.022, T: 0.0007, rot: D(200) };
export const PKG = { half: 0.04, baseH: 0.014, pcbW: 0.07, pcbT: 0.0016, connLen: 0.011 };
export const QUBITS = [{ u: 0.3, v: 0.42 }, { u: 0.5, v: 0.42 }, { u: 0.7, v: 0.42 }];
const ARM = 0.07, AW = 0.018, AG = 0.01;     // Xmon arm length / width / gap (chip units)
const CW = 0.012, CG = 0.007;                // coplanar waveguide centre width / gap
const FEED_V = 0.80;
const PE = 0.055;                            // pad centre distance from chip edge

// pads: top 0-4, bottom 5-9, left 10-13, right 14-17
const PADS = [
  ...[0.14, 0.3, 0.5, 0.7, 0.86].map(u => ({ u, v: PE, side: 't' })),
  ...[0.14, 0.32, 0.5, 0.68, 0.86].map(u => ({ u, v: 1 - PE, side: 'b' })),
  ...[0.2, 0.38, 0.56, FEED_V].map(v => ({ u: PE, v, side: 'l' })),
  ...[0.2, 0.38, 0.56, FEED_V].map(v => ({ u: 1 - PE, v, side: 'r' })),
];
const SIDE_N = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] }; // outward normal in (u,v)
const FUNCTIONAL = { drive: [1, 2, 3], readIn: 13, readOut: 17 };

// ---------------------------------------------------------------- chip artwork
function drawChip(g, S, pal) {
  const X = u => u * S;
  const path = pts => { g.beginPath(); pts.forEach(([u, v], i) => (i ? g.lineTo(X(u), X(v)) : g.moveTo(X(u), X(v)))); };
  const cpw = (pts, w = CW, gp = CG) => {
    g.lineJoin = 'round';
    g.lineCap = 'round'; g.strokeStyle = pal.gap; g.lineWidth = (w + 2 * gp) * S; path(pts); g.stroke();
    g.lineCap = 'butt'; g.strokeStyle = pal.metal; g.lineWidth = w * S; path(pts); g.stroke();
  };
  const rect = (u, v, w, h, c) => { g.fillStyle = c; g.fillRect(X(u - w / 2), X(v - h / 2), X(w), X(h)); };

  g.fillStyle = pal.metal; g.fillRect(0, 0, S, S);
  // flux-trapping hole lattice in the ground plane
  g.fillStyle = pal.hole || pal.gap;
  const hs = 0.0032 * S;
  for (let u = 0.02; u < 0.985; u += 0.0125) for (let v = 0.02; v < 0.985; v += 0.0125) g.fillRect(X(u) - hs / 2, X(v) - hs / 2, hs, hs);
  // dicing street
  g.strokeStyle = pal.gap; g.lineWidth = 0.014 * S; g.strokeRect(0, 0, S, S);

  // feedline
  cpw([[PE, FEED_V], [1 - PE, FEED_V]], CW * 1.1);
  QUBITS.forEach(({ u, v }) => {
    // drive line, open-ended near the top arm
    cpw([[u, PE], [u, v - ARM - 0.032]], CW * 0.8, CG * 0.8);
    // quarter-wave readout resonator meander
    const pts = [[u, v + ARM + AG + 0.012], [u, 0.53]];
    let dir = -1;
    for (let y = 0.53; y < 0.74; y += 0.035) {
      pts.push([u + dir * 0.045, y]);
      pts.push([u + dir * 0.045, Math.min(y + 0.035, 0.74)]);
      dir *= -1;
    }
    pts.push([u, 0.74], [u, 0.772]);
    cpw(pts, CW * 0.8, CG * 0.8);
  });
  // coupling buses between neighbours
  for (let i = 0; i < 2; i++) {
    const a = QUBITS[i], b = QUBITS[i + 1], m = (a.u + b.u) / 2, v = a.v;
    cpw([[a.u + ARM + AG + 0.004, v], [b.u - ARM - AG - 0.004, v]], CW * 0.8, CG * 0.8);
    cpw([[m, v], [m, 0.35], [m - 0.04, 0.35], [m - 0.04, 0.315], [m + 0.04, 0.315], [m + 0.04, 0.28], [m - 0.04, 0.28], [m - 0.04, 0.245], [m, 0.245]], CW * 0.7, CG * 0.7);
  }
  // Xmon crosses
  QUBITS.forEach(({ u, v }) => {
    rect(u, v, 2 * (ARM + AG), AW + 2 * AG, pal.gap);
    rect(u, v, AW + 2 * AG, 2 * (ARM + AG), pal.gap);
    rect(u, v, 2 * ARM, AW, pal.metal);
    rect(u, v, AW, 2 * ARM, pal.metal);
    // SQUID loop (Josephson junctions) at the end of the left arm
    const sx = u - ARM - AG * 0.5;
    rect(sx, v, AG * 0.9, AW * 0.9, pal.gap);
    g.strokeStyle = pal.metal; g.lineWidth = 0.0016 * S;
    g.strokeRect(X(sx - AG * 0.35), X(v - AW * 0.3), X(AG * 0.7), X(AW * 0.6));
    if (pal.jj) { rect(sx, v - AW * 0.3, 0.0018, 0.0026, pal.jj); rect(sx, v + AW * 0.3, 0.0018, 0.0026, pal.jj); }
  });
  // bond pads
  PADS.forEach(p => {
    const vert = p.side === 't' || p.side === 'b';
    const w = vert ? 0.05 : 0.064, h = vert ? 0.064 : 0.05;
    rect(p.u, p.v, w + 0.024, h + 0.024, pal.gap);
    rect(p.u, p.v, w, h, pal.metal);
  });
  // taper stubs connecting functional pads to their lines
  const stub = (pi, len) => {
    const p = PADS[pi], [nx, ny] = SIDE_N[p.side];
    cpw([[p.u, p.v], [p.u - nx * len, p.v - ny * len]], CW * 0.9, CG * 0.9);
    rect(p.u, p.v, 0.05 * (nx ? 1.28 : 1), 0.05 * (ny ? 1.28 : 1), pal.metal);
  };
  FUNCTIONAL.drive.forEach(i => stub(i, 0.06));
  stub(FUNCTIONAL.readIn, 0.06); stub(FUNCTIONAL.readOut, 0.06);
  // alignment marks + label
  [[0.035, 0.035], [0.965, 0.035], [0.035, 0.965], [0.965, 0.965]].forEach(([u, v]) => {
    rect(u, v, 0.022, 0.004, pal.gap); rect(u, v, 0.004, 0.022, pal.gap);
  });
  g.fillStyle = pal.gap;
  const drawUprightText = (text, u, v, size) => {
    g.save();
    g.translate(X(u), X(v));
    g.rotate(Math.PI);
    g.font = `600 ${size * S}px Menlo, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, 0);
    g.restore();
  };
  drawUprightText('QPU-3Q · Al/Nb on Si · rev.7', 0.5, 0.89, 0.023);
  ['Q0', 'Q1', 'Q2'].forEach((t, i) => drawUprightText(t, QUBITS[i].u - 0.038, QUBITS[i].v + 0.038, 0.02));
}

function canvasTex(S, draw, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  draw(c.getContext('2d'), S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  return t;
}

function drawPCB(g, S, pal, traces, chipHalf) {
  const X = u => u * S;
  g.fillStyle = pal.metal; g.fillRect(0, 0, S, S);
  // via fence
  for (let u = 0.03; u < 0.98; u += 0.035) for (let v = 0.03; v < 0.98; v += 0.035) {
    if (Math.abs(u - 0.5) < chipHalf + 0.06 && Math.abs(v - 0.5) < chipHalf + 0.06) continue;
    g.fillStyle = pal.gap; g.beginPath(); g.arc(X(u), X(v), 0.006 * S, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal.via || pal.metal; g.beginPath(); g.arc(X(u), X(v), 0.0035 * S, 0, Math.PI * 2); g.fill();
  }
  // traces (coplanar waveguide)
  g.lineJoin = 'round';
  traces.forEach(pts => {
    const path = () => { g.beginPath(); pts.forEach(([u, v], i) => (i ? g.lineTo(X(u), X(v)) : g.moveTo(X(u), X(v)))); };
    g.lineCap = 'butt'; g.strokeStyle = pal.gap; g.lineWidth = 0.04 * S; path(); g.stroke();
    g.strokeStyle = pal.metal; g.lineWidth = 0.018 * S; path(); g.stroke();
  });
  // chip pocket
  const h = chipHalf + 0.012;
  g.fillStyle = pal.gap; g.fillRect(X(0.5 - h), X(0.5 - h), X(2 * h), X(2 * h));
  // edge
  g.strokeStyle = pal.gap; g.lineWidth = 0.01 * S; g.strokeRect(0, 0, S, S);
  g.fillStyle = pal.gap; g.font = `600 ${0.025 * S}px Menlo, monospace`;
  g.fillText('QB-PKG-12 · ENIG', X(0.62), X(0.97));
}

// ---------------------------------------------------------------- build
/**
 * @param lines [{k, angle, conn:{p:Vector3, n:Vector3}}]  connector positions in package-local coords
 */
export function buildQPU(lines, roles) {
  const group = new THREE.Group();
  group.name = 'qpu-package';
  ['qpu', 'chip'].forEach(registerPart);
  const add = (mesh, part, parent = group) => {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.part = part;
    registerPart(part).meshes.push(mesh);
    parent.add(mesh);
    return mesh;
  };

  const goldPkg = partMat('goldSmooth', 'qpu');
  const base = new THREE.Mesh(new THREE.BoxGeometry(PKG.half * 2, PKG.baseH, PKG.half * 2), goldPkg);
  base.position.y = PKG.baseH / 2;
  add(base, 'qpu');

  // pad positions (package coords) after chip rotation
  const W = CHIP.W, pcbTop = PKG.baseH + PKG.pcbT, chipTop = pcbTop + CHIP.T;
  const padPos = PADS.map(p => {
    const v = new THREE.Vector3((p.u - 0.5) * W, chipTop, (p.v - 0.5) * W).applyAxisAngle(Y, CHIP.rot);
    const [nu, nv] = SIDE_N[p.side];
    const n = new THREE.Vector3(nu, 0, nv).applyAxisAngle(Y, CHIP.rot);
    return { p: v, n, ang: Math.atan2(v.z, v.x) };
  });

  // assign every line to a pad (functional first, then nearest free by angle)
  const used = new Set();
  const assign = {};
  roles.drive.forEach((k, i) => { assign[k] = FUNCTIONAL.drive[i]; used.add(FUNCTIONAL.drive[i]); });
  assign[roles.readIn] = FUNCTIONAL.readIn; used.add(FUNCTIONAL.readIn);
  assign[roles.readOut] = FUNCTIONAL.readOut; used.add(FUNCTIONAL.readOut);
  const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  lines.forEach(L => {
    if (assign[L.k] !== undefined) return;
    let best = -1, bd = 1e9;
    padPos.forEach((pp, i) => { if (!used.has(i)) { const d = angDist(pp.ang, L.angle); if (d < bd) { bd = d; best = i; } } });
    assign[L.k] = best; used.add(best);
  });

  // PCB traces (in PCB uv space)
  const Wp = PKG.pcbW, toUV = v => [v.x / Wp + 0.5, v.z / Wp + 0.5];
  const traces = [];
  const bondPairs = [];
  lines.forEach(L => {
    const pad = padPos[assign[L.k]];
    const e = L.conn.p.clone(); // on package side
    const inward = L.conn.n.clone().multiplyScalar(-1);
    const edge = e.clone().add(inward.clone().multiplyScalar(PKG.connLen + PKG.half - Wp / 2 + 0.0005)); // on PCB edge
    const q = pad.p.clone().add(pad.n.clone().multiplyScalar(PE * W + 0.0016));
    const q2 = q.clone().add(pad.n.clone().multiplyScalar(0.004));
    const e2 = edge.clone().add(inward.clone().multiplyScalar(0.006));
    traces.push([edge, e2, q2, q].map(toUV));
    const along = new THREE.Vector3().crossVectors(Y, pad.n).multiplyScalar(0.00035);
    [-1, 1].forEach(s => bondPairs.push([pad.p.clone().add(along.clone().multiplyScalar(s)).add(pad.n.clone().multiplyScalar(-0.0002)), q.clone().add(along.clone().multiplyScalar(s)).setY(pcbTop)]));
  });

  // PCB
  const pal = { metal: '#e6b860', gap: '#2b2419', via: '#8c6a2e' };
  const S = 1024, chipHalfUV = W / 2 / Wp;
  const pcbColor = canvasTex(S, (g, s) => drawPCB(g, s, pal, traces, chipHalfUV), true);
  const pcbMetal = canvasTex(S, (g, s) => drawPCB(g, s, { metal: '#ffffff', gap: '#000000', via: '#ffffff' }, traces, chipHalfUV), false);
  const pcbRough = canvasTex(S, (g, s) => drawPCB(g, s, { metal: '#5a5a5a', gap: '#b4b4b4', via: '#5a5a5a' }, traces, chipHalfUV), false);
  const pcbMat = new THREE.MeshPhysicalMaterial({ map: pcbColor, metalnessMap: pcbMetal, roughnessMap: pcbRough, metalness: 1, roughness: 1, emissive: 0x000000 });
  registerPart('qpu').mats.add(pcbMat);
  const pcbTopGeo = new THREE.PlaneGeometry(Wp, Wp); pcbTopGeo.rotateX(-Math.PI / 2);
  const pcb = new THREE.Mesh(pcbTopGeo, pcbMat);
  pcb.position.y = pcbTop;
  add(pcb, 'qpu');
  const pcbSide = new THREE.Mesh(new THREE.BoxGeometry(Wp, PKG.pcbT * 0.98, Wp), new THREE.MeshStandardMaterial({ color: 0x3a2f20, roughness: 0.7 }));
  pcbSide.position.y = PKG.baseH + PKG.pcbT / 2 - 0.00002;
  add(pcbSide, 'qpu');

  // chip
  const chipGroup = new THREE.Group();
  chipGroup.rotation.y = CHIP.rot;
  chipGroup.position.y = pcbTop;
  group.add(chipGroup);
  const CS = 2048;
  const cColor = canvasTex(CS, (g, s) => drawChip(g, s, { metal: '#adb3be', gap: '#1c202c', hole: '#383d4a', jj: '#9b7bff' }), true);
  const cMetal = canvasTex(CS, (g, s) => drawChip(g, s, { metal: '#f2f2f2', gap: '#383838', hole: '#707070' }), false);
  const cRough = canvasTex(CS, (g, s) => drawChip(g, s, { metal: '#767676', gap: '#2b2b2b', hole: '#484848' }), false);
  const chipMat = new THREE.MeshPhysicalMaterial({
    map: cColor, metalnessMap: cMetal, roughnessMap: cRough, metalness: 0.92, roughness: 1,
    iridescence: 0.25, iridescenceIOR: 1.85, iridescenceThicknessRange: [260, 500], emissive: 0x000000,
  });
  registerPart('chip').mats.add(chipMat);
  const chipTopGeo = new THREE.PlaneGeometry(W, W); chipTopGeo.rotateX(-Math.PI / 2);
  const chipTopMesh = new THREE.Mesh(chipTopGeo, chipMat);
  chipTopMesh.position.y = CHIP.T + 0.00001;
  add(chipTopMesh, 'chip', chipGroup);
  const siMat = new THREE.MeshPhysicalMaterial({ color: 0x3c4150, metalness: 0.4, roughness: 0.3, emissive: 0x000000 });
  registerPart('chip').mats.add(siMat);
  const chipBody = new THREE.Mesh(new THREE.BoxGeometry(W, CHIP.T, W), siMat);
  chipBody.position.y = CHIP.T / 2;
  add(chipBody, 'chip', chipGroup);

  const qubitAnchors = QUBITS.map(({ u, v }) => {
    const o = new THREE.Object3D();
    o.position.set((u - 0.5) * W, CHIP.T + 0.00005, (v - 0.5) * W);
    chipGroup.add(o);
    return o;
  });
  const chipCenter = new THREE.Object3D();
  chipCenter.position.set(0, CHIP.T, 0);
  chipGroup.add(chipCenter);

  // wirebonds: signal + ground
  const bonds = [];
  const bondGeo = (a, b, h = 0.0011) => {
    const m1 = a.clone().lerp(b, 0.3); m1.y = Math.max(a.y, b.y) + h;
    const m2 = a.clone().lerp(b, 0.75); m2.y = Math.max(a.y, b.y) + h * 0.7;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m1, m2, b]), 14, 0.00006, 5);
  };
  bondPairs.forEach(([a, b]) => bonds.push(bondGeo(a, b)));
  ['t', 'b', 'l', 'r'].forEach(side => {
    const [nu, nv] = SIDE_N[side];
    for (let i = 0; i < 9; i++) {
      const t = 0.08 + i * 0.105;
      if (PADS.some(p => p.side === side && Math.abs((nu ? p.v : p.u) - t) < 0.05)) continue;
      const u = nu ? (nu > 0 ? 0.985 : 0.015) : t, v = nv ? (nv > 0 ? 0.985 : 0.015) : t;
      const a = new THREE.Vector3((u - 0.5) * W, chipTop, (v - 0.5) * W).applyAxisAngle(Y, CHIP.rot);
      const n = new THREE.Vector3(nu, 0, nv).applyAxisAngle(Y, CHIP.rot);
      const b = a.clone().add(n.multiplyScalar(0.0022)); b.y = pcbTop;
      bonds.push(bondGeo(a, b, 0.0008));
    }
  });
  const bondMesh = new THREE.Mesh(mergeGeometries(bonds), partMat('silver', 'chip'));
  add(bondMesh, 'chip');

  // lid (lifts off in chip view)
  const lid = new THREE.Group();
  const lidMat = partMat('goldSmooth', 'qpu');
  const lidTop = new THREE.Mesh(new THREE.BoxGeometry(PKG.half * 2, 0.004, PKG.half * 2), lidMat);
  lidTop.position.y = 0.012;
  add(lidTop, 'qpu', lid);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(x ? 0.004 : PKG.half * 2, 0.012, z ? 0.004 : PKG.half * 2), lidMat);
    wall.position.set(x * (PKG.half - 0.002), 0.006, z * (PKG.half - 0.002));
    add(wall, 'qpu', lid);
  });
  const screwGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 6);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => {
    const s = new THREE.Mesh(screwGeo, partMat('steel', 'qpu'));
    s.position.set(x * (PKG.half - 0.005), 0.0146, z * (PKG.half - 0.005));
    add(s, 'qpu', lid);
  });
  lid.position.y = pcbTop;
  group.add(lid);

  // SMA side-launch connectors
  const smaBody = new THREE.CylinderGeometry(0.0032, 0.0032, 0.011, 20); smaBody.rotateX(Math.PI / 2); smaBody.translate(0, 0, 0.0055);
  const smaNut = new THREE.CylinderGeometry(0.0048, 0.0048, 0.004, 6); smaNut.rotateX(Math.PI / 2); smaNut.translate(0, 0, 0.007);
  const smaFlange = new THREE.BoxGeometry(0.0085, 0.0085, 0.0015); smaFlange.translate(0, 0, 0.00075);
  const smaGeo = mergeGeometries([smaBody, smaNut, smaFlange]);
  lines.forEach(L => {
    const m = new THREE.Mesh(smaGeo, partMat('goldSmooth', 'qpu'));
    m.position.copy(L.conn.p).sub(L.conn.n.clone().multiplyScalar(PKG.connLen));
    m.lookAt(m.position.clone().add(L.conn.n));
    add(m, 'qpu');
  });

  return { group, chipGroup, chipCenter, qubitAnchors, lid, lidRestY: pcbTop, chipTop };
}
