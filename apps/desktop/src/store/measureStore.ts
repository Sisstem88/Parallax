import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { runQuery, type QuerySpec } from '@parallax/query-client';

export type MetricFormat = 'number' | 'currency' | 'percentage' | 'duration';
export type AggregationType = 'SUM' | 'AVG' | 'MIN' | 'MAX' | 'COUNT' | 'COUNT_DISTINCT' | 'MEDIAN';
export type TimeIntelligencePattern =
  | 'MOM_GROWTH'
  | 'YOY_GROWTH'
  | 'YTD'
  | 'MOM_DELTA'
  | 'ROLLING_3M'
  | 'MOVING_AVG_7D'
  | 'MOVING_AVG_30D'
  | 'RUNNING_TOTAL';

export interface TimeIntelligenceConfig {
  pattern: TimeIntelligencePattern;
  dateColumn: string;
  targetMeasureOrColumn?: string;
}

export interface MetricDefinition {
  id: string;
  name: string;
  category: string; // e.g. "Agile Velocity", "Operations", "Finance", "Time Intelligence"
  type: 'visual' | 'sql';
  baseTable: string;
  // Visual tier
  column?: string;
  aggregation?: AggregationType;
  sliceCondition?: string; // e.g. "status = 'DONE'"
  // Time Intelligence tier
  timeIntelligence?: TimeIntelligenceConfig;
  // SQL tier
  sqlExpression?: string; // e.g. "ROUND(COUNT(CASE WHEN status = 'DONE' THEN 1 END)::FLOAT / NULLIF(COUNT(task_id), 0) * 100, 1)"
  format: {
    type: MetricFormat;
    precision: number;
    currencySymbol?: string;
  };
  description?: string;
}

export interface MeasureCatalogState {
  measures: Record<string, MetricDefinition>;
  isDrawerOpen: boolean;
  isEditorOpen: boolean;
  editingMeasureId: string | null;

  // Actions
  addMeasure: (measure: MetricDefinition) => void;
  updateMeasure: (id: string, measure: Partial<MetricDefinition>) => void;
  deleteMeasure: (id: string) => void;
  setDrawerOpen: (open: boolean) => void;
  openEditor: (measureId?: string | null) => void;
  closeEditor: () => void;
  createTimeIntelligenceMeasure: (
    baseMeasureId: string,
    pattern: TimeIntelligencePattern,
    dateColumn?: string
  ) => MetricDefinition | null;
  testMeasure: (
    expression: string,
    baseTable: string,
    type: 'visual' | 'sql'
  ) => Promise<{ sampleValue: any; inferredType: string; executionTimeMs: number; error?: string }>;
  compileMeasureToSql: (measure: MetricDefinition) => string;
  formatMetricValue: (val: any, format: MetricDefinition['format']) => string;
}

