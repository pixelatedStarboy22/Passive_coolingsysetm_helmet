import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getToonRamp } from './geometryHelpers.js';

/**
 * Reusable Inkworks-style toon-shaded mesh with crisp feature edges and optional
 * inverted-hull silhouette outline. Never uses dark black holes on white paper.
 */
export function InkSolid({
  geometry,
  color = '#d8dee8',
  opacity = 1,
  transparent = false,
  edgeThreshold = 28,
  edgeOpacity = 0.72,
  edgeColor = '#161b26',
  outline = false,
  outlineScale = 1.018,
  map = null,
  vertexColors = false,
  doubleSide = false,
  castShadow = false,
  depthWrite = true,
  dashed = false,
  renderOrder = 0,
}) {
  const ramp = useMemo(() => getToonRamp(), []);

  const edgeGeo = useMemo(() => {
    if (!geometry || edgeThreshold <= 0) return null;
    const eg = new THREE.EdgesGeometry(geometry, edgeThreshold);
    return eg;
  }, [geometry, edgeThreshold]);

  const outlineGeo = useMemo(() => {
    if (!geometry || !outline) return null;
    return geometry;
  }, [geometry, outline]);

  const isTransp = transparent || opacity < 0.99;

  return (
    <group>
      <mesh
        geometry={geometry}
        renderOrder={renderOrder}
        castShadow={castShadow}
      >
        <meshToonMaterial
          color={vertexColors ? '#ffffff' : color}
          gradientMap={ramp}
          transparent={isTransp}
          opacity={opacity}
          map={map || undefined}
          vertexColors={vertexColors}
          side={doubleSide ? THREE.DoubleSide : THREE.FrontSide}
          depthWrite={isTransp ? depthWrite && opacity > 0.65 : true}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>

      {edgeGeo && edgeOpacity > 0.02 && (
        <lineSegments
          geometry={edgeGeo}
          renderOrder={renderOrder + 1}
        >
          {dashed ? (
            <lineDashedMaterial
              color={edgeColor}
              transparent
              opacity={edgeOpacity * Math.min(1, opacity + 0.25)}
              dashSize={0.07}
              gapSize={0.05}
            />
          ) : (
            <lineBasicMaterial
              color={edgeColor}
              transparent
              opacity={edgeOpacity * Math.min(1, opacity + 0.2)}
            />
          )}
        </lineSegments>
      )}

      {outlineGeo && opacity > 0.5 && (
        <mesh geometry={outlineGeo} scale={outlineScale} renderOrder={renderOrder - 1}>
          <meshBasicMaterial
            color={edgeColor}
            side={THREE.BackSide}
            transparent={isTransp}
            opacity={opacity * 0.85}
          />
        </mesh>
      )}
    </group>
  );
}
