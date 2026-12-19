# Interactive 3D Superconducting Quantum Computer

An interactive, photorealistic 3D model of a superconducting dilution-refrigerator quantum computer built with Three.js — illustrating how it cools down to 10 mK, manipulates qubits with microwave pulses, creates superposition & entanglement, and performs dispersive readout.

**Live 3D Demo:** https://0321james.github.io/quantum-computer-3d/  
**Interactive Web Slides (OpenDesign):** https://0321james.github.io/quantum-computer-3d/slides/  
**PowerPoint Deck (`.pptx`):** [Quantum-Computer-3D-Slides.pptx](./Quantum-Computer-3D-Slides.pptx)

## Features
- **Dilution Refrigerator Anatomy:** All 6 thermal stages (`300 K` → `50 K` → `4 K` → `800 mK` still → `100 mK` cold plate → `10 mK` mixing chamber), pulse-tube cryocooler, He-3/He-4 spiral dilution unit with live He-3 flow visualization, cryogenic attenuators, 4 K HEMT amplifier, 10 mK isolator/TWPA, room-temperature control rack, and 5 nested radiation/magnetic shields (`Open`, `Cutaway`, `Sealed`, plus `Explode`).
- **10 mK Quantum Processor Close-Up:** Copper QPU package with auto-lifting lid, 12 edge-launch SMA connectors, ENIG microwave PCB, silver wirebonds, and a 3-qubit (`Q0`, `Q1`, `Q2`) superconducting transmon chip with Xmon crosses, Josephson junctions, coupling buses, and meandering readout resonators.
- **Exact 3-Qubit Quantum Simulator:** Apply `H`, `X`, `Y`, virtual-Z (`Z`, `S`, `T`), `√X`, and `CNOT` gates (or `Superposition`, `Bell pair`, and `GHZ` presets), watch microwave pulses travel down the coax lines, observe 2D + floating 3D Bloch spheres and entanglement arcs, and run single measurements or `1024 shots`.
- **Guided 9-Step Tour & Part Encyclopedia:** Walk step-by-step through how a quantum computer works, or click any component to inspect it.

## Run Locally
```bash
python3 -m http.server 8765
# then open http://127.0.0.1:8765
```