export const APOGEE_SAMPLE_MEASURES: Record<string, MetricDefinition> = {
  m_completion_ratio: {
    id: 'm_completion_ratio',
    name: 'Completion Ratio',
    category: 'Apogee Tasks & Sprints',
    type: 'sql',
    baseTable: 'fact_tasks',
    sqlExpression: "ROUND(COUNT(CASE WHEN status = 'DONE' THEN 1 END)::FLOAT / NULLIF(COUNT(task_id), 0) * 100, 1)",
    format: {
      type: 'percentage',
      precision: 1,
    },
    description: 'Percentage of total sprint telemetry tasks fully completed and verified.',
  },
  m_total_burn: {
    id: 'm_total_burn',
    name: 'Total Mission Burn',
    category: 'Apogee Tasks & Sprints',
    type: 'visual',
    baseTable: 'fact_tasks',
    column: 'burn_rate',
    aggregation: 'SUM',
    format: {
      type: 'number',
      precision: 1,
    },
    description: 'Sum of all completed and in-flight story point burn rates.',
  },
  m_critical_count: {
    id: 'm_critical_count',
    name: 'P1 Critical Incidents',
    category: 'Apogee Tasks & Sprints',
    type: 'visual',
    baseTable: 'fact_tasks',
    column: 'task_id',
    aggregation: 'COUNT',
    sliceCondition: 'priority = 1',
    format: {
      type: 'number',
      precision: 0,
    },
    description: 'Number of priority 1 orbital telemetry anomalies detected.',
  },
  m_orbital_velocity: {
    id: 'm_orbital_velocity',
    name: 'Orbital Velocity',
    category: 'Apogee Orbits & Focus',
    type: 'sql',
    baseTable: 'fact_tasks',
    sqlExpression: 'ROUND(SUM(burn_rate) / NULLIF(COUNT(DISTINCT date_key), 0), 1)',
    format: {
      type: 'number',
      precision: 1,
    },
    description: 'Average points burned per active cycle across all orbits.',
  },
  m_core_focus: {
    id: 'm_core_focus',
    name: 'Core Focus Allocation',
    category: 'Apogee Orbits & Focus',
    type: 'sql',
    baseTable: 'fact_tasks',
    sqlExpression: "ROUND(COUNT(CASE WHEN orbit_level = 'Core' THEN 1 END)::FLOAT / NULLIF(COUNT(task_id), 0) * 100, 1)",
    format: {
      type: 'percentage',
      precision: 1,
    },
    description: 'Proportion of mission workload committed to Core orbit priorities.',
  },
  m_blocker_drag: {
    id: 'm_blocker_drag',
    name: 'Gravitational Blocker Drag',
    category: 'Apogee Orbits & Focus',
    type: 'visual',
    baseTable: 'fact_tasks',
    column: 'burn_rate',
    aggregation: 'SUM',
    sliceCondition: "status = 'BLOCKED'",
    format: {
      type: 'number',
      precision: 1,
    },
    description: 'Total velocity points trapped in blocked or unresolved states.',
  },
  m_active_cores: {
    id: 'm_active_cores',
    name: 'Active Strategic Cores',
    category: 'Apogee Cores & Projects',
    type: 'visual',
    baseTable: 'dim_projects',
    column: 'project_id',
    aggregation: 'COUNT',
    format: {
      type: 'number',
      precision: 0,
    },
    description: 'Number of active operational cores and mission projects.',
  },
  m_target_velocity: {
    id: 'm_target_velocity',
    name: 'Target Velocity Budget',
    category: 'Apogee Cores & Projects',
    type: 'visual',
    baseTable: 'dim_projects',
    column: 'target_velocity',
    aggregation: 'SUM',
    format: {
      type: 'number',
      precision: 1,
    },
    description: 'Total planned velocity across strategic core objectives.',
  },
};

const INITIAL_MEASURES: Record<string, MetricDefinition> = {};

