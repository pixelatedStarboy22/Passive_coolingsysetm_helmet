import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  craniumSurfacePoint,
  airflowTempColor,
  MM_TO_UNIT,
} from './geometryHelpers.js';

/**
 * Generates inlet-to-exhaust 3D CatmullRomCurves matching the active spacer-mesh architecture.
 * Color progression follows the strict thermal convention:
 *   Blue (incoming ambient) -> Cyan (internal cool) -> Yellow (warming) -> Orange/Red (heated exhaust)
 */
function buildArchitectureCurves(architecture, channelHeightMm, fabricThicknessMm, sectional) {
  const visScale = 1.8;
  const rMid = 0.015 + (fabricThicknessMm + channelHeightMm * 0.52) * MM_TO_UNIT * visScale;

  const curves = [];

  const craniumPts = (coords) =>
    coords.map((c) => craniumSurfacePoint(c.phi, c.theta, c.r ?? rMid).pos);

  const pushPath = (pts, isChin = false) => {
    curves.push({
      curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      isChin,
    });
  };

  const sides = sectional ? [-1] : [-1, 1];

  if (architecture === 'longitudinal') {
    const lanes = sectional ? [-0.08, -0.34, -0.64] : [-0.64, -0.34, -0.06, 0.06, 0.34, 0.64];
    for (const lane of lanes) {
      const pts = [
        // External ambient entering front brow scoop
        new THREE.Vector3(lane * 0.65, 1.05, 1.82),
        new THREE.Vector3(lane * 0.62, 0.90, 1.24),
      ];
      // Sweep through longitudinal spacer channel across forehead -> crown -> occiput
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const xNorm = Math.sin(lane) * 0.68 * Math.sin(t * Math.PI * 0.92 + 0.12);
        const zNorm = Math.cos(t * Math.PI);
        const theta = Math.max(0.08, Math.min(1.18, Math.hypot(xNorm, zNorm * 1.12) * 1.06));
        const phi = Math.atan2(xNorm, zNorm);
        pts.push(craniumSurfacePoint(phi, theta, rMid).pos);
      }
      // Exit through rear spoiler exhaust ports into wake
      pts.push(
        new THREE.Vector3(lane * 0.65, 0.66, -1.52),
        new THREE.Vector3(lane * 0.72, 0.56, -2.05)
      );
      pushPath(pts);
    }
  } else if (architecture === 'branching') {
    for (const sgn of sides) {
      // Branch A: Trunk -> medial crown
      pushPath([
        new THREE.Vector3(sgn * 0.40, 1.04, 1.80),
        new THREE.Vector3(sgn * 0.38, 0.88, 1.20),
        ...craniumPts([
          { phi: sgn * 0.35, theta: 1.06 },
          { phi: sgn * 0.32, theta: 0.76 },
          { phi: sgn * 0.24, theta: 0.44 },
          { phi: sgn * 1.45, theta: 0.30 },
          { phi: sgn * 2.48, theta: 0.56 },
          { phi: sgn * 2.75, theta: 0.92 },
          { phi: sgn * 2.82, theta: 1.14 },
        ]),
        new THREE.Vector3(sgn * 0.44, 0.65, -1.52),
        new THREE.Vector3(sgn * 0.50, 0.54, -2.05),
      ]);
      // Branch B: Trunk -> lateral parietal / temple sweep
      pushPath([
        new THREE.Vector3(sgn * 0.44, 1.00, 1.78),
        new THREE.Vector3(sgn * 0.42, 0.85, 1.18),
        ...craniumPts([
          { phi: sgn * 0.46, theta: 1.04 },
          { phi: sgn * 0.76, theta: 0.86 },
          { phi: sgn * 1.28, theta: 0.88 },
          { phi: sgn * 1.82, theta: 0.94 },
          { phi: sgn * 2.34, theta: 0.96 },
          { phi: sgn * 2.72, theta: 1.10 },
        ]),
        new THREE.Vector3(sgn * 0.48, 0.63, -1.54),
        new THREE.Vector3(sgn * 0.62, 0.50, -2.04),
      ]);
    }
  } else {
    // Circumferential: axial bypass corridors weaving between transverse PCM bands
    for (const sgn of sides) {
      pushPath([
        new THREE.Vector3(sgn * 0.38, 1.04, 1.80),
        new THREE.Vector3(sgn * 0.34, 0.88, 1.18),
        ...craniumPts([
          { phi: sgn * 0.34, theta: 1.08 },
          { phi: sgn * 0.38, theta: 0.78 },
          { phi: sgn * 0.90, theta: 0.72 },
          { phi: sgn * 1.65, theta: 0.72 },
          { phi: sgn * 2.25, theta: 0.76 },
          { phi: sgn * 2.66, theta: 1.02 },
        ]),
        new THREE.Vector3(sgn * 0.46, 0.64, -1.52),
        new THREE.Vector3(sgn * 0.58, 0.52, -2.05),
      ]);
      // Crown bridge corridor
      pushPath([
        new THREE.Vector3(sgn * 0.32, 1.02, 1.76),
        ...craniumPts([
          { phi: sgn * 0.34, theta: 0.96 },
          { phi: sgn * 0.32, theta: 0.52 },
          { phi: sgn * 0.88, theta: 0.28 },
          { phi: sgn * 2.22, theta: 0.30 },
          { phi: sgn * 2.68, theta: 0.72 },
          { phi: sgn * 2.74, theta: 1.06 },
        ]),
        new THREE.Vector3(sgn * 0.42, 0.66, -1.52),
        new THREE.Vector3(sgn * 0.48, 0.56, -2.02),
      ]);
    }
  }

  // Optional chin ventilation passage sweeping gently inside visor
  pushPath([
    new THREE.Vector3(sectional ? -0.10 : 0.0, -0.44, 1.88),
    new THREE.Vector3(sectional ? -0.10 : 0.0, -0.42, 1.38),
    new THREE.Vector3(sectional ? -0.10 : 0.0, -0.14, 1.24),
    new THREE.Vector3(sectional ? -0.16 : 0.0, 0.22, 1.18),
  ], true);

  return curves;
}

