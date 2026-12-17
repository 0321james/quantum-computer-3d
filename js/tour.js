// Guided educational tour + interactive component encyclopedia

export const PART_INFO = {
  s300: {
    title: '300 K Top Vacuum Flange',
    temp: '300 K · Room temperature (27 °C)',
    body: 'Stainless-steel vacuum seal supporting the entire cryostat inside a high-vacuum chamber. Hermetic SMA feedthroughs let room-temperature microwave signals enter without breaking vacuum.',
    cam: { pos: [0.95, 1.95, 1.05], target: [0, 1.48, 0] },
  },
  s50: {
    title: '50 K Radiation Stage',
    temp: '50 K · −223 °C',
    body: 'Gold-plated oxygen-free high-conductivity (OFHC) copper plate cooled by the first stage of the pulse-tube cryocooler. Intercepts infrared thermal radiation from the 300 K outer room.',
    cam: { pos: [0.85, 1.38, 0.95], target: [0, 1.22, 0] },
  },
  s4: {
    title: '4 K Cryocooler Stage',
    temp: '4 K · −269 °C (liquid helium)',
    body: 'Second stage of the pulse-tube cooler. Houses the low-noise HEMT microwave amplifier and heavily attenuates incoming room-temperature thermal noise (20 dB) before signals go colder.',
    cam: { pos: [0.78, 1.08, 0.88], target: [0, 0.95, 0] },
  },
  still: {
    title: 'Still Stage',
    temp: '800 mK · −272.35 °C',
    body: 'First stage powered by the He-3 / He-4 dilution cycle. Gently heated (~10 mW) to selectively evaporate He-3 out of the liquid mixture, driving continuous cooling below 1 kelvin.',
    cam: { pos: [0.68, 0.85, 0.78], target: [0, 0.72, 0] },
  },
  cp: {
    title: 'Cold Plate (Heat Exchanger Stage)',
    temp: '100 mK · −273.05 °C',
    body: 'Intermediate thermal anchor between the still and mixing chamber. Sintered-silver continuous and step heat exchangers pre-cool incoming He-3 using outgoing cold dilute He-3.',
    cam: { pos: [0.62, 0.62, 0.72], target: [0, 0.52, 0] },
  },
  mxc: {
    title: 'Mixing Chamber (MXC) Plate',
    temp: '10 mK · −273.14 °C',
    body: 'The coldest stage — ~270× colder than deep space (2.7 K). Endothermic phase-boundary transfer of He-3 across the He-3/He-4 interface extracts heat continuously to keep qubits in their ground state |0⟩.',
    cam: { pos: [0.58, 0.36, 0.65], target: [0, 0.33, 0] },
  },
  rods: {
    title: 'Low-Conductance Support Rods',
    temp: '300 K → 10 mK gradient',
    body: 'Thin-walled stainless steel (warm stages) and thermally anchored brass/copper supports suspend hundreds of kilograms of hardware while minimizing heat conduction down the stack.',
    cam: { pos: [1.05, 0.95, 1.05], target: [0, 0.85, 0] },
  },
  coax: {
    title: 'Semi-Rigid Cryogenic Coax Lines',
    temp: '4–8 GHz microwave channels',
    body: 'Thin silver-plated CuNi and superconducting NbTi coaxial cables deliver shaped nanosecond microwave pulses to manipulate qubits. Gentle S-bends relieve thermal contraction during cool-down.',
    cam: { pos: [0.68, 0.82, 0.72], target: [0, 0.72, 0] },
  },
  atten: {
    title: 'Cryogenic Microwave Attenuators',
    temp: '60 dB total thermal-noise suppression',
    body: 'Installed on every input line at 50 K, 4 K, still, cold plate, and 10 mK. They deliberately throw away 99.9999% of pulse power so that room-temperature blackbody noise cannot flip the qubits.',
    cam: { pos: [0.46, 0.58, 0.48], target: [0.14, 0.52, 0.1] },
  },
  cables: {
    title: 'Room-Temperature Flexible Coax Harness',
    temp: '300 K · Control & Readout bus',
    body: 'Low-loss RF cables routing shaped 5 GHz control pulses (blue) and 7 GHz readout tones (grey) between the room-temperature FPGA/AWG control rack and the top vacuum flange.',
    cam: { pos: [-0.85, 2.1, 1.65], target: [-0.95, 1.65, -0.4] },
  },
  pt: {
    title: 'Two-Stage Pulse-Tube Cryocooler',
    temp: '300 K → 50 K → 4 K',
    body: 'A closed-cycle helium compressor oscillates high-pressure He-4 gas through regenerator tubes with no cold moving parts, chilling the upper plates to 50 K and 4 K while minimizing vibration.',
    cam: { pos: [0.95, 1.42, 0.78], target: [0.22, 1.25, 0] },
  },
  dil: {
    title: 'He-3 / He-4 Dilution Unit',
    temp: '4 K → 800 mK → 10 mK',
    body: 'The heart of sub-kelvin cooling. Liquid He-3 condenses, flows down the spiral heat exchangers into the mixing chamber, and dissolves into superfluid He-4 — absorbing heat like evaporation, even near absolute zero.',
    cam: { pos: [0.55, 0.65, 0.55], target: [0, 0.58, 0] },
  },
  hemt: {
    title: '4 K Cryogenic HEMT Amplifier',
    temp: '4 K · +40 dB ultra-low-noise gain',
    body: 'High-Electron-Mobility Transistor amplifier anchored to the 4 K plate. Boosts faint single-photon qubit readout echoes by 10,000× so room-temperature digitizers can resolve |0⟩ vs |1⟩.',
    cam: { pos: [-0.55, 1.06, -0.35], target: [-0.18, 0.96, -0.08] },
  },
  iso: {
    title: 'Cryogenic Isolator & TWPA',
    temp: '10 mK · One-way quantum-limited amp',
    body: 'Magnetic ferrite isolators block thermal noise coming back down from the 4 K HEMT toward the chip, while a Traveling-Wave Parametric Amplifier (TWPA) adds near-quantum-limited first-stage gain.',
    cam: { pos: [-0.45, 0.42, -0.28], target: [-0.14, 0.34, -0.05] },
  },
  stem: {
    title: 'Thermalized QPU Mounting Stem',
    temp: '10 mK · OFHC gold-plated copper',
    body: 'Rigid gold-plated copper pillars and cold-finger plate conduct heat directly from the quantum processor package up into the mixing chamber plate.',
    cam: { pos: [0.34, 0.22, 0.34], target: [0, 0.16, 0] },
  },
  qpu: {
    title: 'QPU Copper Package & Interposer PCB',
    temp: '10 mK · Light-tight RF cavity',
    body: 'Gold-plated copper sample holder with 12 edge-launch SMA connectors and a low-loss ENIG microwave PCB. Wirebonds bridge 50 Ω traces directly onto the superconducting chip pads.',
    cam: { pos: [0.095, 0.21, 0.095], target: [0, 0.125, 0] },
  },
  chip: {
    title: '3-Qubit Superconducting Transmon Chip',
    temp: '10 mK · Al / Nb on high-resistivity Si',
    body: 'Cross-shaped Xmon capacitor islands coupled to tiny Al/AlOx/Al Josephson junctions form anharmonic microwave oscillators. Meandering quarter-wave resonators allow dispersive readout without destroying superposition beforehand.',
    cam: { pos: [0.026, 0.168, 0.028], target: [0, 0.132, 0] },
  },
  shield0: {
    title: 'Outer Vacuum Chamber (OVC)',
    temp: '300 K · High vacuum (<10⁻⁶ mbar)',
    body: 'Aluminum vacuum vessel that eliminates air convection around the cold plates — just like a giant laboratory thermos flask.',
    cam: { pos: [1.55, 0.95, 1.75], target: [0, 0.72, 0] },
  },
  shield1: {
    title: '50 K Thermal Radiation Shield',
    temp: '50 K · Infrared barrier',
    body: 'Polished aluminum cylinder anchored to the 50 K stage. Blocks >99.9% of 300 K blackbody radiation from reaching the 4 K stage.',
    cam: { pos: [1.4, 0.9, 1.5], target: [0, 0.72, 0] },
  },
  shield2: {
    title: '4 K Thermal Shield',
    temp: '4 K · Sub-kelvin thermal enclosure',
    body: 'Copper radiation shield anchored at 4 K, protecting the millikelvin dilution stages from 50 K thermal photons.',
    cam: { pos: [1.3, 0.85, 1.4], target: [0, 0.65, 0] },
  },
  shield3: {
    title: '800 mK Still Shield',
    temp: '800 mK · Innermost radiation baffle',
    body: 'Gold-plated copper can shielding the 100 mK and 10 mK stages from stray infrared photons that could break superconducting Cooper pairs (quasiparticles).',
    cam: { pos: [1.1, 0.65, 1.2], target: [0, 0.45, 0] },
  },
  mushield: {
    title: 'Cryoperm / Mu-Metal Magnetic Shield',
    temp: '10 mK · Earth & stray B-field block',
    body: 'High-permeability nickel-iron alloy enclosure around the QPU that diverts Earth’s magnetic field and lab EMI, preventing flux noise from dephasing the superconducting qubits.',
    cam: { pos: [0.52, 0.25, 0.56], target: [0, 0.16, 0] },
  },
  frame: {
    title: 'Vibration-Isolated Support Frame',
    temp: '300 K · Acoustic & seismic damping',
    body: 'Heavy structural gantry mounted on elastomer vibration isolators to decouple the dilution refrigerator from floor vibrations and compressor pulses.',
    cam: { pos: [2.1, 1.15, 2.45], target: [-0.25, 0.68, -0.15] },
  },
  rack: {
    title: 'Room-Temperature Control Electronics',
    temp: '300 K · AWGs, FPGAs & RF Mixers',
    body: 'Arbitrary Waveform Generators (AWGs) and fast FPGAs synthesize nanosecond-precision 5 GHz microwave pulses for gates, then digitize and classify returning readout echoes in real time.',
    cam: { pos: [-1.15, 0.75, 0.45], target: [-2.35, 0.15, -1.2] },
  },
};

