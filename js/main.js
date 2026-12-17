import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { initMaterials, parts, refreshEmissive } from './materials.js';
import { Cryostat, STAGES } from './cryostat.js';
import { QuantumSim, GATES } from './quantum.js';
import { drawBloch, makeBloch3D } from './bloch.js';
import { PulseSystem } from './pulses.js';
import { PART_INFO, TOUR_STEPS } from './tour.js';

const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ Studio/Lab HDR Environment
function buildStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070a10);

  // Cleanroom dark walls with subtle gradient
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(16, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.9, side: THREE.BackSide })
  );
  room.position.y = 3;
  envScene.add(room);

  // Softboxes tuned for rich metallic reflections on gold, copper, steel & silicon
  const panel = (w, h, color, intensity, pos, look) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(...look);
    envScene.add(m);
  };

  // Main overhead cleanroom light strip (neutral warm white)
  panel(6.5, 2.2, 0xfff5e6, 3.6, [0, 7.6, 0.8], [0, 0, 0]);
  // Key studio softbox (warm-white, front-right) — gives gorgeous specular ribbons on gold plates
  panel(3.8, 5.2, 0xffe8cc, 4.4, [5.6, 2.6, 4.2], [0, 0.8, 0]);
  // Rim softbox (crisp lab cyan-white, back-left) — separates metallic silhouettes
  panel(3.5, 5.5, 0xa8dcff, 3.8, [-5.8, 2.8, -4.4], [0, 0.8, 0]);
  // Low warm bounce strip (highlights undersides of plates & wirebonds)
  panel(4.5, 1.8, 0xffd7a8, 1.9, [3.2, -1.0, 4.8], [0, 0.4, 0]);
  // Cool side fill strip
  panel(2.4, 4.4, 0x8cc8ff, 2.2, [-5.4, 1.6, 3.8], [0, 0.7, 0]);
  // Back accent strip (deep electric blue)
  panel(5.0, 2.0, 0x2c6cff, 2.4, [0, 1.2, -6.5], [0, 0.7, 0]);

  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return envRT.texture;
}

// ------------------------------------------------------------------ Scene & Renderer
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06080d);
scene.fog = new THREE.FogExp2(0x06080d, 0.085);
scene.environment = buildStudioEnv(renderer);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.002, 40);
camera.position.set(1.55, 1.05, 1.85);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 0.022;
controls.maxDistance = 8.5;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.set(0, 0.72, 0);
controls.update();

// Lighting rig (balanced with HDR environment for crisp shadows + warm gold highlights)
const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.4);
keyLight.position.set(2.8, 4.6, 3.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 12;
const sc = 2.4;
keyLight.shadow.camera.left = -sc; keyLight.shadow.camera.right = sc;
keyLight.shadow.camera.top = sc; keyLight.shadow.camera.bottom = -sc;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.012;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x6ecbff, 1.6);
rimLight.position.set(-3.2, 2.4, -2.8);
scene.add(rimLight);

const underFill = new THREE.PointLight(0xffcb8c, 0.65, 3.5, 2);
underFill.position.set(0.55, -0.45, 0.65);
scene.add(underFill);

const chipSpot = new THREE.PointLight(0xd8f0ff, 0.08, 0.45, 2);
scene.add(chipSpot);

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34, // subtle glow
  0.55,
  1.15  // high threshold: only emissive HDR pulses/LEDs/Bloch glow, metals stay razor-sharp
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// 2D Callout labels renderer
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'css2d-layer';
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
$('app').insertBefore(labelRenderer.domElement, $('vignette'));

// ------------------------------------------------------------------ Build World
initMaterials();
const cryo = new Cryostat(scene);
const pulses = new PulseSystem(scene, cryo);
const sim = new QuantumSim(3);

// Stage labels
cryo.labelAnchors.forEach(({ obj, temp, name }) => {
  const el = document.createElement('div');
  el.className = 'stage-label';
  el.innerHTML = `<div class="txt"><span class="t">${temp}</span><span class="n">${name}</span></div><div class="line"></div><div class="dot"></div>`;
  const lbl = new CSS2DObject(el);
  obj.add(lbl);
});
let labelsOn = true;
$('t-labels').classList.add('on');

