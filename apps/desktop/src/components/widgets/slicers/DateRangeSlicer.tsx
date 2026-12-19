import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { WidgetBounds } from '../../canvas/canvasTypes';
import { useFilterStore } from '../../../store/filterStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { ParallaxEngine } from '@parallax/query-client';

interface DateRangeSlicerProps {
  widget: WidgetBounds;
  onOpenConfig?: () => void;
}

interface DateDistributionBucket {
  dateStr: string;
  count: number;
}

export const DateRangeSlicer: React.FC<DateRangeSlicerProps> = ({ widget, onOpenConfig }) => {
  const { config } = widget;
  const { activeFilters, setFilter, clearFilter } = useFilterStore();
  const { tables } = useCatalogStore();

  const table = config?.table || tables[0]?.name || '';
  const fieldKey = config?.dimensionField || '';
  const filterKey = `${table}.${fieldKey}`;

  // Current active filter bounds if set
  const currentFilter = activeFilters[filterKey];
  const activeMin = currentFilter && currentFilter.operator === 'BETWEEN' ? String(currentFilter.values[0]) : null;
  const activeMax = currentFilter && currentFilter.operator === 'BETWEEN' ? String(currentFilter.values[1]) : null;

  const [datasetMin, setDatasetMin] = useState<string>('');
  const [datasetMax, setDatasetMax] = useState<string>('');
  const [buckets, setBuckets] = useState<DateDistributionBucket[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // 1. Fetch Min, Max, and Histogram Distribution from DuckDB
  useEffect(() => {
    let isCancelled = false;

    const fetchRange = async () => {
      if (!table || !fieldKey || !tables.some((t) => t.name === table)) {
        setBuckets([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      try {
        const engine = ParallaxEngine.getInstance();
        await engine.init();

        const cleanCol = (fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey).replace(/"/g, '""');
        const safeTable = table.replace(/"/g, '""');

        // Query chronological min & max (with automatic temporal conversion)
        const rangeSql = `
          SELECT 
            COALESCE(STRFTIME(MIN(TRY_CAST("${cleanCol}" AS DATE)), '%Y-%m-%d'), MIN(TRY_CAST("${cleanCol}" AS VARCHAR))) as min_val,
            COALESCE(STRFTIME(MAX(TRY_CAST("${cleanCol}" AS DATE)), '%Y-%m-%d'), MAX(TRY_CAST("${cleanCol}" AS VARCHAR))) as max_val
          FROM "${safeTable}"
          WHERE "${cleanCol}" IS NOT NULL;
        `;
        const rangeRes = await engine.rawQuery(rangeSql);
        const rMin = String(rangeRes.rows[0]?.min_val || '').slice(0, 10);
        const rMax = String(rangeRes.rows[0]?.max_val || '').slice(0, 10);

        // Query date histogram distribution for density sparkline
        const histSql = `
          SELECT 
            COALESCE(STRFTIME(TRY_CAST("${cleanCol}" AS DATE), '%Y-%m-%d'), SUBSTRING(TRY_CAST("${cleanCol}" AS VARCHAR), 1, 10)) as bucket_date,
            COUNT(*)::INT as cnt
          FROM "${safeTable}"
          WHERE "${cleanCol}" IS NOT NULL
          GROUP BY bucket_date
          ORDER BY bucket_date ASC
          LIMIT 40;
        `;
        const histRes = await engine.rawQuery(histSql);

        if (!isCancelled) {
          setDatasetMin(rMin);
          setDatasetMax(rMax);
          setBuckets(
            histRes.rows.map((r: any) => ({
              dateStr: String(r.bucket_date || ''),
              count: Number(r.cnt || 0),
            }))
          );

          // Initialize local inputs if not set
          if (activeMin && activeMax) {
            setStartDate(activeMin);
            setEndDate(activeMax);
          } else {
            setStartDate(rMin);
            setEndDate(rMax);
          }
          setIsLoading(false);
        }
      } catch (err) {
        console.warn('Failed to fetch date range for slicer:', err);
        if (!isCancelled) setIsLoading(false);
      }
    };

    fetchRange();

    return () => {
      isCancelled = true;
    };
  }, [table, fieldKey, tables]);

  // Sync with store when external clear or filter changes
  useEffect(() => {
    if (activeMin && activeMax) {
      setStartDate(activeMin);
      setEndDate(activeMax);
    } else if (datasetMin && datasetMax && !currentFilter) {
      setStartDate(datasetMin);
      setEndDate(datasetMax);
    }
  }, [activeMin, activeMax, datasetMin, datasetMax, currentFilter]);

  // Apply Filter to Store
  const applyRangeFilter = useCallback(
    (start: string, end: string) => {
      if (!start || !end) return;
      if (start > end) {
        // Swap if reversed
        const temp = start;
        start = end;
        end = temp;
      }

      setStartDate(start);
      setEndDate(end);

      // If span equals the full dataset, clear the filter to optimize query engine
      if (start === datasetMin && end === datasetMax) {
        clearFilter(filterKey);
      } else {
        setFilter({
          sourceWidgetId: widget.id,
          table,
          column: fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey,
          operator: 'BETWEEN',
          values: [start, end],
        });
      }
    },
    [datasetMin, datasetMax, fieldKey, filterKey, setFilter, clearFilter, table, widget.id]
  );

  const handleReset = () => {
    clearFilter(filterKey);
    setStartDate(datasetMin);
    setEndDate(datasetMax);
  };

  // Quick Preset Handlers
  const handlePreset = (type: 'all' | 'firstHalf' | 'lastHalf' | 'latest') => {
    if (!datasetMin || !datasetMax || buckets.length === 0) return;

    if (type === 'all') {
      handleReset();
      return;
    }

    if (type === 'firstHalf') {
      const midIdx = Math.floor(buckets.length / 2);
      applyRangeFilter(datasetMin, buckets[midIdx]?.dateStr || datasetMax);
      return;
    }

    if (type === 'lastHalf') {
      const midIdx = Math.floor(buckets.length / 2);
      applyRangeFilter(buckets[midIdx]?.dateStr || datasetMin, datasetMax);
      return;
    }

    if (type === 'latest') {
      const lastIdx = Math.max(0, buckets.length - 3);
      applyRangeFilter(buckets[lastIdx]?.dateStr || datasetMin, datasetMax);
      return;
    }
  };

  const isFilterActive = Boolean(currentFilter);
  const maxBucketCount = useMemo(() => Math.max(1, ...buckets.map((b) => b.count)), [buckets]);

  return (
    <div className="h-full w-full flex flex-col justify-between p-3 select-none font-mono text-xs">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
          <span className="font-semibold text-[var(--plx-text)] truncate">
            {widget.title || `${fieldKey} Slicer`}
          </span>
          {isFilterActive && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 animate-in fade-in">
              ACTIVE
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isFilterActive && (
            <button
              onClick={handleReset}
              title="Reset Date Range to All"
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          {onOpenConfig && (
            <button
              onClick={onOpenConfig}
              aria-label="Configure Slicer Settings"
              title="Configure Slicer Settings"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Density Histogram Visual */}
      <div className="my-2 flex-1 flex flex-col justify-end min-h-[40px] max-h-[70px]">
        {isLoading ? (
          <div className="w-full h-10 flex items-center justify-center text-[10px] text-[var(--plx-text-muted)] animate-pulse">
            Analyzing timeline distribution...
          </div>
        ) : (
          <div className="w-full h-10 flex items-end gap-1 px-1">
            {buckets.map((b, idx) => {
              const heightPct = Math.round((b.count / maxBucketCount) * 100);
              const isInRange = b.dateStr >= startDate && b.dateStr <= endDate;
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                >
                  <div
                    style={{ height: `${Math.max(15, heightPct)}%` }}
                    className={`w-full rounded-t-xs transition-all duration-150 ${
                      isInRange
                        ? 'bg-[var(--prism-primary)] opacity-85 group-hover:opacity-100 group-hover:scale-y-105'
                        : 'bg-[var(--plx-border)] opacity-30 group-hover:opacity-60'
                    }`}
                  />
                  {/* Micro tooltip on hover */}
                  <div className="absolute -top-7 hidden group-hover:flex z-30 px-1.5 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[9px] text-[var(--plx-text)] whitespace-nowrap shadow-md pointer-events-none">
                    {b.dateStr}: {b.count} records
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between text-[9px] text-[var(--plx-text-muted)] px-1 mt-1">
          <span>{datasetMin || 'Start'}</span>
          <span className="opacity-60">Timeline Density</span>
          <span>{datasetMax || 'End'}</span>
        </div>
      </div>

      {/* Manual Date Input Fields */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--plx-border)] shrink-0">
        <div>
          <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">From Date</label>
          <input
            type="date"
            value={startDate}
            min={datasetMin}
            max={endDate || datasetMax}
            onChange={(e) => applyRangeFilter(e.target.value, endDate)}
            className="w-full px-2 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
          />
        </div>
        <div>
          <label className="block text-[10px] text-[var(--plx-text-muted)] mb-1">To Date</label>
          <input
            type="date"
            value={endDate}
            min={startDate || datasetMin}
            max={datasetMax}
            onChange={(e) => applyRangeFilter(startDate, e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
          />
        </div>
      </div>

      {/* Quick Filter Presets */}
      <div className="flex items-center gap-1.5 pt-2 mt-1 shrink-0 overflow-x-auto no-scrollbar">
        <button
          onClick={() => handlePreset('all')}
          className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
            !isFilterActive
              ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)]'
              : 'border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)]'
          }`}
        >
          All
        </button>
        <button
          onClick={() => handlePreset('firstHalf')}
          className="px-2 py-0.5 rounded text-[10px] font-medium border border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
        >
          Early Range
        </button>
        <button
          onClick={() => handlePreset('lastHalf')}
          className="px-2 py-0.5 rounded text-[10px] font-medium border border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
        >
          Recent Range
        </button>
        <button
          onClick={() => handlePreset('latest')}
          className="px-2 py-0.5 rounded text-[10px] font-medium border border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
        >
          Latest
        </button>
      </div>
    </div>
  );
};
