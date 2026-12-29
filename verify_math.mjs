// Automated verification script for the passive helmet thermal model.
// Run with: node verify_math.mjs

import { DEFAULT_PARAMS } from './src/simulation/defaults.js';
import {
  computeThermalSummary,
  simulateTransientCurve,
  computeEffectiveAirflowLs,
} from './src/simulation/thermalModel.js';
import { buildArchitectureComparison } from './src/simulation/architectures.js';

let passed = 0;
let failed = 0;

function assert(cond, label, detail = '') {
  if (cond) {
    console.log(`PASS  ${label}${detail ? ` (${detail})` : ''}`);
    passed++;
  } else {
    console.error(`FAIL  ${label}${detail ? ` (${detail})` : ''}`);
    failed++;
  }
}

const s = computeThermalSummary(DEFAULT_PARAMS, 'moving', 'longitudinal');

// 1. Default PCM latent heat storage = 18 kJ
assert(Math.abs(s.qPcmKj - 18.0) < 1e-6, 'Default Q_PCM = 18 kJ', `got ${s.qPcmKj} kJ`);

// 2. Default ideal thermal buffering duration = 12 min
assert(Math.abs(s.bufferDurationMin - 12.0) < 1e-6, 'Default t_buffer = 12 min', `got ${s.bufferDurationMin} min`);

// 3. Default convective calculation = 9 W
assert(Math.abs(s.qConvBaseW - 9.0) < 1e-6, 'Default Q_conv = 9 W', `got ${s.qConvBaseW} W`);

// 4. Default airflow sensible heat removal ≈ 6.93 W
assert(Math.abs(s.qAirBaseW - 6.9345) < 1e-3, 'Default Q_air ≈ 6.93 W', `got ${s.qAirBaseW.toFixed(4)} W`);

// 5 & 6. Melt fraction strictly in [0, 1], remaining latent capacity >= 0 across all modes
for (const mode of ['moving', 'slow', 'stationary', 'regeneration']) {
  const curve = simulateTransientCurve(DEFAULT_PARAMS, mode, 'longitudinal', 120);
  const badMelt = curve.find((p) => p.meltFrac < -1e-9 || p.meltFrac > 1 + 1e-9);
  const badRem = curve.find((p) => p.remainingKj < -1e-9);
  assert(!badMelt, `${mode}: melt fraction bounded [0, 1]`, `final=${curve[curve.length - 1].meltPct}%`);
  assert(!badRem, `${mode}: remaining latent capacity >= 0`, `min=${Math.min(...curve.map((p) => p.remainingKj)).toFixed(3)} kJ`);
}

// 7. Stationary zero-airflow condition
const statFlow = computeEffectiveAirflowLs(DEFAULT_PARAMS, 'stationary');
const statSum = computeThermalSummary(DEFAULT_PARAMS, 'stationary', 'longitudinal');
const statCurve = simulateTransientCurve(DEFAULT_PARAMS, 'stationary', 'longitudinal', 120);
assert(statFlow === 0, 'Stationary airflow = 0 L/s', `got ${statFlow}`);
assert(statSum.qAirModeW === 0, 'Stationary Q_air = 0 W', `got ${statSum.qAirModeW}`);
const near12 = statCurve.find((p) => p.timeMin >= 11.9 && p.timeMin <= 12.2);
assert(near12 && near12.meltPct >= 97, 'Stationary reaches ~100% melt near 12 min', `at ${near12?.timeMin} min => ${near12?.meltPct}%`);

// 8. Regeneration mode: works below melt point, blocked at/above melt point
const regenCool = computeThermalSummary({ ...DEFAULT_PARAMS, regenAmbientTemp: 22 }, 'regeneration');
const regenWarm = computeThermalSummary({ ...DEFAULT_PARAMS, regenAmbientTemp: 35 }, 'regeneration');
assert(regenCool.canRegenerate === true && regenCool.regenHeatRejectionW > 0, 'Regen active when T_amb < T_melt', `${regenCool.regenHeatRejectionW.toFixed(2)} W`);
assert(regenWarm.canRegenerate === false && regenWarm.regenHeatRejectionW === 0, 'Regen blocked when T_amb >= T_melt');

const regenCurve = simulateTransientCurve({ ...DEFAULT_PARAMS, regenAmbientTemp: 22, pcmInitialMelt: 100 }, 'regeneration', 'longitudinal', 90);
assert(regenCurve[regenCurve.length - 1].meltPct < regenCurve[0].meltPct, 'Regen reduces melt fraction over time', `${regenCurve[0].meltPct}% -> ${regenCurve[regenCurve.length - 1].meltPct}%`);

// 9. Architecture comparison includes all 3 required designs
const comp = buildArchitectureComparison(DEFAULT_PARAMS, 'moving');
assert(comp.length === 3, 'Three liner architectures generated', comp.map((c) => c.id).join(', '));

// 10. Extreme inputs clamping
const extremeParams = { ...DEFAULT_PARAMS, pcmMassGrams: 500, pcmInitialMelt: 95, netThermalLoad: 120 };
const extCurve = simulateTransientCurve(extremeParams, 'stationary', 'circumferential', 100);
assert(extCurve.every((p) => p.meltFrac >= 0 && p.meltFrac <= 1 && p.remainingKj >= 0), 'Extreme inputs remain bounded');

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
