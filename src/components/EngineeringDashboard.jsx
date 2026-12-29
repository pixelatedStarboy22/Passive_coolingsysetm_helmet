import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  BarChart,
  Bar,
} from 'recharts';
import { AlertTriangle, CheckCircle2, ShieldAlert, Info } from 'lucide-react';

export function EngineeringDashboard({
  params,
  modeId,
  architecture,
  setArchitecture,
  summary,
  currentSample,
  comparisonCurves,
  flowSweeps,
  archComparison,
  conflicts,
  darkTheme,
}) {
  const [tab, setTab] = useState('live');

  const axisColor = darkTheme ? '#9bb5be' : '#4a5263';
  const gridColor = darkTheme ? 'rgba(130,185,198,0.14)' : 'rgba(70,110,160,0.15)';
  const tooltipBg = darkTheme ? '#0f2329' : '#f8f9fb';
  const tooltipBorder = darkTheme ? '#2d5863' : '#cfd6e0';

  // Combine moving / slow / stationary curves onto one shared X axis for clean comparison
  const mergedCurves = comparisonCurves.moving.map((pt, i) => ({
    timeMin: pt.timeMin,
    movingMelt: pt.meltPct,
    slowMelt: comparisonCurves.slow[i]?.meltPct ?? 0,
    statMelt: comparisonCurves.stationary[i]?.meltPct ?? 0,
    movingRem: pt.remainingKj,
    slowRem: comparisonCurves.slow[i]?.remainingKj ?? 0,
    statRem: comparisonCurves.stationary[i]?.remainingKj ?? 0,
    movingCum: pt.cumAbsorbedKj,
    slowCum: comparisonCurves.slow[i]?.cumAbsorbedKj ?? 0,
    statCum: comparisonCurves.stationary[i]?.cumAbsorbedKj ?? 0,
    movingTemp: pt.approxTempC,
    slowTemp: comparisonCurves.slow[i]?.approxTempC ?? 0,
    statTemp: comparisonCurves.stationary[i]?.approxTempC ?? 0,
  }));

  const activeTime = currentSample?.timeMin ?? 0;
  const activeMeltPct = currentSample?.meltPct ?? 0;
  const activeRemKj = currentSample?.remainingKj ?? summary.qPcmKj;
  const isExhausted = currentSample?.latentExhausted;

  const activeArchObj = archComparison.find((a) => a.id === architecture) || archComparison[0];

  const barData = archComparison.map((a) => ({
    name: a.shortName,
    storageKj: a.calculated.pcmStorageKj,
    openAreaCm2: Number((a.calculated.openAreaMm2 / 100).toFixed(2)),
    flowScore: a.qualitative.airflowAccessibility.score,
    flexScore: a.qualitative.flexibility.score,
  }));

  return (
    <aside className="panel panel-right">
      <div className="block-header">
        <span className="block-tag">B</span>
        <span className="block-title">Engineering Dashboard</span>
      </div>

      <div className="seg-tabs seg-tabs-4">
        <button className={tab === 'live' ? 'active' : ''} onClick={() => setTab('live')}>Live</button>
        <button className={tab === 'graphs' ? 'active' : ''} onClick={() => setTab('graphs')}>Graphs</button>
        <button className={tab === 'compare' ? 'active' : ''} onClick={() => setTab('compare')}>3 Arch</button>
        <button className={tab === 'review' ? 'active' : ''} onClick={() => setTab('review')}>Review</button>
      </div>

      <div className="panel-scroll">
        {tab === 'live' && (
          <div className="dash-stack">
            {isExhausted && modeId !== 'regeneration' && (
              <div className="alert-box alert-danger">
                <AlertTriangle size={14} />
                <div>
                  <strong>PCM Latent Capacity Exhausted.</strong>
                  <span> Buffering has ended; microclimate temperature indicator rises faster until airflow resumes or PCM resets.</span>
                </div>
              </div>
            )}

            {modeId === 'regeneration' && !summary.canRegenerate && (
              <div className="alert-box alert-danger">
                <AlertTriangle size={14} />
                <div>
                  <strong>Regeneration Blocked.</strong>
                  <span> Reset ambient ({params.regenAmbientTemp}°C) ≥ PCM melt point ({params.pcmMeltTemp}°C). Lower ambient below {params.pcmMeltTemp}°C to solidify.</span>
                </div>
              </div>
            )}

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">PCM Capacity</div>
                <div className="kpi-val">{summary.qPcmKj.toFixed(1)}<span className="kpi-u">kJ</span></div>
                <div className="kpi-sub">Q = m·L</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Remaining</div>
                <div className="kpi-val" style={{ color: activeMeltPct > 85 ? '#e5482f' : undefined }}>
                  {activeRemKj.toFixed(2)}<span className="kpi-u">kJ</span>
                </div>
                <div className="kpi-sub">{Math.max(0, 100 - activeMeltPct).toFixed(0)}% left</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Ideal Buffer</div>
                <div className="kpi-val">{summary.bufferDurationMin.toFixed(1)}<span className="kpi-u">min</span></div>
                <div className="kpi-sub">at {summary.netLoadW} W load</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">PCM Melt %</div>
                <div className="kpi-val" style={{ color: activeMeltPct > 70 ? '#e5482f' : activeMeltPct > 30 ? '#d98e04' : '#2b8eb8' }}>
                  {activeMeltPct.toFixed(1)}<span className="kpi-u">%</span>
                </div>
                <div className="kpi-sub">{currentSample?.comfort || 'Solid'}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Q_conv (Base)</div>
                <div className="kpi-val">{summary.qConvBaseW.toFixed(2)}<span className="kpi-u">W</span></div>
                <div className="kpi-sub">Mode: {summary.qConvModeW.toFixed(2)} W</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Q_air (Base)</div>
                <div className="kpi-val">{summary.qAirBaseW.toFixed(2)}<span className="kpi-u">W</span></div>
                <div className="kpi-sub">Mode: {summary.qAirModeW.toFixed(2)} W</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Airflow (Mode)</div>
                <div className="kpi-val">{summary.effectiveAirflowLs.toFixed(2)}<span className="kpi-u">L/s</span></div>
                <div className="kpi-sub">v ≈ {summary.airVelocityMs.toFixed(2)} m/s</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Evap (Concept)</div>
                <div className="kpi-val">{summary.qEvapConceptualW.toFixed(2)}<span className="kpi-u">W</span></div>
                <div className="kpi-sub">Unvalidated est.</div>
              </div>
            </div>

            {/* PCM Phase Gauge Bar */}
            <div className="pcm-bar-wrap">
              <div className="pcm-bar-head">
                <span>PCM Phase State</span>
                <span className="mono">
                  {activeMeltPct < 5 ? 'SOLID' : activeMeltPct > 95 ? 'LIQUID' : 'MELTING (SOLID+LIQUID)'}
                </span>
              </div>
              <div className="pcm-bar-track">
                <div
                  className="pcm-bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(0, activeMeltPct))}%`,
                    background:
                      activeMeltPct < 45
                        ? 'linear-gradient(90deg, #2b8eb8, #d98e04)'
                        : 'linear-gradient(90deg, #2b8eb8, #d98e04 55%, #e5482f)',
                  }}
                />
              </div>
            </div>

            {/* Governing Equations Card */}
            <div className="formula-card">
              <div className="card-cap">Governing Thermal Equations</div>
              <div className="eq-line">
                <code>Q_PCM = m·L</code>
                <span>{summary.massKg.toFixed(3)} kg × {params.pcmLatentHeatKjKg} kJ/kg = <strong>{summary.qPcmKj.toFixed(2)} kJ</strong></span>
              </div>
              <div className="eq-line">
                <code>t_buf = Q/Q_net</code>
                <span>{Math.round(summary.qPcmJ)} J / {summary.netLoadW} W = <strong>{Math.round(summary.bufferDurationSec)} s ({summary.bufferDurationMin.toFixed(1)} min)</strong></span>
              </div>
              <div className="eq-line">
                <code>Q_conv = h·A·ΔT</code>
                <span>{params.convectionCoeff} × {params.effectiveArea} × {params.surfaceAirDeltaT} = <strong>{summary.qConvBaseW.toFixed(2)} W</strong></span>
              </div>
              <div className="eq-line">
                <code>Q_air = ρ·V̇·cp·ΔT</code>
                <span>{params.airDensity} × {(params.airflowRateLs / 1000).toFixed(4)} × {params.airSpecificHeat} × {params.airTempRise} = <strong>{summary.qAirBaseW.toFixed(2)} W</strong></span>
              </div>
              <div className="no-double-note">
                <Info size={12} />
                <span><strong>No Double-Counting:</strong> Q_conv (surface boundary) and Q_air (fluid enthalpy rise) describe the same convective transfer from different perspectives. Do not sum them blindly.</span>
              </div>
            </div>

            {/* Liner Packaging Budget */}
            <div className="formula-card">
              <div className="card-cap">Packaging &amp; Mass Estimate (Conceptual)</div>
              <div className="mini-grid">
                <div><span>Added Thickness</span><strong>{summary.totalLinerThicknessMm.toFixed(1)} mm</strong></div>
                <div><span>Hydraulic D_h</span><strong>{summary.hydraulicDiameterMm.toFixed(2)} mm</strong></div>
                <div><span>Open Duct Area</span><strong>{Math.round(summary.totalOpenAreaMm2)} mm²</strong></div>
                <div><span>Est. Liner Mass</span><strong>~{summary.totalLinerMassG} g</strong></div>
                <div><span>PCM Volume</span><strong>{summary.pcmVolumeCm3.toFixed(1)} cm³</strong></div>
                <div><span>Active Arch</span><strong>{activeArchObj.shortName}</strong></div>
              </div>
            </div>

            {/* Live Engineering Conflicts */}
            {conflicts.length > 0 && (
              <div className="formula-card">
                <div className="card-cap">Active Design Conflict Flags ({conflicts.length})</div>
                {conflicts.slice(0, 4).map((c, i) => (
                  <div key={i} className={`conflict-item sev-${c.severity}`}>
                    <AlertTriangle size={12} />
                    <div>
                      <strong>{c.title}</strong>
                      <p>{c.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'graphs' && (
          <div className="graphs-stack">
            <div className="chart-card">
              <div className="chart-title">1. PCM Melt Fraction vs Time (%)</div>
              <ResponsiveContainer width="100%" height={145}>
                <LineChart data={mergedCurves} margin={{ top: 6, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="timeMin" stroke={axisColor} tick={{ fontSize: 10 }} unit="m" />
                  <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine x={Number(activeTime.toFixed(1))} stroke="#0ea5e9" strokeDasharray="2 2" />
                  <Line type="monotone" dataKey="movingMelt" name="Moving" stroke="#2f7de1" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="slowMelt" name="Slow" stroke="#d98e04" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="statMelt" name="Stationary" stroke="#e5482f" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <div className="chart-title">2. Remaining Latent Capacity vs Time (kJ)</div>
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={mergedCurves} margin={{ top: 6, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="timeMin" stroke={axisColor} tick={{ fontSize: 10 }} unit="m" />
                  <YAxis domain={[0, 'auto']} stroke={axisColor} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <Line type="monotone" dataKey="movingRem" name="Moving" stroke="#2f7de1" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="slowRem" name="Slow" stroke="#d98e04" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="statRem" name="Stationary" stroke="#e5482f" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <div className="chart-title">3. Cumulative PCM Heat Absorbed (kJ)</div>
              <ResponsiveContainer width="100%" height={135}>
                <LineChart data={mergedCurves} margin={{ top: 6, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="timeMin" stroke={axisColor} tick={{ fontSize: 10 }} unit="m" />
                  <YAxis stroke={axisColor} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <Line type="monotone" dataKey="movingCum" name="Moving" stroke="#2f7de1" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="slowCum" name="Slow" stroke="#d98e04" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="statCum" name="Stationary" stroke="#e5482f" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <div className="chart-title">4 &amp; 5. Q_conv &amp; Q_air vs Airflow Rate (W vs L/s)</div>
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={flowSweeps} margin={{ top: 6, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="flowLs" stroke={axisColor} tick={{ fontSize: 10 }} unit="L/s" />
                  <YAxis stroke={axisColor} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine x={Number(summary.effectiveAirflowLs.toFixed(2))} stroke="#2f7de1" strokeDasharray="2 2" />
                  <Line type="monotone" dataKey="qConvW" name="Q_conv (W)" stroke="#0e9aa7" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="qAirW" name="Q_air (W)" stroke="#f28547" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <div className="chart-title">6. Lumped Microclimate Temp Indicator (°C)*</div>
              <div className="chart-sub">*Conceptual 1-node lumped network (C_th = 420 J/K), NOT CFD.</div>
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={mergedCurves} margin={{ top: 6, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="timeMin" stroke={axisColor} tick={{ fontSize: 10 }} unit="m" />
                  <YAxis domain={['auto', 'auto']} stroke={axisColor} tick={{ fontSize: 10 }} unit="°" />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <ReferenceLine y={params.pcmMeltTemp} stroke="#0e9aa7" strokeDasharray="3 3" />
                  <Line type="monotone" dataKey="movingTemp" name="Moving" stroke="#2f7de1" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="slowTemp" name="Slow" stroke="#d98e04" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="statTemp" name="Stationary" stroke="#e5482f" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'compare' && (
          <div className="dash-stack">
            <div className="legend-tags">
              <span className="tag tag-calc">CALCULATED</span>
              <span className="tag tag-qual">QUALITATIVE</span>
              <span className="tag tag-cfd">NEEDS CFD/TEST</span>
            </div>

            <div className="chart-card">
              <div className="chart-title">Architecture Comparison (Est. vs Qualitative)</div>
              <ResponsiveContainer width="100%" height={145}>
                <BarChart data={barData} margin={{ top: 6, right: 6, left: -20, bottom: 2 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke={axisColor} tick={{ fontSize: 10 }} />
                  <YAxis stroke={axisColor} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: tooltipBg, borderColor: tooltipBorder, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="storageKj" name="PCM kJ [Calc]" fill="#f28547" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="flowScore" name="Airflow 1–5 [Qual]" fill="#2f7de1" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="flexScore" name="Flex 1–5 [Qual]" fill="#0e9aa7" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {archComparison.map((a) => (
              <div
                key={a.id}
                className={`arch-card ${architecture === a.id ? 'selected' : ''}`}
                onClick={() => setArchitecture(a.id)}
              >
                <div className="arch-card-head">
                  <strong>{a.name}</strong>
                  <span className="arch-badge">{architecture === a.id ? 'ACTIVE IN 3D' : 'CLICK TO VIEW'}</span>
                </div>
                <p className="arch-desc">{a.description}</p>
                <div className="mini-grid">
                  <div><span className="tag-inline calc">CALC</span> <span>PCM Cap</span><strong>{a.calculated.pcmStorageKj} kJ</strong></div>
                  <div><span className="tag-inline calc">CALC</span> <span>Open Area</span><strong>{a.calculated.openAreaMm2} mm²</strong></div>
                  <div><span className="tag-inline calc">CALC</span> <span>Thickness</span><strong>{a.calculated.totalThicknessMm} mm</strong></div>
                  <div><span className="tag-inline calc">CALC</span> <span>Mass Est.</span><strong>~{a.calculated.estLinerMassG} g</strong></div>
                  <div><span className="tag-inline qual">QUAL</span> <span>Air Access</span><strong>{a.qualitative.airflowAccessibility.label}</strong></div>
                  <div><span className="tag-inline qual">QUAL</span> <span>Flexibility</span><strong>{a.qualitative.flexibility.label}</strong></div>
                  <div><span className="tag-inline qual">QUAL</span> <span>ΔP Risk</span><strong>{a.qualitative.pressureDropRisk.label}</strong></div>
                  <div><span className="tag-inline qual">QUAL</span> <span>Stagnation</span><strong>{a.qualitative.stagnantZoneRisk.label}</strong></div>
                </div>
                <div className="cfd-note">
                  <span className="tag-inline cfd">NEEDS CFD/TEST</span> {a.cfdValidation[0]}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'review' && (
          <div className="dash-stack">
            <div className="alert-box alert-warn">
              <ShieldAlert size={14} />
              <div>
                <strong>Conceptual Prototype — Not Road-Certified.</strong>
                <span> Modifying a certified motorcycle helmet voids ECE 22.06 / DOT / Snell certification. This is an academic design study only.</span>
              </div>
            </div>

            <div className="formula-card">
              <div className="card-cap">Critical Engineering Review</div>
              <ul className="review-list">
                <li><strong>Ventilation Blockage:</strong> Transverse PCM seams (Circumferential) choke axial flow unless channel height ≥ 3 mm and bypass gaps stay open.</li>
                <li><strong>Thickness Stack-Up:</strong> Default stack is {summary.totalLinerThicknessMm.toFixed(1)} mm (1 mm fabric + 3 mm mesh + 5 mm PCM). Never reduce EPS liner thickness to fit it.</li>
                <li><strong>Thermal Assumptions:</strong> Q_conv = 9 W and Q_air ≈ 6.93 W are distinct perspectives of convection, not additive. Real internal heat transfer is coupled with radiation and sweat evaporation.</li>
                <li><strong>PCM Flexibility &amp; Containment:</strong> Must remain segmented with TPU-sealed pouches and rounded corners; rigid liquid-leaking containers near skull are prohibited.</li>
                <li><strong>Stagnant Zones:</strong> Temple &amp; occipital pockets require CFD validation to eliminate warm humid dead zones during low-speed urban stops.</li>
                <li><strong>Regeneration Reality:</strong> In 35°C ambient traffic, 32°C PCM will NOT self-regenerate while riding; it needs an environment below T_melt between rides.</li>
              </ul>
            </div>

            <div className="formula-card">
              <div className="card-cap">Safety &amp; Design Constraints Checklist</div>
              {[
                'EPS impact-absorbing liner kept continuous & unmodified',
                'Protective liner thickness never traded for air ducts',
                'No battery, electric fan, motor, sensor, or electronics',
                'No hard PCM containers protruding toward rider head',
                'Visor, eyeport field of vision & chin strap unobstructed',
                'Front intake & rear exhaust vents remain open',
                'PCM fully encapsulated & sealed against leakage',
                'Lightweight modular liner (washable / replaceable)',
              ].map((txt, idx) => (
                <div key={idx} className="check-item">
                  <CheckCircle2 size={12} className="chk-ok" />
                  <span>{txt}</span>
                </div>
              ))}
            </div>

            <div className="formula-card">
              <div className="card-cap">Review 1 Project Team</div>
              <div className="team-list">
                <div>Manas Siddhesh Bane <span>25BST0036</span></div>
                <div>Swastika Bansal <span>25BME0424</span></div>
                <div>Pranav Rajeev Nair <span>25BME0428</span></div>
                <div>Aditya Bhausaheb Chavanke <span>25BME0437</span></div>
                <div>Lakshya <span>25BME0458</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
