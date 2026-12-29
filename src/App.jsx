import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { Sun, Moon, AlertCircle } from 'lucide-react';

import {
  DEFAULT_PARAMS,
  OPERATING_MODES,
  VIEW_MODES,
  CAMERA_PRESETS,
  DEFAULT_LAYERS,
} from './simulation/defaults.js';
import {
  computeThermalSummary,
  simulateTransientCurve,
  computeFlowSweeps,
  sampleSeriesAtTime,
} from './simulation/thermalModel.js';
import {
  ARCHITECTURES,
  buildArchitectureComparison,
  detectDesignConflicts,
} from './simulation/architectures.js';

import { Headform } from './components/Headform.jsx';
import { HelmetAssembly } from './components/HelmetAssembly.jsx';
import { CoolingLiner } from './components/CoolingLiner.jsx';
import { AirflowVisualization } from './components/AirflowVisualization.jsx';
import { CalloutProjector, BalloonCalloutOverlay } from './components/BalloonCallouts.jsx';
import { ParameterControls } from './components/ParameterControls.jsx';
import { EngineeringDashboard } from './components/EngineeringDashboard.jsx';
import { ThermalSimulation } from './components/ThermalSimulation.jsx';

// Numbered Inkworks drafting balloon callout anchors tracking exploded motion!
const CALLOUT_DEFS = [
  { n: 1, label: 'Outer Shell', color: '#4a5568', anchor: (e) => [-0.88, 0.85 + e * 2.35, -0.35 - e * 0.20] },
  { n: 2, label: 'Brow Air Intake', color: '#2f7de1', anchor: (e) => [-0.38, 0.86 + e * 2.35, 1.08 - e * 0.20] },
  { n: 3, label: 'Clear Visor', color: '#3b82f6', anchor: (e) => [0.58, 0.20 + e * 1.45, 1.24 + e * 1.35] },
  { n: 4, label: 'Chin Vent Duct', color: '#06b6d4', anchor: (e) => [-0.18, -0.45 + e * 2.35, 1.38 - e * 0.20] },
  { n: 5, label: 'Rear Exhaust', color: '#e5482f', anchor: (e) => [-0.42, 0.65 + e * 2.35, -1.42 - e * 0.20] },
  { n: 6, label: 'EPS Impact Liner', color: '#7b8494', anchor: (e) => [0.88, 0.72 + e * 1.70, -0.15 - e * 0.08] },
  { n: 7, label: 'PCM Pods (L3)', color: '#d98e04', anchor: (e) => [0.66, 0.74 + e * 1.15, 0.36] },
  { n: 8, label: '3D Spacer Mesh', color: '#0e9aa7', anchor: (e) => [-0.72, 0.54 + e * 0.68, 0.32] },
  { n: 9, label: 'Wicking Fabric', color: '#3b8eb0', anchor: (e) => [0.74, 0.34 + e * 0.28, 0.18] },
  { n: 10, label: 'Headform (34°C)', color: '#c47b59', anchor: () => [0.32, -0.22, 0.76] },
];

/**
 * Smooth camera transition helper reacting to preset & view-mode clicks.
 */
function CameraRig({ cameraGoal, clearGoal, controlsRef }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3());
  const targetLook = useRef(new THREE.Vector3());

  useFrame((_, rawDt) => {
    if (!cameraGoal || !controlsRef.current) return;
    const dt = Math.min(rawDt, 0.05);
    targetPos.current.set(...cameraGoal.pos);
    targetLook.current.set(...cameraGoal.target);
    const alpha = 1 - Math.exp(-dt * 6.5);
    camera.position.lerp(targetPos.current, alpha);
    controlsRef.current.target.lerp(targetLook.current, alpha);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPos.current) < 0.04 &&
      controlsRef.current.target.distanceTo(targetLook.current) < 0.04
    ) {
      clearGoal();
    }
  });

  return null;
}

/**
 * Smoothly animates exploded-view factor inside the 3D scene loop.
 */
