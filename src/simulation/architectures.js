// Three alternative passive liner architectures for engineering comparison
// inside the 3D prototype and dashboard comparison matrix.
// Carefully distinguishes CALCULATED values, QUALITATIVE predictions, and CFD/TEST needs.

import { computeThermalSummary } from './thermalModel.js';

export const ARCHITECTURES = [
  {
    id: 'longitudinal',
    name: 'Longitudinal Channels',
    shortName: 'Longitudinal',
    tagline: 'Parallel front-to-rear crown ducts with segmented dorsal PCM pods',
    description:
      'Continuous parallel spacer channels run straight from twin forehead ram-air inlets across the crown and upper sides to the rear extractor plenum. Segmented PCM pods sit above the rib matrix, preserving straight low-loss airflow paths.',
    flowPattern: 'Straight axial ducts from forehead → crown → rear exhaust',
    pcmLayout: '2 brow pods + 3 crown strips + 2 lateral pods + 2 rear pods',
    // Qualitative engineering ratings (1–5 scale, NOT experimentally measured)
    qualitative: {
      airflowAccessibility: { score: 5, label: 'High (straight path)' },
      lateralCoverage: { score: 3, label: 'Moderate' },
      pressureDropRisk: { score: 2, label: 'Low (few bends)' },
      flexibility: { score: 4, label: 'Good (axial seams)' },
      stagnantZoneRisk: { score: 3, label: 'Moderate (lower temples)' },
      packagingComplexity: { score: 2, label: 'Simple / modular' },
    },
    strengths: [
      'Lowest geometric obstruction between existing front and rear helmet vents',
      'Straightforward to sew/laminate as a removable wash-safe liner',
      'Clear alignment with ram-air intake pressure differential',
    ],
    conflicts: [
      'Risk of under-ventilated side/temple zones if cross-channels are omitted',
      'Long narrow pods may feel stiff across lateral curvature of skull',
    ],
    cfdValidation: [
      'Confirm pressure drop across 5×3 mm parallel ducts at 40–100 km/h',
      'Measure temple stagnation velocity versus central crown channels',
      'Check if rib spacing compresses under headstrap clamping load',
    ],
  },
  {
    id: 'branching',
    name: 'Branching Airflow Network',
    shortName: 'Branching',
    tagline: 'Dendritic manifold distributing ram air from brow to crown & temples',
    description:
      'Twin forehead plenums split smoothly into bifurcating curved ribs that fan airflow across the upper temples, parietal lobes, and crown before reconverging into the rear exhaust manifold. Triangular/rounded PCM pods nest in the inter-branch pockets.',
    flowPattern: 'Bifurcating Y-junction manifold feeding crown + lateral lobes → rear collector',
    pcmLayout: 'Nest-fit rounded hexagonal/triangular pods between bifurcated channels',
    qualitative: {
      airflowAccessibility: { score: 4, label: 'Good (wide spread)' },
      lateralCoverage: { score: 5, label: 'Very High' },
      pressureDropRisk: { score: 3, label: 'Moderate (junctions)' },
      flexibility: { score: 4, label: 'Good (island pods)' },
      stagnantZoneRisk: { score: 2, label: 'Low (better sweep)' },
      packagingComplexity: { score: 4, label: 'Higher tooling cost' },
    },
    strengths: [
      'Reaches upper temporal and parietal sweat zones more evenly than straight lanes',
      'Inter-branch island pockets keep PCM modules naturally separated and flexible',
      'Rounded bifurcations help distribute moisture evaporation over larger fabric area',
    ],
    conflicts: [
      'Y-junctions introduce minor local flow losses and possible recirculation eddies',
      'More complex molding/heat-welding pattern increases manufacturing cost',
    ],
    cfdValidation: [
      'Evaluate junction loss coefficients (K-factors) at each bifurcation',
      'Check flow balance split between central crown branch and temple branches',
      'Verify whether island PCM geometry reduces usable mass per unit area',
    ],
  },
  {
    id: 'circumferential',
    name: 'Segmented Circumferential PCM',
    shortName: 'Circumferential',
    tagline: 'Concentric brow-to-occiput PCM bands with perimeter & axial bypass ducts',
    description:
      'Prioritizes thermal buffering mass and cranial comfort fit by wrapping segmented flexible PCM pillows around circumferential bands (forehead sweatband, mid-crown, rear scalp) separated by wide radial/axial spacer channels.',
    flowPattern: 'Axial bypass corridors crossing segmented circumferential gaps + perimeter ring',
    pcmLayout: 'Ringed flexible segmented bands wrapping brow, mid-crown, and occipital zone',
    qualitative: {
      airflowAccessibility: { score: 3, label: 'Moderate (gap-dependent)' },
      lateralCoverage: { score: 4, label: 'High (perimeter)' },
      pressureDropRisk: { score: 4, label: 'Higher if gaps narrow' },
      flexibility: { score: 5, label: 'Very High (band joints)' },
      stagnantZoneRisk: { score: 4, label: 'Higher behind bands' },
      packagingComplexity: { score: 3, label: 'Moderate (modular bands)' },
    },
    strengths: [
      'Maximizes forehead & temple thermal buffering where riders feel sweat first',
      'Articulates naturally around skull circumference without buckling',
      'Allows individual band replacement (e.g., hotter brow band swapped separately)',
    ],
    conflicts: [
      'Transverse bands can act as ribs/dams that block axial ram-air if channel height is low',
      'Risk of stagnant warm pockets immediately downwind of thicker PCM strips',
    ],
    cfdValidation: [
      'Identify minimum circumferential gap width to avoid choking axial airflow',
      'Test local wake recirculation behind transverse PCM pouch edges',
      'Evaluate fit/pressure hotspots around helmet brow band retention zone',
    ],
  },
];

