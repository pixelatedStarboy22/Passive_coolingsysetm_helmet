import React, { useState } from 'react';
import { RotateCcw, Eye, EyeOff, Sliders, Layers, Wind, Thermometer } from 'lucide-react';
import { CAMERA_PRESETS } from '../simulation/defaults.js';

function NumSlider({ label, value, min, max, step = 1, unit = '', onChange, hint }) {
  return (
    <div className="param-row">
      <div className="param-head">
        <span className="param-label">{label}</span>
        <div className="param-input-wrap">
          <input
            type="number"
            className="param-num"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
          />
          {unit && <span className="param-unit">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        className="param-slider"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {hint && <div className="param-hint">{hint}</div>}
    </div>
  );
}

export function ParameterControls({
  params,
  setParam,
  onReset,
  layers,
  setLayer,
  modeId,
  onCameraPreset,
  architecture,
  setArchitecture,
}) {
  const [tab, setTab] = useState('thermal');

  return (
    <aside className="panel panel-left">
      <div className="block-header">
        <span className="block-tag">A</span>
        <span className="block-title">Design &amp; Controls</span>
        <button className="btn-icon-text" onClick={onReset} title="Reset all inputs to default Review 1 values">
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="seg-tabs seg-tabs-3">
        <button className={tab === 'thermal' ? 'active' : ''} onClick={() => setTab('thermal')}>
          <Thermometer size={12} /> Thermal
        </button>
        <button className={tab === 'geometry' ? 'active' : ''} onClick={() => setTab('geometry')}>
          <Sliders size={12} /> Liner
        </button>
        <button className={tab === 'layers' ? 'active' : ''} onClick={() => setTab('layers')}>
          <Layers size={12} /> Layers
        </button>
      </div>

      <div className="panel-scroll">
        {tab === 'thermal' && (
          <div className="param-group">
            <div className="group-cap">Operating Environment</div>
            <NumSlider label="Ambient Temp" value={params.ambientTemp} min={15} max={48} step={0.5} unit="°C" onChange={(v) => setParam('ambientTemp', v)} />
            <NumSlider label="Head Surface Temp" value={params.headTemp} min={30} max={39} step={0.5} unit="°C" onChange={(v) => setParam('headTemp', v)} hint="Primary thermal source" />
            <NumSlider label="Ambient RH" value={params.relativeHumidity} min={10} max={98} step={1} unit="%" onChange={(v) => setParam('relativeHumidity', v)} />
            <NumSlider label="Motorcycle Speed" value={params.motorcycleSpeed} min={0} max={100} step={1} unit="km/h" onChange={(v) => setParam('motorcycleSpeed', v)} hint="Mapped via vent efficiency (v ≠ V_air)" />
            <NumSlider label="Vent Efficiency (η)" value={params.ventEfficiency} min={0.05} max={0.85} step={0.01} unit="" onChange={(v) => setParam('ventEfficiency', v)} />
            <NumSlider label="Base Airflow (V̇)" value={params.airflowRateLs} min={0} max={4.0} step={0.1} unit="L/s" onChange={(v) => setParam('airflowRateLs', v)} hint="Default 1.5 L/s → 0.0015 m³/s" />

            {modeId === 'regeneration' && (
              <>
                <div className="group-cap accent">Mode 4: Regeneration Reset Env</div>
                <NumSlider label="Reset Ambient" value={params.regenAmbientTemp} min={10} max={38} step={0.5} unit="°C" onChange={(v) => setParam('regenAmbientTemp', v)} hint="Must stay below PCM melt temp!" />
                <NumSlider label="Reset h_regen" value={params.regenHeatCoeff} min={4} max={40} step={1} unit="W/m²K" onChange={(v) => setParam('regenHeatCoeff', v)} />
              </>
            )}

            <div className="group-cap">Heat-Transfer Inputs</div>
            <NumSlider label="Net Load on PCM" value={params.netThermalLoad} min={5} max={60} step={1} unit="W" onChange={(v) => setParam('netThermalLoad', v)} />
            <NumSlider label="Convection Coeff (h)" value={params.convectionCoeff} min={5} max={60} step={1} unit="W/m²K" onChange={(v) => setParam('convectionCoeff', v)} />
            <NumSlider label="Effective Area (A)" value={params.effectiveArea} min={0.02} max={0.14} step={0.005} unit="m²" onChange={(v) => setParam('effectiveArea', v)} />
            <NumSlider label="ΔT (Surface-to-Air)" value={params.surfaceAirDeltaT} min={1} max={15} step={0.5} unit="K" onChange={(v) => setParam('surfaceAirDeltaT', v)} />
            <NumSlider label="ΔT (Air Temp Rise)" value={params.airTempRise} min={0.5} max={12} step={0.5} unit="K" onChange={(v) => setParam('airTempRise', v)} />
            <NumSlider label="Air Density (ρ)" value={params.airDensity} min={0.95} max={1.30} step={0.01} unit="kg/m³" onChange={(v) => setParam('airDensity', v)} />
            <NumSlider label="Air cp" value={params.airSpecificHeat} min={990} max={1030} step={1} unit="J/kgK" onChange={(v) => setParam('airSpecificHeat', v)} />
            <NumSlider label="Evap Factor (Concept)" value={params.evapRateFactor} min={0} max={1} step={0.05} unit="" onChange={(v) => setParam('evapRateFactor', v)} hint="Unvalidated moisture transport slider" />
            <NumSlider label="Sim Duration" value={params.simulationDuration} min={10} max={60} step={5} unit="min" onChange={(v) => setParam('simulationDuration', v)} />

            <div className="group-cap"><Wind size={11} /> Airflow Visualization</div>
            <NumSlider label="Stream Speed" value={params.airflowAnimSpeed} min={0.2} max={2.5} step={0.1} unit="×" onChange={(v) => setParam('airflowAnimSpeed', v)} />
            <NumSlider label="Particle Density" value={params.particleDensity} min={0.2} max={1.5} step={0.05} unit="×" onChange={(v) => setParam('particleDensity', v)} />
          </div>
        )}

        {tab === 'geometry' && (
          <div className="param-group">
            <div className="group-cap">Liner Architecture</div>
            <div className="arch-pills">
              {[
                { id: 'longitudinal', label: 'Longitudinal' },
                { id: 'branching', label: 'Branching' },
                { id: 'circumferential', label: 'Circumf. PCM' },
              ].map((a) => (
                <button
                  key={a.id}
                  className={architecture === a.id ? 'arch-pill active' : 'arch-pill'}
                  onClick={() => setArchitecture(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <div className="group-cap">Layer 3: PCM Modules</div>
            <NumSlider label="PCM Mass" value={params.pcmMassGrams} min={20} max={200} step={5} unit="g" onChange={(v) => setParam('pcmMassGrams', v)} hint="More mass ↑ buffering, ↑ neck weight" />
            <NumSlider label="Latent Heat (L)" value={params.pcmLatentHeatKjKg} min={100} max={300} step={5} unit="kJ/kg" onChange={(v) => setParam('pcmLatentHeatKjKg', v)} />
            <NumSlider label="PCM Melt Temp" value={params.pcmMeltTemp} min={24} max={38} step={0.5} unit="°C" onChange={(v) => setParam('pcmMeltTemp', v)} />
            <NumSlider label="Initial Melt Frac." value={params.pcmInitialMelt} min={0} max={100} step={5} unit="%" onChange={(v) => setParam('pcmInitialMelt', v)} />
            <NumSlider label="Pocket Thickness" value={params.pcmThicknessMm} min={2} max={9} step={0.5} unit="mm" onChange={(v) => setParam('pcmThicknessMm', v)} />
            <NumSlider label="Module Spacing" value={params.pcmSpacingMm} min={2} max={14} step={0.5} unit="mm" onChange={(v) => setParam('pcmSpacingMm', v)} hint="Gaps preserve flexibility & flow" />
            <div className="param-row">
              <div className="param-head">
                <span className="param-label">Placement Zone</span>
              </div>
              <select
                className="param-select"
                value={params.pcmPlacement}
                onChange={(e) => setParam('pcmPlacement', e.target.value)}
              >
                <option value="balanced">Balanced (All 5 Zones)</option>
                <option value="front_crown">Forehead + Crown Priority</option>
                <option value="full">Maximum Coverage</option>
              </select>
            </div>

            <div className="group-cap">Layer 2: 3D Spacer Mesh</div>
            <NumSlider label="Channel Width" value={params.channelWidthMm} min={2.5} max={10} step={0.5} unit="mm" onChange={(v) => setParam('channelWidthMm', v)} />
            <NumSlider label="Channel Height" value={params.channelHeightMm} min={1.5} max={6} step={0.5} unit="mm" onChange={(v) => setParam('channelHeightMm', v)} />
            <NumSlider label="Rib Thickness" value={params.ribThicknessMm} min={0.8} max={3.0} step={0.1} unit="mm" onChange={(v) => setParam('ribThicknessMm', v)} />
            <NumSlider label="Channel Spacing" value={params.channelSpacingMm} min={6} max={18} step={0.5} unit="mm" onChange={(v) => setParam('channelSpacingMm', v)} />
            <NumSlider label="Channel Count" value={params.channelCount} min={3} max={11} step={2} unit="ducts" onChange={(v) => setParam('channelCount', v)} />

            <div className="group-cap">Layer 1: Wicking Fabric</div>
            <NumSlider label="Fabric Coverage" value={params.fabricCoverage} min={0.5} max={1.0} step={0.02} unit="" onChange={(v) => setParam('fabricCoverage', v)} />
            <NumSlider label="Fabric Thickness" value={params.fabricThicknessMm} min={0.5} max={2.5} step={0.1} unit="mm" onChange={(v) => setParam('fabricThicknessMm', v)} hint="Conceptual permeable textile (not waterproof)" />
          </div>
        )}

        {tab === 'layers' && (
          <div className="param-group">
            <div className="group-cap">Component Visibility &amp; Opacity</div>
            {Object.entries(layers).map(([key, cfg]) => (
              <div key={key} className="layer-row">
                <div className="layer-head">
                  <button
                    className={`layer-toggle ${cfg.visible ? 'on' : ''}`}
                    onClick={() => setLayer(key, { visible: !cfg.visible })}
                  >
                    {cfg.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    <span>{cfg.label}</span>
                  </button>
                  {key !== 'callouts' && (
                    <span className="layer-pct">{Math.round(cfg.opacity * 100)}%</span>
                  )}
                </div>
                {key !== 'callouts' && cfg.visible && (
                  <input
                    type="range"
                    className="param-slider"
                    min={0.08}
                    max={1}
                    step={0.02}
                    value={cfg.opacity}
                    onChange={(e) => setLayer(key, { opacity: parseFloat(e.target.value) })}
                  />
                )}
              </div>
            ))}

            <div className="group-cap">Camera View Presets</div>
            <div className="cam-grid">
              {Object.keys(CAMERA_PRESETS).map((preset) => (
                <button
                  key={preset}
                  className="cam-btn"
                  onClick={() => onCameraPreset(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