function SceneContent({
  params,
  layers,
  modeId,
  viewMode,
  architecture,
  meltFrac,
  summary,
  darkTheme,
  cameraGoal,
  clearGoal,
  overlayRef,
}) {
  const controlsRef = useRef(null);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const explodeRef = useRef(0);

  const targetExplode = viewMode === 'exploded' ? 1.0 : 0.0;
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const next = explodeRef.current + (targetExplode - explodeRef.current) * (1 - Math.exp(-dt * 5.2));
    if (Math.abs(next - explodeRef.current) > 0.002) {
      explodeRef.current = next;
      setExplodeAmount(next);
    } else if (explodeRef.current !== targetExplode) {
      explodeRef.current = targetExplode;
      setExplodeAmount(targetExplode);
    }
  });

  const sectional = viewMode === 'sectional';
  const thermalView = viewMode === 'thermal';
  const edgeColor = darkTheme ? '#091316' : '#161b26';

  return (
    <>
      <ambientLight intensity={darkTheme ? 0.55 : 0.72} />
      <hemisphereLight args={[darkTheme ? '#c8eef5' : '#ffffff', darkTheme ? '#18323a' : '#8a96aa', 1.35]} />
      <directionalLight position={[4.5, 7.5, 6]} intensity={1.85} color="#ffffff" />
      <directionalLight position={[-5, 3, -5]} intensity={0.65} color={darkTheme ? '#5ad4e8' : '#e4eef8'} />

      <group position={[0, -explodeAmount * 0.85, 0]}>
        <Headform
          visible={layers.headform.visible}
          opacity={layers.headform.opacity}
          headTemp={params.headTemp}
          thermalView={thermalView}
          meltFrac={meltFrac}
          sectional={sectional}
          edgeColor={edgeColor}
          darkTheme={darkTheme}
        />

        <CoolingLiner
          params={params}
          layers={layers}
          architecture={architecture}
          meltFrac={meltFrac}
          modeId={modeId}
          sectional={sectional}
          explodeAmount={explodeAmount}
          edgeColor={edgeColor}
          darkTheme={darkTheme}
        />

        <HelmetAssembly
          layers={layers}
          viewMode={viewMode}
          sectional={sectional}
          explodeAmount={explodeAmount}
          edgeColor={edgeColor}
          darkTheme={darkTheme}
        />

        {/* Streamlines show continuously in assembled/sectional/airflow/thermal views */}
        {explodeAmount < 0.25 && (
          <AirflowVisualization
            visible={layers.airflow.visible}
            opacity={viewMode === 'airflow' ? 1.0 : layers.airflow.opacity}
            architecture={architecture}
            modeId={modeId}
            effectiveAirflowLs={summary.effectiveAirflowLs}
            channelHeightMm={params.channelHeightMm}
            fabricThicknessMm={params.fabricThicknessMm}
            animSpeed={params.airflowAnimSpeed}
            particleDensity={params.particleDensity}
            sectional={sectional}
            canRegenerate={summary.canRegenerate}
          />
        )}
      </group>

      {!darkTheme && (
        <ContactShadows
          position={[0, -1.55 - explodeAmount * 0.85, 0]}
          opacity={0.18}
          scale={7}
          blur={2.4}
          far={4}
          color="#304156"
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.07}
        minDistance={2.8}
        maxDistance={12.5}
      />
      <CameraRig cameraGoal={cameraGoal} clearGoal={clearGoal} controlsRef={controlsRef} />
      <CalloutProjector
        calloutDefs={CALLOUT_DEFS}
        explodeAmount={explodeAmount}
        enabled={layers.callouts.visible}
        overlayRef={overlayRef}
      />
    </>
  );
}

