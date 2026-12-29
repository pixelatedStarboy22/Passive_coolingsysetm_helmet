// Default preliminary engineering design inputs.
// NOTE: These are conceptual design parameters matching Review 1 presentation values,
// NOT experimentally validated certified helmet specifications.

export const DEFAULT_PARAMS = {
  // Thermal & Environmental
  ambientTemp: 35,          // °C
  headTemp: 34,             // °C
  relativeHumidity: 60,     // %
  motorcycleSpeed: 40,      // km/h (0–100)
  ventEfficiency: 0.35,     // fraction (0.05–0.85) — speed ≠ internal airflow velocity
  airflowRateLs: 1.5,       // L/s (manual override / baseline at 40 km/h moving)
  airDensity: 1.15,         // kg/m³
  airSpecificHeat: 1005,    // J/(kg·K)
  convectionCoeff: 25,      // W/(m²·K)
  effectiveArea: 0.06,      // m²
  surfaceAirDeltaT: 6,      // K (for Q_conv = h * A * ΔT)
  airTempRise: 4,           // K (for Q_air = ρ * V̇ * cp * ΔT)
  netThermalLoad: 25,       // W (net heat load driving PCM buffering)
  evapRateFactor: 0.5,      // 0–1 conceptual moisture-availability & wicking factor
  simulationDuration: 30,   // minutes

  // PCM Properties & Sizing
  pcmMassGrams: 90,         // g (0.09 kg)
  pcmLatentHeatKjKg: 200,   // kJ/kg (200,000 J/kg)
  pcmMeltTemp: 32,          // °C
  pcmInitialMelt: 0,        // % (0–100)
  pcmThicknessMm: 5,        // mm
  pcmSpacingMm: 6,          // mm (gap between adjacent segmented modules)
  pcmPlacement: 'balanced', // 'balanced' | 'front_crown' | 'full'

  // Liner & Spacer Mesh Geometry
  channelWidthMm: 5,        // mm
  channelHeightMm: 3,       // mm
  ribThicknessMm: 1.5,      // mm
  channelSpacingMm: 10,     // mm (center-to-center pitch)
  channelCount: 7,          // longitudinal crown/lateral channels
  fabricCoverage: 0.92,     // fraction (0.5–1.0)
  fabricThicknessMm: 1.0,   // mm (conceptual wicking layer)

  // Airflow visual controls
  airflowAnimSpeed: 1.0,    // 0.2–2.5×
  particleDensity: 0.75,    // 0.2–1.5×

  // Regeneration environment
  regenAmbientTemp: 22,     // °C (separate cool reset environment for Mode 4)
  regenHeatCoeff: 14,       // W/(m²·K) natural/gentle room cooling during reset
};

export const OPERATING_MODES = [
  {
    id: 'moving',
    label: 'Moving',
    short: 'Mode 1',
    subtitle: 'Ram-air ventilation active',
    color: '#2f7de1',
    airflowMultiplier: 1.0,
    pcmLoadFraction: 0.25,
    evapMultiplier: 1.0,
    convMultiplier: 1.0,
  },
  {
    id: 'slow',
    label: 'Slow Traffic',
    short: 'Mode 2',
    subtitle: 'Reduced airflow, PCM buffering ramps up',
    color: '#d98e04',
    airflowMultiplier: 0.28,
    pcmLoadFraction: 0.68,
    evapMultiplier: 0.42,
    convMultiplier: 0.42,
  },
  {
    id: 'stationary',
    label: 'Stationary',
    short: 'Mode 3',
    subtitle: 'Zero ram air, passive PCM holds heat',
    color: '#e5482f',
    airflowMultiplier: 0.0,
    pcmLoadFraction: 1.0,
    evapMultiplier: 0.08,
    convMultiplier: 0.14,
  },
  {
    id: 'regeneration',
    label: 'PCM Regen',
    short: 'Mode 4',
    subtitle: 'Solidification reset below melt point',
    color: '#0e9aa7',
    airflowMultiplier: 0.35,
    pcmLoadFraction: -1.0,
    evapMultiplier: 0.0,
    convMultiplier: 0.55,
  },
];

export const VIEW_MODES = [
  { id: 'assembled', label: 'Assembled' },
  { id: 'exploded', label: 'Exploded' },
  { id: 'sectional', label: 'Sectional' },
  { id: 'airflow', label: 'Airflow' },
  { id: 'thermal', label: 'Thermal' },
  { id: 'isometric', label: 'Isometric' },
];

export const CAMERA_PRESETS = {
  isometric: { pos: [4.8, 2.3, 4.9], target: [0.0, 0.08, 0.05] },
  front:     { pos: [0.0, 0.25, 6.4], target: [0.0, 0.05, 0.0] },
  rear:      { pos: [0.0, 0.4, -6.5], target: [0.0, 0.05, 0.0] },
  side:      { pos: [6.5, 0.25, 0.0], target: [0.0, 0.05, 0.0] },
  top:       { pos: [0.0, 6.6, 0.6],  target: [0.0, 0.0, 0.0] },
  bottom:    { pos: [0.0, -6.2, 1.4], target: [0.0, 0.0, 0.0] },
  sectional: { pos: [6.2, 0.45, 0.55], target: [0.0, 0.1, 0.0] },
};

export const DEFAULT_LAYERS = {
  shell:       { visible: true, opacity: 0.92, label: 'Outer Shell' },
  visor:       { visible: true, opacity: 0.38, label: 'Clear Visor' },
  eps:         { visible: true, opacity: 0.95, label: 'EPS Impact Liner' },
  comfort:     { visible: true, opacity: 0.90, label: 'Comfort Padding' },
  pcm:         { visible: true, opacity: 0.96, label: 'PCM Modules (L3)' },
  spacer:      { visible: true, opacity: 0.96, label: '3D Spacer Mesh (L2)' },
  wicking:     { visible: true, opacity: 0.72, label: 'Wicking Fabric (L1)' },
  headform:    { visible: true, opacity: 0.96, label: 'Headform (34°C)' },
  airflow:     { visible: true, opacity: 0.95, label: 'Airflow Streams' },
  callouts:    { visible: true, opacity: 1.0,  label: 'Balloon Callouts' },
};

export const TEAM_INFO = {
  title: 'Passive Thermal-Management & Cooling System for Full-Face Motorcycle Helmets',
  subtitle: 'Innovative Design Project — Conceptual Engineering Prototype',
  members: [
    'Manas Siddhesh Bane (25BST0036)',
    'Swastika Bansal (25BME0424)',
    'Pranav Rajeev Nair (25BME0428)',
    'Aditya Bhausaheb Chavanke (25BME0437)',
    'Lakshya (25BME0458)',
  ],
};
