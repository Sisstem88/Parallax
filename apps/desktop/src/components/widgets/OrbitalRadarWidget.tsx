import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Compass, Disc } from 'lucide-react';
import { useWidgetQuery } from '../../hooks/useWidgetQuery';
import { useFilterStore } from '../../store/filterStore';
import { QuerySpec } from '@parallax/query-client';

const RADAR_QUERY_SPEC: QuerySpec = {
  table: 'fact_tasks',
  dimensions: ['orbit_level'],
  measures: [
    { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
    { field: 'burn_rate', aggregation: 'SUM', alias: 'burn_sum' },
  ],
};

export const OrbitalRadarWidget: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 360, height: 260 });
  const [showSweep, setShowSweep] = useState(true);

  const { rows, isLoading, latencyMs } = useWidgetQuery('orbital-radar', RADAR_QUERY_SPEC);
  const { activeFilters, toggleFilter, isFilterActive } = useFilterStore();

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setContainerSize({
            width: Math.round(width),
            height: Math.round(height),
          });
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Radar geometry
  const radarSize = Math.max(180, Math.min(containerSize.width - 20, containerSize.height - 20, 360));
  const center = radarSize / 2;

  const rCore = radarSize * 0.16;       // Core / Focus
  const rInner = radarSize * 0.28;      // Inner Orbit
  const rOuter = radarSize * 0.40;      // Outer Orbit / Backlog

  const orbitCounts = useMemo(() => {
    const counts: Record<string, number> = {
      Core: 18,
      'Inner Orbit': 32,
      'Outer Orbit': 44,
      Lagrange: 6,
    };
    rows.forEach((r) => {
      const lvl = r.orbit_level || 'Core';
      counts[lvl] = Number(r.task_count) || 0;
    });
    return counts;
  }, [rows]);

  const handleRingClick = (orbitName: string) => {
    toggleFilter('orbital-radar', 'fact_tasks', 'orbit_level', orbitName);
  };

  const isAnyOrbitFiltered = Boolean(activeFilters['fact_tasks.orbit_level']);

  return (
    <div className={`h-full w-full flex flex-col justify-between transition-opacity ${isLoading ? 'opacity-85' : 'opacity-100'}`}>
      {/* Top Header & Telemetry */}
      <div className="flex items-center justify-between text-xs shrink-0 mb-2">
        <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-mono text-[11px]">
          <Compass className="w-3.5 h-3.5" />
          <span>Apogee Orbital Radar</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] text-[var(--plx-text-muted)]">
            Arrow IPC: {latencyMs}ms
          </span>
          <button
            onClick={() => setShowSweep(!showSweep)}
            title="Toggle Celestial Sweep Ray"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
              showSweep
                ? 'border-[var(--prism-secondary)]/40 text-[var(--prism-secondary)] bg-[var(--prism-secondary)]/15'
                : 'border-[var(--plx-border)] text-[var(--plx-text-muted)] opacity-60'
            }`}
          >
            {showSweep ? 'Sweep On' : 'Sweep Off'}
          </button>
        </div>
      </div>

      {/* Orbit Rings Filter Selector Pills */}
      <div className="flex items-center justify-center gap-1.5 shrink-0 my-1">
        {[
          { name: 'Core', color: 'var(--prism-primary)', label: 'Core Focus' },
          { name: 'Inner Orbit', color: 'var(--prism-secondary)', label: 'Inner Orbit' },
          { name: 'Outer Orbit', color: 'var(--prism-warning)', label: 'Outer Backlog' },
        ].map((orb) => {
          const isSelected = isFilterActive('fact_tasks', 'orbit_level', orb.name);
          const count = orbitCounts[orb.name] || 0;

          return (
            <button
              key={orb.name}
              onClick={() => handleRingClick(orb.name)}
              className={`px-2 py-0.5 rounded-full font-mono text-[10px] flex items-center gap-1.5 border transition-all ${
                isSelected
                  ? 'bg-[var(--prism-warning)]/20 text-[var(--prism-warning)] border-[var(--prism-warning)] shadow-[0_0_8px_rgba(251,191,36,0.3)] font-bold scale-105'
                  : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: isSelected ? 'var(--prism-warning)' : orb.color }}
              />
              <span>{orb.name}</span>
              <span className="text-[9px] opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* SVG Conic Radar Reticle with Interactive Ring Slicing */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[140px] w-full flex items-center justify-center overflow-hidden my-1"
      >
        <svg
          viewBox={`0 0 ${radarSize} ${radarSize}`}
          style={{ width: radarSize, height: radarSize }}
          className="overflow-visible select-none"
        >
          <defs>
            <radialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--prism-primary)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--prism-primary)" stopOpacity="0.0" />
            </radialGradient>
            {/* Trailing fade gradient for the rotating sweep cone */}
            <linearGradient id="radarSweepGradient" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="var(--prism-primary)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--prism-primary)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Crosshairs */}
          <line
            x1={center}
            y1={10}
            x2={center}
            y2={radarSize - 10}
            stroke="var(--plx-border)"
            strokeDasharray="2 3"
            strokeOpacity="0.5"
          />
          <line
            x1={10}
            y1={center}
            x2={radarSize - 10}
            y2={center}
            stroke="var(--plx-border)"
            strokeDasharray="2 3"
            strokeOpacity="0.5"
          />

          {/* OUTSIDE RING: Outer Orbit / Backlog */}
          <circle
            cx={center}
            cy={center}
            r={rOuter}
            fill="transparent"
            stroke={isFilterActive('fact_tasks', 'orbit_level', 'Outer Orbit') ? 'var(--prism-warning)' : 'var(--plx-border)'}
            strokeWidth={isFilterActive('fact_tasks', 'orbit_level', 'Outer Orbit') ? 3 : 1.5}
            strokeDasharray="4 3"
            className="cursor-pointer hover:stroke-[var(--prism-warning)] transition-all"
            onClick={() => handleRingClick('Outer Orbit')}
          />
          {/* Outer ring hit-area */}
          <circle
            cx={center}
            cy={center}
            r={rOuter}
            fill="none"
            stroke="transparent"
            strokeWidth={16}
            className="cursor-pointer"
            onClick={() => handleRingClick('Outer Orbit')}
          />

          {/* MIDDLE RING: Inner Orbit / In-Flight */}
          <circle
            cx={center}
            cy={center}
            r={rInner}
            fill="transparent"
            stroke={isFilterActive('fact_tasks', 'orbit_level', 'Inner Orbit') ? 'var(--prism-warning)' : 'var(--prism-secondary)'}
            strokeWidth={isFilterActive('fact_tasks', 'orbit_level', 'Inner Orbit') ? 3 : 1.5}
            strokeOpacity={0.8}
            className="cursor-pointer hover:stroke-[var(--prism-warning)] transition-all"
            onClick={() => handleRingClick('Inner Orbit')}
          />
          <circle
            cx={center}
            cy={center}
            r={rInner}
            fill="none"
            stroke="transparent"
            strokeWidth={16}
            className="cursor-pointer"
            onClick={() => handleRingClick('Inner Orbit')}
          />

          {/* CORE RING: Milestones / Focus */}
          <circle
            cx={center}
            cy={center}
            r={rCore}
            fill="url(#centerGlow)"
            stroke={isFilterActive('fact_tasks', 'orbit_level', 'Core') ? 'var(--prism-warning)' : 'var(--prism-primary)'}
            strokeWidth={isFilterActive('fact_tasks', 'orbit_level', 'Core') ? 3 : 1.5}
            className="cursor-pointer hover:stroke-[var(--prism-warning)] transition-all"
            onClick={() => handleRingClick('Core')}
          />
          <circle
            cx={center}
            cy={center}
            r={rCore}
            fill="none"
            stroke="transparent"
            strokeWidth={16}
            className="cursor-pointer"
            onClick={() => handleRingClick('Core')}
          />

          {/* Center Point */}
          <circle cx={center} cy={center} r={3} fill="var(--prism-primary)" />

          {/* Radar Sweep Ray (Continuous 360-degree rotation) */}
          {showSweep && (
            <g key={`sweep-${radarSize}`} className="pointer-events-none">
              {/* Trailing Radar Sweep Cone / Fan */}
              <path
                d={`M ${center} ${center} L ${center + rOuter} ${center} A ${rOuter} ${rOuter} 0 0 0 ${
                  center + rOuter * Math.cos((-30 * Math.PI) / 180)
                } ${center + rOuter * Math.sin((-30 * Math.PI) / 180)} Z`}
                fill="url(#radarSweepGradient)"
              />

              {/* Trailing subtle accent ray */}
              <line
                x1={center}
                y1={center}
                x2={center + rOuter * Math.cos((-14 * Math.PI) / 180)}
                y2={center + rOuter * Math.sin((-14 * Math.PI) / 180)}
                stroke="var(--prism-primary)"
                strokeWidth="1"
                strokeOpacity="0.25"
              />

              {/* Leading Primary Sweep Ray */}
              <line
                x1={center}
                y1={center}
                x2={center + rOuter}
                y2={center}
                stroke="var(--prism-primary)"
                strokeWidth="1.5"
                strokeOpacity="0.8"
              />

              {/* Leading Edge Tip Indicator */}
              <circle
                cx={center + rOuter}
                cy={center}
                r={2}
                fill="var(--prism-primary)"
                opacity="0.9"
              />

              {/* Continuous Smooth 360-degree Rotation */}
              <animateTransform
                attributeName="transform"
                type="rotate"
                from={`0 ${center} ${center}`}
                to={`360 ${center} ${center}`}
                dur="4s"
                repeatCount="indefinite"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Cross-Filtering Instruction */}
      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] pt-1 border-t border-[var(--plx-border)]/40 shrink-0">
        <span className="flex items-center gap-1.5">
          <Disc className="w-3 h-3 text-[var(--prism-primary)]" />
          <span>Click ring to slice orbital layer</span>
        </span>
        {isAnyOrbitFiltered && (
          <button
            onClick={() => toggleFilter('orbital-radar', 'fact_tasks', 'orbit_level', '')}
            className="text-[var(--prism-warning)] hover:underline"
          >
            Clear Orbit
          </button>
        )}
      </div>
    </div>
  );
};