export default function App() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [modeId, setModeId] = useState('moving');
  const [viewMode, setViewMode] = useState('assembled');
  const [architecture, setArchitecture] = useState('longitudinal');
  const [darkTheme, setDarkTheme] = useState(false); // Default: authentic Inkworks drafting sheet!

  const [playing, setPlaying] = useState(true);
  const [timeSpeed, setTimeSpeed] = useState(20); // 20x simulation speed for live demo
  const [simTimeMin, setSimTimeMin] = useState(0);
  const [cameraGoal, setCameraGoal] = useState(null);

  const overlayRef = useRef(null);

  const setParam = useCallback((key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setLayer = useCallback((key, patch) => {
    setLayers((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_PARAMS);
    setLayers(DEFAULT_LAYERS);
    setSimTimeMin(0);
    setPlaying(false);
    setCameraGoal(CAMERA_PRESETS.isometric);
  }, []);

  const handleViewMode = useCallback((id) => {
    setViewMode(id);
    if (id === 'sectional') setCameraGoal(CAMERA_PRESETS.sectional);
    else if (id === 'exploded') setCameraGoal({ pos: [6.8, 2.75, 6.8], target: [0, 0.40, 0] });
    else if (id === 'isometric') setCameraGoal(CAMERA_PRESETS.isometric);
    else if (id === 'airflow') setCameraGoal({ pos: [4.6, 1.8, 4.4], target: [0, 0.15, 0] });
    else if (id === 'assembled') setCameraGoal(CAMERA_PRESETS.isometric);
  }, []);

  // Advance transient thermal simulation clock
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let rafId;
    const tick = (now) => {
      const dtSec = Math.min(0.1, (now - last) / 1000);
      last = now;
      setSimTimeMin((prev) => {
        const next = prev + (dtSec * timeSpeed) / 60;
        if (next >= params.simulationDuration) {
          setPlaying(false);
          return params.simulationDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, timeSpeed, params.simulationDuration]);

  // Thermal model computations
  const summary = useMemo(
    () => computeThermalSummary(params, modeId, architecture),
    [params, modeId, architecture]
  );

  const activeCurve = useMemo(
    () => simulateTransientCurve(params, modeId, architecture, 120),
    [params, modeId, architecture]
  );

  const comparisonCurves = useMemo(() => ({
    moving: simulateTransientCurve(params, 'moving', architecture, 90),
    slow: simulateTransientCurve(params, 'slow', architecture, 90),
    stationary: simulateTransientCurve(params, 'stationary', architecture, 90),
  }), [params, architecture]);

  const flowSweeps = useMemo(() => computeFlowSweeps(params), [params]);
  const archComparison = useMemo(() => buildArchitectureComparison(params, modeId), [params, modeId]);
  const conflicts = useMemo(() => detectDesignConflicts(params, architecture, summary, modeId), [params, architecture, summary, modeId]);

  const currentSample = useMemo(
    () => sampleSeriesAtTime(activeCurve, simTimeMin),
    [activeCurve, simTimeMin]
  );

  const modeObj = OPERATING_MODES.find((m) => m.id === modeId) || OPERATING_MODES[0];
  const archObj = ARCHITECTURES.find((a) => a.id === architecture) || ARCHITECTURES[0];

  const handleModeSwitch = (id) => {
    setModeId(id);
    setSimTimeMin(0);
    setPlaying(true);
  };

  return (
    <div className={`app-shell ${darkTheme ? 'theme-dark' : 'theme-light'}`}>
      {/* Top Inkworks Engineering Title Bar */}
      <header className="top-bar">
        <div className="brand">
          <span className="fig-tag">FIG. 01</span>
          <div className="brand-text">
            <h1>
              Passive Self-Cooling <em>Full-Face Helmet</em>
            </h1>
            <span className="brand-sub">
              Zero-power 3-layer thermal liner · conceptual engineering prototype
            </span>
          </div>
        </div>

        {/* Operating Modes */}
        <div className="mode-strip" role="group" aria-label="Operating Mode">
          {OPERATING_MODES.map((m) => (
            <button
              key={m.id}
              className={`mode-btn ${modeId === m.id ? 'active' : ''}`}
              style={modeId === m.id ? { background: m.color, borderColor: m.color, color: '#fff' } : undefined}
              onClick={() => handleModeSwitch(m.id)}
              title={m.subtitle}
            >
              <span className="mode-dot" style={{ background: modeId === m.id ? '#fff' : m.color }} />
              {m.label}
            </button>
          ))}
        </div>

        <div className="top-actions">
          <button
            className="theme-btn"
            onClick={() => setDarkTheme(!darkTheme)}
            title="Switch between Inkworks Drafting Sheet & Dark Presentation Theme"
          >
            {darkTheme ? <Sun size={14} /> : <Moon size={14} />}
            <span>{darkTheme ? 'Sheet' : 'Dark'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-column Workspace */}
      <main className="workspace">
        <ParameterControls
          params={params}
          setParam={setParam}
          onReset={handleReset}
          layers={layers}
          setLayer={setLayer}
          modeId={modeId}
          onCameraPreset={(p) => setCameraGoal(CAMERA_PRESETS[p])}
          architecture={architecture}
          setArchitecture={setArchitecture}
        />

        {/* Central 3D Viewport Stage */}
        <section className="stage">
          {/* Visualization Mode Switcher */}
          <div className="view-bar">
            {VIEW_MODES.map((v) => (
              <button
                key={v.id}
                className={`view-btn ${viewMode === v.id ? 'active' : ''}`}
                onClick={() => handleViewMode(v.id)}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Live Status Chip */}
          <div className="stage-chip">
            <span className="chip-dot" style={{ background: modeObj.color }} />
            <strong>{modeObj.short}: {modeObj.label}</strong>
            <span className="chip-sep">·</span>
            <span>{archObj.shortName}</span>
            <span className="chip-sep">·</span>
            <span className="mono">{summary.effectiveAirflowLs.toFixed(2)} L/s</span>
          </div>

          {/* Prototype Safety Badge */}
          <div className="stage-badge" title="Academic design study — not a certified road-use helmet">
            <AlertCircle size={12} /> Conceptual Prototype · Not Certified
          </div>

          {/* React Three Fiber Canvas */}
          <Canvas
            camera={{ position: CAMERA_PRESETS.isometric.pos, fov: 32, near: 0.1, far: 100 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: true }}
            className="r3f-canvas"
          >
            <SceneContent
              params={params}
              layers={layers}
              modeId={modeId}
              viewMode={viewMode}
              architecture={architecture}
              meltFrac={currentSample?.meltFrac ?? 0}
              summary={summary}
              darkTheme={darkTheme}
              cameraGoal={cameraGoal}
              clearGoal={() => setCameraGoal(null)}
              overlayRef={overlayRef}
            />
          </Canvas>

          {/* Dynamic Inkworks Drafting Callouts */}
          <BalloonCalloutOverlay ref={overlayRef} darkTheme={darkTheme} />

          {/* Visual Color Legend */}
          <div className="stage-legend">
            <div className="leg-group">
              <span className="leg-title">Airflow</span>
              <span className="leg-grad-air" />
              <span className="leg-ends"><span>Cool In</span><span>Hot Out</span></span>
            </div>
            <div className="leg-div" />
            <div className="leg-group">
              <span className="leg-title">PCM State</span>
              <span className="leg-grad-pcm" />
              <span className="leg-ends"><span>Solid</span><span>Partial</span><span>Liquid</span></span>
            </div>
          </div>

          <div className="orbit-hint">Drag to orbit · Scroll to zoom · Right-drag to pan</div>
        </section>

        <EngineeringDashboard
          params={params}
          modeId={modeId}
          architecture={architecture}
          setArchitecture={setArchitecture}
          summary={summary}
          currentSample={currentSample}
          comparisonCurves={comparisonCurves}
          flowSweeps={flowSweeps}
          archComparison={archComparison}
          conflicts={conflicts}
          darkTheme={darkTheme}
        />
      </main>

      <ThermalSimulation
        playing={playing}
        setPlaying={setPlaying}
        simTimeMin={simTimeMin}
        setSimTimeMin={setSimTimeMin}
        durationMin={params.simulationDuration}
        timeSpeed={timeSpeed}
        setTimeSpeed={setTimeSpeed}
        currentSample={currentSample}
        modeObj={modeObj}
      />
    </div>
  );
}
