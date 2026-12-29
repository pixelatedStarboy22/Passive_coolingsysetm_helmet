// Parametric 3D math & cranial dome surface helpers.
// Scale convention: 1 Three.js unit = 100 mm (0.1 m).
// Helmet orientation:
//   +Z = FRONT (visor, brow ram-air inlets, chin bar)
//   -Z = REAR  (occiput, spoiler exhaust vents)
//   +Y = UP    (crown)
//   +X / -X = RIGHT / LEFT sides
//
// Every cooling layer (wicking fabric, 3D spacer mesh ribs, PCM pods, airflow streamlines)
// samples the exact same cranial dome function with radial offset so nothing clips or floats!

import * as THREE from 'three';

export const MM_TO_UNIT = 0.01; // 1 mm = 0.01 scene units (100 mm = 1.0 unit)

/**
 * Evaluates a realistic human headform cranial surface point for spherical angles:
 *   phi   = azimuth from +Z front (0 = front forehead, PI = rear occiput, +PI/2 = right temple)
 *   theta = polar angle from +Y crown (0 = top crown, PI/2 = brow/eye equator, ~1.88 = lower skull base)
 *
 * Returns { pos: THREE.Vector3, normal: THREE.Vector3 } in scene units.
 */
export function craniumSurfacePoint(phi, theta, radialOffset = 0) {
  // Base anatomical cranium semi-axes (adult medium ~57-58 cm circumference)
  const rx = 0.78;  // width (half ~78 mm -> ~156 mm wide)
  const ry = 0.94;  // height crown-to-jaw-equator
  const rz = 0.96;  // depth front-to-back (half ~96 mm -> ~192 mm long)

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  // Subtle anatomical shaping:
  // slightly narrower at forehead/temples, fuller occipital curve at rear
  const frontFactor = Math.max(0, cosP);
  const rearFactor = Math.max(0, -cosP);
  const sidePinch = 1.0 - 0.055 * frontFactor * Math.sin(theta);
  const rearBulge = 1.0 + 0.065 * rearFactor * Math.pow(Math.sin(theta), 1.4);
  const crownSlope = 1.0 + 0.03 * cosT * rearFactor;

  const baseR_x = rx * sidePinch;
  const baseR_y = ry * crownSlope;
  const baseR_z = rz * rearBulge;

  // Center of cranium slightly raised inside helmet
  const cy = 0.14;
  const cz = -0.02;

  const nx0 = sinT * sinP / baseR_x;
  const ny0 = cosT / baseR_y;
  const nz0 = sinT * cosP / baseR_z;
  const nLen = Math.hypot(nx0, ny0, nz0) || 1;
  const normal = new THREE.Vector3(nx0 / nLen, ny0 / nLen, nz0 / nLen);

  const pos = new THREE.Vector3(
    baseR_x * sinT * sinP,
    cy + baseR_y * cosT,
    cz + baseR_z * sinT * cosP
  ).addScaledVector(normal, radialOffset);

  return { pos, normal };
}

/**
 * Generates a curved thick ribbon / extruded rectangular duct along a list of
 * cranium surface coordinates (phi, theta) at radial offset `rInner` to `rInner + height`.
 * Builds clean solid BufferGeometry with outward normals for crisp Inkworks toon + edge rendering.
 */
