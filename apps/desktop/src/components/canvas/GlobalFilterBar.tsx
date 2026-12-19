import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calendar,
  Plus,
  X,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Search,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import { useFilterStore } from '../../store/filterStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';
import { ParallaxEngine, quoteIdent } from '@parallax/query-client';
import {
  DATE_PRESETS,
  findTemporalColumns,
  findFilterableColumns,
  computePresetRange,
  formatFilterDisplay,
} from './globalFilterLogic';

interface GlobalFilterBarProps {
  className?: string;
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({ className = '' }) => {
  const { activeFilters, setFilter, clearFilter, clearAllFilters } = useFilterStore();
  const { tables } = useCatalogStore();
  const { setToast } = useThemeStore();

  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState<boolean>(false);
  const [isAddFilterPopoverOpen, setIsAddFilterPopoverOpen] = useState<boolean>(false);

  // Temporal Columns for Date Slicing
  const temporalColumns = useMemo(() => findTemporalColumns(tables), [tables]);
  const defaultTemporalCol = temporalColumns[0] || null;

  const [selectedDateColKey, setSelectedDateColKey] = useState<string>(
    defaultTemporalCol ? `${defaultTemporalCol.table}.${defaultTemporalCol.column}` : ''
  );

  // Update selectedDateColKey if catalog loads after mount
  useEffect(() => {
    if (!selectedDateColKey && defaultTemporalCol) {
      setSelectedDateColKey(`${defaultTemporalCol.table}.${defaultTemporalCol.column}`);
    }
  }, [defaultTemporalCol, selectedDateColKey]);

  // Date bounds and state
  const [datasetMinDate, setDatasetMinDate] = useState<string>('');
  const [datasetMaxDate, setDatasetMaxDate] = useState<string>('');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [activePreset, setActivePreset] = useState<string>('all');

  // Dimension filtering state
  const filterableColumns = useMemo(() => findFilterableColumns(tables), [tables]);
  const [selectedDimColKey, setSelectedDimColKey] = useState<string>('');
  const [dimValues, setDimValues] = useState<{ value: string; count: number }[]>([]);
  const [dimSearchQuery, setDimSearchQuery] = useState<string>('');
  const [selectedDimValues, setSelectedDimValues] = useState<Set<string>>(new Set());
  const [isLoadingDimValues, setIsLoadingDimValues] = useState<boolean>(false);

  const popoverRef = useRef<HTMLDivElement>(null);

  // Find if a date filter is currently active
  const activeDateFilterKey = useMemo(() => {
    return Object.keys(activeFilters).find((k) => activeFilters[k]?.operator === 'BETWEEN') || null;
  }, [activeFilters]);

  const activeDateFilter = activeDateFilterKey ? activeFilters[activeDateFilterKey] : null;

  // Fetch Dataset Date Min/Max when selectedDateColKey changes
  useEffect(() => {
    let isCancelled = false;
    const fetchMinMax = async () => {
      if (!selectedDateColKey) return;
      const [table, col] = selectedDateColKey.split('.');
      if (!table || !col) return;

      try {
        const engine = ParallaxEngine.getInstance();
        await engine.init();

        const qCol = quoteIdent(col);
        const qTable = quoteIdent(table);
        const sql = `
          SELECT 
            COALESCE(STRFTIME(MIN(TRY_CAST(${qCol} AS DATE)), '%Y-%m-%d'), MIN(TRY_CAST(${qCol} AS VARCHAR))) as min_v,
            COALESCE(STRFTIME(MAX(TRY_CAST(${qCol} AS DATE)), '%Y-%m-%d'), MAX(TRY_CAST(${qCol} AS VARCHAR))) as max_v
          FROM ${qTable}
          WHERE ${qCol} IS NOT NULL;
        `;
        const res = await engine.rawQuery(sql);
        if (!isCancelled && res.rows[0]) {
          const minV = String(res.rows[0].min_v || '').slice(0, 10);
          const maxV = String(res.rows[0].max_v || '').slice(0, 10);
          setDatasetMinDate(minV);
          setDatasetMaxDate(maxV);
          if (!customStartDate) setCustomStartDate(minV);
          if (!customEndDate) setCustomEndDate(maxV);
        }
      } catch (err) {
        console.warn('Failed to query date bounds:', err);
      }
    };

    fetchMinMax();
    return () => {
      isCancelled = true;
    };
  }, [selectedDateColKey]);

  // Fetch Distinct Dimension Values when selectedDimColKey changes
  useEffect(() => {
    let isCancelled = false;
    const fetchDimValues = async () => {
      if (!selectedDimColKey) {
        setDimValues([]);
        return;
      }
      const [table, col] = selectedDimColKey.split('.');
      if (!table || !col) return;

      setIsLoadingDimValues(true);
      try {
        const engine = ParallaxEngine.getInstance();
        await engine.init();

        const qCol = quoteIdent(col);
        const qTable = quoteIdent(table);
        const sql = `
          SELECT 
            CAST(${qCol} AS VARCHAR) as val,
            COUNT(*)::INT as cnt
          FROM ${qTable}
          WHERE ${qCol} IS NOT NULL
          GROUP BY val
          ORDER BY cnt DESC
          LIMIT 100;
        `;
        const res = await engine.rawQuery(sql);
        if (!isCancelled) {
          setDimValues(
            res.rows.map((r: any) => ({
              value: String(r.val || ''),
              count: Number(r.cnt || 0),
            }))
          );
          // Check if already filtered in store
          const existing = activeFilters[selectedDimColKey];
          if (existing && existing.operator === 'IN') {
            setSelectedDimValues(new Set(existing.values.map(String)));
          } else {
            setSelectedDimValues(new Set());
          }
          setIsLoadingDimValues(false);
        }
      } catch (err) {
        console.warn('Failed to query dimension values:', err);
        if (!isCancelled) setIsLoadingDimValues(false);
      }
    };

    fetchDimValues();
    return () => {
      isCancelled = true;
    };
  }, [selectedDimColKey, activeFilters]);

  // Handle Preset Selection
  const handleApplyPreset = (presetId: string) => {
    setActivePreset(presetId);
    if (!selectedDateColKey) return;
    const [table, col] = selectedDateColKey.split('.');

    if (presetId === 'all') {
      if (activeDateFilterKey) {
        clearFilter(activeDateFilterKey);
      }
      setIsDatePopoverOpen(false);
      setToast('Date filter cleared (All Time)');
      return;
    }

    const range = computePresetRange(presetId, datasetMinDate, datasetMaxDate);
    if (range) {
      setCustomStartDate(range.start);
      setCustomEndDate(range.end);
      setFilter({
        sourceWidgetId: 'global-filter',
        table,
        column: col,
        operator: 'BETWEEN',
        values: [range.start, range.end],
      });
      setIsDatePopoverOpen(false);
      setToast(`Applied ${DATE_PRESETS.find((p) => p.id === presetId)?.label || 'Date Range'}`);
    }
  };

  // Handle Custom Date Apply
  const handleApplyCustomDate = () => {
    if (!selectedDateColKey || !customStartDate || !customEndDate) return;
    const [table, col] = selectedDateColKey.split('.');

    let s = customStartDate;
    let e = customEndDate;
    if (s > e) {
      const tmp = s;
      s = e;
      e = tmp;
      setCustomStartDate(s);
      setCustomEndDate(e);
    }

    setActivePreset('custom');
    setFilter({
      sourceWidgetId: 'global-filter',
      table,
      column: col,
      operator: 'BETWEEN',
      values: [s, e],
    });
    setIsDatePopoverOpen(false);
    setToast(`Applied Date Range: ${s} to ${e}`);
  };

  // Toggle Dimension Value in Popover
  const handleToggleDimValue = (val: string) => {
    const next = new Set(selectedDimValues);
    if (next.has(val)) {
      next.delete(val);
    } else {
      next.add(val);
    }
    setSelectedDimValues(next);
  };

  // Apply Dimension Filter
  const handleApplyDimFilter = () => {
    if (!selectedDimColKey) return;
    const [table, col] = selectedDimColKey.split('.');

    if (selectedDimValues.size === 0 || selectedDimValues.size >= dimValues.length) {
      // Clear filter if all or none selected
      clearFilter(selectedDimColKey);
      setToast(`Cleared filter on ${col}`);
    } else {
      setFilter({
        sourceWidgetId: 'global-filter',
        table,
        column: col,
        operator: 'IN',
        values: Array.from(selectedDimValues),
      });
      setToast(`Filtered ${col} to ${selectedDimValues.size} value(s)`);
    }

    setIsAddFilterPopoverOpen(false);
    setSelectedDimColKey('');
  };

  const activeFiltersList = Object.entries(activeFilters);
  const activeCount = activeFiltersList.length;

  // Filtered visible dimension values by search
  const visibleDimValues = useMemo(() => {
    if (!dimSearchQuery.trim()) return dimValues;
    const q = dimSearchQuery.toLowerCase();
    return dimValues.filter((v) => v.value.toLowerCase().includes(q));
  }, [dimValues, dimSearchQuery]);

  return (
    <div className={`absolute top-4 left-6 z-40 font-mono text-xs select-none ${className}`}>
      {/* 1. Collapsed Mode: Chic floating pill */}
      {!isExpanded ? (
        <div className="flex items-center gap-1.5 p-1 px-3 rounded-full bg-[var(--plx-card)]/90 backdrop-blur-md border border-[var(--plx-border)] shadow-lg hover:border-[var(--prism-primary)]/50 transition-all duration-150">
          <button
            onClick={() => setIsExpanded(true)}
            className="flex items-center gap-2 text-[var(--plx-text)] hover:text-[var(--prism-primary)] transition-colors cursor-pointer py-0.5"
            title="Expand Global Filter Bar"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span className="font-semibold text-xs tracking-tight">Global Filters</span>

            {activeCount > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40">
                {activeCount} active
              </span>
            ) : (
              <span className="text-[10px] text-[var(--plx-text-muted)]">All Records</span>
            )}

            {/* Quick date summary badge if active */}
            {activeDateFilter && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.2 rounded text-[10px] bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] border border-[var(--prism-secondary)]/30">
                <Calendar className="w-2.5 h-2.5" />
                <span>
                  {String(activeDateFilter.values[0] || '').slice(0, 10)} →{' '}
                  {String(activeDateFilter.values[1] || '').slice(0, 10)}
                </span>
              </span>
            )}

            <ChevronDown className="w-3.5 h-3.5 text-[var(--plx-text-muted)]" />
          </button>
        </div>
      ) : (
        /* 2. Expanded Mode: Sleek glass command bar */
        <div
          ref={popoverRef}
          className="relative flex items-center gap-2 p-1.5 px-3 rounded-2xl bg-[var(--plx-card)]/95 backdrop-blur-md border border-[var(--plx-border)] shadow-2xl flex-wrap max-w-4xl animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {/* Header Tag */}
          <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold border-r border-[var(--plx-border)] pr-2.5 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
          </div>

          {/* Quick Date Range Slicer Button */}
          {temporalColumns.length > 0 && (
            <div className="relative">
              <button
                onClick={() => {
                  setIsDatePopoverOpen((prev) => !prev);
                  setIsAddFilterPopoverOpen(false);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                  activeDateFilter
                    ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)]/50 text-[var(--prism-primary)] font-semibold'
                    : 'bg-[var(--plx-surface)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:border-[var(--plx-text-muted)]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {activeDateFilter
                    ? `${String(activeDateFilter.values[0]).slice(0, 10)} → ${String(
                        activeDateFilter.values[1]
                      ).slice(0, 10)}`
                    : 'Date: All Time'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              {/* Date Popover */}
              {isDatePopoverOpen && (
                <div className="absolute left-0 top-9 z-50 w-72 p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-2xl backdrop-blur-md animate-in fade-in duration-100 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--plx-border)]">
                    <span className="font-semibold text-xs text-[var(--plx-text)]">
                      Date Range Filter
                    </span>
                    <button
                      onClick={() => setIsDatePopoverOpen(false)}
                      aria-label="Close date range filter"
                      className="p-0.5 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Choose Temporal Column if multiple */}
                  {temporalColumns.length > 1 && (
                    <div>
                      <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                        Timeline Column
                      </label>
                      <select
                        value={selectedDateColKey}
                        onChange={(e) => setSelectedDateColKey(e.target.value)}
                        className="w-full px-2 py-1 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] outline-hidden"
                      >
                        {temporalColumns.map((tc) => (
                          <option key={tc.label} value={tc.label}>
                            {tc.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Quick Preset Buttons */}
                  <div>
                    <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                      Quick Presets
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DATE_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => handleApplyPreset(p.id)}
                          className={`px-2 py-1 rounded text-[11px] border text-left transition-colors cursor-pointer ${
                            activePreset === p.id && activeDateFilter
                              ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] font-semibold'
                              : 'border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:bg-[var(--plx-surface)] hover:text-[var(--plx-text)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom From - To Date */}
                  <div className="pt-2 border-t border-[var(--plx-border)]">
                    <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                      Custom Interval
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[9px] text-[var(--plx-text-muted)]">From</span>
                        <input
                          type="date"
                          value={customStartDate}
                          min={datasetMinDate}
                          max={customEndDate || datasetMaxDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="w-full px-1.5 py-1 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[11px] text-[var(--plx-text)] outline-hidden cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="block text-[9px] text-[var(--plx-text-muted)]">To</span>
                        <input
                          type="date"
                          value={customEndDate}
                          min={customStartDate || datasetMinDate}
                          max={datasetMaxDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="w-full px-1.5 py-1 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[11px] text-[var(--plx-text)] outline-hidden cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[var(--plx-border)]">
                      <button
                        onClick={() => handleApplyPreset('all')}
                        className="text-[10px] text-[var(--plx-text-muted)] hover:text-[var(--prism-warning)] transition-colors cursor-pointer"
                      >
                        Reset (All Time)
                      </button>
                      <button
                        onClick={handleApplyCustomDate}
                        className="px-2.5 py-1 rounded bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        Apply Range
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add Dimension Filter Button */}
          {filterableColumns.length > 0 && (
            <div className="relative">
              <button
                onClick={() => {
                  setIsAddFilterPopoverOpen((prev) => !prev);
                  setIsDatePopoverOpen(false);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/50 text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                <span>Add Filter</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              {/* Add Dimension Filter Popover */}
              {isAddFilterPopoverOpen && (
                <div className="absolute left-0 top-9 z-50 w-72 p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-2xl backdrop-blur-md animate-in fade-in duration-100 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--plx-border)]">
                    <span className="font-semibold text-xs text-[var(--plx-text)]">
                      Filter Dimension
                    </span>
                    <button
                      onClick={() => setIsAddFilterPopoverOpen(false)}
                      aria-label="Close dimension filter"
                      className="p-0.5 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Step 1: Select Column */}
                  <div>
                    <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">
                      Choose Field
                    </label>
                    <select
                      value={selectedDimColKey}
                      onChange={(e) => {
                        setSelectedDimColKey(e.target.value);
                        setDimSearchQuery('');
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] outline-hidden cursor-pointer"
                    >
                      <option value="">-- Select Field --</option>
                      {filterableColumns.map((fc) => (
                        <option key={fc.label} value={fc.label}>
                          {fc.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Step 2: Choose Values */}
                  {selectedDimColKey && (
                    <div className="flex flex-col gap-2 pt-1 border-t border-[var(--plx-border)]">
                      <div className="relative">
                        <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[var(--plx-text-muted)]" />
                        <input
                          type="text"
                          value={dimSearchQuery}
                          onChange={(e) => setDimSearchQuery(e.target.value)}
                          placeholder="Search values..."
                          className="w-full pl-7 pr-2 py-1 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[11px] text-[var(--plx-text)] outline-hidden"
                        />
                      </div>

                      <div className="max-h-40 overflow-y-auto pr-1 flex flex-col gap-1">
                        {isLoadingDimValues ? (
                          <div className="text-center py-4 text-[10px] text-[var(--plx-text-muted)] animate-pulse">
                            Loading values...
                          </div>
                        ) : visibleDimValues.length === 0 ? (
                          <div className="text-center py-4 text-[10px] text-[var(--plx-text-muted)]">
                            No values found
                          </div>
                        ) : (
                          visibleDimValues.map((v) => {
                            const isChecked = selectedDimValues.has(v.value);
                            return (
                              <div
                                key={v.value}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleToggleDimValue(v.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleToggleDimValue(v.value);
                                  }
                                }}
                                className={`flex items-center justify-between p-1 px-2 rounded cursor-pointer transition-colors text-[11px] ${
                                  isChecked
                                    ? 'bg-[var(--prism-primary)]/15 text-[var(--plx-text)] font-semibold'
                                    : 'hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div
                                    className={`w-3 h-3 rounded flex items-center justify-center border ${
                                      isChecked
                                        ? 'bg-[var(--prism-primary)] border-[var(--prism-primary)] text-[var(--plx-bg)]'
                                        : 'border-[var(--plx-border)]'
                                    }`}
                                  >
                                    {isChecked && <Check className="w-2 h-2 stroke-[3]" />}
                                  </div>
                                  <span className="truncate">{v.value}</span>
                                </div>
                                <span className="text-[9px] opacity-60 font-mono">{v.count}</span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--plx-border)]">
                        <button
                          onClick={() => setSelectedDimValues(new Set())}
                          className="text-[10px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] cursor-pointer"
                        >
                          Clear Selection
                        </button>
                        <button
                          onClick={handleApplyDimFilter}
                          disabled={selectedDimValues.size === 0}
                          className="px-2.5 py-1 rounded bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-xs hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer"
                        >
                          Apply ({selectedDimValues.size})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {activeFiltersList.map(([key, filter]) => {
              const display = formatFilterDisplay(filter);
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 text-[var(--prism-primary)] text-[11px] animate-in fade-in"
                >
                  <span className="font-semibold opacity-80">{display.columnLabel}:</span>
                  <span className="font-bold text-[var(--plx-text)]">{display.valueLabel}</span>
                  <button
                    onClick={() => {
                      clearFilter(key);
                      setToast(`Cleared filter on ${filter.column}`);
                    }}
                    aria-label={`Remove filter on ${display.columnLabel}`}
                    className="p-0.5 rounded hover:bg-[var(--prism-primary)]/30 transition-colors cursor-pointer"
                    title="Remove filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              );
            })}
          </div>

          {/* Clear All Filters */}
          {activeCount > 0 && (
            <button
              onClick={() => {
                clearAllFilters();
                setToast('Cleared all active filters');
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-[var(--prism-warning)] hover:bg-[var(--prism-warning)]/15 transition-colors font-semibold cursor-pointer shrink-0"
              title="Clear all active filters"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear All</span>
            </button>
          )}

          {/* Collapse Button */}
          <button
            onClick={() => {
              setIsExpanded(false);
              setIsDatePopoverOpen(false);
              setIsAddFilterPopoverOpen(false);
            }}
            aria-label="Collapse Filter Bar"
            className="p-1 rounded-lg hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer shrink-0 ml-auto"
            title="Collapse Filter Bar"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