// 3D floating Bloch spheres above each transmon qubit on the chip
const Q_COLORS = ['#46d9ff', '#ff9f43', '#b88aff'];
const bloch3D = [0, 1, 2].map(q => {
  const g = makeBloch3D(0.0021, Q_COLORS[q]);
  g.position.y = 0.0032;
  cryo.qpu.qubitAnchors[q].add(g);
  return g;
});

// ------------------------------------------------------------------ Camera Tweening
let camTween = null;
function flyTo(pos, target, duration = 1.05, relativeToChip = false) {
  const endPos = new THREE.Vector3(...pos);
  const endTgt = new THREE.Vector3(...target);
  if (relativeToChip) {
    const cw = cryo.chipWorld();
    const refChipY = 0.132;
    const dy = cw.y - refChipY;
    endPos.y += dy;
    endTgt.y += dy;
  }
  camTween = {
    t: 0,
    duration,
    p0: camera.position.clone(),
    t0: controls.target.clone(),
    p1: endPos,
    t1: endTgt,
  };
}
controls.addEventListener('start', () => { camTween = null; });

// ------------------------------------------------------------------ State & UI Sync
let selectedQ = 0;
let cnotTarget = 1;
let thermalOn = false;
let autoRotate = false;
let manualLid = false;
let hoveredPart = null;
let selectedPart = null;
let shotHistogram = null; // null = theoretical probabilities, array = 1024-shot counts
const circuitOps = [];    // [{ type: 'gate'|'cnot'|'meas', label, q, tgt? }]

// Smoothed Bloch vectors for animated rotation
const curBloch = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 1 }));
const tgtBloch = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 1 }));

// Build 2D Bloch widget cells
const blochCanvases = [];
const blochSubs = [];
const blochRow = $('bloch-row');
[0, 1, 2].forEach(q => {
  const cell = document.createElement('div');
  cell.className = 'bloch-cell' + (q === 0 ? ' active' : '');
  cell.innerHTML = `<canvas></canvas><div class="bl" style="color:${Q_COLORS[q]}">q${q}</div><div class="bs">|0⟩ · 100%</div>`;
  cell.addEventListener('click', () => selectQubit(q));
  blochRow.appendChild(cell);
  blochCanvases.push(cell.querySelector('canvas'));
  blochSubs.push(cell.querySelector('.bs'));
});

// Build probability bars
const probsEl = $('probs');
const probRows = [];
for (let i = 0; i < 8; i++) {
  const lbl = sim.label(i);
  const row = document.createElement('div');
  row.className = 'prow';
  row.innerHTML = `<span>|${lbl}⟩</span><div class="bar"><div class="fill"></div></div><span class="pct">0%</span>`;
  probsEl.appendChild(row);
  probRows.push({ fill: row.querySelector('.fill'), pct: row.querySelector('.pct') });
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}

function selectQubit(q) {
  selectedQ = q;
  $('mq').textContent = q;
  document.querySelectorAll('#qubit-select button').forEach(b => b.classList.toggle('active', +b.dataset.q === q));
  document.querySelectorAll('.bloch-cell').forEach((c, i) => c.classList.toggle('active', i === q));
  if (cnotTarget === q) {
    cnotTarget = (q + 1) % 3;
    document.querySelectorAll('#cnot-target button').forEach(b => b.classList.toggle('active', +b.dataset.q === cnotTarget));
  }
}

function phaseToColor(phi) {
  const hue = (((phi / (Math.PI * 2)) * 360) + 195 + 360) % 360;
  return `hsl(${hue.toFixed(0)}, 88%, 60%)`;
}

function syncQuantumTargets() {
  for (let q = 0; q < 3; q++) {
    tgtBloch[q] = sim.bloch(q);
  }
  pulses.setEntanglement(sim);
  renderProbs();
  drawCircuit();
}

