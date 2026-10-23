import React, { useState, useRef, useEffect, useMemo } from 'react';
import { BarChart3, Calculator, X, Edit2, Code2, Layers } from 'lucide-react';
import { useWidgetQuery } from '../../hooks/useWidgetQuery';
import { useFilterStore } from '../../store/filterStore';
import { useMeasureStore } from '../../store/measureStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';
import { QuerySpec } from '@parallax/query-client';

const BAR_QUERY_SPEC: QuerySpec = {
  table: 'fact_tasks',
  joins: [{ table: 'dim_projects', on: ['project_id', 'project_id'] }],
  dimensions: ['dim_projects.project_name'],
  measures: [
    { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
    { field: 'burn_rate', aggregation: 'SUM', alias: 'total_velocity' },
  ],
  orderBy: [{ field: 'task_count', direction: 'DESC' }],
};

interface TimeSeriesChartProps {
  widgetId?: string;
  assignedMeasureId?: string;
}

export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  widgetId = 'burndown',
  assignedMeasureId,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 440, height: 160 });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const { activeFilters, toggleFilter, isFilterActive } = useFilterStore();
  const { measures, openEditor, formatMetricValue } = useMeasureStore();
  const { assignMeasureToWidget } = useCanvasStore();
  const { setToast } = useThemeStore();

  const assignedMeasure = assignedMeasureId ? measures[assignedMeasureId] : undefined;

  const dynamicSpec: QuerySpec = useMemo(() => {
    if (assignedMeasure && assignedMeasure.type === 'visual') {
      const col = assignedMeasure.column || 'burn_rate';
      const agg = (assignedMeasure.aggregation || 'SUM') as any;
      return {
        table: assignedMeasure.baseTable || 'fact_tasks',
        joins: [{ table: 'dim_projects', on: ['project_id', 'project_id'] }],
        dimensions: ['dim_projects.project_name'],
        measures: [
          { field: col, aggregation: agg, alias: 'measure_val' },
          { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
          { field: 'burn_rate', aggregation: 'SUM', alias: 'total_velocity' },
        ],
        orderBy: [{ field: 'measure_val', direction: 'DESC' }],
      };
    }
    return BAR_QUERY_SPEC;
  }, [assignedMeasure]);

  const { rows, isLoading, latencyMs } = useWidgetQuery(widgetId, dynamicSpec);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setDimensions({
            width: Math.round(width),
            height: Math.round(height),
          });
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const { width: chartWidth, height: chartHeight } = dimensions;
  const padding = { top: 12, bottom: 28, left: 28, right: 16 };

  const usableWidth = Math.max(20, chartWidth - padding.left - padding.right);
  const usableHeight = Math.max(20, chartHeight - padding.top - padding.bottom);

  // Determine bar value function
  const getBarValue = (r: Record<string, any>) => {
    if (assignedMeasure) {
      if (assignedMeasure.type === 'visual') {
        return Number(r.measure_val) || 0;
      }
      return Number(r.total_velocity) || Number(r.task_count) || 0;
    }
    return Number(r.task_count) || 0;
  };

  const maxVal = Math.max(...rows.map((r) => getBarValue(r)), 10);

  const handleBarClick = (projectName: string) => {
    toggleFilter(widgetId, 'dim_projects', 'project_name', projectName);
  };

  const isAnyFilterActiveOnProjects = Boolean(activeFilters['dim_projects.project_name']);

  // Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('text/parallax-measure-id')) {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const measureId = e.dataTransfer.getData('text/parallax-measure-id');
    if (measureId) {
      assignMeasureToWidget(widgetId, measureId);
      const m = measures[measureId];
      setToast(`Plotting metric "${m?.name || measureId}" across Project Streams`);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`h-full w-full flex flex-col justify-between transition-opacity relative ${
        isLoading ? 'opacity-85' : 'opacity-100'
      }`}
    >
      {/* Drop Zone Highlight Overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-40 rounded-xl bg-[var(--prism-secondary)]/20 border-2 border-dashed border-[var(--prism-secondary)] backdrop-blur-xs flex flex-col items-center justify-center gap-1.5 animate-in fade-in duration-150 pointer-events-none">
          <Calculator className="w-6 h-6 text-[var(--prism-secondary)] animate-bounce" />
          <span className="text-xs font-bold font-mono text-[var(--prism-secondary)]">
            Drop Metric to Plot Across Project Streams
          </span>
        </div>
      )}

      {/* Header & Telemetry */}
      <div className="flex items-center justify-between text-xs shrink-0 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-3.5 h-3.5 text-[var(--prism-secondary)] shrink-0" />
          <span className="font-mono text-xs font-semibold text-[var(--plx-text)] truncate">
            {assignedMeasure ? (
              <span className="flex items-center gap-1.5">
                {assignedMeasure.type === 'sql' ? (
                  <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] border border-[var(--prism-warning)]/30 flex items-center gap-0.5">
                    <Code2 className="w-2 h-2" />
                    SQL
                  </span>
                ) : (
                  <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 flex items-center gap-0.5">
                    <Layers className="w-2 h-2" />
                    VISUAL
                  </span>
                )}
                <span className="truncate max-w-[140px] text-[var(--prism-secondary)]">
                  {assignedMeasure.name}
                </span>
                <button
                  onClick={() => openEditor(assignedMeasure.id)}
                  title="Edit Measure in Vault"
                  className="p-0.5 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
                <button
                  onClick={() => {
                    assignMeasureToWidget(widgetId, undefined);
                    setToast('Restored standard task count stream');
                  }}
                  title="Reset to default task throughput"
                  className="p-0.5 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)]"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ) : (
              'Throughput by Project'
            )}
          </span>
          <span className="text-[10px] font-mono text-[var(--plx-text-muted)] shrink-0">
            ({rows.length} streams)
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--plx-text-muted)] shrink-0">
          <span>Arrow IPC: {latencyMs}ms</span>
          {isAnyFilterActiveOnProjects && (
            <span className="px-1.5 py-0.2 rounded bg-[var(--prism-secondary)]/20 text-[var(--prism-secondary)] border border-[var(--prism-secondary)]/40">
              Active Slicing
            </span>
          )}
        </div>
      </div>

      {/* Interactive Bar Chart Canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[120px] w-full bg-[var(--plx-surface)]/60 rounded-lg p-2 border border-[var(--plx-border)]/50 overflow-hidden my-1"
      >
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible block select-none">
          <defs>
            <linearGradient id="barGlowDefault" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--prism-primary)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--prism-secondary)" stopOpacity="0.6" />
            </linearGradient>
            <linearGradient id="barGlowActive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--prism-warning)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--prism-secondary)" stopOpacity="0.8" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0.25, 0.5, 0.75, 1.0].map((ratio) => {
            const y = padding.top + usableHeight * (1 - ratio);
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={chartWidth - padding.right}
                  y2={y}
                  stroke="var(--plx-border)"
                  strokeDasharray="3 3"
                  strokeOpacity="0.4"
                />
                <text
                  x={padding.left - 4}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[var(--plx-text-muted)] text-[8px] font-mono opacity-60"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Render Bars */}
          {rows.map((row, idx) => {
            const rawName = row['dim_projects.project_name'] || row['project_name'] || `Proj #${idx + 1}`;
            const shortName = rawName.replace('Parallax ', '').replace('Apogee ', '').substring(0, 10);
            const val = getBarValue(row);
            const formattedVal = assignedMeasure
              ? formatMetricValue(val, assignedMeasure.format)
              : String(val);

            const isSelected = isFilterActive('dim_projects', 'project_name', rawName);
            const isHovered = hoveredIdx === idx;

            // Bar dimensions
            const slotWidth = usableWidth / Math.max(rows.length, 1);
            const barWidth = Math.max(14, Math.min(slotWidth * 0.65, 42));
            const x = padding.left + idx * slotWidth + (slotWidth - barWidth) / 2;

            const barHeight = Math.max(4, (val / maxVal) * usableHeight);
            const y = padding.top + usableHeight - barHeight;

            const isDimmed = isAnyFilterActiveOnProjects && !isSelected;

            return (
              <g
                key={rawName}
                onClick={() => handleBarClick(rawName)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer group"
              >
                <title>{`${rawName}: ${formattedVal} (click to cross-filter)`}</title>
                {/* Hit area */}
                <rect
                  x={x - 4}
                  y={padding.top}
                  width={barWidth + 8}
                  height={usableHeight + padding.bottom}
                  fill="transparent"
                />

                {/* Animated Bar with Glow */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  fill={isSelected ? 'url(#barGlowActive)' : 'url(#barGlowDefault)'}
                  opacity={isDimmed ? 0.35 : 1}
                  className="transition-all duration-200 group-hover:brightness-125"
                  stroke={isSelected ? 'var(--prism-warning)' : isHovered ? 'var(--prism-primary)' : 'transparent'}
                  strokeWidth={isSelected ? 2 : 1}
                />

                {/* Value on top of bar */}
                <text
                  x={x + barWidth / 2}
                  y={y - 4}
                  textAnchor="middle"
                  className={`text-[9px] font-mono font-semibold transition-opacity ${
                    isSelected
                      ? 'fill-[var(--prism-warning)] opacity-100 font-bold'
                      : isHovered
                      ? 'fill-[var(--plx-text)] opacity-100'
                      : 'fill-[var(--plx-text-muted)] opacity-75'
                  }`}
                >
                  {formattedVal}
                </text>

                {/* X-axis label */}
                <text
                  x={x + barWidth / 2}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  className={`text-[9px] font-mono transition-colors ${
                    isSelected
                      ? 'fill-[var(--prism-warning)] font-bold'
                      : 'fill-[var(--plx-text-muted)]'
                  }`}
                >
                  {shortName}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Cross-Filter Instructions Footnote */}
      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] pt-1 border-t border-[var(--plx-border)]/40 shrink-0">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-secondary)] animate-pulse" />
          <span>Click any bar to cross-filter dashboard</span>
        </span>
        {isAnyFilterActiveOnProjects && (
          <button
            onClick={() => toggleFilter(widgetId, 'dim_projects', 'project_name', '')}
            className="text-[var(--prism-warning)] hover:underline"
          >
            Clear Project Filter
          </button>
        )}
      </div>
    </div>
  );
};
