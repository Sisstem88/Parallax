import { useState, useEffect, useMemo } from 'react';
import { runQuery, QuerySpec, QueryFilter, ArrowTable, setMemoryCatalogCache } from '@parallax/query-client';
import { useFilterStore } from '../store/filterStore';
import { useCatalogStore } from '../store/catalogStore';

export interface UseWidgetQueryResult {
  table: ArrowTable | null;
  rows: Record<string, any>[];
  isLoading: boolean;
  error: string | null;
  lastExecuted: number;
  latencyMs: number;
  isFiltered: boolean;
  refetch: () => void;
}

export function useWidgetQuery(widgetId: string, baseSpec: QuerySpec): UseWidgetQueryResult {
  const { activeFilters } = useFilterStore();
  const { tables } = useCatalogStore();

  const [data, setData] = useState<ArrowTable | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastExecuted, setLastExecuted] = useState<number>(Date.now());
  const [manualTrigger, setManualTrigger] = useState<number>(0);

  // Sync catalog tables into query client memory cache
  useEffect(() => {
    if (tables && tables.length > 0) {
      const cacheMap: Record<string, Record<string, any>[]> = {};
      tables.forEach((t) => {
        cacheMap[t.name] = t.previewRows;
      });
      setMemoryCatalogCache(cacheMap);
    }
  }, [tables]);

  // 1. Merge active filters with Self-Filter Exclusion
  const { mergedSpec, isFiltered } = useMemo(() => {
    const externalFilters: QueryFilter[] = [];

    Object.values(activeFilters).forEach((filter) => {
      // Exclude filter if it originated from THIS widget (Self-Filter Exclusion)
      if (filter.sourceWidgetId !== widgetId) {
        externalFilters.push({
          field: `${filter.table}.${filter.column}`,
          table: filter.table,
          column: filter.column,
          operator: filter.operator,
          values: filter.values,
        });
      }
    });

    return {
      mergedSpec: {
        ...baseSpec,
        filters: [...(baseSpec.filters || []), ...externalFilters],
      },
      isFiltered: externalFilters.length > 0,
    };
  }, [widgetId, baseSpec, activeFilters]);

  // 2. Execute DuckDB / Arrow query on filter or spec change
  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);

    runQuery(mergedSpec)
      .then((res) => {
        if (!isCancelled) {
          setData(res);
          setIsLoading(false);
          setError(null);
          setLastExecuted(Date.now());
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          setError(err.message || 'DuckDB Arrow query execution failed');
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [mergedSpec, manualTrigger, tables]);

  return {
    table: data,
    rows: data?.rows || [],
    isLoading,
    error,
    lastExecuted,
    latencyMs: data?.latencyMs || 0.45,
    isFiltered,
    refetch: () => setManualTrigger((prev) => prev + 1),
  };
}
