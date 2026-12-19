import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import {
  BarChart3,
  TrendingUp,
  PieChart as PieIcon,
  Zap,
  Table as TableIcon,
  Compass,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { WidgetBounds, WidgetConfig, DateTruncInterval } from '../canvas/canvasTypes';
import { useWidgetQuery } from '../../hooks/useWidgetQuery';
import { useFilterStore } from '../../store/filterStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasureStore } from '../../store/measureStore';
import { useRelationshipStore, resolveJoinChain } from '../../store/relationshipStore';
import { QuerySpec, QueryFilter } from '@parallax/query-client';

export interface DrillStep {
  dimensionField: string;
  dateTrunc?: DateTruncInterval;
  filterValue: string | number;
  label: string;
}

const BAR_COLORS = [
  'var(--prism-primary)',
  'var(--prism-secondary)',
  'var(--prism-tertiary)',
  'var(--prism-quaternary)',
  'var(--prism-success)',
  'var(--prism-warning)',
];

interface UniversalChartRendererProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

export const UniversalChartRenderer: React.FC<UniversalChartRendererProps> = ({
  widget,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 340, height: 180 });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [drillPath, setDrillPath] = useState<DrillStep[]>([]);

  const { tables } = useCatalogStore();
  const { activeFilters, toggleFilter } = useFilterStore();
  const { measures, formatMetricValue, compileMeasureToSql } = useMeasureStore();
  const { relationships } = useRelationshipStore();

  const assignedMeasure = widget.measureId ? measures[widget.measureId] : undefined;

  // ResizeObserver for responsive layout
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 40 && height > 40) {
          setSize({ width: Math.round(width), height: Math.round(height) });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Determine effective widget configuration
  const config = useMemo<WidgetConfig>(() => {
    if (widget.config) return widget.config;

    // Smart default fallback based on legacy widget IDs
    const defaultTable = tables[0]?.name || 'fact_tasks';
    if (widget.id.startsWith('kpi')) {
      return {
        chartType: 'kpi',
        table: defaultTable,
        metricField: 'burn_rate',
        aggregation: 'SUM',
        format: 'number',
      };
    }
    if (widget.id.startsWith('burndown')) {
      return {
        chartType: 'bar',
        table: defaultTable,
        dimensionField: 'dim_projects.project_name',
        metricField: 'task_id',
        aggregation: 'COUNT',
      };
    }
    if (widget.id.startsWith('radar')) {
      return {
        chartType: 'radar',
        table: defaultTable,
        dimensionField: 'orbit_level',
        metricField: 'task_id',
        aggregation: 'COUNT',
      };
    }
    if (widget.id.startsWith('grid') || widget.id.startsWith('table')) {
      return {
        chartType: 'table',
        table: defaultTable,
        limit: 50,
      };
    }

    return {
      chartType: 'bar',
      table: defaultTable,
      dimensionField: tables[0]?.columns[1]?.name || 'category',
      metricField: tables[0]?.columns[0]?.name || 'id',
      aggregation: 'COUNT',
    };
  }, [widget, tables]);

  // Hierarchical Drill-Down Target Grain Resolver
  const getNextDrillTarget = useCallback(
    (
      currentDim: string,
      currentDateTrunc?: DateTruncInterval
    ): { dimensionField: string; dateTrunc?: DateTruncInterval } | null => {
      // 1. Temporal Progression: YEAR -> QUARTER -> MONTH -> DAY
      const isDateCol =
        currentDateTrunc !== undefined ||
        /date|time|day|month|year|created|cycle|order_date/i.test(currentDim);

      if (isDateCol) {
        if (!currentDateTrunc || currentDateTrunc === 'YEAR') {
          return { dimensionField: currentDim, dateTrunc: 'QUARTER' };
        }
        if (currentDateTrunc === 'QUARTER') {
          return { dimensionField: currentDim, dateTrunc: 'MONTH' };
        }
        if (currentDateTrunc === 'MONTH') {
          return { dimensionField: currentDim, dateTrunc: 'DAY' };
        }
      }

      // 2. Categorical Progression: Find next string column in the base table
      const tableObj = tables.find((t) => t.name === (config.table || tables[0]?.name));
      if (tableObj) {
        const drilledCols = [
          config.dimensionField,
          ...drillPath.map((d) => d.dimensionField),
        ].filter(Boolean);

        const nextCol = tableObj.columns.find(
          (c) =>
            (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
            !drilledCols.includes(c.name) &&
            !/id$|_id$/i.test(c.name)
        );

        if (nextCol) {
          return { dimensionField: nextCol.name };
        }
      }

      return null;
    },
    [config.dimensionField, config.table, drillPath, tables]
  );

  // Active Dimension and DateTrunc taking DrillPath into account
  const { effectiveDimensionField, effectiveDateTrunc } = useMemo(() => {
    if (drillPath.length === 0) {
      return {
        effectiveDimensionField: config.dimensionField || 'status',
        effectiveDateTrunc: config.dateTrunc,
      };
    }

    const lastStep = drillPath[drillPath.length - 1];
    const nextTarget = getNextDrillTarget(lastStep.dimensionField, lastStep.dateTrunc);
    if (nextTarget) {
      return {
        effectiveDimensionField: nextTarget.dimensionField,
        effectiveDateTrunc: nextTarget.dateTrunc,
      };
    }

    return {
      effectiveDimensionField: lastStep.dimensionField,
      effectiveDateTrunc: lastStep.dateTrunc,
    };
  }, [config.dimensionField, config.dateTrunc, drillPath, getNextDrillTarget]);

  const handleDrillDown = (clickedLabel: string) => {
    if (config.chartType === 'kpi' || config.chartType === 'table') return;
    const nextTarget = getNextDrillTarget(effectiveDimensionField, effectiveDateTrunc);
    if (!nextTarget) return;

    setDrillPath((prev) => [
      ...prev,
      {
        dimensionField: effectiveDimensionField,
        dateTrunc: effectiveDateTrunc,
        filterValue: clickedLabel,
        label: String(clickedLabel),
      },
    ]);
  };

  const handleDrillUp = () => {
    setDrillPath((prev) => prev.slice(0, -1));
  };

  const handleDrillToLevel = (levelIndex: number) => {
    setDrillPath((prev) => prev.slice(0, levelIndex));
  };

  // Build dynamic QuerySpec based on config and active Constellation relationships
  const querySpec = useMemo<QuerySpec>(() => {
    const table = config.table || tables[0]?.name || 'fact_tasks';

    // Helper to resolve join between base table and any target table using Constellation relationships (supports multi-hop / Snowflake)
    const resolveDynamicJoins = (targetTable?: string) => {
      if (!targetTable || targetTable === table) return undefined;
      const chain = resolveJoinChain(table, targetTable, relationships);
      if (chain.length > 0) {
        return chain.map((j) => ({
          table: j.table,
          fromTable: j.fromTable,
          on: j.on,
          type: j.type,
        }));
      }
      return undefined;
    };

    // 1. Table view: raw rows
    if (config.chartType === 'table') {
      const joins = resolveDynamicJoins('dim_projects');
      return {
        table,
        joins,
        limit: config.limit || 50,
      };
    }

    // 2. KPI view: single aggregate or custom Vault measure
    if (config.chartType === 'kpi') {
      if (assignedMeasure) {
        return {
          table: assignedMeasure.baseTable || table,
          measures: [{ sqlExpression: compileMeasureToSql(assignedMeasure), alias: 'metric_val' }],
        };
      }
      const metricCol = config.metricField || 'task_id';
      const agg = config.aggregation || 'SUM';
      return {
        table,
        measures: [{ field: metricCol, aggregation: agg as any, alias: 'metric_val' }],
      };
    }

    // 3. Grouped visual charts (bar, line, area, donut, radar)
    const dimCol = effectiveDimensionField || 'status';
    const dimTable = dimCol.includes('.') ? dimCol.split('.')[0] : undefined;
    const joins = resolveDynamicJoins(dimTable);

    const dimensionItem = effectiveDateTrunc
      ? { field: dimCol, dateTrunc: effectiveDateTrunc, alias: dimCol }
      : dimCol;

    const measureItem = assignedMeasure
      ? { sqlExpression: compileMeasureToSql(assignedMeasure), alias: 'metric_val' }
      : { field: config.metricField || 'task_id', aggregation: (config.aggregation || 'COUNT') as any, alias: 'metric_val' };

    // Compile hierarchical drill filters
    const drillFilters: QueryFilter[] = drillPath.map((step) => {
      const stepDim = step.dimensionField;
      const stepTable = stepDim.includes('.') ? stepDim.split('.')[0] : table;
      const stepCol = stepDim.includes('.') ? stepDim.split('.').pop()! : stepDim;
      return {
        field: stepDim,
        table: stepTable,
        column: stepCol,
        operator: 'EQUALS',
        values: [step.filterValue],
      };
    });

    return {
      table,
      joins,
      dimensions: [dimensionItem],
      measures: [measureItem],
      filters: drillFilters.length > 0 ? drillFilters : undefined,
      orderBy: (() => {
        const isProgressive =
          config.chartType === 'line' ||
          config.chartType === 'area' ||
          effectiveDateTrunc !== undefined ||
          /date|time|day|month|year|created|cycle|order_date/i.test(dimCol);

        const effectiveSortBy = config.sortBy || (isProgressive ? 'dimension' : 'metric');
        const defaultDirection = effectiveSortBy === 'dimension' ? 'ASC' : 'DESC';
        const effectiveSortDir = config.sortDirection || defaultDirection;

        return [{
          field: effectiveSortBy === 'dimension' ? dimCol : 'metric_val',
          direction: effectiveSortDir,
        }];
      })(),
      limit: config.limit || 20,
    };
  }, [
    config,
    tables,
    assignedMeasure,
    relationships,
    compileMeasureToSql,
    effectiveDimensionField,
    effectiveDateTrunc,
    drillPath,
  ]);

  const { rows, latencyMs, error } = useWidgetQuery(widget.id, querySpec);

  // Helper to format values
  const formatValue = (num: number): string => {
    if (assignedMeasure) {
      return formatMetricValue(num, assignedMeasure.format);
    }
    if (isNaN(num)) return '0';
    if (config.format === 'currency') {
      return `$${num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }
    if (config.format === 'percentage') {
      return `${num.toFixed(1)}%`;
    }
    return num.toLocaleString();
  };

  // Helper to format compact axis labels (e.g., 1.5k, 2M)
  const formatAxisValue = (num: number): string => {
    if (isNaN(num)) return '0';
    const abs = Math.abs(num);
    if (abs >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (abs >= 1_000) {
      return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    if (Number.isInteger(num)) {
      return num.toString();
    }
    return num.toFixed(1);
  };

  // Cross filter toggle
  const handleSliceClick = (dimVal: string) => {
    const dimField = config.dimensionField || 'category';
    const targetTable = dimField.includes('.') ? dimField.split('.')[0] : config.table;
    const targetCol = dimField.includes('.') ? dimField.split('.').pop()! : dimField;
    toggleFilter(widget.id, targetTable, targetCol, dimVal);
  };

  // Surface DuckDB compilation & execution errors gracefully
  if (error) {
    return (
      <div ref={containerRef} className="h-full w-full flex flex-col items-center justify-center p-3 text-center font-mono select-none">
        <AlertTriangle className="w-5 h-5 text-[var(--prism-danger)] mb-1.5 opacity-90 animate-pulse" />
        <span className="text-[11px] font-bold text-[var(--prism-danger)] tracking-wide uppercase">Query Failed</span>
        <span className="text-[10px] text-[var(--plx-text-muted)] line-clamp-3 mt-1 max-w-[90%] bg-[var(--plx-surface)]/60 px-2 py-1 rounded border border-[var(--plx-border)] break-all" title={error}>
          {error}
        </span>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 1: KPI CARD
  // ----------------------------------------------------
  if (config.chartType === 'kpi') {
    const val = Number(rows[0]?.metric_val) || 0;
    return (
      <div ref={containerRef} className="h-full w-full flex flex-col justify-between p-1 select-none">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--plx-text-muted)]">
            <Zap className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span className="truncate">
              {assignedMeasure
                ? `${assignedMeasure.name} [${assignedMeasure.type.toUpperCase()}]`
                : `${config.aggregation || 'SUM'}(${config.metricField || 'val'})`}
            </span>
          </div>
          <span className="font-mono text-[9px] text-[var(--plx-text-muted)] opacity-70">
            {latencyMs.toFixed(2)}ms
          </span>
        </div>

        <div className="my-auto py-2">
          <div className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[var(--plx-text)] flex items-baseline gap-1">
            <span>{config.prefix || ''}</span>
            <span>{formatValue(val)}</span>
            <span>{config.suffix || ''}</span>
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--plx-text-muted)] font-mono">
            <span className="inline-flex items-center text-[var(--prism-success)] font-semibold text-[11px]">
              <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />
              Active Metric
            </span>
            <span>•</span>
            <span className="truncate">{assignedMeasure?.baseTable || config.table}</span>
          </div>
          {assignedMeasure?.description && (
            <div className="text-[10px] text-[var(--plx-text-muted)] font-mono mt-1 line-clamp-1 opacity-80" title={assignedMeasure.description}>
              {assignedMeasure.description}
            </div>
          )}
        </div>

        {/* Mini SVG Sparkline */}
        <div className="h-8 w-full shrink-0 opacity-80">
          <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 24">
            <path
              d="M 0 18 Q 25 8, 50 14 T 100 4"
              fill="none"
              stroke="var(--prism-primary)"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 2: BAR CHART
  // ----------------------------------------------------
  if (config.chartType === 'bar') {
    const filterKey = config.dimensionField?.includes('.')
      ? config.dimensionField
      : `${config.table}.${config.dimensionField || ''}`;

    const maxVal = Math.max(...rows.map((r) => Number(r.metric_val) || 0), 1);
    const midVal = maxVal / 2;

    return (
      <div ref={containerRef} className="h-full w-full flex flex-col justify-between select-none">
        {/* Chart Header Info */}
        <div className="flex items-center justify-between text-xs shrink-0 mb-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--plx-text-muted)] min-w-0">
            <BarChart3 className="w-3.5 h-3.5 text-[var(--prism-secondary)] shrink-0" />
            <span className="truncate">
              {assignedMeasure
                ? `${assignedMeasure.name} by ${effectiveDimensionField}`
                : `${effectiveDimensionField} vs ${config.aggregation}(${config.metricField})`}
            </span>
            {drillPath.length > 0 ? (
              <span className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] font-bold shrink-0">
                DRILLED
              </span>
            ) : Boolean(getNextDrillTarget(effectiveDimensionField, effectiveDateTrunc)) ? (
              <span title="Hierarchical drill-down available (double-click to drill)" className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] font-medium shrink-0 cursor-help">
                DRILLABLE
              </span>
            ) : null}
          </div>
          <span className="font-mono text-[9px] text-[var(--plx-text-muted)] opacity-70 shrink-0">
            {rows.length} items • {latencyMs.toFixed(2)}ms
          </span>
        </div>

        {/* Hierarchical Drill-Down Breadcrumbs / Drill-Up Banner */}
        {drillPath.length > 0 && (
          <div className="flex items-center gap-1.5 py-1 px-2 mb-1 rounded-lg bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/30 text-[10px] font-mono text-[var(--prism-primary)] animate-in fade-in duration-100 shrink-0">
            <button
              type="button"
              onClick={handleDrillUp}
              title="Drill up to previous hierarchy grain"
              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-[9px] hover:opacity-90 transition-opacity cursor-pointer shadow-xs shrink-0"
            >
              <ArrowLeft className="w-2.5 h-2.5 stroke-[3]" />
              <span>Drill Up</span>
            </button>

            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              <button
                type="button"
                onClick={() => handleDrillToLevel(0)}
                className="hover:underline text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] truncate cursor-pointer"
              >
                {config.dimensionField}
              </button>
              {drillPath.map((step, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-2.5 h-2.5 opacity-50 shrink-0" />
                  <button
                    type="button"
                    onClick={() => handleDrillToLevel(idx + 1)}
                    className={`hover:underline truncate cursor-pointer ${
                      idx === drillPath.length - 1
                        ? 'font-bold text-[var(--prism-primary)]'
                        : 'text-[var(--plx-text-muted)]'
                    }`}
                  >
                    {step.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* Axis Indication Subtitle / Live Hover Inspector */}
        <div className="flex items-center justify-between text-[9px] font-mono text-[var(--plx-text-muted)] px-1 mb-1 opacity-80 shrink-0 min-h-[14px]">
          {hoveredIdx !== null && rows[hoveredIdx] ? (
            <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold animate-in fade-in duration-75">
              <span>▶</span>
              <span className="text-[var(--plx-text)] truncate max-w-[150px]">
                {String(rows[hoveredIdx][effectiveDimensionField || ''] ?? rows[hoveredIdx][(effectiveDimensionField || '').split('.').pop()!] ?? `Row ${hoveredIdx + 1}`)}:
              </span>
              <span className="text-[var(--prism-primary)] font-bold text-[10px]">
                {formatValue(Number(rows[hoveredIdx].metric_val) || 0)}
              </span>
            </div>
          ) : (
            <>
              <span>Y: {config.aggregation || 'COUNT'}({config.metricField || 'val'})</span>
              <span className="flex items-center gap-1">
                <span>X: {effectiveDimensionField}</span>
                <span className="opacity-60 text-[8px] hidden sm:inline">(double-click bar to drill)</span>
              </span>
            </>
          )}
        </div>

        {/* Main Bar Chart Body with Left Y-Axis */}
        <div className="flex-1 w-full flex items-stretch gap-2 pb-1 relative min-h-0">
          {/* Left Y-Axis Scale Rail */}
          <div className="w-8 h-full flex flex-col justify-between items-end pb-6 pr-1.5 font-mono text-[9px] text-[var(--plx-text-muted)] select-none shrink-0 border-r border-[var(--plx-border)]">
            <span>{formatAxisValue(maxVal)}</span>
            <span>{formatAxisValue(midVal)}</span>
            <span>0</span>
          </div>

          {/* Chart Area with Gridlines & Bars */}
          <div className="flex-1 h-full flex flex-col justify-between relative min-h-0 pr-1">
            {/* Background Dashed Gridlines */}
            <div className="absolute inset-x-0 top-1 bottom-6 flex flex-col justify-between pointer-events-none opacity-25">
              <div className="w-full border-b border-dashed border-[var(--plx-border)]" />
              <div className="w-full border-b border-dashed border-[var(--plx-border)]" />
              <div className="w-full border-b border-dashed border-[var(--plx-border)]" />
            </div>

            {/* Bars Flex Row */}
            <div className="flex-1 w-full flex items-end gap-2 relative min-h-0 z-10 border-b border-[var(--plx-border)]">
              {rows.map((r, idx) => {
                const fieldKey = effectiveDimensionField || '';
                const shortKey = fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey;
                const rawLabel = String(r[fieldKey] ?? r[shortKey] ?? `Row ${idx + 1}`);
                const val = Number(r.metric_val) || 0;
                const isHovered = hoveredIdx === idx;
                const isSelected = Boolean(activeFilters[filterKey]?.values.some((v) => String(v) === rawLabel));
                const barColor = BAR_COLORS[idx % BAR_COLORS.length];
                const pct = Math.min(100, Math.max(4, Math.round((val / maxVal) * 100)));

                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => handleSliceClick(rawLabel)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      handleDrillDown(rawLabel);
                    }}
                    title={`${rawLabel}: ${formatValue(val)} (Double-click to drill down • Click to filter)`}
                    className="flex-1 min-w-[24px] max-w-[60px] h-full flex flex-col justify-end items-center group cursor-pointer relative"
                  >
                    {/* Tooltip Pill directly above bar */}
                    {isHovered && (
                      <div className="absolute bottom-[calc(100%+6px)] z-50 px-2 py-1 rounded-md bg-[var(--plx-surface)]/95 backdrop-blur-md border border-[var(--prism-primary)] shadow-2xl text-[10px] font-mono text-[var(--plx-text)] pointer-events-none whitespace-nowrap flex flex-col items-center gap-0.5 animate-in fade-in duration-75">
                        <span className="text-[9px] text-[var(--plx-text-muted)] truncate max-w-[120px]">{rawLabel}</span>
                        <span className="text-xs font-bold text-[var(--prism-primary)]">{formatValue(val)}</span>
                        <span className="text-[8px] text-[var(--prism-secondary)] font-normal">Double-click to drill down</span>
                      </div>
                    )}

                    {/* Metric value on top of bar */}
                    <span className="text-[9px] font-mono font-semibold text-[var(--plx-text-muted)] group-hover:text-[var(--plx-text)] mb-1 transition-colors">
                      {formatAxisValue(val)}
                    </span>

                    {/* Bar */}
                    <div
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isSelected ? 'var(--prism-primary)' : barColor,
                      }}
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        isSelected
                          ? 'ring-2 ring-[var(--prism-primary)] shadow-lg shadow-[var(--prism-primary)]/30 opacity-100'
                          : isHovered
                          ? 'opacity-100 shadow-md shadow-black/40 ring-1 ring-[var(--prism-primary)]'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-Axis Labels Row */}
            <div className="h-5 w-full flex items-center gap-2 z-10 pt-1">
              {rows.map((r, idx) => {
                const fieldKey = effectiveDimensionField || '';
                const shortKey = fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey;
                const rawLabel = String(r[fieldKey] ?? r[shortKey] ?? `Row ${idx + 1}`);

                return (
                  <div
                    key={idx}
                    title={rawLabel}
                    className="flex-1 min-w-[24px] max-w-[60px] text-center text-[9px] font-mono text-[var(--plx-text-muted)] truncate px-0.5 group-hover:text-[var(--plx-text)] transition-colors"
                  >
                    {rawLabel}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 3: LINE / AREA CHART
  // ----------------------------------------------------
  if (config.chartType === 'line' || config.chartType === 'area') {
    const isArea = config.chartType === 'area';
    const maxVal = Math.max(...rows.map((r) => Number(r.metric_val) || 0), 1);
    const midVal = maxVal / 2;

    const padLeft = 38;
    const padRight = 16;
    const padTop = 14;
    const padBottom = 26;

    const svgW = Math.max(120, size.width);
    const svgH = Math.max(80, size.height - 48);

    const plotW = Math.max(40, svgW - padLeft - padRight);
    const plotH = Math.max(30, svgH - padTop - padBottom);

    const points = rows.map((r, idx) => {
      const x = rows.length > 1
        ? padLeft + (idx / (rows.length - 1)) * plotW
        : padLeft + plotW / 2;
      const val = Number(r.metric_val) || 0;
      const y = padTop + plotH - ((val / maxVal) * plotH);
      const fieldKey = effectiveDimensionField || '';
      const shortKey = fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey;
      const rawLabel = String(r[fieldKey] ?? r[shortKey] ?? `Pt ${idx + 1}`);
      return { x, y, val, label: rawLabel };
    });

    const pathD = points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, '');

    const areaD = points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : '';

    // X-axis label spacing (show at most 6 labels to avoid text overlap)
    const step = Math.max(1, Math.ceil(points.length / 6));
    const shouldShowXLabel = (idx: number) => {
      if (points.length <= 6) return true;
      return idx === 0 || idx === points.length - 1 || idx % step === 0;
    };

    const formatXAxisLabel = (raw: string): string => {
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
        return raw.substring(5);
      }
      if (/^\d{8}$/.test(raw)) {
        return `${raw.substring(4, 6)}/${raw.substring(6, 8)}`;
      }
      if (raw.length > 10) {
        return `${raw.substring(0, 9)}…`;
      }
      return raw;
    };

    return (
      <div ref={containerRef} className="h-full w-full flex flex-col justify-between select-none">
        {/* Chart Header */}
        <div className="flex items-center justify-between text-xs shrink-0 mb-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--plx-text-muted)] min-w-0">
            <TrendingUp className="w-3.5 h-3.5 text-[var(--prism-primary)] shrink-0" />
            <span className="truncate">{effectiveDimensionField} Trend</span>
            {drillPath.length > 0 ? (
              <span className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] font-bold shrink-0">
                DRILLED
              </span>
            ) : Boolean(getNextDrillTarget(effectiveDimensionField, effectiveDateTrunc)) ? (
              <span title="Hierarchical drill-down available (double-click to drill)" className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] font-medium shrink-0 cursor-help">
                DRILLABLE
              </span>
            ) : null}
          </div>
          <span className="font-mono text-[9px] text-[var(--plx-text-muted)] opacity-70 shrink-0">
            {rows.length} pts • {latencyMs.toFixed(2)}ms
          </span>
        </div>

        {/* Hierarchical Drill-Down Breadcrumbs / Drill-Up Banner */}
        {drillPath.length > 0 && (
          <div className="flex items-center gap-1.5 py-1 px-2 mb-1 rounded-lg bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/30 text-[10px] font-mono text-[var(--prism-primary)] animate-in fade-in duration-100 shrink-0">
            <button
              type="button"
              onClick={handleDrillUp}
              title="Drill up to previous hierarchy grain"
              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-[9px] hover:opacity-90 transition-opacity cursor-pointer shadow-xs shrink-0"
            >
              <ArrowLeft className="w-2.5 h-2.5 stroke-[3]" />
              <span>Drill Up</span>
            </button>

            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              <button
                type="button"
                onClick={() => handleDrillToLevel(0)}
                className="hover:underline text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] truncate cursor-pointer"
              >
                {config.dimensionField}
              </button>
              {drillPath.map((step, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-2.5 h-2.5 opacity-50 shrink-0" />
                  <button
                    type="button"
                    onClick={() => handleDrillToLevel(idx + 1)}
                    className={`hover:underline truncate cursor-pointer ${
                      idx === drillPath.length - 1
                        ? 'font-bold text-[var(--prism-primary)]'
                        : 'text-[var(--plx-text-muted)]'
                    }`}
                  >
                    {step.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* Axis Indication Subtitle / Live Hover Inspector */}
        <div className="flex items-center justify-between text-[9px] font-mono text-[var(--plx-text-muted)] px-1 mb-1 opacity-80 shrink-0 min-h-[14px]">
          {hoveredIdx !== null && points[hoveredIdx] ? (
            <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold animate-in fade-in duration-75">
              <span>▶</span>
              <span className="text-[var(--plx-text)] truncate max-w-[150px]">
                {points[hoveredIdx].label}:
              </span>
              <span className="text-[var(--prism-primary)] font-bold text-[10px]">
                {formatValue(points[hoveredIdx].val)}
              </span>
              <span className="text-[8px] text-[var(--plx-text-muted)] font-normal">
                ({config.aggregation || 'SUM'})
              </span>
            </div>
          ) : (
            <>
              <span>Y: {config.aggregation || 'COUNT'}({config.metricField || 'val'})</span>
              <span className="flex items-center gap-1">
                <span>X: {effectiveDimensionField}</span>
                <span className="opacity-60 text-[8px] hidden sm:inline">(double-click point to drill)</span>
              </span>
            </>
          )}
        </div>

        {/* SVG with full X and Y axes */}
        <div className="flex-1 w-full relative min-h-0">
          <svg className="w-full h-full" viewBox={`0 0 ${svgW} ${svgH}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id={`grad-${widget.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--prism-primary)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--prism-primary)" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y-Axis Ticks */}
            {[
              { val: maxVal, y: padTop },
              { val: midVal, y: padTop + plotH / 2 },
              { val: 0, y: padTop + plotH },
            ].map((tick, tIdx) => (
              <g key={tIdx}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={padLeft + plotW}
                  y2={tick.y}
                  stroke="var(--plx-border)"
                  strokeDasharray="3 3"
                  opacity={0.35}
                />
                <text
                  x={padLeft - 6}
                  y={tick.y + 3}
                  textAnchor="end"
                  fill="var(--plx-text-muted)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {formatAxisValue(tick.val)}
                </text>
              </g>
            ))}

            {/* Vertical Y-Axis Line */}
            <line
              x1={padLeft}
              y1={padTop}
              x2={padLeft}
              y2={padTop + plotH}
              stroke="var(--plx-border)"
              opacity={0.6}
            />

            {/* Horizontal X-Axis Baseline */}
            <line
              x1={padLeft}
              y1={padTop + plotH}
              x2={padLeft + plotW}
              y2={padTop + plotH}
              stroke="var(--plx-border)"
              opacity={0.6}
            />

            {/* Area Fill */}
            {isArea && areaD && (
              <path d={areaD} fill={`url(#grad-${widget.id})`} />
            )}

            {/* Main Trend Line */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="var(--prism-primary)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Crosshair vertical guide line on hover */}
            {hoveredIdx !== null && points[hoveredIdx] && (
              <line
                x1={points[hoveredIdx].x}
                y1={padTop}
                x2={points[hoveredIdx].x}
                y2={padTop + plotH}
                stroke="var(--prism-primary)"
                strokeDasharray="2 2"
                opacity={0.7}
              />
            )}

            {/* X-Axis Ticks & Labels */}
            {points.map((p, idx) => {
              if (!shouldShowXLabel(idx)) return null;
              return (
                <g key={`x-${idx}`}>
                  <line
                    x1={p.x}
                    y1={padTop + plotH}
                    x2={p.x}
                    y2={padTop + plotH + 4}
                    stroke="var(--plx-border)"
                    opacity={0.7}
                  />
                  <text
                    x={p.x}
                    y={padTop + plotH + 15}
                    textAnchor="middle"
                    fill="var(--plx-text-muted)"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {formatXAxisLabel(p.label)}
                  </text>
                </g>
              );
            })}

            {/* Interactive Data Points */}
            {points.map((p, idx) => {
              const isHov = hoveredIdx === idx;
              return (
                <g key={`pt-${idx}`}>
                  {isHov && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={7}
                      fill="none"
                      stroke="var(--prism-primary)"
                      strokeWidth="1.5"
                      opacity={0.5}
                    />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHov ? 5 : 3.5}
                    fill="var(--plx-surface)"
                    stroke="var(--prism-primary)"
                    strokeWidth="2"
                    className="pointer-events-none transition-all duration-150"
                  />
                </g>
              );
            })}

            {/* Full-height invisible hit-test columns for effortless hover interaction */}
            {points.map((p, idx) => {
              const colW = Math.max(16, plotW / Math.max(1, points.length));
              return (
                <rect
                  key={`hit-${idx}`}
                  x={p.x - colW / 2}
                  y={padTop}
                  width={colW}
                  height={plotH + 20}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => handleSliceClick(p.label)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleDrillDown(p.label);
                  }}
                >
                  <title>{`${p.label}: ${formatValue(p.val)} (Double-click to drill down • Click to filter)`}</title>
                </rect>
              );
            })}
          </svg>

          {/* Floating Hover Indicator Tooltip */}
          {hoveredIdx !== null && points[hoveredIdx] && (
            <div
              style={{
                left: `${Math.min(svgW - 80, Math.max(80, points[hoveredIdx].x))}px`,
                top: points[hoveredIdx].y < 55
                  ? `${points[hoveredIdx].y + 14}px`
                  : `${points[hoveredIdx].y - 42}px`,
              }}
              className="absolute -translate-x-1/2 z-40 px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)]/95 backdrop-blur-md border border-[var(--prism-primary)] shadow-2xl text-[11px] font-mono text-[var(--plx-text)] pointer-events-none whitespace-nowrap flex flex-col gap-0.5 animate-in fade-in duration-75"
            >
              <div className="text-[9px] text-[var(--plx-text-muted)] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)]" />
                <span className="truncate max-w-[130px] font-semibold text-[var(--plx-text)]">{points[hoveredIdx].label}</span>
              </div>
              <div className="text-xs font-bold text-[var(--prism-primary)] flex items-baseline gap-1">
                <span>{formatValue(points[hoveredIdx].val)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 4: DONUT / PIE CHART
  // ----------------------------------------------------
  if (config.chartType === 'donut') {
    const total = rows.reduce((acc, r) => acc + (Number(r.metric_val) || 0), 0);
    const radius = 80;
    const innerRadius = 50;

    const colors = [
      'var(--prism-primary)',
      'var(--prism-secondary)',
      '#10b981',
      '#f59e0b',
      '#ec4899',
      '#8b5cf6',
      '#06b6d4',
    ];

    let startAngle = -Math.PI / 2;
    const slices = rows.slice(0, 7).map((r, idx) => {
      const val = Number(r.metric_val) || 0;
      const percent = total > 0 ? val / total : 0;
      const angle = percent * Math.PI * 2;
      // Prevent full-circle collapse in SVG arc when angle approaches 2*PI
      const clampedAngle = Math.min(angle, Math.PI * 2 * 0.9999);
      const endAngle = startAngle + clampedAngle;

      const x1 = radius * Math.cos(startAngle);
      const y1 = radius * Math.sin(startAngle);
      const x2 = radius * Math.cos(endAngle);
      const y2 = radius * Math.sin(endAngle);

      const ix1 = innerRadius * Math.cos(endAngle);
      const iy1 = innerRadius * Math.sin(endAngle);
      const ix2 = innerRadius * Math.cos(startAngle);
      const iy2 = innerRadius * Math.sin(startAngle);

      const largeArc = clampedAngle > Math.PI ? 1 : 0;

      const pathData = `
        M ${x1} ${y1}
        A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}
        L ${ix1} ${iy1}
        A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2}
        Z
      `;

      const fieldKey = effectiveDimensionField || '';
      const shortKey = fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey;
      const sliceData = {
        pathData,
        label: String(r[fieldKey] ?? r[shortKey] ?? `Part ${idx + 1}`),
        val,
        percent: Math.round(percent * 100),
        color: colors[idx % colors.length],
      };

      startAngle = endAngle;
      return sliceData;
    });

    return (
      <div ref={containerRef} className="h-full w-full flex flex-col justify-between select-none">
        <div className="flex items-center justify-between text-xs shrink-0 mb-1">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--plx-text-muted)] min-w-0">
            <PieIcon className="w-3.5 h-3.5 text-[#ec4899] shrink-0" />
            <span className="truncate">{effectiveDimensionField} Breakdown</span>
            {drillPath.length > 0 ? (
              <span className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] font-bold shrink-0">
                DRILLED
              </span>
            ) : Boolean(getNextDrillTarget(effectiveDimensionField, effectiveDateTrunc)) ? (
              <span title="Hierarchical drill-down available (double-click to drill)" className="px-1 py-0.2 rounded text-[8px] bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] font-medium shrink-0 cursor-help">
                DRILLABLE
              </span>
            ) : null}
          </div>
          <span className="font-mono text-[9px] text-[var(--plx-text-muted)] opacity-70 shrink-0">
            Total: {formatValue(total)}
          </span>
        </div>

        {/* Hierarchical Drill-Down Breadcrumbs / Drill-Up Banner */}
        {drillPath.length > 0 && (
          <div className="flex items-center gap-1.5 py-1 px-2 mb-1 rounded-lg bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/30 text-[10px] font-mono text-[var(--prism-primary)] animate-in fade-in duration-100 shrink-0">
            <button
              type="button"
              onClick={handleDrillUp}
              title="Drill up to previous hierarchy grain"
              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-[9px] hover:opacity-90 transition-opacity cursor-pointer shadow-xs shrink-0"
            >
              <ArrowLeft className="w-2.5 h-2.5 stroke-[3]" />
              <span>Drill Up</span>
            </button>

            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              <button
                type="button"
                onClick={() => handleDrillToLevel(0)}
                className="hover:underline text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] truncate cursor-pointer"
              >
                {config.dimensionField}
              </button>
              {drillPath.map((step, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-2.5 h-2.5 opacity-50 shrink-0" />
                  <button
                    type="button"
                    onClick={() => handleDrillToLevel(idx + 1)}
                    className={`hover:underline truncate cursor-pointer ${
                      idx === drillPath.length - 1
                        ? 'font-bold text-[var(--prism-primary)]'
                        : 'text-[var(--plx-text-muted)]'
                    }`}
                  >
                    {step.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 w-full flex items-center justify-between gap-2 min-h-0">
          {/* Donut SVG with shared coordinate space for ring and center text */}
          <div className="w-[60%] h-full flex items-center justify-center relative min-w-0">
            <svg
              viewBox="-100 -100 200 200"
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full max-h-full aspect-square"
            >
              {slices.length === 0 || total === 0 ? (
                <circle
                  r="65"
                  fill="none"
                  stroke="var(--plx-border)"
                  strokeWidth="28"
                  opacity="0.3"
                />
              ) : (
                slices.map((s, idx) => (
                  <path
                    key={idx}
                    d={s.pathData}
                    fill={s.color}
                    opacity={hoveredIdx === null || hoveredIdx === idx ? 0.95 : 0.35}
                    stroke={hoveredIdx === idx ? 'var(--plx-text)' : 'var(--plx-surface)'}
                    strokeWidth={hoveredIdx === idx ? '2' : '1.5'}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => handleSliceClick(s.label)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      handleDrillDown(s.label);
                    }}
                    className="cursor-pointer transition-opacity duration-150"
                  />
                ))
              )}

              {/* Centered Donut Hole Label & Count — locked to exact (0, 0) origin */}
              <g className="pointer-events-none select-none">
                {hoveredIdx !== null && slices[hoveredIdx] ? (
                  <>
                    <text
                      x="0"
                      y="-10"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--plx-text)"
                      fontSize="15"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {formatValue(slices[hoveredIdx].val)}
                    </text>
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--plx-text-muted)"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {slices[hoveredIdx].label.length > 13
                        ? slices[hoveredIdx].label.slice(0, 12) + '…'
                        : slices[hoveredIdx].label}
                    </text>
                    <text
                      x="0"
                      y="16"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={slices[hoveredIdx].color}
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {slices[hoveredIdx].percent}%
                    </text>
                  </>
                ) : (
                  <>
                    <text
                      x="0"
                      y="-6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--plx-text)"
                      fontSize="18"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {slices.length}
                    </text>
                    <text
                      x="0"
                      y="10"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--plx-text-muted)"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      Categories
                    </text>
                  </>
                )}
              </g>
            </svg>
          </div>

          {/* Legend */}
          <div
            data-scrollable="true"
            onWheel={(e) => e.stopPropagation()}
            className="w-[40%] flex flex-col gap-1 overflow-y-auto overscroll-contain h-full max-h-[160px] pr-1 text-[10px] font-mono"
          >
            {slices.map((s, idx) => (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => handleSliceClick(s.label)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSliceClick(s.label);
                  }
                }}
                className={`flex items-center justify-between p-1 rounded cursor-pointer transition-colors ${
                  hoveredIdx === idx ? 'bg-[var(--plx-surface)]' : 'hover:bg-[var(--plx-surface)]/50'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="truncate text-[var(--plx-text)]">{s.label}</span>
                </div>
                <span className="text-[var(--plx-text-muted)] font-semibold shrink-0">{s.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 5: DATA TABLE / GRID
  // ----------------------------------------------------
  if (config.chartType === 'table') {
    const cols = rows.length > 0 ? Object.keys(rows[0]) : [];

    return (
      <div ref={containerRef} className="h-full w-full flex flex-col justify-between font-mono text-xs select-none">
        <div className="flex items-center justify-between pb-1.5 border-b border-[var(--plx-border)] text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 text-[var(--plx-text)] font-semibold">
            <TableIcon className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>{config.table}</span>
            <span className="text-[9px] text-[var(--plx-text-muted)]">({rows.length} rows)</span>
          </div>
          <span className="text-[9px] text-[var(--plx-text-muted)] opacity-70">
            {latencyMs.toFixed(2)}ms
          </span>
        </div>

        <div
          data-scrollable="true"
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 w-full overflow-auto overscroll-contain mt-1 border border-[var(--plx-border)] rounded-lg min-h-0 bg-[var(--plx-surface)]/30"
        >
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[var(--plx-surface)] border-b border-[var(--plx-border)] z-10">
              <tr>
                {cols.map((c) => (
                  <th key={c} className="p-2 font-semibold text-[var(--plx-text)] truncate max-w-[140px]">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-[var(--plx-border)]/40 hover:bg-[var(--plx-surface)]/60 transition-colors"
                >
                  {cols.map((c) => (
                    <td key={c} className="p-2 truncate max-w-[140px] text-[var(--plx-text-muted)]">
                      {row[c] !== null && row[c] !== undefined ? String(row[c]) : '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDERER 6: DEFAULT RADAR FALLBACK
  // ----------------------------------------------------
  return (
    <div ref={containerRef} className="h-full w-full flex flex-col items-center justify-center p-4 text-center font-mono text-xs text-[var(--plx-text-muted)]">
      <Compass className="w-8 h-8 text-[var(--prism-warning)] mb-2 opacity-80" />
      <span className="font-semibold text-[var(--plx-text)]">{widget.title}</span>
      <span className="text-[10px] opacity-70 mt-1">Configured for {config.chartType}</span>
    </div>
  );
};
