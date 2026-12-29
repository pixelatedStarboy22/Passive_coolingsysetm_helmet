// Lumped-parameter thermal engineering calculations & transient simulation.
// Strictly preserves Review 1 governing equations with clear disclaimers:
//   Q_PCM  = m * L                   (default: 0.09 * 200,000 = 18,000 J = 18 kJ)
//   t_buf  = Q_PCM / Q_net           (default: 18,000 / 25 = 720 s = 12 min)
//   Q_conv = h * A * ΔT_surf_air     (default: 25 * 0.06 * 6 = 9 W)
//   Q_air  = ρ * V̇ * cp * ΔT_air     (default: 1.15 * 0.0015 * 1005 * 4 ≈ 6.9345 W)
//
// IMPORTANT: Q_conv and Q_air represent convective heat transfer from surface and fluid
// perspectives respectively — do NOT blindly sum them together (double counting).

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Computes effective volumetric airflow rate (L/s) for the selected operating mode.
 * Does NOT assume motorcycle speed equals internal air velocity: scales through
 * an explicit adjustable ventilation-efficiency factor.
 */
export function computeEffectiveAirflowLs(params, modeId) {
  const baseFlow = Math.max(0, params.airflowRateLs);
  const speedRatio = clamp(params.motorcycleSpeed / 40, 0, 2.5);
  const effRatio = clamp(params.ventEfficiency / 0.35, 0.14, 2.5);

  if (modeId === 'stationary') return 0;
  if (modeId === 'regeneration') {
    // Gentle ambient circulation during reset (separate from riding ram air)
    return Number((baseFlow * 0.35).toFixed(3));
  }
  if (modeId === 'slow') {
    // Slow-moving traffic (typically 5–15 km/h equivalent ram-air head)
    const slowScale = Math.min(0.45, Math.max(0.15, 0.28 * effRatio));
    return Number((baseFlow * slowScale).toFixed(3));
  }
  // Moving mode scales gently with speed & ventilation efficiency, matching exact default at 40 km/h & η=0.35
  return Number((baseFlow * speedRatio * effRatio).toFixed(3));
}

/**
 * Evaluates steady-state governing thermal calculations (pure analytical baseline).
 */
