import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getEpsFoamTexture } from './geometryHelpers.js';
import { InkSolid } from './InkSolid.jsx';

/**
 * Evaluates a point on the aerodynamic full-face motorcycle helmet outer shell.
 *   phi   = azimuth from +Z front (0 = visor center, PI = rear spoiler tail)
 *   theta = polar angle from +Y crown (0 = top, ~1.55 = brow/eye equator, ~2.22 = lower skirt)
 *
 * Sculpted features built directly into the parametric surface:
 *   - Sleek aerodynamic elongation toward -Z rear tail/spoiler
 *   - Eyeport cutout opening across front face (-1.08 < phi < 1.08, 1.24 < theta < 1.72)
 *   - Chin bar wrapping continuously around front lower jaw
 */
function helmetShellPoint(phi, theta, rOffset = 0, isEps = false) {
  const rx = (isEps ? 1.04 : 1.18) + rOffset;
  const ry = (isEps ? 1.18 : 1.32) + rOffset;
  const rz = (isEps ? 1.24 : 1.40) + rOffset;

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  const front = Math.max(0, cosP);
  const rear = Math.max(0, -cosP);

  // Aerodynamic rear tear-drop stretch & subtle ducktail spoiler kick at back
  const aeroStretch = 1.0 + rear * 0.24 * Math.pow(Math.sin(theta * 0.92), 1.3);
  const spoilerKick =
    rear * Math.exp(-Math.pow((theta - 1.16) / 0.24, 2)) * (isEps ? 0.02 : 0.14);

  // Chin bar protrusion forward below eyeport
  const chinForward =
    front * Math.pow(Math.max(0, (theta - 1.42) / 0.72), 1.15) * (isEps ? 0.26 : 0.34);

  // Lower skirt tucks slightly inward under jaw/neck for realistic full-face silhouette
  const skirtTuck = theta > 1.72 ? 1.0 - (theta - 1.72) * 0.22 : 1.0;

  // Center aligned with headform
  const cy = 0.13;
  const cz = -0.06;

  const x = rx * sinT * sinP * skirtTuck;
  const y = cy + ry * cosT - (theta > 1.75 ? (theta - 1.75) * 0.20 : 0);
  const z = cz + rz * sinT * cosP * aeroStretch - spoilerKick + chinForward;

  return new THREE.Vector3(x, y, z);
}

function isInEyeport(phi, theta) {
  return Math.abs(phi) < 1.02 && theta > 1.24 && theta < 1.70;
}

/**
 * Builds a thick, double-walled full-face helmet shell or EPS liner with eyeport cutout
 * and optional sagittal longitudinal cut (x <= 0).
 */
