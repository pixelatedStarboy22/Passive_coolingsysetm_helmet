# Passive Self-Cooling System for Full-Face Motorcycle Helmets

An interactive, browser-based 3D engineering prototype built with **React**, **Three.js / React Three Fiber**, **Recharts**, and the **Inkworks** drafting-sheet visualization style (with toggleable Dark Presentation theme matching the Review 1 deck).

**Live Demo:** https://pixelatedstarboy22.github.io/Passive_coolingsysetm_helmet/

> **Important Disclaimer:** This is a **conceptual academic engineering prototype**, NOT a certified road-use motorcycle helmet and NOT a CFD simulation. Modifying a certified helmet voids ECE 22.06 / DOT / Snell safety certifications. All thermal calculations use preliminary lumped-parameter assumptions requiring CFD and physical testing validation.

## Quick Start

```bash
cd passive-helmet-cooling
npm install
npm run verify   # Runs automated thermal math & bounds verification
npm run dev      # Starts Vite dev server at http://127.0.0.1:5173
npm run build    # Builds production bundle to dist/
```

## Key Features

- **Realistic 3D Full-Face Helmet Assembly (`HelmetAssembly.jsx`)** — Aerodynamic outer shell, twin forehead ram-air intakes, chin bar & ventilation passage, rear exhaust spoiler ports, transparent polycarbonate visor, continuous beaded **EPS impact-absorbing liner** (never removed or thinned), comfort cheek pads, neck roll, and chin-strap retention cue.
- **Anatomical Thermal Headform (`Headform.jsx`)** — Forehead, crown, temples, and rear scalp heat/sweat accumulation zones with configurable surface temperature (default 34°C).
- **Three-Layer Passive Cooling Liner (`CoolingLiner.jsx`)** — Positioned strictly between the head-contact comfort surface and structural padding:
  1. **Layer 1: Moisture-wicking fabric** (permeable woven textile, 1 mm conceptual thickness, adjustable coverage & opacity)
  2. **Layer 2: 3D spacer mesh** (`SpacerMesh.jsx` — parametric lattice ribs, rounded transitions, contact pillars, inlet/exhaust collector plenums)
  3. **Layer 3: Segmented PCM modules** (`PCMModules.jsx` — sealed flexible rounded pouches with live Solid → Partial → Liquid visual indicator + shrinking inner solid core)
- **Three Switchable & Comparable Liner Architectures**:
  - **Longitudinal Channels** (parallel axial ducts)
  - **Branching Airflow Network** (bifurcating dendritic manifold)
  - **Segmented Circumferential PCM** (transverse ring bands with axial bypass corridors)
- **Airflow Streamline Visualization (`AirflowVisualization.jsx`)** — Animated inlet-to-exhaust streamlines with color progression: **Blue** (incoming ambient) → **Cyan** (cool internal) → **Yellow** (warming) → **Orange/Red** (heated exhaust).
- **Four Operating Modes**: Moving (ram-air), Slow Traffic, Stationary (zero ram-air), and PCM Regeneration (solidification reset requiring `T_amb < T_melt`).
- **Six Visualization Views**: Assembled, Exploded, Sectional (sagittal cutaway), Airflow, Thermal, and Isometric.
- **Live Engineering Dashboard (`EngineeringDashboard.jsx`)** — Verified default formulas (`Q_PCM = 18 kJ`, `t_buffer = 12 min`, `Q_conv = 9 W`, `Q_air ≈ 6.93 W`), explicit No-Double-Counting warning, 6 interactive Recharts graphs, 3-architecture comparison matrix clearly separating `[CALCULATED]`, `[QUALITATIVE]`, and `[NEEDS CFD/TEST]`, dynamic design-conflict detection, and safety constraints checklist.

## Project Team (Review 1)

- Manas Siddhesh Bane (`25BST0036`)
- Swastika Bansal (`25BME0424`)
- Pranav Rajeev Nair (`25BME0428`)
- Aditya Bhausaheb Chavanke (`25BME0437`)
- Lakshya (`25BME0458`)