export const useMeasureStore = create<MeasureCatalogState>()(
  persist(
    (set, get) => ({
      measures: INITIAL_MEASURES,
      isDrawerOpen: false,
      isEditorOpen: false,
      editingMeasureId: null,

      addMeasure: (measure) => {
        set((state) => ({
          measures: {
            ...state.measures,
            [measure.id]: measure,
          },
        }));
      },

      updateMeasure: (id, partial) => {
        set((state) => {
          const existing = state.measures[id];
          if (!existing) return state;
          return {
            measures: {
              ...state.measures,
              [id]: { ...existing, ...partial },
            },
          };
        });
      },

      deleteMeasure: (id) => {
        set((state) => {
          const copy = { ...state.measures };
          delete copy[id];
          return { measures: copy };
        });
      },

      setDrawerOpen: (open) => set({ isDrawerOpen: open }),

      openEditor: (measureId = null) => {
        set({ isEditorOpen: true, editingMeasureId: measureId });
      },

      closeEditor: () => {
        set({ isEditorOpen: false, editingMeasureId: null });
      },

      createTimeIntelligenceMeasure: (baseMeasureId, pattern, customDateCol) => {
        const baseMeasure = get().measures[baseMeasureId];
        if (!baseMeasure) return null;

        const dateCol = customDateCol || 'order_date';
        const baseCol = baseMeasure.column || 'total_amount';
        const agg = baseMeasure.aggregation || 'SUM';
        const baseAgg = `${agg}(${baseCol})`;

        let patternName = '';
        let sql = '';
        let format: MetricDefinition['format'] = { type: 'percentage', precision: 1 };
        let desc = '';

        switch (pattern) {
          case 'MOM_GROWTH':
            patternName = `${baseMeasure.name} MoM %`;
            sql = `ROUND((${baseAgg} - LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol}))) / NULLIF(LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol})), 0) * 100, 1)`;
            format = { type: 'percentage', precision: 1 };
            desc = `Month-over-Month percentage change for ${baseMeasure.name} partitioned by ${dateCol}.`;
            break;
          case 'YOY_GROWTH':
            patternName = `${baseMeasure.name} YoY %`;
            sql = `ROUND((${baseAgg} - LAG(${baseAgg}, 12) OVER (ORDER BY date_trunc('month', ${dateCol}))) / NULLIF(LAG(${baseAgg}, 12) OVER (ORDER BY date_trunc('month', ${dateCol})), 0) * 100, 1)`;
            format = { type: 'percentage', precision: 1 };
            desc = `Year-over-Year percentage change for ${baseMeasure.name} compared to 12 months prior.`;
            break;
          case 'YTD':
            patternName = `${baseMeasure.name} YTD`;
            sql = `SUM(${baseAgg}) OVER (PARTITION BY date_part('year', ${dateCol}) ORDER BY date_trunc('month', ${dateCol}) ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`;
            format = baseMeasure.format || { type: 'currency', precision: 0 };
            desc = `Cumulative Year-to-Date running sum for ${baseMeasure.name}.`;
            break;
          case 'MOM_DELTA':
            patternName = `${baseMeasure.name} MoM Delta`;
            sql = `${baseAgg} - LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol}))`;
            format = baseMeasure.format || { type: 'number', precision: 0 };
            desc = `Month-over-Month absolute variance for ${baseMeasure.name}.`;
            break;
          case 'ROLLING_3M':
            patternName = `${baseMeasure.name} 3M Avg`;
            sql = `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('month', ${dateCol}) ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1)`;
            format = baseMeasure.format || { type: 'number', precision: 1 };
            desc = `3-Month Rolling Moving Average for ${baseMeasure.name}.`;
            break;
          case 'MOVING_AVG_7D':
            patternName = `${baseMeasure.name} 7D Moving Avg`;
            sql = `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('day', ${dateCol}) ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1)`;
            format = baseMeasure.format || { type: 'number', precision: 1 };
            desc = `7-Day Rolling Moving Average for ${baseMeasure.name} partitioned by day.`;
            break;
          case 'MOVING_AVG_30D':
            patternName = `${baseMeasure.name} 30D Moving Avg`;
            sql = `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('day', ${dateCol}) ROWS BETWEEN 29 PRECEDING AND CURRENT ROW), 1)`;
            format = baseMeasure.format || { type: 'number', precision: 1 };
            desc = `30-Day Rolling Moving Average for ${baseMeasure.name} partitioned by day.`;
            break;
          case 'RUNNING_TOTAL':
            patternName = `${baseMeasure.name} Running Total`;
            sql = `SUM(${baseAgg}) OVER (ORDER BY ${dateCol} ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`;
            format = baseMeasure.format || { type: 'number', precision: 0 };
            desc = `Cumulative running total for ${baseMeasure.name} across all time.`;
            break;
        }

        const newId = `time_${pattern.toLowerCase()}_${Date.now()}`;
        const newMeasure: MetricDefinition = {
          id: newId,
          name: patternName,
          category: 'Time Intelligence',
          type: 'sql',
          baseTable: baseMeasure.baseTable,
          column: baseMeasure.column,
          aggregation: baseMeasure.aggregation,
          sqlExpression: sql,
          format,
          description: desc,
          timeIntelligence: {
            pattern,
            dateColumn: dateCol,
            targetMeasureOrColumn: baseMeasure.column,
          },
        };

        get().addMeasure(newMeasure);
        return newMeasure;
      },

      compileMeasureToSql: (measure) => {
        if (measure.type === 'sql') {
          let expr = measure.sqlExpression || '0';
          // Resolve any bracket references [Other Measure]
          const allMeasures = get().measures;
          const bracketRegex = /\[(.*?)\]/g;
          expr = expr.replace(bracketRegex, (_, name) => {
            const found = Object.values(allMeasures).find(
              (m) => m.name.toLowerCase() === name.toLowerCase()
            );
            if (found) {
              return `(${get().compileMeasureToSql(found)})`;
            }
            return name;
          });
          return expr;
        }

        // Visual tier compilation
        const agg = measure.aggregation || 'SUM';
        const col = measure.column || 'task_id';

        if (measure.sliceCondition && measure.sliceCondition.trim().length > 0) {
          const cond = measure.sliceCondition.trim();
          if (agg === 'COUNT') {
            return `COUNT(CASE WHEN ${cond} THEN 1 END)`;
          }
          if (agg === 'COUNT_DISTINCT') {
            return `COUNT(DISTINCT CASE WHEN ${cond} THEN ${col} END)`;
          }
          return `${agg}(CASE WHEN ${cond} THEN ${col} ELSE 0 END)`;
        }

        if (agg === 'COUNT_DISTINCT') {
          return `COUNT(DISTINCT ${col})`;
        }
        return `${agg}(${col})`;
      },

      formatMetricValue: (val, format) => {
        if (val === null || val === undefined || isNaN(Number(val))) {
          return '—';
        }

        const num = Number(val);
        const p = format.precision !== undefined ? format.precision : 1;

        switch (format.type) {
          case 'percentage':
            return `${num.toFixed(p)}%`;
          case 'currency':
            return `${format.currencySymbol || '$'}${num.toLocaleString(undefined, {
              minimumFractionDigits: p,
              maximumFractionDigits: p,
            })}`;
          case 'duration':
            if (num > 24) return `${(num / 24).toFixed(p)}d`;
            return `${num.toFixed(p)}h`;
          case 'number':
          default:
            return num.toLocaleString(undefined, {
              minimumFractionDigits: p,
              maximumFractionDigits: p,
            });
        }
      },

      testMeasure: async (expression, baseTable, type) => {
        const startTime = performance.now();

        try {
          // Resolve bracket references [Other Measure]
          let evaluatedExpr = expression;
          const allMeasures = get().measures;
          evaluatedExpr = evaluatedExpr.replace(/\[(.*?)\]/g, (_, name) => {
            const found = Object.values(allMeasures).find(
              (m) => m.name.toLowerCase() === name.toLowerCase()
            );
            if (found) {
              return `(${get().compileMeasureToSql(found)})`;
            }
            return name;
          });

          // Build query spec with real SQL expression
          let spec: QuerySpec;
          if (type === 'visual') {
            const match = evaluatedExpr.match(/^([A-Z_]+)\((.*?)\)$/i);
            const agg = (match ? match[1].toUpperCase() : 'SUM') as any;
            const col = match ? match[2].trim() : 'burn_rate';
            spec = {
              table: baseTable,
              measures: [{ field: col, aggregation: agg, alias: 'preview' }],
            };
          } else {
            spec = {
              table: baseTable,
              measures: [{ sqlExpression: evaluatedExpr, alias: 'preview' }],
            };
          }

          // Execute query directly against in-process DuckDB engine
          const table = await runQuery(spec);
          const elapsed = parseFloat((performance.now() - startTime).toFixed(2));
          const sampleVal = table.rows[0]?.preview;

          let inferred = 'DOUBLE';
          if (typeof sampleVal === 'number' && Number.isInteger(sampleVal)) {
            inferred = 'BIGINT';
          } else if (typeof sampleVal === 'string') {
            inferred = 'VARCHAR';
          }

          return {
            sampleValue: sampleVal,
            inferredType: inferred,
            executionTimeMs: Math.max(0.18, elapsed),
          };
        } catch (err: any) {
          const elapsed = parseFloat((performance.now() - startTime).toFixed(2));
          return {
            sampleValue: null,
            inferredType: 'ERROR',
            executionTimeMs: elapsed,
            error: err.message || 'DuckDB syntax error while compiling analytical metric AST.',
          };
        }
      },
    }),
    {
      name: 'parallax_measure_vault_v2',
      version: 2,
      partialize: (state) => ({
        measures: state.measures,
      }),
      migrate: (persistedState: any, version: number) => {
        if (version < 2 && persistedState?.measures) {
          const measures = { ...persistedState.measures };
          for (const key of Object.keys(measures)) {
            if (measures[key].category === 'Agile Velocity') {
              measures[key].category = 'Apogee Tasks & Sprints';
            } else if (measures[key].category === 'Operations') {
              measures[key].category = 'Apogee Orbits & Focus';
            }
          }
          return {
            ...persistedState,
            measures: { ...INITIAL_MEASURES, ...measures },
          };
        }
        return persistedState;
      },
    }
  )
);

if (typeof window !== 'undefined') {
  (window as any).__measureStore = useMeasureStore;
}
