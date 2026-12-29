import React, { useMemo } from 'react';
import {
  buildCranialPatchGeometry,
  pcmStateColor,
  MM_TO_UNIT,
} from './geometryHelpers.js';
import { InkSolid } from './InkSolid.jsx';

/**
 * Layer 3: Segmented Phase-Change Material (PCM) Modules.
 * Sealed, flexible, rounded-edge pods placed on the OUTER side of the spacer mesh
 * (never exposed liquid contacting the rider's skin!).
 *
 * Includes a visual melting-state indicator:
 *   - Outer pouch shifts color smoothly: Solid (blue/teal) -> Partial (amber) -> Liquid (orange-red).
 *   - Inner crisp core represents remaining SOLID fraction shrinking as latent capacity depletes!
 */
export function PCMModules({
  visible = true,
  opacity = 0.96,
  architecture = 'longitudinal',
  pcmMassGrams = 90,
  pcmThicknessMm = 5,
  pcmSpacingMm = 6,
  pcmPlacement = 'balanced',
  channelHeightMm = 3,
  fabricThicknessMm = 1.0,
  meltFrac = 0,
  sectional = false,
  edgeColor = '#161b26',
  explodeOffset = [0, 0, 0],
}) {
  const pods = useMemo(() => {
    const visScale = 1.8;
    const rInner = 0.018 + (fabricThicknessMm + channelHeightMm) * MM_TO_UNIT * visScale * 1.05;
    const massScale = Math.min(1.38, Math.max(0.68, Math.pow(pcmMassGrams / 90, 0.35)));
    const thick = Math.max(0.048, pcmThicknessMm * MM_TO_UNIT * visScale * 1.05);
    // Larger spacing narrows each pod slightly to open larger airflow/flex gaps
    const gapFactor = Math.min(0.28, Math.max(0.02, (pcmSpacingMm - 2) * 0.018));

    let specs = [];

    if (architecture === 'longitudinal') {
      // Forehead, Crown, Upper Left/Right, Rear Scalp pods nestled over axial channels
      specs = [
        // Forehead brow pair
        { id: 'brow-l', phiMin: -0.68, phiMax: -0.10, thetaMin: 0.72, thetaMax: 1.06 },
        { id: 'brow-r', phiMin: 0.10,  phiMax: 0.68,  thetaMin: 0.72, thetaMax: 1.06 },
        // Central crown pods
        { id: 'crown-l', phiMin: -1.15, phiMax: -0.22, thetaMin: 0.24, thetaMax: 0.56 },
        { id: 'crown-r', phiMin: 0.22,  phiMax: 1.15,  thetaMin: 0.24, thetaMax: 0.56 },
        // Upper lateral parietal pods
        { id: 'side-l', phiMin: -1.96, phiMax: -1.16, thetaMin: 0.52, thetaMax: 0.94 },
        { id: 'side-r', phiMin: 1.16,  phiMax: 1.96,  thetaMin: 0.52, thetaMax: 0.94 },
        // Rear scalp occipital pair
        { id: 'rear-l', phiMin: -2.98, phiMax: -2.22, thetaMin: 0.58, thetaMax: 0.98 },
        { id: 'rear-r', phiMin: 2.22,  phiMax: 2.98,  thetaMin: 0.58, thetaMax: 0.98 },
      ];
      if (pcmPlacement === 'front_crown') {
        specs = specs.filter((s) => s.id.startsWith('brow') || s.id.startsWith('crown'));
      } else if (pcmPlacement === 'full') {
        specs.push(
          { id: 'crown-mid', phiMin: -2.55, phiMax: -1.55, thetaMin: 0.18, thetaMax: 0.44 },
          { id: 'crown-mid-r', phiMin: 1.55, phiMax: 2.55, thetaMin: 0.18, thetaMax: 0.44 }
        );
      }
    } else if (architecture === 'branching') {
      // Rounded island pods nested cleanly between bifurcating airflow ducts (pulled back from brow vents)
      specs = [
        { id: 'b-brow-c', phiMin: -0.22, phiMax: 0.22, thetaMin: 0.66, thetaMax: 0.94 },
        { id: 'b-brow-l', phiMin: -0.92, phiMax: -0.52, thetaMin: 0.72, thetaMax: 0.96 },
        { id: 'b-brow-r', phiMin: 0.52, phiMax: 0.92, thetaMin: 0.72, thetaMax: 0.96 },
        { id: 'b-crown-l', phiMin: -1.10, phiMax: -0.28, thetaMin: 0.30, thetaMax: 0.56 },
        { id: 'b-crown-r', phiMin: 0.28, phiMax: 1.10, thetaMin: 0.30, thetaMax: 0.56 },
        { id: 'b-par-l', phiMin: -1.92, phiMax: -1.24, thetaMin: 0.48, thetaMax: 0.84 },
        { id: 'b-par-r', phiMin: 1.24, phiMax: 1.92, thetaMin: 0.48, thetaMax: 0.84 },
        { id: 'b-occ-l', phiMin: -2.85, phiMax: -2.18, thetaMin: 0.54, thetaMax: 0.90 },
        { id: 'b-occ-r', phiMin: 2.18, phiMax: 2.85, thetaMin: 0.54, thetaMax: 0.90 },
      ];
      if (pcmPlacement === 'front_crown') {
        specs = specs.filter((s) => s.id.includes('brow') || s.id.includes('crown'));
      }
    } else if (architecture === 'circumferential') {
      // Circumferential segmented flexible bands (pulled behind brow intake vents)
      specs = [
        { id: 'c1-l1', phiMin: -0.82, phiMax: -0.14, thetaMin: 0.72, thetaMax: 0.94 },
        { id: 'c1-r1', phiMin: 0.14, phiMax: 0.82, thetaMin: 0.72, thetaMax: 0.94 },
        { id: 'c1-l2', phiMin: -1.68, phiMax: -0.98, thetaMin: 0.72, thetaMax: 0.94 },
        { id: 'c1-r2', phiMin: 0.98, phiMax: 1.68, thetaMin: 0.72, thetaMax: 0.94 },
        { id: 'c2-l1', phiMin: -1.04, phiMax: -0.18, thetaMin: 0.44, thetaMax: 0.64 },
        { id: 'c2-r1', phiMin: 0.18, phiMax: 1.04, thetaMin: 0.44, thetaMax: 0.64 },
        { id: 'c2-l2', phiMin: -2.08, phiMax: -1.24, thetaMin: 0.44, thetaMax: 0.64 },
        { id: 'c2-r2', phiMin: 1.24, phiMax: 2.08, thetaMin: 0.44, thetaMax: 0.64 },
        { id: 'c3-l', phiMin: -2.98, phiMax: -2.14, thetaMin: 0.68, thetaMax: 0.94 },
        { id: 'c3-r', phiMin: 2.14, phiMax: 2.98, thetaMin: 0.68, thetaMax: 0.94 },
      ];
      if (pcmPlacement === 'front_crown') {
        specs = specs.filter((s) => s.id.startsWith('c1') || s.id.startsWith('c2'));
      }
    }

    // Apply longitudinal section clipping cleanly
    if (sectional) {
      specs = specs
        .filter((s) => s.phiMin < 0)
        .map((s) => ({ ...s, phiMax: Math.min(s.phiMax, -0.02) }));
    }

    return specs.map((spec) => {
      const pSpan = spec.phiMax - spec.phiMin;
      const tSpan = spec.thetaMax - spec.thetaMin;
      const pPad = pSpan * gapFactor * 0.5;
      const tPad = tSpan * gapFactor * 0.5;

      const outerGeo = buildCranialPatchGeometry({
        phiMin: spec.phiMin + pPad,
        phiMax: spec.phiMax - pPad,
        thetaMin: spec.thetaMin + tPad,
        thetaMax: spec.thetaMax - tPad,
        rInner,
        thickness: thick * massScale,
        phiSegs: 12,
        thetaSegs: 8,
        roundCorners: true,
      });

      // Inner solid-phase indicator strip slightly proud on outer wall
      const coreGeo = buildCranialPatchGeometry({
        phiMin: spec.phiMin + pPad + pSpan * 0.16,
        phiMax: spec.phiMax - pPad - pSpan * 0.16,
        thetaMin: spec.thetaMin + tPad + tSpan * 0.22,
        thetaMax: spec.thetaMax - tPad - tSpan * 0.22,
        rInner: rInner + thick * massScale * 0.88,
        thickness: 0.014,
        phiSegs: 8,
        thetaSegs: 6,
        roundCorners: true,
      });

      return { id: spec.id, outerGeo, coreGeo };
    });
  }, [
    architecture,
    pcmMassGrams,
    pcmThicknessMm,
    pcmSpacingMm,
    pcmPlacement,
    channelHeightMm,
    fabricThicknessMm,
    sectional,
  ]);

  if (!visible) return null;

  const pouchColor = pcmStateColor(meltFrac).getStyle();
  const solidCoreFraction = Math.max(0.05, 1 - meltFrac);
  const coreColor = meltFrac > 0.92 ? '#7a1f16' : '#f4f9fc';

  return (
    <group position={explodeOffset} name="PCMModules">
      {pods.map((pod) => (
        <group key={pod.id}>
          <InkSolid
            geometry={pod.outerGeo}
            color={pouchColor}
            opacity={opacity}
            edgeThreshold={36}
            edgeOpacity={0.72}
            edgeColor={edgeColor}
            outline={false}
          />
          {/* Live solid/liquid indicator crystal strip on outer face of encapsulated pouch */}
          {meltFrac < 0.96 && (
            <InkSolid
              geometry={pod.coreGeo}
              color={coreColor}
              opacity={opacity * (0.28 + 0.58 * solidCoreFraction)}
              edgeThreshold={60}
              edgeOpacity={0.28}
              edgeColor={edgeColor}
            />
          )}
        </group>
      ))}
    </group>
  );
}