function renderProbs() {
  if (shotHistogram) {
    $('prob-mode').textContent = '1024 shots · sampled counts';
    const total = shotHistogram.reduce((a, b) => a + b, 0) || 1;
    for (let i = 0; i < 8; i++) {
      const p = shotHistogram[i] / total;
      probRows[i].fill.style.width = (p * 100).toFixed(1) + '%';
      probRows[i].fill.style.background = '#38f2c2';
      probRows[i].pct.textContent = shotHistogram[i] ? `${shotHistogram[i]}` : '0';
    }
  } else {
    $('prob-mode').textContent = 'amplitude² · color = phase';
    const ps = sim.probs();
    for (let i = 0; i < 8; i++) {
      const p = ps[i];
      probRows[i].fill.style.width = (p * 100).toFixed(1) + '%';
      probRows[i].fill.style.background = p > 1e-4 ? phaseToColor(sim.phase(i)) : '#46d9ff';
      probRows[i].pct.textContent = `${Math.round(p * 100)}%`;
    }
  }
}

function drawCircuit() {
  const c = $('circuit');
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  const ys = [26, 60, 94];

  // Wires
  g.font = '600 13px "SF Mono", Menlo, monospace';
  g.textBaseline = 'middle';
  for (let q = 0; q < 3; q++) {
    g.fillStyle = Q_COLORS[q];
    g.textAlign = 'left';
    g.fillText(`q${q}`, 10, ys[q]);
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(36, ys[q]); g.lineTo(W - 14, ys[q]); g.stroke();
  }

  const maxVisible = 12;
  const ops = circuitOps.slice(-maxVisible);
  const stepX = 41;
  const startX = 62;

  ops.forEach((op, idx) => {
    const x = startX + idx * stepX;
    if (op.type === 'cnot') {
      const y1 = ys[op.q], y2 = ys[op.tgt];
      g.strokeStyle = '#ffb347'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2); g.stroke();
      g.fillStyle = '#ffb347';
      g.beginPath(); g.arc(x, y1, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0e131d';
      g.beginPath(); g.arc(x, y2, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffb347'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y2, 11, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 6, y2); g.lineTo(x + 6, y2); g.moveTo(x, y2 - 6); g.lineTo(x, y2 + 6); g.stroke();
    } else if (op.type === 'meas') {
      const y = ys[op.q];
      g.fillStyle = '#12292a'; g.strokeStyle = '#38f2c2'; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(x - 13, y - 12, 26, 24, 5); g.fill(); g.stroke();
      g.strokeStyle = '#38f2c2'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y + 4, 7, Math.PI, 0); g.stroke();
      g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 5, y - 5); g.stroke();
    } else {
      const y = ys[op.q];
      const isZ = op.label === 'Z' || op.label === 'S' || op.label === 'T';
      g.fillStyle = isZ ? '#221a3b' : '#122738';
      g.strokeStyle = isZ ? '#a88bff' : '#46d9ff';
      g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(x - 13, y - 12, 26, 24, 5); g.fill(); g.stroke();
      g.fillStyle = '#edf3fa';
      g.textAlign = 'center';
      g.fillText(op.label, x, y + 1);
    }
  });
}

// ------------------------------------------------------------------ Gate & Measurement Handlers
function applyGate(name, q = selectedQ, silent = false) {
  shotHistogram = null;
  const g = GATES[name];
  const label = name === 'SX' ? '√X' : name;
  circuitOps.push({ type: 'gate', label, q });
  drawCircuit();

  if (g.pulse) {
    if (!silent) toast(`Sending 5 GHz microwave ${label} pulse → q${q}`);
    pulses.drive(q, Q_COLORS[q], () => {
      sim.gate(name, q);
      syncQuantumTargets();
    });
  } else {
    // Virtual-Z frame shift in control software!
    if (!silent) toast(`Virtual-${label} phase rotation on q${q} (zero-duration frame shift)`);
    sim.gate(name, q);
    pulses.ripple(q, 0xa88bff);
    syncQuantumTargets();
  }
}

