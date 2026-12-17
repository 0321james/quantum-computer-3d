// Procedural PBR materials & textures (no external assets needed)
import * as THREE from 'three';

function canvasTexture(size, draw, srgb = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Lathe-turned / radially brushed roughness (for plates). Mid-grey ≈ 0.5.
function radialBrushed(size = 1024) {
  return canvasTexture(size, (g, s) => {
    g.fillStyle = 'rgb(120,120,120)';
    g.fillRect(0, 0, s, s);
    const cx = s / 2, cy = s / 2;
    for (let i = 0; i < 6000; i++) {
      const r = Math.random() * s * 0.72;
      const v = (95 + Math.random() * 70) | 0;
      g.strokeStyle = `rgba(${v},${v},${v},0.22)`;
      g.lineWidth = Math.random() * 1.6 + 0.3;
      const a0 = Math.random() * Math.PI * 2;
      g.beginPath();
      g.arc(cx, cy, r, a0, a0 + Math.random() * 1.5 + 0.2);
      g.stroke();
    }
    // a few fingerprints / smudges for realism
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 20 + Math.random() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(175,175,175,0.18)');
      grd.addColorStop(1, 'rgba(175,175,175,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

// Linear brushed (streaks along U) — for cylinders, cans, rods
function linearBrushed(size = 512) {
  return canvasTexture(size, (g, s) => {
    g.fillStyle = 'rgb(120,120,120)';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const y = Math.random() * s;
      const v = (90 + Math.random() * 80) | 0;
      g.fillStyle = `rgba(${v},${v},${v},0.25)`;
      g.fillRect(Math.random() * s - s * 0.5, y, s * (0.3 + Math.random()), Math.random() * 1.4 + 0.3);
    }
  });
}

function floorTextures() {
  const tile = 512;
  const color = canvasTexture(tile, (g, s) => {
    g.fillStyle = '#1a1d22';
    g.fillRect(0, 0, s, s);
    const img = g.getImageData(0, 0, s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 10;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.025)';
    g.lineWidth = 1;
    g.strokeRect(3, 3, s - 6, s - 6);
  }, true);
  const rough = canvasTexture(tile, (g, s) => {
    g.fillStyle = 'rgb(150,150,150)';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 30 + Math.random() * 120;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const v = Math.random() < 0.5 ? 110 : 190;
      grd.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
      grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgb(230,230,230)';
    g.lineWidth = 4;
    g.strokeRect(0, 0, s, s);
  });
  return { color, rough };
}

export function glowTexture() {
  return canvasTexture(128, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  }, true);
}

export const TEX = {};
export const MAT = {};

export function initMaterials() {
  TEX.radial = radialBrushed();
  TEX.linear = linearBrushed();
  TEX.glow = glowTexture();
  Object.assign(TEX, { floor: floorTextures() });

  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  MAT.gold = phys({ color: 0xf2c46a, metalness: 1, roughness: 0.42, roughnessMap: TEX.radial, clearcoat: 0.15, clearcoatRoughness: 0.2 });
  MAT.goldSmooth = phys({ color: 0xf0c066, metalness: 1, roughness: 0.38, roughnessMap: TEX.linear });
  MAT.copper = phys({ color: 0xe8a07c, metalness: 1, roughness: 0.5, roughnessMap: TEX.radial });
  MAT.steel = phys({ color: 0xc6cad0, metalness: 1, roughness: 0.6, roughnessMap: TEX.radial });
  MAT.steelLinear = phys({ color: 0xc2c6cc, metalness: 1, roughness: 0.55, roughnessMap: TEX.linear });
  MAT.aluminum = phys({ color: 0xd8dbe0, metalness: 1, roughness: 0.6, roughnessMap: TEX.linear });
  MAT.silver = phys({ color: 0xebebe6, metalness: 1, roughness: 0.4, roughnessMap: TEX.linear });
  MAT.frame = phys({ color: 0x2a2e35, metalness: 0.75, roughness: 0.42, roughnessMap: TEX.linear });
  MAT.black = phys({ color: 0x15171b, metalness: 0.5, roughness: 0.5 });
  MAT.cableBlue = phys({ color: 0x2b5fd0, metalness: 0, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  MAT.cableGrey = phys({ color: 0x70757d, metalness: 0, roughness: 0.5, clearcoat: 0.3 });
  MAT.hose = phys({ color: 0xa3a9b0, metalness: 1, roughness: 0.32, roughnessMap: TEX.linear });
  MAT.mu = phys({ color: 0x55595f, metalness: 0.85, roughness: 0.62, roughnessMap: TEX.linear });
  MAT.can50 = phys({ color: 0xdcdfe3, metalness: 1, roughness: 0.5, roughnessMap: TEX.linear });
  MAT.ptfe = phys({ color: 0xeeeeea, metalness: 0, roughness: 0.6 });
  MAT.rubber = phys({ color: 0x111214, metalness: 0, roughness: 0.85 });

  const f = TEX.floor;
  f.color.repeat.set(50, 50);
  f.rough.repeat.set(50, 50);
  MAT.floor = new THREE.MeshStandardMaterial({ map: f.color, roughness: 0.62, roughnessMap: f.rough, metalness: 0.0, envMapIntensity: 0.6 });
}

// ---------- Part registry (for picking / highlight / thermal view) ----------
export const parts = {};
const matCache = new Map();

export function registerPart(key) {
  if (!parts[key]) parts[key] = { key, mats: new Set(), meshes: [], thermal: null, highlight: false };
  return parts[key];
}

export function partMat(baseName, key) {
  const id = baseName + '|' + key;
  if (matCache.has(id)) return matCache.get(id);
  const m = MAT[baseName].clone();
  m.emissive = new THREE.Color(0x000000);
  registerPart(key).mats.add(m);
  matCache.set(id, m);
  return m;
}

const HL = new THREE.Color(0x3fb6ff);
export function refreshEmissive(key, thermalOn) {
  const p = parts[key];
  if (!p) return;
  for (const m of p.mats) {
    if (!m.emissive) continue;
    if (p.highlight) { m.emissive.copy(HL); m.emissiveIntensity = 0.35; }
    else if (thermalOn && p.thermal) { m.emissive.set(p.thermal); m.emissiveIntensity = 0.55; }
    else { m.emissive.set(0x000000); m.emissiveIntensity = 1; }
  }
}