function buildHelmetBodyGeo({ isEps = false, thickness = 0.085, sectional = false }) {
  const phiSegs = 56;
  const thetaSegs = 38;
  const phiMin = -Math.PI;
  const phiMax = sectional ? 0 : Math.PI;
  const thetaMin = 0.03;
  const thetaMax = isEps ? 2.02 : 2.18;

  const cols = phiSegs + 1;
  const rows = thetaSegs + 1;
  const positions = [];
  const uvs = [];
  const indices = [];

  const rOut = 0;
  const rIn = -thickness;

  for (let r = 0; r <= thetaSegs; r++) {
    const v = r / thetaSegs;
    const theta = thetaMin + (thetaMax - thetaMin) * v;
    for (let c = 0; c <= phiSegs; c++) {
      const u = c / phiSegs;
      const phi = phiMin + (phiMax - phiMin) * u;
      const p = helmetShellPoint(phi, theta, rOut, isEps);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  const offset = rows * cols;
  for (let r = 0; r <= thetaSegs; r++) {
    const v = r / thetaSegs;
    const theta = thetaMin + (thetaMax - thetaMin) * v;
    for (let c = 0; c <= phiSegs; c++) {
      const u = c / phiSegs;
      const phi = phiMin + (phiMax - phiMin) * u;
      const p = helmetShellPoint(phi, theta, rIn, isEps);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  const valid = (r, c) => {
    const phi = phiMin + ((phiMax - phiMin) * (c + 0.5)) / phiSegs;
    const theta = thetaMin + ((thetaMax - thetaMin) * (r + 0.5)) / thetaSegs;
    // Open eyeport cutout on front face
    if (isInEyeport(phi, theta)) return false;
    return true;
  };

  for (let r = 0; r < thetaSegs; r++) {
    for (let c = 0; c < phiSegs; c++) {
      if (!valid(r, c)) continue;
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // Outer shell face
      indices.push(a, d, e, a, e, b);
      // Inner cavity face
      indices.push(offset + a, offset + e, offset + d, offset + a, offset + b, offset + e);

      // Stitch exposed rims around eyeport cutout & edges so thickness reads cleanly
      if (r === 0 || !valid(r - 1, c)) {
        indices.push(a, b, offset + b, a, offset + b, offset + a);
      }
      if (r === thetaSegs - 1 || !valid(r + 1, c)) {
        indices.push(d, offset + e, e, d, offset + d, offset + e);
      }
      if (c === 0 || !valid(r, c - 1)) {
        indices.push(a, offset + d, d, a, offset + a, offset + d);
      }
      if (c === phiSegs - 1 || !valid(r, c + 1)) {
        indices.push(b, e, offset + e, b, offset + e, offset + b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved transparent polycarbonate visor fitted cleanly across the helmet eyeport.
 */
function buildVisorGeo(sectional = false) {
  const phiSegs = 32;
  const thetaSegs = 12;
  const phiMin = -1.08;
  const phiMax = sectional ? -0.005 : 1.08;
  const thetaMin = 1.21;
  const thetaMax = 1.72;

  const cols = phiSegs + 1;
  const positions = [];
  const indices = [];

  for (let r = 0; r <= thetaSegs; r++) {
    const theta = thetaMin + ((thetaMax - thetaMin) * r) / thetaSegs;
    for (let c = 0; c <= phiSegs; c++) {
      const phi = phiMin + ((phiMax - phiMin) * c) / phiSegs;
      const p = helmetShellPoint(phi, theta, 0.045, false);
      positions.push(p.x, p.y, p.z);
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

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Full-face motorcycle helmet outer shell, vents, visor, continuous EPS impact liner,
 * comfort cheek pads, and retention chin strap.
 */
export function HelmetAssembly({
  layers,
  viewMode,
  sectional = false,
  explodeAmount = 0,
  edgeColor = '#161b26',
  darkTheme = false,
}) {
  const epsTex = useMemo(() => getEpsFoamTexture(), []);

  const shellGeo = useMemo(() => buildHelmetBodyGeo({ isEps: false, thickness: 0.068, sectional }), [sectional]);
  const epsGeo = useMemo(() => buildHelmetBodyGeo({ isEps: true, thickness: 0.175, sectional }), [sectional]);
  const visorGeo = useMemo(() => buildVisorGeo(sectional), [sectional]);

  // Shell & EPS automatically soften opacity in Airflow or Thermal view so internals shine
  const shellOpacity =
    viewMode === 'airflow'
      ? Math.min(layers.shell.opacity, 0.22)
      : viewMode === 'thermal'
      ? Math.min(layers.shell.opacity, 0.20)
      : layers.shell.opacity;

  const epsOpacity =
    viewMode === 'airflow'
      ? Math.min(layers.eps.opacity, 0.26)
      : viewMode === 'thermal'
      ? Math.min(layers.eps.opacity, 0.22)
      : layers.eps.opacity;

  // Exploded assembly directions (compact vertical stack so all layers stay in frame!)
  const shellOff = [0, explodeAmount * 2.35, -explodeAmount * 0.20];
  const epsOff   = [0, explodeAmount * 1.70, -explodeAmount * 0.08];
  const visorOff = [0, explodeAmount * 1.45, explodeAmount * 1.35];
  const comfortOff = [0, explodeAmount * 0.06, 0];

  const shellColor = darkTheme ? '#3b4a56' : '#e6ebf2';
  const accentTrim = darkTheme ? '#1f2c33' : '#aeb8c6';
  const epsColor = darkTheme ? '#cfd8df' : '#dce3eb';
  const padColor = darkTheme ? '#495a66' : '#bcc5d1';
  const visorColor = '#7fc2f5';

  const sideSigns = sectional ? [-1] : [-1, 1];

  return (
    <group name="HelmetAssembly">
      {/* 1. Aerodynamic External Shell + Vents */}
      {layers.shell.visible && (
        <group position={shellOff}>
          <InkSolid
            geometry={shellGeo}
            color={shellColor}
            opacity={shellOpacity}
            transparent={shellOpacity < 0.99}
            edgeThreshold={34}
            edgeOpacity={shellOpacity < 0.4 ? 0.35 : 0.72}
            edgeColor={edgeColor}
            outline={!sectional && shellOpacity > 0.65}
            outlineScale={1.012}
            doubleSide={sectional || shellOpacity < 0.9}
            depthWrite={shellOpacity > 0.5}
          />

          {/* Twin Aerodynamic Brow Ram-Air Intake Scoops (low-profile tapered flush housings) */}
          {sideSigns.map((sgn) => (
            <group
              key={`intake-${sgn}`}
              position={[sgn * 0.36, 0.85, 0.99]}
              rotation={[-0.62, sgn * 0.24, 0]}
            >
              <mesh scale={[1.15, 0.42, 1.55]}>
                <cylinderGeometry args={[0.10, 0.13, 0.22, 14]} />
                <meshToonMaterial color={accentTrim} transparent={shellOpacity < 0.99} opacity={Math.max(0.35, shellOpacity)} />
              </mesh>
              <mesh position={[0, -0.01, 0.135]} rotation={[0.3, 0, 0]}>
                <boxGeometry args={[0.16, 0.042, 0.04]} />
                <meshBasicMaterial color="#16222c" transparent opacity={0.9} />
              </mesh>
              <mesh position={[0, 0.046, 0.02]}>
                <boxGeometry args={[0.12, 0.012, 0.20]} />
                <meshBasicMaterial color="#2f7de1" transparent opacity={0.9} />
              </mesh>
            </group>
          ))}

          {/* Flush Chin Bar Ventilation Scoop & Passage */}
          <group position={[sectional ? -0.14 : 0, -0.46, 1.32]} rotation={[0.20, 0, 0]}>
            <mesh scale={[1.0, 0.65, 0.72]}>
              <boxGeometry args={[sectional ? 0.26 : 0.42, 0.15, 0.16]} />
              <meshToonMaterial color={accentTrim} transparent={shellOpacity < 0.99} opacity={Math.max(0.35, shellOpacity)} />
            </mesh>
            <mesh position={[0, 0, 0.062]}>
              <boxGeometry args={[sectional ? 0.18 : 0.30, 0.065, 0.025]} />
              <meshBasicMaterial color="#16222c" transparent opacity={0.9} />
            </mesh>
          </group>

          {/* Tapered Rear Spoiler & Twin Extractor Exhaust Ports */}
          {sideSigns.map((sgn) => (
            <group
              key={`exhaust-${sgn}`}
              position={[sgn * 0.40, 0.64, -1.32]}
              rotation={[0.42, -sgn * 0.24, 0]}
            >
              <mesh scale={[1.1, 0.44, 1.45]}>
                <cylinderGeometry args={[0.11, 0.13, 0.20, 14]} />
                <meshToonMaterial color={accentTrim} transparent={shellOpacity < 0.99} opacity={Math.max(0.35, shellOpacity)} />
              </mesh>
              <mesh position={[0, 0.0, -0.135]}>
                <boxGeometry args={[0.18, 0.05, 0.03]} />
                <meshBasicMaterial color="#e5482f" transparent opacity={0.85} />
              </mesh>
            </group>
          ))}

          {/* Visor Pivot Hinge Discs */}
          {sideSigns.map((sgn) => (
            <mesh
              key={`pivot-${sgn}`}
              position={[sgn * 1.15, 0.16, 0.24]}
              rotation={[0, 0, Math.PI * 0.5]}
            >
              <cylinderGeometry args={[0.13, 0.13, 0.06, 18]} />
              <meshToonMaterial color={accentTrim} transparent={shellOpacity < 0.99} opacity={Math.max(0.45, shellOpacity)} />
            </mesh>
          ))}

          {/* Subtle Safety Chin-Strap Retention Cue (routed cleanly outside neck cylinder) */}
          {sideSigns.map((sgn) => (
            <mesh
              key={`strap-${sgn}`}
              position={[sgn * 0.50, -0.92, 0.18]}
              rotation={[0.24, 0, sgn * 0.14]}
            >
              <boxGeometry args={[0.035, 0.48, 0.12]} />
              <meshToonMaterial color="#586675" transparent={shellOpacity < 0.99} opacity={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {/* 2. Transparent Polycarbonate Visor */}
      {layers.visor.visible && (
        <group position={visorOff}>
          <InkSolid
            geometry={visorGeo}
            color={visorColor}
            opacity={layers.visor.opacity}
            transparent
            edgeThreshold={36}
            edgeOpacity={0.55}
            edgeColor={edgeColor}
            doubleSide
            depthWrite={false}
          />
        </group>
      )}

      {/* 3. Continuous Structural EPS Impact-Absorbing Liner */}
      {layers.eps.visible && (
        <group position={epsOff}>
          <InkSolid
            geometry={epsGeo}
            color={epsColor}
            map={epsTex}
            opacity={epsOpacity}
            transparent={epsOpacity < 0.99}
            edgeThreshold={38}
            edgeOpacity={epsOpacity < 0.4 ? 0.25 : 0.60}
            edgeColor={edgeColor}
            doubleSide={sectional || epsOpacity < 0.9}
            depthWrite={epsOpacity > 0.5}
          />
        </group>
      )}

      {/* 4. Internal Comfort Cheek Pads & Lower Neck Roll (leaves eyeport & cooling zone open) */}
      {layers.comfort.visible && (
        <group position={comfortOff}>
          {sideSigns.map((sgn) => (
            <mesh
              key={`cheek-${sgn}`}
              position={[sgn * 0.66, -0.34, 0.34]}
              rotation={[0.12, sgn * 0.32, sgn * 0.12]}
              scale={[0.85, 0.72, 1.4]}
            >
              <sphereGeometry args={[0.32, 14, 12]} />
              <meshToonMaterial
                color={padColor}
                transparent={layers.comfort.opacity < 0.99}
                opacity={layers.comfort.opacity}
              />
            </mesh>
          ))}
          {/* Lower rear neck roll */}
          <mesh position={[sectional ? -0.45 : 0, -0.78, -0.58]} rotation={[0.25, 0, 0]} scale={[sectional ? 0.65 : 1.0, 0.55, 0.65]}>
            <torusGeometry args={[0.56, 0.16, 10, 22, sectional ? Math.PI * 0.65 : Math.PI * 1.15]} />
            <meshToonMaterial
              color={padColor}
              transparent={layers.comfort.opacity < 0.99}
              opacity={layers.comfort.opacity}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