function applyCNOT(ctl = selectedQ, tgt = cnotTarget, silent = false) {
  if (ctl === tgt) {
    toast('Control and target qubits must be different');
    return;
  }
  shotHistogram = null;
  circuitOps.push({ type: 'cnot', q: ctl, tgt });
  drawCircuit();
  if (!silent) toast(`Cross-resonance CNOT pulse: q${ctl} → q${tgt}`);
  pulses.entangle(ctl, tgt, () => {
    sim.cnot(ctl, tgt);
    syncQuantumTargets();
  });
}

function runMeasure(qubits) {
  shotHistogram = null;
  toast(`Dispatching 7 GHz readout probe → amplifying via 4 K HEMT…`);
  pulses.measure(qubits, () => {
    const res = qubits.map(q => {
      const bit = sim.measure(q);
      circuitOps.push({ type: 'meas', q });
      return `q${q}=${bit}`;
    });
    syncQuantumTargets();
    toast(`Wavefunction collapsed: ${res.join(', ')}`);
  }, () => {
    toast(`Readout echo digitized at room-temperature rack`);
  });
}

// Wire quantum panel buttons
document.querySelectorAll('#qubit-select button').forEach(b => b.addEventListener('click', () => selectQubit(+b.dataset.q)));
document.querySelectorAll('#cnot-target button').forEach(b => {
  b.addEventListener('click', () => {
    const t = +b.dataset.q;
    if (t === selectedQ) { toast('Target must differ from control qubit'); return; }
    cnotTarget = t;
    document.querySelectorAll('#cnot-target button').forEach(x => x.classList.toggle('active', +x.dataset.q === t));
  });
});
document.querySelectorAll('.gate[data-g]').forEach(b => b.addEventListener('click', () => applyGate(b.dataset.g)));
$('btn-cnot').addEventListener('click', () => applyCNOT());
$('btn-measure').addEventListener('click', () => runMeasure([selectedQ]));
$('btn-measure-all').addEventListener('click', () => runMeasure([0, 1, 2]));
$('btn-shots').addEventListener('click', () => {
  pulses.measure([0, 1, 2], () => {
    shotHistogram = sim.sample(1024);
    renderProbs();
  }, () => {
    toast('1,024 measurement shots accumulated at digitizer');
  });
});
$('btn-reset').addEventListener('click', () => {
  sim.reset();
  shotHistogram = null;
  circuitOps.length = 0;
  syncQuantumTargets();
  toast('Qubits thermalized back to ground state |000⟩');
});
$('qpanel-toggle').addEventListener('click', () => {
  const p = $('qpanel');
  p.classList.toggle('collapsed');
  $('qpanel-toggle').textContent = p.classList.contains('collapsed') ? '+' : '–';
});

// Presets
document.querySelectorAll('[data-preset]').forEach(b => {
  b.addEventListener('click', () => {
    sim.reset();
    shotHistogram = null;
    circuitOps.length = 0;
    syncQuantumTargets();
    const p = b.dataset.preset;
    if (p === 'super') {
      toast('Preset: Equal superposition H|0⟩ on q0, q1, q2');
      applyGate('H', 0, true);
      setTimeout(() => applyGate('H', 1, true), 260);
      setTimeout(() => applyGate('H', 2, true), 520);
    } else if (p === 'bell') {
      toast('Preset: Maximally entangled Bell pair (|00⟩ + |11⟩)/√2');
      applyGate('H', 0, true);
      setTimeout(() => applyCNOT(0, 1, true), 1150);
    } else if (p === 'ghz') {
      toast('Preset: 3-qubit GHZ entangled state (|000⟩ + |111⟩)/√2');
      applyGate('H', 0, true);
      setTimeout(() => applyCNOT(0, 1, true), 1150);
      setTimeout(() => applyCNOT(1, 2, true), 2300);
    }
  });
});

// ------------------------------------------------------------------ Toolbar Controls
function setShieldUI(mode) {
  cryo.setShieldMode(mode);
  document.querySelectorAll('#shield-mode button').forEach(b => b.classList.toggle('active', b.dataset.m === mode));
}
document.querySelectorAll('#shield-mode button').forEach(b => b.addEventListener('click', () => setShieldUI(b.dataset.m)));

$('explode').addEventListener('input', e => {
  cryo.setExplode(parseFloat(e.target.value));
});