export function buildCranialRibbonGeometry(samples, { rInner = 0.02, height = 0.04, width = 0.045, bevel = false } = {}) {
  const n = samples.length;
  if (n < 2) return new THREE.BufferGeometry();

  const positions = [];
  const indices = [];

  const tangents = [];
  const ptsInner = [];
  const normals = [];

  for (let i = 0; i < n; i++) {
    const { phi, theta } = samples[i];
    const { pos, normal } = craniumSurfacePoint(phi, theta, rInner);
    ptsInner.push(pos);
    normals.push(normal);
  }

  for (let i = 0; i < n; i++) {
    const prev = ptsInner[Math.max(0, i - 1)];
    const next = ptsInner[Math.min(n - 1, i + 1)];
    tangents.push(new THREE.Vector3().subVectors(next, prev).normalize());
  }

  const hw = width * 0.5;
  const ringVerts = 4;

  for (let i = 0; i < n; i++) {
    const p = ptsInner[i];
    const norm = normals[i];
    const tan = tangents[i];
    const side = new THREE.Vector3().crossVectors(tan, norm).normalize();

    // Rounded profile taper near very ends if bevel enabled
    const endScale = bevel && (i === 0 || i === n - 1) ? 0.65 : 1.0;
    const h = height * endScale;

    const bl = p.clone().addScaledVector(side, -hw);
    const br = p.clone().addScaledVector(side, hw);
    const tr = br.clone().addScaledVector(norm, h);
    const tl = bl.clone().addScaledVector(norm, h);

    positions.push(
      bl.x, bl.y, bl.z,
      br.x, br.y, br.z,
      tr.x, tr.y, tr.z,
      tl.x, tl.y, tl.z
    );
  }

  // Side walls
  for (let i = 0; i < n - 1; i++) {
    const a = i * ringVerts;
    const b = (i + 1) * ringVerts;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, b + k, b + kNext);
      indices.push(a + k, b + kNext, a + kNext);
    }
  }

  // End caps
  indices.push(0, 2, 1, 0, 3, 2);
  const last = (n - 1) * ringVerts;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a rounded conformal curved shell patch on the cranium dome
 * (used for moisture-wicking fabric cap, contoured PCM pillow pods, etc.)
 * If `cutHalf` is true, clips the right side (x > 0) for crisp longitudinal sectional view.
 */
