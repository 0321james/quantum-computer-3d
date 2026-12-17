// Bloch-sphere renderers: crisp 2D canvas widget for the panel + small 3D glyph floating above each qubit
import * as THREE from 'three';

const AZ = THREE.MathUtils.degToRad(32), EL = THREE.MathUtils.degToRad(18);
const R = [-Math.sin(AZ), Math.cos(AZ), 0];
const U = [-Math.sin(EL) * Math.cos(AZ), -Math.sin(EL) * Math.sin(AZ), Math.cos(EL)];
const F = [Math.cos(EL) * Math.cos(AZ), Math.cos(EL) * Math.sin(AZ), Math.sin(EL)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function drawBloch(canvas, v, color = '#46d9ff', active = false) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 110, H = canvas.clientHeight || 110;
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2 + 2, r = W * 0.36;
  const pr = p => [cx + dot(p, R) * r, cy - dot(p, U) * r, dot(p, F)];

  // sphere body
  const grd = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  grd.addColorStop(0, active ? 'rgba(90,170,220,0.32)' : 'rgba(90,140,190,0.22)');
  grd.addColorStop(1, 'rgba(10,20,35,0.15)');
  g.fillStyle = grd;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(180,210,240,0.35)'; g.lineWidth = 1; g.stroke();

  const ring = (fn, alphaFront, alphaBack) => {
    let prev = null;
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      const p = pr(fn(t));
      if (prev) {
        const front = (p[2] + prev[2]) / 2 > 0;
        g.strokeStyle = `rgba(180,210,240,${front ? alphaFront : alphaBack})`;
        g.setLineDash(front ? [] : [2, 3]);
        g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke();
      }
      prev = p;
    }
    g.setLineDash([]);
  };
  ring(t => [Math.cos(t), Math.sin(t), 0], 0.45, 0.18);
  ring(t => [Math.cos(t), 0, Math.sin(t)], 0.25, 0.1);
  ring(t => [0, Math.cos(t), Math.sin(t)], 0.25, 0.1);

  // axes
  const axis = (a, label) => {
    const p0 = pr(a.map(x => -x)), p1 = pr(a);
    g.strokeStyle = 'rgba(180,210,240,0.25)';
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
    if (label) {
      const pl = pr(a.map(x => x * 1.22));
      g.fillStyle = 'rgba(200,220,240,0.75)'; g.font = '600 10px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, pl[0], pl[1]);
    }
  };
  axis([1, 0, 0], 'x'); axis([0, 1, 0], 'y'); axis([0, 0, 1], '');
  g.fillStyle = 'rgba(220,235,250,0.9)'; g.font = '600 11px Inter, sans-serif'; g.textAlign = 'center';
  const top = pr([0, 0, 1.24]), bot = pr([0, 0, -1.26]);
  g.fillText('|0⟩', top[0], top[1]); g.fillText('|1⟩', bot[0], bot[1]);

  // state vector
  const len = Math.hypot(v.x, v.y, v.z);
  const tip = pr([v.x, v.y, v.z]);
  const base = pr([0, 0, 0]);
  // shadow on equator plane
  const sh = pr([v.x, v.y, 0]);
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.setLineDash([2, 2]);
  g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(sh[0], sh[1]); g.lineTo(tip[0], tip[1]); g.stroke(); g.setLineDash([]);
  g.shadowColor = color; g.shadowBlur = 10;
  g.strokeStyle = color; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(tip[0], tip[1]); g.stroke();
  g.fillStyle = color;
  g.beginPath(); g.arc(tip[0], tip[1], len > 0.05 ? 4 : 3, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.arc(base[0], base[1], 1.6, 0, Math.PI * 2); g.fill();
}

// physics Bloch (x,y,z) → world (x, z, -y)
export const blochToWorld = (v, out = new THREE.Vector3()) => out.set(v.x, v.z, -v.y);

export function makeBloch3D(radius, color) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x050c18, transparent: true, opacity: 0.36, depthWrite: false })
  );
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(radius * 1.005, 16, 8)),
    new THREE.LineBasicMaterial({ color: 0x8ad4ff, transparent: true, opacity: 0.34, depthWrite: false })
  );
  const eq = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.01, radius * 0.022, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.35, 1.9), transparent: true, opacity: 0.85 }));
  eq.rotation.x = Math.PI / 2;
  const zAxis = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.014, radius * 0.014, radius * 2.35, 8), new THREE.MeshBasicMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.72 }));
  const arrowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.6) });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.052, radius * 0.052, 1, 10), arrowMat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.145, radius * 0.32, 16), arrowMat);
  const arrow = new THREE.Group();
  arrow.add(shaft, head);
  g.add(shell, wire, eq, zAxis, arrow);
  const tmp = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  g.userData.set = (v) => {
    blochToWorld(v, tmp);
    const len = tmp.length();
    arrow.visible = len > 0.02;
    if (!arrow.visible) return;
    q.setFromUnitVectors(up, tmp.clone().normalize());
    arrow.quaternion.copy(q);
    const L = Math.max(len * radius - radius * 0.28, radius * 0.01);
    shaft.scale.y = L; shaft.position.y = L / 2;
    head.position.y = L + radius * 0.16;
  };
  g.userData.setOpacity = (o) => {
    shell.material.opacity = 0.36 * o; wire.material.opacity = 0.34 * o; eq.material.opacity = 0.85 * o; zAxis.material.opacity = 0.72 * o;
    g.visible = o > 0.01;
  };
  return g;
}
