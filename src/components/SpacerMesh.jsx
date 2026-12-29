import React, { useMemo } from 'react';
import {
  buildCranialRibbonGeometry,
  craniumSurfacePoint,
  MM_TO_UNIT,
} from './geometryHelpers.js';
import { InkSolid } from './InkSolid.jsx';

/**
 * Layer 2: Parametric 3D Spacer Mesh structure.
 * Visualized as true interconnected raised ribs, inlet/exhaust collector plenums,
 * lateral channels, and head-contact spacer nodes (NOT a solid slab!).
 *
 * Supports all 3 liner architectures:
 *   - 'longitudinal'    : parallel axial ducts from brow -> crown -> rear exhaust
 *   - 'branching'       : dendritic Y-bifurcating airflow network feeding crown & temples
 *   - 'circumferential' : segmented transverse ring bands with wide axial bypass corridors
 */
export function SpacerMesh({
  visible = true,
  opacity = 0.96,
  architecture = 'longitudinal',
  channelWidthMm = 5,
  channelHeightMm = 3,
  ribThicknessMm = 1.5,
  channelSpacingMm = 10,
  channelCount = 7,
  fabricThicknessMm = 1.0,
  sectional = false,
  edgeColor = '#161b26',
  darkTheme = false,
  explodeOffset = [0, 0, 0],
}) {
  const { ribs, pillars, manifoldGeos } = useMemo(() => {
    // Visual exaggeration factor (1.75x) makes 3 mm spacer channels crisp and inspectable
    // alongside realistic headform proportions while displaying exact mm values in UI.
    const visScale = 1.8;
    const rInner = 0.015 + fabricThicknessMm * MM_TO_UNIT * visScale;
    const ribH = Math.max(0.032, channelHeightMm * MM_TO_UNIT * visScale * 1.15);
    const ribW = Math.max(0.016, ribThicknessMm * MM_TO_UNIT * visScale);
    const pitchAng = Math.max(0.11, ((channelWidthMm + ribThicknessMm + (channelSpacingMm - 10) * 0.45) * 0.032));

    const ribList = [];
    const pillarList = [];
    const manifolds = [];

    const addRib = (samples, customW = ribW, customH = ribH) => {
      const filtered = sectional ? samples.filter((s) => s.phi <= 0.02) : samples;
      if (filtered.length < 2) return;
      ribList.push(
        buildCranialRibbonGeometry(filtered, {
          rInner,
          height: customH,
          width: customW,
          bevel: true,
        })
      );
    };

    const addArc = (phiStart, phiEnd, thetaConst, steps = 18, customW = ribW * 0.85) => {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        pts.push({
          phi: phiStart + ((phiEnd - phiStart) * i) / steps,
          theta: thetaConst,
        });
      }
      addRib(pts, customW, ribH * 0.85);
    };

    // Forehead intake manifold rail (always connects to twin brow vents)
    addArc(-0.98, 0.98, 1.18, 22, ribW * 0.9);
    // Rear exhaust collector manifold rail (connects to twin spoiler exhausts)
    addArc(-2.05, -Math.PI, 1.16, 12, ribW * 0.9);
    if (!sectional) {
      addArc(2.05, Math.PI, 1.16, 12, ribW * 0.9);
    }

    if (architecture === 'longitudinal') {
      // Parallel front-to-rear crown & upper lateral spacer ribs forming continuous channels
      const halfCount = Math.max(1, Math.floor(channelCount / 2));
      const maxAngle = Math.min(1.15, halfCount * pitchAng);

      for (let k = -halfCount; k <= halfCount; k++) {
        const laneOff = k * (maxAngle / halfCount);
        const samples = [];
        const steps = 24;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps; // 0 = forehead, 0.5 = crown, 1 = rear occiput
          // Smooth meridian curve passing beside crown pole
          const xNorm = Math.sin(laneOff) * 0.72 * Math.sin(t * Math.PI * 0.92 + 0.12);
          const zNorm = Math.cos(t * Math.PI); // +1 front -> -1 rear
          const theta = Math.max(0.08, Math.min(1.22, Math.hypot(xNorm, zNorm * 1.12) * 1.06));
          const phi = Math.atan2(xNorm, zNorm);
          samples.push({ phi, theta });

          // Contact pillar nodes distributed along channel walls
          if (i % 5 === 2 && (!sectional || phi <= 0.01)) {
            const p = craniumSurfacePoint(phi, theta, rInner + ribH * 0.5);
            pillarList.push({ pos: p.pos, norm: p.normal });
          }
        }
        addRib(samples, ribW, ribH);
      }

      // Cross-ties at rounded channel junctions for lateral flow sharing
      addArc(-0.92, 0.92, 0.72, 16, ribW * 0.65);
      addArc(-Math.PI, -2.1, 0.72, 10, ribW * 0.65);
      if (!sectional) addArc(2.1, Math.PI, 0.72, 10, ribW * 0.65);

    } else if (architecture === 'branching') {
      // Dendritic bifurcating network: twin forehead plenums branch smoothly to crown + temples
      const branchSigns = sectional ? [-1] : [-1, 1];
      for (const sgn of branchSigns) {
        // Trunk from brow intake
        addRib([
          { phi: sgn * 0.34, theta: 1.18 },
          { phi: sgn * 0.36, theta: 0.96 },
          { phi: sgn * 0.42, theta: 0.76 },
        ], ribW * 1.25, ribH);

        // Medial crown branch
        const medial = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const xNorm = sgn * (0.36 - 0.19 * Math.sin(t * Math.PI));
          const zNorm = 0.72 - 1.44 * t;
          medial.push({
            phi: Math.atan2(xNorm, zNorm),
            theta: Math.max(0.08, Math.min(1.18, Math.hypot(xNorm, zNorm) * 1.15)),
          });
        }
        addRib(medial, ribW * 0.95, ribH);

        // Mid parietal branch
        const mid = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const xNorm = sgn * (0.42 + 0.34 * Math.sin(t * Math.PI));
          const zNorm = 0.72 - 1.44 * t;
          mid.push({
            phi: Math.atan2(xNorm, zNorm),
            theta: Math.max(0.18, Math.min(1.22, Math.hypot(xNorm, zNorm) * 1.12)),
          });
          if (i % 4 === 2) {
            const last = mid[mid.length - 1];
            const p = craniumSurfacePoint(last.phi, last.theta, rInner + ribH * 0.5);
            pillarList.push({ pos: p.pos, norm: p.normal });
          }
        }
        addRib(mid, ribW * 0.95, ribH);

        // Outer temple sweep branch
        const temple = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          temple.push({
            phi: sgn * (0.48 + t * (Math.PI - 0.92)),
            theta: 0.92 + 0.18 * Math.sin(t * Math.PI),
          });
        }
        addRib(temple, ribW * 0.9, ribH * 0.95);

        // Secondary diagonal bifurcations linking branches
        addRib([
          { phi: sgn * 0.62, theta: 0.78 },
          { phi: sgn * 0.92, theta: 0.65 },
          { phi: sgn * 1.25, theta: 0.68 },
        ], ribW * 0.75, ribH * 0.9);
        addRib([
          { phi: sgn * 1.95, theta: 0.72 },
          { phi: sgn * 2.38, theta: 0.85 },
          { phi: sgn * 2.75, theta: 1.08 },
        ], ribW * 0.8, ribH * 0.9);
      }
      // Central crown spine
      const spine = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const zNorm = 0.82 - 1.64 * t;
        spine.push({ phi: zNorm >= 0 ? -0.01 : -Math.PI + 0.01, theta: Math.max(0.05, Math.abs(zNorm) * 1.16) });
      }
      addRib(spine, ribW * 0.95, ribH);

    } else {
      // Circumferential segmented ring spacer ribs with wide axial bypass corridors
      const ringThetas = [0.42, 0.74, 1.02];
      for (const th of ringThetas) {
        if (sectional) {
          addArc(-Math.PI, -0.02, th, 28, ribW * 0.95);
        } else {
          // Segmented circumferential gaps at axial corridors
          addArc(-2.85, -1.95, th, 10, ribW * 0.95);
          addArc(-1.7, -0.45, th, 12, ribW * 0.95);
          addArc(-0.22, 0.22, th, 6, ribW * 0.95);
          addArc(0.45, 1.7, th, 12, ribW * 0.95);
          addArc(1.95, 2.85, th, 10, ribW * 0.95);
        }
      }

      // Axial bypass ducts cutting across the circumferential bands
      const bypassPhis = sectional ? [-0.34, -1.05, -1.82, -2.62] : [-0.34, 0.34, -1.05, 1.05, -1.82, 1.82, -2.62, 2.62];
      for (const p0 of bypassPhis) {
        const seg = [];
        for (let i = 0; i <= 14; i++) {
          const theta = 0.22 + (0.98 * i) / 14;
          seg.push({ phi: p0, theta });
          if (i === 5 || i === 10) {
            const p = craniumSurfacePoint(p0, theta, rInner + ribH * 0.5);
            pillarList.push({ pos: p.pos, norm: p.normal });
          }
        }
        addRib(seg, ribW * 1.05, ribH);
      }

      // Crown hub ring connecting axial bypass corridors
      addArc(sectional ? -Math.PI : -Math.PI, sectional ? -0.02 : Math.PI, 0.24, sectional ? 16 : 24, ribW * 0.85);
    }

    // Small intake/exhaust plenum bridge brackets marking exact port interfaces
    manifolds.push(
      { pos: craniumSurfacePoint(-0.34, 1.15, rInner + ribH * 0.6).pos },
      { pos: craniumSurfacePoint(-2.80, 1.14, rInner + ribH * 0.6).pos }
    );
    if (!sectional) {
      manifolds.push(
        { pos: craniumSurfacePoint(0.34, 1.15, rInner + ribH * 0.6).pos },
        { pos: craniumSurfacePoint(2.80, 1.14, rInner + ribH * 0.6).pos }
      );
    }

    return { ribs: ribList, pillars: pillarList, manifoldGeos: manifolds };
  }, [
    architecture,
    channelWidthMm,
    channelHeightMm,
    ribThicknessMm,
    channelSpacingMm,
    channelCount,
    fabricThicknessMm,
    sectional,
  ]);

  if (!visible) return null;

  const meshColor = darkTheme ? '#3ec6d4' : '#7ec2cc';
  const nodeColor = darkTheme ? '#67e8f9' : '#4fa3b5';

  return (
    <group position={explodeOffset} name="SpacerMesh">
      {ribs.map((geo, idx) => (
        <InkSolid
          key={idx}
          geometry={geo}
          color={meshColor}
          opacity={opacity}
          edgeThreshold={34}
          edgeOpacity={0.62}
          edgeColor={edgeColor}
        />
      ))}
      {/* Distributed contact point pillars between head & liner */}
      {pillars.map((p, idx) => (
        <mesh key={`p-${idx}`} position={p.pos}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshToonMaterial color={nodeColor} transparent={opacity < 0.99} opacity={opacity} />
        </mesh>
      ))}
      {/* Vent interface markers */}
      {manifoldGeos.map((m, idx) => (
        <mesh key={`m-${idx}`} position={m.pos}>
          <boxGeometry args={[0.075, 0.04, 0.05]} />
          <meshBasicMaterial color="#2f7de1" transparent opacity={0.45 * opacity} />
        </mesh>
      ))}
    </group>
  );
}