/**
 * Renders curved gradient-colored streamlines plus animated instanced particles
 * reacting to operating mode, volumetric airflow rate, animation speed, and density.
 */
export function AirflowVisualization({
  visible = true,
  opacity = 0.95,
  architecture = 'longitudinal',
  modeId = 'moving',
  effectiveAirflowLs = 1.5,
  channelHeightMm = 3,
  fabricThicknessMm = 1.0,
  animSpeed = 1.0,
  particleDensity = 0.75,
  sectional = false,
  canRegenerate = true,
}) {
  const meshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const streamlines = useMemo(
    () => buildArchitectureCurves(architecture, channelHeightMm, fabricThicknessMm, sectional),
    [architecture, channelHeightMm, fabricThicknessMm, sectional]
  );

  // Colored gradient tube lines along each streamline
  const lineGeos = useMemo(() => {
    return streamlines.map(({ curve, isChin }) => {
      const segs = 44;
      const pts = curve.getPoints(segs);
      const pos = new Float32Array((segs + 1) * 3);
      const col = new Float32Array((segs + 1) * 3);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pos[i * 3] = pts[i].x;
        pos[i * 3 + 1] = pts[i].y;
        pos[i * 3 + 2] = pts[i].z;
        let c;
        if (modeId === 'regeneration') {
          c = canRegenerate
            ? new THREE.Color('#2f7de1').lerp(new THREE.Color('#38bdf8'), t)
            : new THREE.Color('#f08c42').lerp(new THREE.Color('#e5482f'), t);
        } else if (isChin) {
          c = airflowTempColor(t * 0.45);
        } else {
          c = airflowTempColor(t);
        }
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    });
  }, [streamlines, modeId, canRegenerate]);

  // Particle pool evenly distributed across streamlines
  const particlesPerCurve = Math.max(4, Math.round(11 * particleDensity));
  const totalParticles = streamlines.length * particlesPerCurve;

  const seeds = useMemo(() => {
    const arr = [];
    for (let s = 0; s < streamlines.length; s++) {
      for (let k = 0; k < particlesPerCurve; k++) {
        arr.push({
          curveIdx: s,
          offset: k / particlesPerCurve + (Math.random() * 0.06),
        });
      }
    }
    return arr;
  }, [streamlines.length, particlesPerCurve]);

  const phaseRef = useRef(0);
  const tangentRef = useMemo(() => new THREE.Vector3(), []);
  const posRef = useMemo(() => new THREE.Vector3(), []);
  const upRef = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!visible || !meshRef.current) return;

    const isStationary = modeId === 'stationary' || effectiveAirflowLs <= 0.01;
    const speedMult = isStationary
      ? 0.08 // gentle weak residual buoyancy only
      : Math.min(2.2, Math.max(0.18, (effectiveAirflowLs / 1.5) * 0.55)) * animSpeed;

    phaseRef.current = (phaseRef.current + dt * speedMult) % 1000;

    for (let i = 0; i < totalParticles; i++) {
      const seed = seeds[i];
      const { curve, isChin } = streamlines[seed.curveIdx];
      let t = (seed.offset + phaseRef.current) % 1.0;

      // In regeneration mode, cool air washes gently across pods; in stationary, drift slowly
      curve.getPointAt(t, posRef);
      curve.getTangentAt(t, tangentRef);

      if (isStationary) {
        // Subtle upward thermal buoyancy wobble representing weak stagnant convection
        posRef.y += Math.sin(phaseRef.current * 4 + i) * 0.03;
      }

      // Directional cone tip points along +Y, align strictly with streamline tangent (inward flow)
      dummy.position.copy(posRef);
      dummy.quaternion.setFromUnitVectors(upRef, tangentRef.normalize());
      const scale = isStationary ? 0.0 : (isChin ? 0.65 : 0.92);
      dummy.scale.set(scale, scale * 1.4, scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);

      if (modeId === 'regeneration') {
        tmpColor.copy(canRegenerate ? new THREE.Color('#0ea5e9') : new THREE.Color('#e5482f'));
      } else if (isStationary) {
        tmpColor.copy(new THREE.Color('#f08c42'));
      } else {
        tmpColor.copy(airflowTempColor(isChin ? t * 0.45 : t));
      }
      meshRef.current.setColorAt(i, tmpColor);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  if (!visible) return null;

  const lineOpacity = modeId === 'stationary' ? 0.0 : 0.78 * opacity;
  const hideParticlesInStationary = modeId === 'stationary' || effectiveAirflowLs <= 0.01;

  return (
    <group name="AirflowVisualization">
      {/* Continuous Streamline Tubes/Lines (hidden at 0.00 L/s stationary to avoid misleading flow arrows) */}
      {!hideParticlesInStationary && lineGeos.map((geo, idx) => (
        <line key={idx} geometry={geo}>
          <lineBasicMaterial
            vertexColors
            transparent
            opacity={lineOpacity}
            linewidth={2}
          />
        </line>
      ))}

      {/* Directional Animated Airflow Cones/Particles */}
      {!hideParticlesInStationary && (
        <instancedMesh
          ref={meshRef}
          args={[undefined, undefined, totalParticles]}
          frustumCulled={false}
          renderOrder={4}
        >
          <coneGeometry args={[0.036, 0.10, 6]} />
          <meshBasicMaterial
            transparent
            opacity={0.94 * opacity}
          />
        </instancedMesh>
      )}

      {/* Subtle weak stagnant thermal-buoyancy markers in zero-airflow stationary mode */}
      {hideParticlesInStationary && (
        <group>
          {[-0.25, 0, 0.25].map((x, idx) => (
            <mesh key={idx} position={[x, 1.35 + (idx % 2) * 0.18, 0.1]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshBasicMaterial color="#e5482f" transparent opacity={0.32} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