$('t-labels').addEventListener('click', () => {
  labelsOn = !labelsOn;
  $('t-labels').classList.toggle('on', labelsOn);
  labelRenderer.domElement.classList.toggle('labels-off', !labelsOn);
});

function setThermal(on) {
  thermalOn = on;
  $('t-thermal').classList.toggle('on', on);
  cryo.flow.visible = on;
  Object.keys(parts).forEach(k => refreshEmissive(k, thermalOn));
}
$('t-thermal').addEventListener('click', () => setThermal(!thermalOn));

$('t-rotate').addEventListener('click', () => {
  autoRotate = !autoRotate;
  $('t-rotate').classList.toggle('on', autoRotate);
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 0.7;
});

$('v-overview').addEventListener('click', () => {
  manualLid = false;
  flyTo([1.55, 1.05, 1.85], [0, 0.72, 0], 1.1);
});
$('v-chip').addEventListener('click', () => {
  manualLid = true;
  setShieldUI('open');
  flyTo([0.032, 0.172, 0.034], [0, 0.132, 0], 1.25, true);
});

// ------------------------------------------------------------------ Part Highlighting & Picking
function setHighlight(key) {
  if (hoveredPart && parts[hoveredPart]) {
    parts[hoveredPart].highlight = false;
    refreshEmissive(hoveredPart, thermalOn);
  }
  hoveredPart = key;
  if (key && parts[key]) {
    parts[key].highlight = true;
    refreshEmissive(key, thermalOn);
  }
}

function showInfo(key) {
  const info = PART_INFO[key];
  if (!info) return;
  selectedPart = key;
  $('info-temp').textContent = info.temp;
  $('info-title').textContent = info.title;
  $('info-body').textContent = info.body;
  $('info').classList.remove('hidden');
}

$('info-close').addEventListener('click', () => {
  $('info').classList.add('hidden');
  selectedPart = null;
});
$('info-focus').addEventListener('click', () => {
  if (!selectedPart || !PART_INFO[selectedPart]) return;
  const info = PART_INFO[selectedPart];
  const isChip = selectedPart === 'chip' || selectedPart === 'qpu' || selectedPart === 'stem';
  if (isChip) { manualLid = true; setShieldUI('open'); }
  flyTo(info.cam.pos, info.cam.target, 1.15, isChip);
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

function pickAt(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(cryo.pickables, false);
  for (const h of hits) {
    let o = h.object;
    if (!o.visible) continue;
    let vis = true;
    for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
    if (!vis) continue;
    // Skip clipped-away shield surfaces
    if (o.userData.shield && cryo.cutaway) {
      const [pl1, pl2] = cryo.clipPlanes;
      if (pl1.distanceToPoint(h.point) < 0 && pl2.distanceToPoint(h.point) < 0) continue;
    }
    return o.userData.part || null;
  }
  return null;
}

canvas.addEventListener('pointerdown', e => { downPos = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointermove', e => {
  if (e.buttons) { $('tooltip').classList.add('hidden'); return; }
  const part = pickAt(e.clientX, e.clientY);
  setHighlight(part);
  canvas.style.cursor = part ? 'pointer' : 'grab';
  const tt = $('tooltip');
  if (part && PART_INFO[part]) {
    tt.innerHTML = `${PART_INFO[part].title}<span class="tt-temp">${PART_INFO[part].temp.split('·')[0].trim()}</span>`;
    tt.style.left = Math.min(e.clientX, window.innerWidth - 260) + 'px';
    tt.style.top = Math.min(e.clientY, window.innerHeight - 40) + 'px';
    tt.classList.remove('hidden');
  } else {
    tt.classList.add('hidden');
  }
});
canvas.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
  const part = pickAt(e.clientX, e.clientY);
  if (part && PART_INFO[part]) showInfo(part);
});

// ------------------------------------------------------------------ Guided Tour
let tourIdx = 0;
const dotsEl = $('tour-dots');
TOUR_STEPS.forEach((_, i) => {
  const s = document.createElement('span');
  s.addEventListener('click', () => goTour(i));
  dotsEl.appendChild(s);
});