/**
 * Generates architecture comparison table combining CALCULATED parameters,
 * QUALITATIVE ratings, and dynamic design-conflict diagnostics.
 */
export function buildArchitectureComparison(params, modeId) {
  return ARCHITECTURES.map((arch) => {
    const calc = computeThermalSummary(params, modeId, arch.id);
    // Circumferential uses ~15% better packing factor for same area, branching slightly less
    const packingMultiplier =
      arch.id === 'circumferential' ? 1.12 :
      arch.id === 'branching' ? 0.90 :
      1.0;

    return {
      ...arch,
      calculated: {
        pcmStorageKj: Number((calc.qPcmKj * packingMultiplier).toFixed(2)),
        bufferMinAtNetLoad: Number((calc.bufferDurationMin * packingMultiplier).toFixed(1)),
        openAreaMm2: Math.round(calc.totalOpenAreaMm2),
        hydraulicDiaMm: Number(calc.hydraulicDiameterMm.toFixed(2)),
        totalThicknessMm: Number(calc.totalLinerThicknessMm.toFixed(1)),
        estLinerMassG: calc.totalLinerMassG,
        effectiveFlowAdjLs: Number(calc.effectiveFlowAdjLs.toFixed(2)),
      },
    };
  });
}

/**
 * Evaluates live engineering design conflicts from current geometry & thermal sliders.
 */
export function detectDesignConflicts(params, archId, summary, modeId = 'moving') {
  const conflicts = [];

  if (summary.totalLinerThicknessMm > 11.5) {
    conflicts.push({
      severity: 'high',
      title: 'Excessive Liner Thickness Stack-Up',
      detail: `Added stack is ${summary.totalLinerThicknessMm.toFixed(1)} mm (Fabric ${params.fabricThicknessMm} + Mesh ${params.channelHeightMm} + PCM ${params.pcmThicknessMm} mm). Exceeds typical comfort-pad clearance (~8–11 mm); NEVER thin the EPS impact liner to compensate.`,
    });
  } else if (summary.totalLinerThicknessMm > 9.5) {
    conflicts.push({
      severity: 'medium',
      title: 'Tight Internal Fit Margin',
      detail: `Combined liner thickness is ${summary.totalLinerThicknessMm.toFixed(1)} mm. Check shell sizing / cheek-pad fit so rider head pressure does not crush spacer channels.`,
    });
  }

  if (params.pcmSpacingMm < 3.5) {
    conflicts.push({
      severity: 'high',
      title: 'Ventilation & Flexibility Blockage Risk',
      detail: `Gap between PCM modules is only ${params.pcmSpacingMm.toFixed(1)} mm. Tight spacing reduces liner flexibility and risks choking cross-channel airflow.`,
    });
  }

  if (archId === 'circumferential' && params.channelHeightMm < 3.0) {
    conflicts.push({
      severity: 'high',
      title: 'Circumferential Band Airflow Damming',
      detail: 'Transverse PCM bands combined with low (< 3 mm) channel height increase axial flow blockage and downwind stagnant hot spots.',
    });
  }

  if (params.channelWidthMm < 3.5 || params.channelHeightMm < 2.0) {
    conflicts.push({
      severity: 'medium',
      title: 'High Hydraulic Pressure-Drop Risk',
      detail: `Small duct geometry (${params.channelWidthMm}×${params.channelHeightMm} mm, Dh = ${summary.hydraulicDiameterMm.toFixed(1)} mm) raises viscous drag and reduces passive ram-air penetration.`,
    });
  }

  if (params.pcmMassGrams > 140) {
    conflicts.push({
      severity: 'medium',
      title: 'Added Head/Neck Mass Penalty',
      detail: `Total liner estimate reaches ~${summary.totalLinerMassG} g (${params.pcmMassGrams} g PCM). High helmet mass increases rider neck fatigue over long rides.`,
    });
  }

  if (modeId === 'regeneration') {
    if (params.regenAmbientTemp >= params.pcmMeltTemp) {
      conflicts.push({
        severity: 'high',
        title: 'Regeneration Ambient Too Warm',
        detail: `Reset ambient (${params.regenAmbientTemp}°C) ≥ PCM melting point (${params.pcmMeltTemp}°C). Lower reset environment below ${params.pcmMeltTemp}°C to solidify PCM.`,
      });
    }
  } else if (params.ambientTemp >= params.pcmMeltTemp) {
    conflicts.push({
      severity: 'info',
      title: 'Ambient Exceeds PCM Melt Point',
      detail: `Ambient (${params.ambientTemp}°C) ≥ PCM melting point (${params.pcmMeltTemp}°C). Passive regeneration cannot occur in this riding environment; PCM only resets in cooler air (< ${params.pcmMeltTemp}°C).`,
    });
  }

  if (params.relativeHumidity >= 75) {
    conflicts.push({
      severity: 'medium',
      title: 'Suppressed Evaporative Cooling',
      detail: `High ambient RH (${params.relativeHumidity}%) flattens the vapor-pressure gradient, sharply reducing sweat evaporation regardless of airflow.`,
    });
  }

  return conflicts;
}
