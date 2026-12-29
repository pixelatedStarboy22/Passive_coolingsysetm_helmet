import React, { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Computes live 3D->2D projected anchor points inside R3F and writes them directly
 * to a callback ref so BalloonCalloutOverlay stays crisp and collision-free on DOM.
 */
export function CalloutProjector({ calloutDefs, explodeAmount, enabled, overlayRef }) {
  const { camera, size } = useThree();
  const vec = useRef(new THREE.Vector3());

  useFrame(() => {
    if (!enabled || !overlayRef.current) return;
    const raw = calloutDefs.map((def) => {
      const [x, y, z] = def.anchor(explodeAmount);
      vec.current.set(x, y, z).project(camera);
      const sx = (vec.current.x * 0.5 + 0.5) * size.width;
      const sy = (-vec.current.y * 0.5 + 0.5) * size.height;
      return {
        n: def.n,
        label: def.label,
        color: def.color,
        sx,
        sy,
        visible: vec.current.z < 1 && vec.current.z > -1,
      };
    });

    // Collision-free two-column Inkworks balloon layout (sorted left / right)
    const midX = size.width * 0.5;
    const left = raw.filter((r) => r.sx < midX).sort((a, b) => a.sy - b.sy);
    const right = raw.filter((r) => r.sx >= midX).sort((a, b) => a.sy - b.sy);
    const minGap = 28;
    const padYTopLeft = 78;
    const padYTopRight = 84; // Keep clear below "Conceptual Prototype · Not Certified" badge
    const maxY = Math.max(padYTopRight + 60, size.height - 72);

    const resolveCol = (items, topPad) => {
      const placed = items.map((it) => ({ ...it, ly: Math.min(maxY, Math.max(topPad, it.sy)) }));
      for (let i = 1; i < placed.length; i++) {
        if (placed[i].ly - placed[i - 1].ly < minGap) {
          placed[i].ly = placed[i - 1].ly + minGap;
        }
      }
      if (placed.length > 0 && placed[placed.length - 1].ly > maxY) {
        const overflow = placed[placed.length - 1].ly - maxY;
        for (let i = 0; i < placed.length; i++) placed[i].ly -= overflow;
      }
      for (let i = 0; i < placed.length; i++) {
        placed[i].ly = Math.max(topPad, placed[i].ly);
      }
      return placed;
    };

    const placedLeft = resolveCol(left, padYTopLeft).map((it) => ({ ...it, lx: 12, side: 'left' }));
    const placedRight = resolveCol(right, padYTopRight).map((it) => ({ ...it, lx: size.width - 12, side: 'right' }));

    overlayRef.current.update([...placedLeft, ...placedRight], size.width, size.height);
  });

  useEffect(() => {
    if (!enabled && overlayRef.current) {
      overlayRef.current.clear();
    }
  }, [enabled, overlayRef]);

  return null;
}

/**
 * Pure imperative SVG/DOM overlay for zero-jank 60fps Inkworks drafting balloon callouts.
 */
export const BalloonCalloutOverlay = React.forwardRef(function BalloonCalloutOverlay({ darkTheme }, ref) {
  const svgRef = useRef(null);
  const groupRef = useRef(null);

  React.useImperativeHandle(ref, () => ({
    clear() {
      if (svgRef.current) svgRef.current.innerHTML = '';
      if (groupRef.current) groupRef.current.innerHTML = '';
    },
    update(items, w, h) {
      const svg = svgRef.current;
      const box = groupRef.current;
      if (!svg || !box) return;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const strokeCol = darkTheme ? 'rgba(220,235,242,0.52)' : 'rgba(22,27,38,0.48)';
      let lines = '';
      let pills = '';

      for (const it of items) {
        if (!it.visible) continue;
        const pillW = 146;
        const elbowX = it.side === 'left' ? Math.max(pillW + 22, it.sx - 20) : Math.min(w - (pillW + 22), it.sx + 20);
        const startX = it.side === 'left' ? it.lx + pillW : it.lx - pillW;
        lines += `<polyline points="${it.sx.toFixed(1)},${it.sy.toFixed(1)} ${elbowX.toFixed(1)},${it.ly.toFixed(1)} ${startX.toFixed(1)},${it.ly.toFixed(1)}" fill="none" stroke="${strokeCol}" stroke-width="1.1"/>`;
        lines += `<circle cx="${it.sx.toFixed(1)}" cy="${it.sy.toFixed(1)}" r="2.8" fill="${it.color}" stroke="${darkTheme ? '#0d1e22' : '#f8f9fb'}" stroke-width="1"/>`;

        const pillLeft = it.side === 'left' ? `${it.lx}px` : `${it.lx - pillW}px`;
        pills += `<div class="iw-callout ${it.side}" style="left:${pillLeft};top:${(it.ly - 11).toFixed(1)}px">
          <span class="iw-ball" style="border-color:${it.color};color:${it.color}">${it.n}</span>
          <span class="iw-lbl">${it.label}</span>
        </div>`;
      }

      svg.innerHTML = lines;
      box.innerHTML = pills;
    },
  }), [darkTheme]);

  return (
    <div className="iw-callout-layer" aria-hidden="true">
      <svg ref={svgRef} className="iw-callout-svg" />
      <div ref={groupRef} className="iw-callout-pills" />
    </div>
  );
});