function goTour(idx) {
  tourIdx = THREE.MathUtils.clamp(idx, 0, TOUR_STEPS.length - 1);
  const step = TOUR_STEPS[tourIdx];
  $('tour-count').textContent = `${tourIdx + 1} / ${TOUR_STEPS.length}`;
  $('tour-title').textContent = step.title;
  $('tour-body').innerHTML = step.html;
  dotsEl.querySelectorAll('span').forEach((d, i) => d.classList.toggle('on', i === tourIdx));
  $('tour-prev').disabled = tourIdx === 0;
  $('tour-prev').style.opacity = tourIdx === 0 ? 0.4 : 1;
  $('tour-next').textContent = tourIdx === TOUR_STEPS.length - 1 ? 'Restart ↺' : 'Next ›';

  if (step.shields) setShieldUI(step.shields);
  setThermal(!!step.thermal);
  manualLid = !!step.lid;
  const isChip = step.part === 'chip';
  flyTo(step.cam.pos, step.cam.target, 1.2, isChip);
}

$('tour-prev').addEventListener('click', () => goTour(tourIdx - 1));
$('tour-next').addEventListener('click', () => goTour(tourIdx === TOUR_STEPS.length - 1 ? 0 : tourIdx + 1));

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowRight') goTour(tourIdx + 1);
  else if (e.key === 'ArrowLeft') goTour(tourIdx - 1);
  else if (e.key === 'r' || e.key === 'R') $('v-overview').click();
  else if (e.key === 'c' || e.key === 'C') $('v-chip').click();
  else if (e.key === 'Escape') $('info-close').click();
});

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  labelRenderer.setSize(w, h);
});

// ------------------------------------------------------------------ Animation Loop
const clock = new THREE.Clock();
const chipPos = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Camera tween
  if (camTween) {
    camTween.t += dt;
    const u = Math.min(camTween.t / camTween.duration, 1);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    camera.position.lerpVectors(camTween.p0, camTween.p1, e);
    controls.target.lerpVectors(camTween.t0, camTween.t1, e);
    if (u >= 1) camTween = null;
  }

  controls.update();

  // Auto-open QPU lid and fade in 3D Bloch spheres when zoomed close to chip
  cryo.chipWorld(chipPos);
  chipSpot.position.set(chipPos.x + 0.03, chipPos.y + 0.045, chipPos.z + 0.03);
  const distToChip = camera.position.distanceTo(chipPos);
  cryo.lidTarget = (manualLid || distToChip < 0.34) ? 1 : 0;
  const blochAlpha = THREE.MathUtils.clamp((0.28 - distToChip) / 0.14, 0, 1);
  labelRenderer.domElement.style.opacity = (labelsOn && distToChip > 0.32) ? '1' : '0';

  cryo.update(dt, camera);
  pulses.update(dt, t);

  // Smooth Bloch vectors (both 2D panel & 3D chip glyphs)
  const k = 1 - Math.exp(-dt * 9);
  for (let q = 0; q < 3; q++) {
    const c = curBloch[q], tg = tgtBloch[q];
    c.x += (tg.x - c.x) * k;
    c.y += (tg.y - c.y) * k;
    c.z += (tg.z - c.z) * k;
    drawBloch(blochCanvases[q], c, Q_COLORS[q], q === selectedQ);
    bloch3D[q].userData.set(c);
    bloch3D[q].userData.setOpacity(blochAlpha);

    const len = Math.hypot(c.x, c.y, c.z);
    const p1 = Math.round(sim.prob1(q) * 100);
    if (len < 0.25) blochSubs[q].textContent = `entangled · ${p1}%`;
    else if (p1 === 0) blochSubs[q].textContent = '|0⟩ · 100%';
    else if (p1 === 100) blochSubs[q].textContent = '|1⟩ · 100%';
    else blochSubs[q].textContent = `superpos · ${p1}% |1⟩`;
  }

  composer.render();
  labelRenderer.render(scene, camera);
}

// Initial state & dismiss loader
syncQuantumTargets();
goTour(0);
animate();
requestAnimationFrame(() => $('loader').classList.add('done'));
