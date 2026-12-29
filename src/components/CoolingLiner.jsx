import React, { useMemo } from 'react';
import {
  buildCranialPatchGeometry,
  getWickingTexture,
  MM_TO_UNIT,
} from './geometryHelpers.js';
import { InkSolid } from './InkSolid.jsx';
import { SpacerMesh } from './SpacerMesh.jsx';
import { PCMModules } from './PCMModules.jsx';

/**
 * Three-Layer Passive Cooling Liner Assembly:
 *   Layer 1: Moisture-wicking textile fabric (1 mm conceptual, semi-transparent, breathable)
 *   Layer 2: 3D Spacer Mesh (continuous interconnected ribs & ventilation channels)
 *   Layer 3: Segmented PCM Modules (encapsulated rounded pouches on outer side)
 */
export function CoolingLiner({
  params,
  layers,
  architecture,
  meltFrac,
  modeId,
  sectional,
  explodeAmount = 0,
  edgeColor = '#161b26',
  darkTheme = false,
}) {
  const fabricTex = useMemo(() => getWickingTexture(), []);

  // Layer 1: Moisture-wicking fabric cap directly adjacent to the head surface
  const wickingGeo = useMemo(() => {
    const thetaMax = 0.85 + params.fabricCoverage * 0.42; // coverage slider updates visible extent!
    return buildCranialPatchGeometry({
      phiMin: -Math.PI,
      phiMax: sectional ? -0.005 : Math.PI,
      thetaMin: 0.03,
      thetaMax,
      rInner: 0.008,
      thickness: Math.max(0.012, params.fabricThicknessMm * MM_TO_UNIT * 1.6),
      phiSegs: 42,
      thetaSegs: 18,
      roundCorners: false,
    });
  }, [params.fabricCoverage, params.fabricThicknessMm, sectional]);

  // Moisture tint shifts subtly when slow/stationary (more retained sweat) vs moving (drying)
  const wickingColor =
    modeId === 'stationary'
      ? '#74a9c4'
      : modeId === 'slow'
      ? '#9dc3d6'
      : '#dce9ee';

  // Exploded radial/vertical separation along assembly direction (cleanly framed in viewport)
  const wickingOff = [0, explodeAmount * 0.28, 0];
  const spacerOff  = [0, explodeAmount * 0.68, 0];
  const pcmOff     = [0, explodeAmount * 1.15, 0];

  return (
    <group name="CoolingLiner">
      {/* Layer 1: Moisture-Wicking Fabric */}
      {layers.wicking.visible && (
        <group position={wickingOff}>
          <InkSolid
            geometry={wickingGeo}
            color={wickingColor}
            map={fabricTex}
            opacity={layers.wicking.opacity}
            transparent
            edgeThreshold={48}
            edgeOpacity={0.35}
            edgeColor={edgeColor}
            doubleSide
            depthWrite={false}
          />
        </group>
      )}

      {/* Layer 2: 3D Spacer Mesh Channels */}
      <SpacerMesh
        visible={layers.spacer.visible}
        opacity={layers.spacer.opacity}
        architecture={architecture}
        channelWidthMm={params.channelWidthMm}
        channelHeightMm={params.channelHeightMm}
        ribThicknessMm={params.ribThicknessMm}
        channelSpacingMm={params.channelSpacingMm}
        channelCount={params.channelCount}
        fabricThicknessMm={params.fabricThicknessMm}
        sectional={sectional}
        edgeColor={edgeColor}
        darkTheme={darkTheme}
        explodeOffset={spacerOff}
      />

      {/* Layer 3: Segmented PCM Modules */}
      <PCMModules
        visible={layers.pcm.visible}
        opacity={layers.pcm.opacity}
        architecture={architecture}
        pcmMassGrams={params.pcmMassGrams}
        pcmThicknessMm={params.pcmThicknessMm}
        pcmSpacingMm={params.pcmSpacingMm}
        pcmPlacement={params.pcmPlacement}
        channelHeightMm={params.channelHeightMm}
        fabricThicknessMm={params.fabricThicknessMm}
        meltFrac={meltFrac}
        sectional={sectional}
        edgeColor={edgeColor}
        explodeOffset={pcmOff}
      />
    </group>
  );
}