export function computeThermalSummary(params, modeId = 'moving', archId = 'longitudinal') {
  const massKg = Math.max(0, params.pcmMassGrams) / 1000;
  const latentJkg = Math.max(0, params.pcmLatentHeatKjKg) * 1000;
  const qPcmJ = massKg * latentJkg;
  const qPcmKj = qPcmJ / 1000;

  const netLoadW = Math.max(0.1, params.netThermalLoad);
  const bufferDurationSec = qPcmJ / netLoadW;
  const bufferDurationMin = bufferDurationSec / 60;

  // Baseline convective transfer rate: Q_conv = h * A * ΔT_surf_air
  const qConvBaseW = Math.max(0, params.convectionCoeff) * Math.max(0, params.effectiveArea) * Math.max(0, params.surfaceAirDeltaT);

  // Baseline sensible airflow heat removal: Q_air = ρ * V̇ * cp * ΔT_air
  const vDotM3sBase = Math.max(0, params.airflowRateLs) / 1000;
  const qAirBaseW = Math.max(0, params.airDensity) * vDotM3sBase * Math.max(0, params.airSpecificHeat) * Math.max(0, params.airTempRise);

  // Mode-specific instantaneous estimates (explicitly simplified scaling)
  const effectiveAirflowLs = computeEffectiveAirflowLs(params, modeId);
  const vDotM3sMode = effectiveAirflowLs / 1000;

  // Geometry factor derived from channel area & architecture flow accessibility
  const archFlowFactor =
    archId === 'longitudinal' ? 1.0 :
    archId === 'branching' ? 0.94 : // slightly higher branching junction loss, better spread
    0.82; // circumferential bands add axial resistance if gaps are tight

  const channelAreaRatio = clamp(
    ((params.channelWidthMm * params.channelHeightMm) / (5 * 3)) *
      (params.channelCount / 7),
    0.35,
    1.8
  );
  const effectiveFlowLsAdj = effectiveAirflowLs * archFlowFactor * clamp(0.6 + 0.4 * channelAreaRatio, 0.55, 1.35);

  const qAirModeW =
    modeId === 'stationary'
      ? 0
      : Math.max(0, params.airDensity) * (vDotM3sMode) * Math.max(0, params.airSpecificHeat) * Math.max(0, params.airTempRise);

  // h scales weakly with velocity^0.5 (flat-plate laminar/transitional correlation concept)
  const flowRatio = params.airflowRateLs > 0 ? effectiveFlowLsAdj / params.airflowRateLs : 0;
  const hEffective =
    modeId === 'stationary'
      ? 3.5 // weak residual natural convection only (conceptual)
      : modeId === 'regeneration'
      ? Math.max(4, params.regenHeatCoeff)
      : params.convectionCoeff * Math.pow(Math.max(0.05, flowRatio), 0.55);

  const qConvModeW =
    modeId === 'regeneration'
      ? hEffective * params.effectiveArea * Math.max(0, params.pcmMeltTemp - params.regenAmbientTemp)
      : hEffective * params.effectiveArea * Math.max(0, params.surfaceAirDeltaT);

  // Conceptual evaporative cooling estimate — EXPLICITLY UNVALIDATED
  // Depends on moisture availability, wicking coverage, airflow, and (1 - RH/100) driving gradient
  const rhDrive = clamp((100 - params.relativeHumidity) / 100, 0.05, 1.0);
  const airflowEvapGain = modeId === 'stationary' ? 0.12 : clamp(Math.pow(Math.max(0.05, flowRatio), 0.5), 0.15, 1.45);
  const qEvapConceptualW =
    modeId === 'regeneration'
      ? 0
      : clamp(12.0 * params.evapRateFactor * params.fabricCoverage * rhDrive * airflowEvapGain, 0, 18);

  // Regeneration feasibility check (Mode 4)
  const canRegenerate = params.regenAmbientTemp < params.pcmMeltTemp;
  const regenDeltaT = params.pcmMeltTemp - params.regenAmbientTemp;
  const regenHeatRejectionW = canRegenerate
    ? Math.max(0, params.regenHeatCoeff * params.effectiveArea * regenDeltaT)
    : 0;
  const regenTimeMin = canRegenerate && regenHeatRejectionW > 0.1
    ? (qPcmJ / regenHeatRejectionW) / 60
    : Infinity;

  // Geometry metrics (hydraulic diameter of rectangular channel)
  const wM = params.channelWidthMm / 1000;
  const hM = params.channelHeightMm / 1000;
  const singleChannelAreaMm2 = params.channelWidthMm * params.channelHeightMm;
  const totalOpenAreaMm2 = singleChannelAreaMm2 * params.channelCount * (archId === 'branching' ? 1.12 : archId === 'circumferential' ? 0.85 : 1.0);
  const hydraulicDiameterMm = wM + hM > 0 ? ((2 * params.channelWidthMm * params.channelHeightMm) / (params.channelWidthMm + params.channelHeightMm)) : 0;
  const airVelocityMs = totalOpenAreaMm2 > 0 ? (vDotM3sMode / (totalOpenAreaMm2 / 1e6)) : 0;
  const totalLinerThicknessMm = params.fabricThicknessMm + params.channelHeightMm + params.pcmThicknessMm;

  // Estimated PCM volume & packaging footprint (assuming typical organic paraffin PCM density ~820 kg/m³)
  const pcmDensityKgM3 = 820;
  const pcmVolumeCm3 = (massKg / pcmDensityKgM3) * 1e6;
  const requiredPcmAreaCm2 = params.pcmThicknessMm > 0 ? pcmVolumeCm3 / (params.pcmThicknessMm / 10) : 0;

  // Estimated added liner mass breakdown (conceptual material budget)
  const fabricMassG = Math.round(28 * params.fabricCoverage * (params.fabricThicknessMm / 1.0));
  const meshMassG = Math.round(
    36 *
      clamp(params.channelCount / 7, 0.4, 1.8) *
      clamp(params.channelHeightMm / 3, 0.5, 2.0) *
      clamp(params.ribThicknessMm / 1.5, 0.5, 2.0) *
      (archId === 'branching' ? 1.15 : archId === 'circumferential' ? 1.08 : 1.0)
  );
  const encapsulationMassG = Math.round(params.pcmMassGrams * 0.22); // TPU flexible pouches & seals
  const totalLinerMassG = Math.round(params.pcmMassGrams + fabricMassG + meshMassG + encapsulationMassG);

  return {
    massKg,
    latentJkg,
    qPcmJ,
    qPcmKj,
    netLoadW,
    bufferDurationSec,
    bufferDurationMin,
    qConvBaseW,
    qAirBaseW,
    effectiveAirflowLs,
    effectiveFlowAdjLs: effectiveFlowLsAdj,
    qAirModeW,
    qConvModeW,
    hEffective,
    qEvapConceptualW,
    canRegenerate,
    regenDeltaT,
    regenHeatRejectionW,
    regenTimeMin,
    singleChannelAreaMm2,
    totalOpenAreaMm2,
    hydraulicDiameterMm,
    airVelocityMs,
    totalLinerThicknessMm,
    pcmVolumeCm3,
    requiredPcmAreaCm2,
    fabricMassG,
    meshMassG,
    encapsulationMassG,
    totalLinerMassG,
  };
}

