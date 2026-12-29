import React, { useMemo } from 'react';
import * as THREE from 'three';
import { craniumSurfacePoint } from './geometryHelpers.js';
import { InkSolid } from './InkSolid.jsx';

/**
 * Simplified anatomical human headform inside the full-face helmet.
 * Vertex-colored thermal heatmap represents forehead, crown, temples, and rear scalp
 * heat/sweat accumulation zones driven by head surface temperature and thermal view mode.
 */
export function Headform({
  visible = true,
  opacity = 0.96,
  headTemp = 34,
  thermalView = false,
  meltFrac = 0,
  sectional = false,
  edgeColor = '#161b26',
  darkTheme = false,
  explodeOffset = [0, 0, 0],
}) {
  // Build sculpted cranium + facial jaw/chin/nose + neck geometry
  const { craniumGeo, neckGeo, noseGeo, earGeo } = useMemo(() => {
    // 1. Sculpted head dome (uses exact same craniumSurfacePoint as cooling liner!)
    const phiSegs = 48;
    const thetaSegs = 34;
    const phiMin = -Math.PI;
    const phiMax = sectional ? 0 : Math.PI;
    const thetaMin = 0.01;
    const thetaMax = Math.PI - 0.12;

    const cols = phiSegs + 1;
    const positions = [];
    const colors = [];
    const indices = [];

    // Heat zone intensity (0..1) depending on forehead, crown, temples, rear scalp
    const tempFactor = Math.min(1, Math.max(0, (headTemp - 28) / 10));
    const stressBoost = thermalView ? 0.35 + meltFrac * 0.45 : meltFrac * 0.25;

    const baseSkin = new THREE.Color(darkTheme ? '#c9b3a3' : '#e4cfc0');
    const cCool = new THREE.Color('#4fa3c7');
    const cWarm = new THREE.Color('#f0a236');
    const cHot = new THREE.Color('#e5482f');

    for (let r = 0; r <= thetaSegs; r++) {
      const v = r / thetaSegs;
      const theta = thetaMin + (thetaMax - thetaMin) * v;
      for (let c = 0; c <= phiSegs; c++) {
        const u = c / phiSegs;
        const phi = phiMin + (phiMax - phiMin) * u;

        let pos;
        if (theta <= 1.55) {
          pos = craniumSurfacePoint(phi, theta, 0).pos;
        } else {
          // Lower face / jawline taper cleanly toward chin
          const jawT = (theta - 1.55) / (thetaMax - 1.55);
          const base = craniumSurfacePoint(phi, 1.55, 0).pos;
          const cosP = Math.cos(phi);
          const front = Math.max(0, cosP);
          const chinDrop = jawT * 0.62 + front * jawT * 0.18;
          const widthPinch = 1.0 - 0.42 * Math.pow(jawT, 1.25);
          const rearTuck = 1.0 - Math.max(0, -cosP) * 0.35 * jawT;
          pos = new THREE.Vector3(
            base.x * widthPinch,
            base.y - chinDrop,
            base.z * (0.94 - 0.14 * jawT + front * 0.12 * (1 - jawT)) * rearTuck
          );
        }

        // Subtle anatomical nose bridge on front face
        const noseWeight = Math.exp(-Math.pow(phi / 0.18, 2)) * Math.exp(-Math.pow((theta - 1.58) / 0.24, 2));
        if (noseWeight > 0.05) {
          pos.z += noseWeight * 0.12;
        }

        // Slight brow ridge definition
        const browWeight = Math.exp(-Math.pow(phi / 0.65, 2)) * Math.exp(-Math.pow((theta - 1.18) / 0.14, 2));
        pos.z += browWeight * 0.025;

        positions.push(pos.x, pos.y, pos.z);

        // Compute heat-zone scalar: forehead, crown, temples, rear scalp hottest
        const crownHot = Math.exp(-Math.pow(theta / 0.68, 2));
        const foreheadHot = Math.exp(-Math.pow(phi / 0.72, 2)) * Math.exp(-Math.pow((theta - 1.02) / 0.35, 2));
        const templeHot = Math.exp(-Math.pow((Math.abs(phi) - 1.35) / 0.45, 2)) * Math.exp(-Math.pow((theta - 1.0) / 0.35, 2));
        const rearHot = Math.exp(-Math.pow((Math.PI - Math.abs(phi)) / 0.68, 2)) * Math.exp(-Math.pow((theta - 1.05) / 0.45, 2));
        const heatZone = Math.min(1, 0.2 + 0.72 * Math.max(crownHot * 0.95, foreheadHot, templeHot * 0.85, rearHot * 0.8));

        let col;
        if (thermalView) {
          const h = Math.min(1, Math.max(0, heatZone * (0.45 + tempFactor * 0.55) + stressBoost * 0.45));
          col = h < 0.48
            ? cCool.clone().lerp(cWarm, h / 0.48)
            : cWarm.clone().lerp(cHot, (h - 0.48) / 0.52);
        } else {
          // Subtle warm blush on high sweat zones so headform stays clean Inkworks drawing
          col = baseSkin.clone().lerp(cHot, heatZone * (0.06 + meltFrac * 0.16) * tempFactor);
        }
        colors.push(col.r, col.g, col.b);
      }
    }

    for (let r = 0; r < thetaSegs; r++) {
      for (let c = 0; c < phiSegs; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, d, e, a, e, b);
      }
    }

    // Add flat sagittal section cap on x=0 plane if sectional view is active
    if (sectional) {
      const capCenterIdx = positions.length / 3;
      positions.push(0, 0.05, 0);
      const capCol = thermalView ? new THREE.Color('#f09545') : new THREE.Color('#d2c0b3');
      colors.push(capCol.r, capCol.g, capCol.b);
      // Connect phi=0 (c=phiSegs) and phi=-PI (c=0) edge loops to center
      for (let r = 0; r < thetaSegs; r++) {
        const r0 = r * cols + phiSegs;
        const r1 = (r + 1) * cols + phiSegs;
        indices.push(capCenterIdx, r1, r0);

        const l0 = r * cols;
        const l1 = (r + 1) * cols;
        indices.push(capCenterIdx, l0, l1);
      }
    }

    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    cg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    cg.setIndex(indices);
    cg.computeVertexNormals();

    // 2. Neck column
    const ng = new THREE.CylinderGeometry(
      0.40,
      0.47,
      0.72,
      sectional ? 16 : 28,
      1,
      false,
      sectional ? Math.PI : 0,
      sectional ? Math.PI : Math.PI * 2
    );
    ng.translate(0, -0.78, -0.06);

    // 3. Subtle nose bridge marker (helps immediately read front orientation)
    const nsg = new THREE.ConeGeometry(0.10, 0.24, 6);
    nsg.rotateX(Math.PI * 0.42);
    nsg.translate(0, 0.08, 0.96);

    // 4. Ear disc
    const eg = new THREE.CylinderGeometry(0.14, 0.14, 0.07, 16);
    eg.rotateZ(Math.PI * 0.5);

    return { craniumGeo: cg, neckGeo: ng, noseGeo: nsg, earGeo: eg };
  }, [headTemp, thermalView, meltFrac, sectional, darkTheme]);

  if (!visible) return null;

  return (
    <group position={explodeOffset} name="Headform">
      <InkSolid
        geometry={craniumGeo}
        vertexColors
        opacity={opacity}
        edgeThreshold={48}
        edgeOpacity={0.35}
        edgeColor={edgeColor}
        outline={!sectional}
        outlineScale={1.012}
        doubleSide={sectional}
      />
      <InkSolid
        geometry={neckGeo}
        color={thermalView ? '#d49a52' : (darkTheme ? '#b8a393' : '#d8c2b4')}
        opacity={opacity}
        edgeThreshold={38}
        edgeOpacity={0.42}
        edgeColor={edgeColor}
        doubleSide={sectional}
      />
      {!sectional && (
        <group position={[0.74, 0.03, -0.08]}>
          <InkSolid
            geometry={earGeo}
            color={thermalView ? '#e8a246' : (darkTheme ? '#b8a393' : '#d6bfb0')}
            opacity={opacity}
            edgeThreshold={35}
            edgeOpacity={0.42}
            edgeColor={edgeColor}
          />
        </group>
      )}
      <group position={[-0.74, 0.03, -0.08]}>
        <InkSolid
          geometry={earGeo}
          color={thermalView ? '#e8a246' : (darkTheme ? '#b8a393' : '#d6bfb0')}
          opacity={opacity}
          edgeThreshold={35}
          edgeOpacity={0.42}
          edgeColor={edgeColor}
        />
      </group>
      {/* Subtle brow/eye visor reference line so orientation reads clearly */}
      {!thermalView && (
        <group>
          <mesh position={[-0.26, 0.16, 0.84]} rotation={[0, -0.25, 0]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshBasicMaterial color={edgeColor} transparent opacity={opacity * 0.55} />
          </mesh>
          {!sectional && (
            <mesh position={[0.26, 0.16, 0.84]} rotation={[0, 0.25, 0]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshBasicMaterial color={edgeColor} transparent opacity={opacity * 0.55} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