export const TOUR_STEPS = [
  {
    title: '1. The Golden Chandelier',
    part: null,
    cam: { pos: [1.55, 1.05, 1.85], target: [0, 0.72, 0] },
    shields: 'open',
    thermal: false,
    lid: false,
    html: `
      <p>What looks like a gold sci-fi chandelier is actually a <b>dilution refrigerator</b> — a giant multi-stage freezer built to cool a tiny fingernail-sized quantum chip to near absolute zero.</p>
      <div class="fact"><span class="n">10 mK</span><span>Operating temperature at the bottom plate — <b>270× colder than outer space</b>.</span></div>
      <p>Why so cold? Superconducting qubits store quantum information in single microwave photons (~5 GHz). At room temperature, thermal noise is 1,000× stronger and would wipe out quantum states in femtoseconds.</p>
      <p class="try">Drag anywhere to orbit, scroll to zoom, or click any component to inspect it.</p>
    `,
  },
  {
    title: '2. Nested Vacuum & Thermal Shields',
    part: 'shield0',
    cam: { pos: [1.65, 0.92, 1.85], target: [0, 0.68, 0] },
    shields: 'cutaway',
    thermal: false,
    lid: false,
    html: `
      <p>During operation, you never see the gold plates! Four concentric metallic cans — plus a dark <b>mu-metal magnetic shield</b> around the chip — seal the refrigerator inside high vacuum.</p>
      <div class="fact"><span class="n">5 layers</span><span>Vacuum vessel (300 K) → 50 K → 4 K → 800 mK radiation cans → magnetic shield.</span></div>
      <p>Each layer blocks thermal infrared radiation from the warmer layer outside it, while the mu-metal cylinder shields the qubits from Earth’s magnetic field.</p>
      <p class="try">Use the <b>Shields</b> buttons below to switch between Open, Cutaway, and Sealed.</p>
    `,
  },
  {
    title: '3. Stepping Down to 10 Millikelvin',
    part: 'dil',
    cam: { pos: [1.18, 0.88, 1.25], target: [0, 0.72, 0] },
    shields: 'open',
    thermal: true,
    lid: false,
    html: `
      <p>Cooling happens in two distinct regimes:</p>
      <p><b>300 K → 50 K → 4 K:</b> The <b>pulse-tube cryocooler</b> (right side) oscillates pressurized helium-4 gas to pre-cool the upper plates.</p>
      <p><b>4 K → 800 mK → 100 mK → 10 mK:</b> The central <b>He-3 / He-4 dilution unit</b> circulates rare helium-3 down the spiral heat exchangers into the mixing chamber, where dissolving He-3 into superfluid He-4 absorbs heat continuously.</p>
      <div class="fact"><span class="n">He-3 flow</span><span>Watch the glowing blue particles trace the closed-loop dilution cycle.</span></div>
    `,
  },
  {
    title: '4. Control Rack & Microwave Wiring',
    part: 'rack',
    cam: { pos: [-0.95, 1.25, 1.95], target: [-0.85, 0.78, -0.45] },
    shields: 'open',
    thermal: false,
    lid: false,
    html: `
      <p>Quantum computers don’t run on DC voltages — they are controlled by precisely sculpted <b>4–8 GHz microwave pulses</b> synthesized by room-temperature electronics (left rack).</p>
      <p>Blue coaxial cables carry qubit control pulses into the top vacuum flange, then down semi-rigid silver coax lines. At each temperature stage, <b>cryogenic attenuators</b> strip away room-temperature thermal noise by 60 dB (a factor of 1,000,000×) before pulses reach the chip.</p>
      <p class="try">Click any gate button (<b>H</b>, <b>X</b>, <b>CNOT</b>) on the right panel to watch a real microwave pulse travel from the rack down to the chip!</p>
    `,
  },
  {
    title: '5. Inside the 10 mK Quantum Processor',
    part: 'chip',
    cam: { pos: [0.095, 0.215, 0.098], target: [0, 0.13, 0] },
    shields: 'open',
    thermal: false,
    lid: true,
    html: `
      <p>At the very bottom sits the gold-plated copper <b>QPU package</b>. We’ve lifted its light-tight lid so you can see the <b>ENIG microwave PCB</b>, microscopic silver <b>wirebonds</b>, and the 22 mm silicon die.</p>
      <div class="fact"><span class="n">12 ports</span><span>Edge-launch SMA connectors guide microwave signals straight onto coplanar waveguides.</span></div>
      <p>At 10 mK, the thin aluminum and niobium metal films become <b>superconductors</b> — electricity flows with literally zero resistance.</p>
    `,
  },
  {
    title: '6. Superconducting Transmon Qubits',
    part: 'chip',
    cam: { pos: [0.025, 0.168, 0.027], target: [0, 0.132, 0] },
    shields: 'open',
    thermal: false,
    lid: true,
    html: `
      <p>Look closely at the three cross-shaped islands (<b>Q0, Q1, Q2</b>) etched into the superconducting film. Each cross is a capacitor connected to ground through a nanometer-scale <b>Josephson junction</b> (purple SQUID loop on the left arm).</p>
      <p>That junction makes the circuit’s energy levels unevenly spaced, so a microwave tone tuned to the <b>|0⟩ ↔ |1⟩</b> transition (~5 GHz) selectively controls the qubit without accidentally exciting higher states.</p>
      <div class="fact"><span class="n">Bloch sphere</span><span>The floating spheres above each qubit show their live quantum state vector.</span></div>
    `,
  },
  {
    title: '7. Superposition & Microwave Gates',
    part: 'chip',
    cam: { pos: [0.032, 0.172, 0.034], target: [0, 0.132, 0] },
    shields: 'open',
    thermal: false,
    lid: true,
    html: `
      <p>A classical bit is either 0 or 1. A qubit’s state is a point on the <b>Bloch sphere</b>: <b>|0⟩</b> at the north pole, <b>|1⟩</b> at the south pole, and an infinite equator of <b>superpositions</b> in between.</p>
      <p><b>X</b> rotates 180° around X (bit flip). <b>H</b> (Hadamard) tips |0⟩ onto the equator — a 50/50 superposition with a definite quantum <b>phase</b>. <b>Z, S, T</b> rotate phase in software ("virtual-Z") with zero pulse error!</p>
      <p class="try">Click <b>Superposition</b> or press <b>H</b> on q0 and watch the pulse tip the Bloch arrow onto the equator.</p>
    `,
  },
  {
    title: '8. Entanglement Across the Bus',
    part: 'chip',
    cam: { pos: [0.036, 0.175, 0.038], target: [0, 0.132, 0] },
    shields: 'open',
    thermal: false,
    lid: true,
    html: `
      <p>Notice the meandering <b>coupling resonators</b> linking Q0–Q1 and Q1–Q2. Sending a cross-resonance microwave pulse executes a <b>CNOT</b> gate, flipping the target qubit only when the control qubit is |1⟩.</p>
      <p>Combine <b>H</b> on q0 with <b>CNOT(q0 → q1)</b> to create a <b>Bell pair</b>: neither qubit has a definite individual state (their Bloch arrows shrink to the center!), yet measuring one instantly determines the other.</p>
      <p class="try">Click the <b>Bell pair</b> or <b>GHZ</b> preset on the right to see glowing entanglement arcs link the qubits!</p>
    `,
  },
  {
    title: '9. Dispersive Readout & Amplification',
    part: 'hemt',
    cam: { pos: [-0.75, 0.92, 0.95], target: [-0.08, 0.62, -0.04] },
    shields: 'open',
    thermal: false,
    lid: false,
    html: `
      <p>How do we read the answer? A weak ~7 GHz probe tone travels down the grey <b>readout input</b> line and bounces past each qubit’s meandering readout resonator. The qubit’s state subtly shifts the resonator’s frequency — imprinting a phase shift onto the echo.</p>
      <p>That tiny single-photon echo passes through the <b>10 mK isolator & TWPA</b>, gets boosted 10,000× by the <b>4 K HEMT amplifier</b>, and returns to the room-temperature rack, collapsing the quantum state to a classical bitstring.</p>
      <p class="try">Hit <b>Measure all</b> or <b>Run 1024 shots</b> to watch the readout round-trip and collect statistics!</p>
    `,
  },
];
