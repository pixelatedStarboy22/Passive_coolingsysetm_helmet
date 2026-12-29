import React from 'react';
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';

export function ThermalSimulation({
  playing,
  setPlaying,
  simTimeMin,
  setSimTimeMin,
  durationMin,
  timeSpeed,
  setTimeSpeed,
  currentSample,
  modeObj,
}) {
  const meltPct = currentSample?.meltPct ?? 0;
  const mm = Math.floor(simTimeMin);
  const ss = Math.floor((simTimeMin - mm) * 60);

  return (
    <footer className="timeline-bar">
      <div className="tl-controls">
        <button
          className="tl-btn tl-play"
          onClick={() => setPlaying(!playing)}
          title={playing ? 'Pause simulation' : 'Play simulation'}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button
          className="tl-btn"
          onClick={() => {
            setSimTimeMin(0);
            setPlaying(false);
          }}
          title="Restart timeline"
        >
          <RotateCcw size={13} />
        </button>
        <button
          className="tl-btn"
          onClick={() => setSimTimeMin(Math.min(durationMin, simTimeMin + 2))}
          title="Step +2 minutes"
        >
          <SkipForward size={13} />
        </button>
      </div>

      <div className="tl-speeds">
        {[1, 5, 20, 60].map((s) => (
          <button
            key={s}
            className={timeSpeed === s ? 'spd-btn active' : 'spd-btn'}
            onClick={() => setTimeSpeed(s)}
          >
            {s}×
          </button>
        ))}
      </div>

      <div className="tl-scrub">
        <span className="tl-clock mono">
          {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')} / {durationMin}:00
        </span>
        <input
          type="range"
          className="tl-slider"
          min={0}
          max={durationMin}
          step={0.1}
          value={simTimeMin}
          onChange={(e) => setSimTimeMin(parseFloat(e.target.value))}
        />
      </div>

      <div className="tl-status">
        <span className="status-dot" style={{ background: modeObj?.color }} />
        <span className="tl-mode">{modeObj?.label}</span>
        <span className="tl-sep">·</span>
        <span className="mono">PCM {meltPct.toFixed(0)}%</span>
        <span className="tl-disclaimer">
          Conceptual lumped model — requires CFD &amp; experimental validation
        </span>
      </div>
    </footer>
  );
}