/**
 * Generates a full lumped-parameter transient trajectory for a given operating mode.
 * Returns array of points sampled across [0, simulationDuration] minutes.
 *
 * Uses a simple 1-node conceptual lumped thermal capacitance model for the approximate
 * internal microclimate temperature indicator:
 *   C_th * dT/dt = Q_head_net - Q_cooling_eff - Q_pcm_absorbed
 * Explicitly marked as an illustrative lumped model, NOT CFD.
 */
export function simulateTransientCurve(params, modeId, archId = 'longitudinal', numSteps = 90) {
  const summary = computeThermalSummary(params, modeId, archId);
  const durationMin = Math.max(5, params.simulationDuration);
  const dtSec = (durationMin * 60) / numSteps;

  const qPcmJ = summary.qPcmJ;
  const initMelt = modeId === 'regeneration'
    ? Math.max(0.85, clamp(params.pcmInitialMelt / 100, 0, 1)) // show full/mostly melted resetting if starting at 0%
    : clamp(params.pcmInitialMelt / 100, 0, 1);

  let meltFrac = initMelt;
  let cumAbsorbedJ = 0;

  // Assumed lumped thermal capacitance for inner liner/air zone (J/K) — conceptual only
  const C_th = 420;
  let tMicro = modeId === 'regeneration' ? params.pcmMeltTemp + 1.5 : Math.min(params.headTemp - 2, params.pcmMeltTemp - 1.5);

  const series = [];

  for (let i = 0; i <= numSteps; i++) {
    const timeMin = (i * dtSec) / 60;
    const remainingKj = Math.max(0, (qPcmJ * (1 - meltFrac)) / 1000);
    const latentExhausted = modeId !== 'regeneration' && meltFrac >= 0.9999;

    // Qualitative comfort label
    let comfort = 'Comfortable';
    if (modeId === 'regeneration') {
      comfort = summary.canRegenerate ? (meltFrac <= 0.05 ? 'Reset Complete' : 'Solidifying') : 'Blocked (Too Warm)';
    } else if (latentExhausted || tMicro > 35.8) {
      comfort = 'Heat Stress Risk';
    } else if (meltFrac > 0.7 || tMicro > 33.8) {
      comfort = 'Warming';
    } else if (meltFrac > 0.35 || tMicro > 32.0) {
      comfort = 'Moderate';
    }

    series.push({
      timeMin: Number(timeMin.toFixed(2)),
      meltPct: Number((clamp(meltFrac, 0, 1) * 100).toFixed(2)),
      meltFrac: clamp(meltFrac, 0, 1),
      remainingKj: Number(remainingKj.toFixed(3)),
      cumAbsorbedKj: Number((cumAbsorbedJ / 1000).toFixed(3)),
      qConvW: Number(summary.qConvModeW.toFixed(2)),
      qAirW: Number(summary.qAirModeW.toFixed(2)),
      qEvapW: Number(summary.qEvapConceptualW.toFixed(2)),
      approxTempC: Number(tMicro.toFixed(2)),
      latentExhausted,
      comfort,
    });

    if (i === numSteps) break;

    // Determine instantaneous heat power entering or leaving PCM
    if (modeId === 'regeneration') {
      if (summary.canRegenerate && meltFrac > 0) {
        const dQ = summary.regenHeatRejectionW * dtSec;
        const maxRelease = qPcmJ * meltFrac;
        const actualRelease = Math.min(dQ, maxRelease);
        if (qPcmJ > 0) {
          meltFrac = clamp(meltFrac - actualRelease / qPcmJ, 0, 1);
        }
        cumAbsorbedJ -= actualRelease;
        tMicro += (params.regenAmbientTemp - tMicro) * clamp(dtSec / 180, 0, 0.25);
      } else if (!summary.canRegenerate) {
        // Cannot cool below ambient if ambient ≥ melt point
        tMicro += (params.regenAmbientTemp - tMicro) * clamp(dtSec / 240, 0, 0.15);
      }
    } else {
      // Forward heating modes: Moving / Slow / Stationary
      // Portion of net load directed to PCM based on mode airflow conditions
      let qToPcmW = 0;
      if (modeId === 'stationary') {
        qToPcmW = params.netThermalLoad; // 100% of net thermal load hits PCM when ram air is zero
      } else if (modeId === 'slow') {
        qToPcmW = params.netThermalLoad * 0.68;
      } else {
        // Moving: if airflow removes enough heat relative to load, PCM melts very slowly
        // or stabilizes when ambient < melt point
        const ambExcess = Math.max(0, params.ambientTemp - params.pcmMeltTemp) * 1.4;
        const baseShare = Math.max(0.08, 0.25 - summary.qAirModeW * 0.015);
        qToPcmW = params.netThermalLoad * baseShare + ambExcess;
        // If cool riding air below PCM melt temp, slow partial recovery is possible
        if (params.ambientTemp < params.pcmMeltTemp - 1.5 && summary.effectiveAirflowLs > 1.2) {
          qToPcmW = -Math.min(6, (params.pcmMeltTemp - params.ambientTemp) * 0.9);
        }
      }

      const dQ = qToPcmW * dtSec;
      if (qPcmJ > 0) {
        if (dQ >= 0) {
          const capLeft = qPcmJ * (1 - meltFrac);
          const absorbed = Math.min(dQ, capLeft);
          meltFrac = clamp(meltFrac + absorbed / qPcmJ, 0, 1);
          cumAbsorbedJ += absorbed;

          // Lumped microclimate temperature indicator:
          // Held closer to T_melt while latent buffering is active; rises faster once exhausted
          const excessAfterLatentW = Math.max(0, (dQ - absorbed) / dtSec);
          const targetLatent = params.pcmMeltTemp + 1.2 + meltFrac * 1.1;
          if (meltFrac < 0.999) {
            tMicro += (targetLatent - tMicro) * clamp(dtSec / 140, 0, 0.3);
          } else {
            const unbufferedLoad = modeId === 'stationary' ? params.netThermalLoad : excessAfterLatentW + 5;
            const dT = ((unbufferedLoad - summary.qConvModeW * 0.35 - summary.qEvapConceptualW * 0.25) / C_th) * dtSec;
            tMicro = clamp(tMicro + Math.max(0.02, dT), params.pcmMeltTemp, params.headTemp + 6.5);
          }
        } else {
          // Slight passive cooling reversal while riding in cool air
          const released = Math.min(-dQ, qPcmJ * meltFrac);
          meltFrac = clamp(meltFrac - released / qPcmJ, 0, 1);
          cumAbsorbedJ -= released;
          tMicro += (params.ambientTemp + 2.5 - tMicro) * clamp(dtSec / 180, 0, 0.2);
        }
      }
    }
  }

  return series;
}

