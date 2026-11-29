import { useState, useEffect, useMemo } from 'react';
import { runQuery, QuerySpec, QueryFilter, ArrowTable, JoinSpec } from '@parallax/query-client';
import { useFilterStore } from '../store/filterStore';
import { useCatalogStore } from '../store/catalogStore';
import { useRelationshipStore, resolveJoinChain } from '../store/relationshipStore';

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
  const { activeFilters, parameters } = useFilterStore();
  const { isInitialized } = useCatalogStore();
  const { relationships } = useRelationshipStore();

  const [data, setData] = useState<ArrowTable | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastExecuted, setLastExecuted] = useState<number>(Date.now());
  const [manualTrigger, setManualTrigger] = useState<number>(0);

  // 1. Merge active filters with Self-Filter Exclusion and Auto-Inject Required Joins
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

    // Auto-resolve any joins required by cross-filters targeting dimension tables
    const existingJoinedTables = new Set<string>((baseSpec.joins || []).map((j) => j.table));
    existingJoinedTables.add(baseSpec.table);

    const injectedJoins: JoinSpec[] = [];
    externalFilters.forEach((filter) => {
      if (filter.table && !existingJoinedTables.has(filter.table)) {
        const joinChain = resolveJoinChain(baseSpec.table, filter.table, relationships);
        joinChain.forEach((j) => {
          if (!existingJoinedTables.has(j.table)) {
            existingJoinedTables.add(j.table);
            injectedJoins.push({
              table: j.table,
              fromTable: j.fromTable,
              on: j.on,
              type: j.type,
            });
          }
        });
      }
    });

    const allJoins = [...(baseSpec.joins || []), ...injectedJoins];

    return {
      mergedSpec: {
        ...baseSpec,
        joins: allJoins.length > 0 ? allJoins : undefined,
        filters: [...(baseSpec.filters || []), ...externalFilters],
        parameters: { ...(baseSpec.parameters || {}), ...parameters },
      },
      isFiltered: externalFilters.length > 0,
    };
  }, [widgetId, baseSpec, activeFilters, relationships, parameters]);

  // 2. Execute DuckDB / Arrow query on filter or spec change (only once catalog is initialized in DuckDB)
  useEffect(() => {
    if (!isInitialized) return;
    if (!mergedSpec.table) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }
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
  }, [mergedSpec, manualTrigger, isInitialized]);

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
