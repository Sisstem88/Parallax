import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Sparkles,
  Calculator,
  Code2,
  Layers,
  Play,
  CheckCircle2,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import {
  useMeasureStore,
  MetricDefinition,
  AggregationType,
  MetricFormat,
  TimeIntelligencePattern,
} from '../../store/measureStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';

export const MeasureEditorModal: React.FC = () => {
  const {
    measures,
    isEditorOpen,
    editingMeasureId,
    closeEditor,
    addMeasure,
    updateMeasure,
    testMeasure,
    compileMeasureToSql,
    formatMetricValue,
  } = useMeasureStore();

  const { tables } = useCatalogStore();
  const { setToast } = useThemeStore();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'visual' | 'sql' | 'time'>('visual');

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Operations');
  const [description, setDescription] = useState('');
  const [baseTable, setBaseTable] = useState('fact_tasks');

  // Visual Builder fields
  const [column, setColumn] = useState('burn_rate');
  const [aggregation, setAggregation] = useState<AggregationType>('SUM');
  const [sliceCondition, setSliceCondition] = useState('');

  // Time Intelligence fields
  const [timePattern, setTimePattern] = useState<TimeIntelligencePattern>('MOM_GROWTH');
  const [timeDateCol, setTimeDateCol] = useState('order_date');

  // SQL Editor fields
  const [sqlExpression, setSqlExpression] = useState('');

  // Formatter fields
  const [formatType, setFormatType] = useState<MetricFormat>('number');
  const [precision, setPrecision] = useState<number>(1);
  const [currencySymbol, setCurrencySymbol] = useState('$');

  // Test Runner State
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    tested: boolean;
    sampleValue: any;
    inferredType: string;
    executionTimeMs: number;
    error?: string;
  } | null>(null);

  // Pre-populate fields on open or change
  useEffect(() => {
    if (editingMeasureId && measures[editingMeasureId]) {
      const m = measures[editingMeasureId];
      setName(m.name);
      setCategory(m.category || 'Operations');
      setDescription(m.description || '');
      setBaseTable(m.baseTable || 'fact_tasks');
      setActiveTab(m.type);
      setColumn(m.column || 'burn_rate');
      setAggregation(m.aggregation || 'SUM');
      setSliceCondition(m.sliceCondition || '');
      setSqlExpression(m.sqlExpression || '');
      setFormatType(m.format.type || 'number');
      setPrecision(m.format.precision !== undefined ? m.format.precision : 1);
      setCurrencySymbol(m.format.currencySymbol || '$');
      setTestResult(null);
    } else {
      // New measure defaults adapted dynamically to the user's loaded tables
      const firstTbl = tables[0];
      const numCol = firstTbl?.columns.find(
        (c) => ['INT', 'BIGINT', 'FLOAT', 'DOUBLE'].includes(c.type.toUpperCase()) && !/id$|_id$/i.test(c.name)
      )?.name || firstTbl?.columns[0]?.name || '';
      const countCol = firstTbl?.columns[0]?.name || '*';
      const dateCol = firstTbl?.columns.find(
        (c) => c.type === 'TIMESTAMP' || /date|time|created|day|month|year/i.test(c.name)
      )?.name || firstTbl?.columns[0]?.name || '';

      setName('');
      setCategory('General');
      setDescription('');
      setBaseTable(firstTbl?.name || '');
      setActiveTab('visual');
      setColumn(numCol);
      setAggregation('SUM');
      setSliceCondition('');
      setTimeDateCol(dateCol);
      setSqlExpression(numCol ? `ROUND(SUM("${numCol}") / NULLIF(COUNT("${countCol}"), 0), 2)` : '');
      setFormatType('number');
      setPrecision(1);
      setCurrencySymbol('$');
      setTestResult(null);
    }
  }, [editingMeasureId, isEditorOpen, measures, tables]);

  // Selected table columns
  const selectedTableObj = tables.find((t) => t.name === baseTable) || tables[0];
  const tableColumns = selectedTableObj?.columns || [];

  const generateTimeSql = useCallback(
    (pattern: TimeIntelligencePattern, valCol: string, agg: AggregationType, dateCol: string) => {
      const baseAgg = `${agg}(${valCol})`;
      switch (pattern) {
        case 'MOM_GROWTH':
          return `ROUND((${baseAgg} - LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol}))) / NULLIF(LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol})), 0) * 100, 1)`;
        case 'YOY_GROWTH':
          return `ROUND((${baseAgg} - LAG(${baseAgg}, 12) OVER (ORDER BY date_trunc('month', ${dateCol}))) / NULLIF(LAG(${baseAgg}, 12) OVER (ORDER BY date_trunc('month', ${dateCol})), 0) * 100, 1)`;
        case 'YTD':
          return `SUM(${baseAgg}) OVER (PARTITION BY date_part('year', ${dateCol}) ORDER BY date_trunc('month', ${dateCol}) ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`;
        case 'MOM_DELTA':
          return `${baseAgg} - LAG(${baseAgg}, 1) OVER (ORDER BY date_trunc('month', ${dateCol}))`;
        case 'ROLLING_3M':
          return `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('month', ${dateCol}) ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1)`;
        case 'MOVING_AVG_7D':
          return `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('day', ${dateCol}) ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1)`;
        case 'MOVING_AVG_30D':
          return `ROUND(AVG(${baseAgg}) OVER (ORDER BY date_trunc('day', ${dateCol}) ROWS BETWEEN 29 PRECEDING AND CURRENT ROW), 1)`;
        case 'RUNNING_TOTAL':
          return `SUM(${baseAgg}) OVER (ORDER BY ${dateCol} ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`;
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === 'time') {
      const sql = generateTimeSql(timePattern, column, aggregation, timeDateCol);
      setSqlExpression(sql);
      if (timePattern === 'MOM_GROWTH' || timePattern === 'YOY_GROWTH') {
        setFormatType('percentage');
      } else if (timePattern === 'MOVING_AVG_7D' || timePattern === 'MOVING_AVG_30D' || timePattern === 'ROLLING_3M') {
        setFormatType('number');
        setPrecision(1);
      } else if (timePattern === 'RUNNING_TOTAL' || timePattern === 'YTD') {
        setFormatType('number');
        setPrecision(0);
      }
    }
  }, [activeTab, timePattern, column, aggregation, timeDateCol, generateTimeSql]);

  // Temporary synthetic measure to preview compiled SQL
  const currentMeasureDraft: MetricDefinition = useMemo(() => ({
    id: editingMeasureId || 'draft',
    name,
    category,
    type: activeTab === 'time' ? 'sql' : activeTab,
    baseTable,
    column,
    aggregation,
    sliceCondition,
    sqlExpression,
    timeIntelligence:
      activeTab === 'time'
        ? {
            pattern: timePattern,
            dateColumn: timeDateCol,
            targetMeasureOrColumn: column,
          }
        : undefined,
    format: {
      type: formatType,
      precision,
      currencySymbol,
    },
    description,
  }), [
    editingMeasureId,
    name,
    category,
    activeTab,
    baseTable,
    column,
    aggregation,
    sliceCondition,
    sqlExpression,
    timePattern,
    timeDateCol,
    formatType,
    precision,
    currencySymbol,
    description,
  ]);

  const compiledSqlPreview = useMemo(() => {
    return compileMeasureToSql(currentMeasureDraft);
  }, [compileMeasureToSql, currentMeasureDraft]);

  const handleRunTest = async () => {
    setIsTesting(true);
    const expr = activeTab === 'sql' || activeTab === 'time' ? sqlExpression : compiledSqlPreview;
    const res = await testMeasure(expr, baseTable, activeTab === 'visual' ? 'visual' : 'sql');
    setIsTesting(false);
    setTestResult({
      tested: true,
      sampleValue: res.sampleValue,
      inferredType: res.inferredType,
      executionTimeMs: res.executionTimeMs,
      error: res.error,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setToast('Measure name is required');
      return;
    }

    const payload: MetricDefinition = {
      ...currentMeasureDraft,
      id: editingMeasureId || `m_${name.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_${Date.now().toString(36)}`,
    };

    if (editingMeasureId) {
      updateMeasure(editingMeasureId, payload);
      setToast(`Updated measure "${payload.name}" in Vault`);
    } else {
      addMeasure(payload);
      setToast(`Added new measure "${payload.name}" to Vault`);
    }

    closeEditor();
  };

  if (!isEditorOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 select-none font-mono text-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="measure-editor-modal-title"
        className="w-full max-w-2xl rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[var(--prism-primary)]" />
            </div>
            <div>
              <h3 id="measure-editor-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)]">
                {editingMeasureId ? 'Edit Metric Definition' : 'Measure Authoring Studio'}
              </h3>
              <p className="text-[10px] text-[var(--plx-text-muted)]">
                Zero-DAX ANSI DuckDB Metric Engine
              </p>
            </div>
          </div>

          <button
            onClick={closeEditor}
            aria-label="Close Measure Editor"
            className="p-1 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher: Visual Builder vs Analytical SQL */}
        <div className="px-6 pt-3 pb-2 border-b border-[var(--plx-border)] bg-[var(--plx-card)]/30 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center p-1 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)]">
            <button
              type="button"
              onClick={() => setActiveTab('visual')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                activeTab === 'visual'
                  ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] font-bold shadow-xs border border-[var(--plx-border)]'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Visual Builder (No-Code)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sql')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                activeTab === 'sql'
                  ? 'bg-[var(--plx-card)] text-[var(--prism-warning)] font-bold shadow-xs border border-[var(--plx-border)]'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Analytical SQL (DuckDB)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('time');
                setCategory('Time Intelligence');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                activeTab === 'time'
                  ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] font-bold shadow-xs border border-[var(--plx-border)]'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Time Intelligence (1-Click)</span>
            </button>
          </div>

          <span className="text-[10px] text-[var(--plx-text-muted)] hidden sm:inline">
            {activeTab === 'visual'
              ? 'No-code aggr + condition'
              : activeTab === 'time'
              ? '1-click MoM, YoY, YTD windowing'
              : 'Power users: Custom DuckDB SQL'}
          </span>
        </div>

        {/* Form Body Scroll Area */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Metadata: Name, Category, Base Table */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                Metric Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Velocity Index"
                className="w-full px-3 py-1.5 bg-[var(--plx-card)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
                style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}
              >
                <option value="Agile Velocity">Agile Velocity</option>
                <option value="Operations">Operations</option>
                <option value="Finance">Finance</option>
                <option value="Custom SQL">Custom SQL</option>
              </select>
            </div>
          </div>

          {/* TAB 1: Visual Builder */}
          {activeTab === 'visual' && (
            <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/40 space-y-3 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Target Table */}
                <div>
                  <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                    Target Table
                  </label>
                  <select
                    value={baseTable}
                    onChange={(e) => setBaseTable(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
                  >
                    {tables.map((tbl) => (
                      <option key={tbl.name} value={tbl.name}>
                        {tbl.name} ({tbl.rowCount} rows)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Target Column */}
                <div>
                  <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                    Target Column
                  </label>
                  <select
                    value={column}
                    onChange={(e) => setColumn(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
                  >
                    {tableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aggregation Picker */}
              <div>
                <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1.5">
                  Aggregation Function
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['SUM', 'AVG', 'COUNT', 'COUNT_DISTINCT', 'MIN', 'MAX', 'MEDIAN'] as AggregationType[]).map((agg) => (
                    <button
                      key={agg}
                      type="button"
                      onClick={() => setAggregation(agg)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition-all ${
                        aggregation === agg
                          ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)] shadow-xs'
                          : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)] hover:text-[var(--plx-text)]'
                      }`}
                    >
                      {agg}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Slice Condition */}
              <div>
                <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                  Optional Slice Condition (SQL Predicate)
                </label>
                <input
                  type="text"
                  value={sliceCondition}
                  onChange={(e) => setSliceCondition(e.target.value)}
                  placeholder="e.g. status = 'DONE' or priority <= 2"
                  className="w-full px-3 py-1.5 bg-[var(--plx-surface)] text-[var(--prism-primary)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
                />
                <div className="flex items-center gap-1.5 mt-1 text-[9px] text-[var(--plx-text-muted)]">
                  <span>Quick Presets:</span>
                  <button
                    type="button"
                    onClick={() => setSliceCondition("status = 'DONE'")}
                    className="hover:underline text-[var(--prism-secondary)]"
                  >
                    status = 'DONE'
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setSliceCondition("orbit_level = 'Core'")}
                    className="hover:underline text-[var(--prism-secondary)]"
                  >
                    orbit_level = 'Core'
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setSliceCondition('priority = 1')}
                    className="hover:underline text-[var(--prism-secondary)]"
                  >
                    priority = 1
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Analytical SQL Editor */}
          {activeTab === 'sql' && (
            <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/40 space-y-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] text-[var(--plx-text-muted)]">
                  DuckDB Analytical SQL Expression
                </label>
                <span className="text-[10px] text-[var(--prism-warning)]">
                  Use [Measure Name] for nested measure references
                </span>
              </div>

              <textarea
                value={sqlExpression}
                onChange={(e) => setSqlExpression(e.target.value)}
                rows={4}
                placeholder="e.g. ROUND(COUNT(CASE WHEN status = 'DONE' THEN 1 END)::FLOAT / NULLIF(COUNT(task_id), 0) * 100, 1)"
                className="w-full p-3 bg-[var(--plx-bg)] text-xs text-[var(--prism-primary)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none resize-none font-mono"
                spellCheck={false}
                required={activeTab === 'sql'}
              />

              {/* Quick Window Presets Toolbar */}
              <div className="p-2.5 rounded-lg border border-[var(--prism-primary)]/20 bg-[var(--prism-primary)]/5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-[var(--prism-primary)] font-semibold">
                  <span className="flex items-center gap-1">
                    <Zap className="w-3 h-3 text-[var(--prism-warning)]" />
                    1-Click Window Presets:
                  </span>
                  <span className="text-[9px] text-[var(--plx-text-muted)] font-normal">
                    Click to insert DuckDB window formula
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    {
                      label: '+ YoY Growth',
                      expr: `ROUND((SUM(${column}) - LAG(SUM(${column}), 12) OVER (ORDER BY date_trunc('month', ${timeDateCol}))) / NULLIF(LAG(SUM(${column}), 12) OVER (ORDER BY date_trunc('month', ${timeDateCol})), 0) * 100, 1)`,
                    },
                    {
                      label: '+ 7D Moving Avg',
                      expr: `ROUND(AVG(SUM(${column})) OVER (ORDER BY date_trunc('day', ${timeDateCol}) ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1)`,
                    },
                    {
                      label: '+ 30D Moving Avg',
                      expr: `ROUND(AVG(SUM(${column})) OVER (ORDER BY date_trunc('day', ${timeDateCol}) ROWS BETWEEN 29 PRECEDING AND CURRENT ROW), 1)`,
                    },
                    {
                      label: '+ Running Total',
                      expr: `SUM(SUM(${column})) OVER (ORDER BY ${timeDateCol} ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`,
                    },
                    {
                      label: '+ % of Total',
                      expr: `ROUND(SUM(${column})::FLOAT / NULLIF(SUM(SUM(${column})) OVER (), 0) * 100, 1)`,
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSqlExpression(preset.expr)}
                      className="px-2 py-0.5 rounded bg-[var(--plx-surface)] hover:bg-[var(--prism-primary)]/20 border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-[9.5px] font-mono text-[var(--plx-text)] hover:text-[var(--prism-primary)] transition-all"
                      title={preset.expr}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Column Tokens Assistant */}
              <div>
                <span className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                  Click to insert column into expression:
                </span>
                <div className="flex flex-wrap gap-1">
                  {tableColumns.map((col) => (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => setSqlExpression((prev) => `${prev} ${col.name}`)}
                      className="px-1.5 py-0.5 rounded bg-[var(--plx-surface)] hover:bg-[var(--plx-card)] border border-[var(--plx-border)] text-[9px] text-[var(--prism-secondary)] transition-colors"
                    >
                      {col.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 1-Click Time Intelligence Builder */}
          {activeTab === 'time' && (
            <div className="p-4 rounded-xl border border-[var(--prism-primary)]/40 bg-[var(--plx-card)]/50 space-y-3.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)]">
                <span className="text-xs font-semibold text-[var(--prism-primary)] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[var(--prism-warning)]" />
                  Time Intelligence Window Presets
                </span>
                <span className="text-[10px] text-[var(--plx-text-muted)] font-mono">
                  DuckDB Window Function Synthesizer
                </span>
              </div>

              {/* Pattern Selector */}
              <div>
                <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1.5">
                  Calculation Pattern
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: 'YOY_GROWTH', label: 'YoY Growth %', desc: 'Year-over-Year change vs 12m' },
                    { id: 'MOVING_AVG_7D', label: '7-Day Moving Avg', desc: '7-day rolling daily mean' },
                    { id: 'MOVING_AVG_30D', label: '30-Day Moving Avg', desc: '30-day rolling daily mean' },
                    { id: 'RUNNING_TOTAL', label: 'Running Total', desc: 'Cumulative sum across time' },
                    { id: 'MOM_GROWTH', label: 'MoM Growth %', desc: 'Month-over-Month change' },
                    { id: 'YTD', label: 'YTD Cumulative', desc: 'Cumulative sum within year' },
                    { id: 'ROLLING_3M', label: 'Rolling 3M Avg', desc: '3-month moving average' },
                    { id: 'MOM_DELTA', label: 'MoM Variance ($)', desc: 'Absolute month delta' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setTimePattern(p.id as TimeIntelligencePattern);
                        setName(`${tableColumns.find((c) => c.name === column)?.name || 'Metric'} ${p.label}`);
                      }}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        timePattern === p.id
                          ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] font-bold'
                          : 'bg-[var(--plx-surface)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{p.label}</div>
                      <div className="text-[9px] opacity-70 font-normal">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Measure Column & Date Column Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                    Value Column
                  </label>
                  <select
                    value={column}
                    onChange={(e) => setColumn(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none cursor-pointer"
                  >
                    {tableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                    Aggregation
                  </label>
                  <select
                    value={aggregation}
                    onChange={(e) => setAggregation(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none cursor-pointer"
                  >
                    <option value="SUM">SUM (Total)</option>
                    <option value="AVG">AVG (Average)</option>
                    <option value="COUNT">COUNT (Rows)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1">
                    Timeline Date Column
                  </label>
                  <select
                    value={timeDateCol}
                    onChange={(e) => setTimeDateCol(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none cursor-pointer"
                  >
                    {tableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Synthesized SQL Window Code Preview */}
              <div>
                <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                  Synthesized DuckDB Window Function (Auto-Generated)
                </label>
                <div className="p-2.5 rounded-lg bg-[var(--plx-bg)] border border-[var(--plx-border)] text-[10px] text-[var(--prism-primary)] font-mono break-all select-all">
                  {sqlExpression || generateTimeSql(timePattern, column, aggregation, timeDateCol)}
                </div>
              </div>
            </div>
          )}

          {/* Format Settings */}
          <div className="p-3 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/20 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                Display Format
              </label>
              <div className="grid grid-cols-2 gap-1">
                {[
                  { id: 'number', label: '1,234' },
                  { id: 'percentage', label: '12.4%' },
                  { id: 'currency', label: '$1,234' },
                  { id: 'duration', label: '48h' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormatType(f.id as MetricFormat)}
                    className={`py-1 px-1.5 rounded text-[10px] text-center border transition-colors ${
                      formatType === f.id
                        ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold border-[var(--prism-primary)]'
                        : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                Decimal Precision
              </label>
              <div className="flex gap-1.5">
                {[0, 1, 2].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPrecision(p)}
                    className={`flex-1 py-1 rounded text-[10px] border text-center font-bold ${
                      precision === p
                        ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)]'
                        : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)]'
                    }`}
                  >
                    .{p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                Currency Symbol
              </label>
              <div className="flex gap-1.5">
                {['$', '£', '€'].map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    disabled={formatType !== 'currency'}
                    onClick={() => setCurrencySymbol(sym)}
                    className={`flex-1 py-1 rounded text-[10px] border text-center font-bold ${
                      currencySymbol === sym && formatType === 'currency'
                        ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)]'
                        : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)] opacity-60'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Compiled DDL SQL Preview */}
          <div className="px-3 py-2 rounded-lg bg-[var(--plx-bg)] border border-[var(--plx-border)] font-mono text-[10px] text-[var(--plx-text-muted)] flex items-center justify-between">
            <span className="text-[var(--prism-primary)] truncate" title={compiledSqlPreview}>
              SELECT {compiledSqlPreview} AS "{name}"
            </span>
            <span className="text-[9px] uppercase opacity-60 shrink-0 ml-2">Compiled AST</span>
          </div>

          {/* Interactive Test Runner Output */}
          {testResult?.tested && (
            <div
              className={`p-3 rounded-xl border animate-in fade-in duration-150 ${
                testResult.error
                  ? 'bg-[var(--prism-danger)]/15 border-[var(--prism-danger)]/40 text-[var(--prism-danger)]'
                  : 'bg-[var(--prism-success)]/10 border-[var(--prism-success)]/30 text-[var(--plx-text)]'
              }`}
            >
              {testResult.error ? (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--prism-danger)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[11px] text-[var(--prism-danger)]">
                      DuckDB Query Syntax Error
                    </div>
                    <div className="text-[10px] font-mono mt-0.5 opacity-90">
                      {testResult.error}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--prism-success)] shrink-0" />
                    <div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Evaluated Sample Output:</div>
                      <div className="text-base font-bold text-[var(--prism-success)]">
                        {formatMetricValue(testResult.sampleValue, {
                          type: formatType,
                          precision,
                          currencySymbol,
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="text-right text-[10px] font-mono text-[var(--plx-text-muted)]">
                    <div>Type: <strong className="text-[var(--plx-text)]">{testResult.inferredType}</strong></div>
                    <div>Latency: <strong className="text-[var(--prism-primary)]">{testResult.executionTimeMs} ms</strong></div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Modal Action Buttons */}
          <div className="pt-2 flex items-center justify-between border-t border-[var(--plx-border)]">
            <button
              type="button"
              onClick={handleRunTest}
              disabled={isTesting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-xs text-[var(--plx-text)] transition-colors active:scale-95"
            >
              <Play className="w-3.5 h-3.5 text-[var(--prism-primary)] fill-current" />
              <span>{isTesting ? 'Testing AST...' : 'Test Measure'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeEditor}
                className="px-3.5 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-xs hover:opacity-95 active:scale-95 transition-all shadow-md"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Save to Vault</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