/**
 * Computes sweep curves for the dashboard engineering graphs:
 * - Q_conv vs Airflow Rate
 * - Q_air vs Volumetric Flow Rate
 */
export function computeFlowSweeps(params) {
  const points = [];
  for (let flowLs = 0; flowLs <= 4.0; flowLs += 0.25) {
    const vDot = flowLs / 1000;
    const qAirW = params.airDensity * vDot * params.airSpecificHeat * params.airTempRise;
    const hEff = flowLs === 0
      ? 3.5
      : params.convectionCoeff * Math.pow(flowLs / Math.max(0.1, params.airflowRateLs), 0.55);
    const qConvW = hEff * params.effectiveArea * params.surfaceAirDeltaT;
    points.push({
      flowLs: Number(flowLs.toFixed(2)),
      qAirW: Number(qAirW.toFixed(2)),
      qConvW: Number(qConvW.toFixed(2)),
    });
  }
  return points;
}

/**
 * Interpolates a simulation series at a given elapsed time (minutes).
 */
export function sampleSeriesAtTime(series, timeMin) {
  if (!series || series.length === 0) return null;
  if (timeMin <= series[0].timeMin) return series[0];
  if (timeMin >= series[series.length - 1].timeMin) return series[series.length - 1];

  const ratio = timeMin / series[series.length - 1].timeMin;
  const idx = Math.min(series.length - 2, Math.max(0, Math.floor(ratio * (series.length - 1))));
  const a = series[idx];
  const b = series[idx + 1];
  const span = b.timeMin - a.timeMin;
  const t = span > 0 ? clamp((timeMin - a.timeMin) / span, 0, 1) : 0;

  return {
    timeMin,
    meltPct: a.meltPct + (b.meltPct - a.meltPct) * t,
    meltFrac: a.meltFrac + (b.meltFrac - a.meltFrac) * t,
    remainingKj: a.remainingKj + (b.remainingKj - a.remainingKj) * t,
    cumAbsorbedKj: a.cumAbsorbedKj + (b.cumAbsorbedKj - a.cumAbsorbedKj) * t,
    qConvW: a.qConvW + (b.qConvW - a.qConvW) * t,
    qAirW: a.qAirW + (b.qAirW - a.qAirW) * t,
    qEvapW: a.qEvapW + (b.qEvapW - a.qEvapW) * t,
    approxTempC: a.approxTempC + (b.approxTempC - a.approxTempC) * t,
    latentExhausted: t > 0.5 ? b.latentExhausted : a.latentExhausted,
    comfort: t > 0.5 ? b.comfort : a.comfort,
  };
}