export function buildCranialPatchGeometry({
  phiMin = -Math.PI,
  phiMax = Math.PI,
  thetaMin = 0.02,
  thetaMax = 1.48,
  rInner = 0.008,
  thickness = 0.015,
  phiSegs = 40,
  thetaSegs = 22,
  roundCorners = false,
  sideOnly = false,
} = {}) {
  const pMin = sideOnly ? -Math.PI : phiMin;
  const pMax = sideOnly ? 0 : phiMax;

  const cols = phiSegs + 1;
  const rows = thetaSegs + 1;
  const positions = [];
  const uvs = [];
  const indices = [];

  const getTaper = (u, v) => {
    if (!roundCorners) return 1.0;
    const dx = Math.min(u, 1 - u);
    const dy = Math.min(v, 1 - v);
    const edge = Math.min(dx, dy);
    // Smooth pillow edge taper so PCM pods look soft, sealed, and rounded
    return Math.sin(Math.min(1, edge * 4.5) * Math.PI * 0.5);
  };

  // Outer vertices (0..rows*cols-1)
  for (let r = 0; r <= thetaSegs; r++) {
    const v = r / thetaSegs;
    const theta = thetaMin + (thetaMax - thetaMin) * v;
    for (let c = 0; c <= phiSegs; c++) {
      const u = c / phiSegs;
      const phi = pMin + (pMax - pMin) * u;
      const taper = getTaper(u, v);
      const { pos } = craniumSurfacePoint(phi, theta, rInner + thickness * (0.28 + 0.72 * taper));
      positions.push(pos.x, pos.y, pos.z);
      uvs.push(u, v);
    }
  }

  const offset = rows * cols;
  // Inner vertices
  for (let r = 0; r <= thetaSegs; r++) {
    const v = r / thetaSegs;
    const theta = thetaMin + (thetaMax - thetaMin) * v;
    for (let c = 0; c <= phiSegs; c++) {
      const u = c / phiSegs;
      const phi = pMin + (pMax - pMin) * u;
      const { pos } = craniumSurfacePoint(phi, theta, rInner);
      positions.push(pos.x, pos.y, pos.z);
      uvs.push(u, v);
    }
  }

  // Outer & Inner surfaces
  for (let r = 0; r < thetaSegs; r++) {
    for (let c = 0; c < phiSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // Outer (normal outward)
      indices.push(a, d, e, a, e, b);
      // Inner (normal inward)
      indices.push(offset + a, offset + e, offset + d, offset + a, offset + b, offset + e);
    }
  }

  // Stitch perimeter edges so shell is watertight with real thickness
  // Top & Bottom edges
  for (let c = 0; c < phiSegs; c++) {
    const t0 = c, t1 = c + 1;
    indices.push(t0, t1, offset + t1, t0, offset + t1, offset + t0);
    const b0 = thetaSegs * cols + c, b1 = b0 + 1;
    indices.push(b0, offset + b1, b1, b0, offset + b0, offset + b1);
  }
  // Left & Right edges
  for (let r = 0; r < thetaSegs; r++) {
    const l0 = r * cols, l1 = (r + 1) * cols;
    indices.push(l0, offset + l1, l1, l0, offset + l0, offset + l1);
    const r0 = r * cols + phiSegs, r1 = (r + 1) * cols + phiSegs;
    indices.push(r0, r1, offset + r1, r0, offset + r1, offset + r0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic 3-step Inkworks nearest-neighbor toon DataTexture gradient map.
 */
let cachedRamp = null;
export function getToonRamp() {
  if (cachedRamp) return cachedRamp;
  const data = new Uint8Array([
    158, 158, 158, 255,
    208, 208, 208, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedRamp = tex;
  return tex;
}

/**
 * Generates a subtle woven textile canvas texture for the moisture-wicking fabric layer.
 */
let cachedFabricTex = null;
export function getWickingTexture() {
  if (cachedFabricTex) return cachedFabricTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7edf2';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(42, 118, 148, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 128; i += 8) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(42, 118, 148, 0.22)';
  for (let y = 4; y < 128; y += 16) {
    for (let x = 4; x < 128; x += 16) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
      ctx.fillRect(x + 7, y + 7, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  cachedFabricTex = tex;
  return tex;
}

/**
 * Generates a cellular beaded EPS foam canvas texture so the protective impact liner
 * is immediately recognizable in exploded and sectional views.
 */
let cachedEpsTex = null;
export function getEpsFoamTexture() {
  if (cachedEpsTex) return cachedEpsTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dfe5ec';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 160; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 3 + rand() * 5.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(155,168,184,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,124,142,0.25)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  cachedEpsTex = tex;
  return tex;
}

/**
 * Maps PCM melt fraction (0..1) to a clear engineering color:
 *   0.00 -> Cool slate-blue/teal solid (#2b8eb8)
 *   0.50 -> Amber/ochre mushy zone (#d98e04)
 *   1.00 -> Warm orange-red liquid (#e5482f)
 */
export function pcmStateColor(meltFrac) {
  const t = Math.min(1, Math.max(0, meltFrac));
  const cSolid = new THREE.Color('#2b8eb8');
  const cPartial = new THREE.Color('#e09412');
  const cLiquid = new THREE.Color('#e5482f');
  if (t <= 0.5) return cSolid.lerp(cPartial, t * 2);
  return cPartial.lerp(cLiquid, (t - 0.5) * 2);
}

/**
 * Airflow color convention (0 = cold inlet .. 1 = hot exhaust):
 *   Blue (#2f7de1) -> Cyan (#06b6d4) -> Yellow (#eab308) -> Orange/Red (#e5482f)
 */
export function airflowTempColor(t) {
  const u = Math.min(1, Math.max(0, t));
  const blue = new THREE.Color('#2f7de1');
  const cyan = new THREE.Color('#06b6d4');
  const yellow = new THREE.Color('#f0b429');
  const red = new THREE.Color('#e5482f');
  if (u < 0.33) return blue.lerp(cyan, u / 0.33);
  if (u < 0.68) return cyan.lerp(yellow, (u - 0.33) / 0.35);
  return yellow.lerp(red, (u - 0.68) / 0.32);
}
