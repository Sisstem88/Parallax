import { create } from 'zustand';

export interface ActiveFilter {
  sourceWidgetId: string;
  table: string;
  column: string;
  operator: 'EQUALS' | 'IN' | 'BETWEEN';
  values: (string | number)[];
}

export interface FilterState {
  activeFilters: Record<string, ActiveFilter>; // keyed by `${table}.${column}`
  setFilter: (filter: ActiveFilter) => void;
  clearFilter: (filterKey: string) => void;
  clearAllFilters: () => void;
  toggleFilter: (sourceWidgetId: string, table: string, column: string, value: string | number) => void;
  isFilterActive: (table: string, column: string, value: string | number) => boolean;
}

export const useFilterStore = create<FilterState>((set, get) => ({
  activeFilters: {},

  setFilter: (filter) => {
    const key = `${filter.table}.${filter.column}`;
    set((state) => ({
      activeFilters: {
        ...state.activeFilters,
        [key]: filter,
      },
    }));
  },

  clearFilter: (filterKey) => {
    set((state) => {
      const copy = { ...state.activeFilters };
      delete copy[filterKey];
      return { activeFilters: copy };
    });
  },

  clearAllFilters: () => {
    set({ activeFilters: {} });
  },

  toggleFilter: (sourceWidgetId, table, column, value) => {
    const key = `${table}.${column}`;
    const current = get().activeFilters[key];

    if (current && current.values.length === 1 && String(current.values[0]) === String(value)) {
      // Toggle off / deselect
      get().clearFilter(key);
    } else {
      // Set new active filter
      get().setFilter({
        sourceWidgetId,
        table,
        column,
        operator: 'EQUALS',
        values: [value],
      });
    }
  },

  isFilterActive: (table, column, value) => {
    const key = `${table}.${column}`;
    const current = get().activeFilters[key];
    if (!current) return false;
    return current.values.some((v) => String(v) === String(value));
  },
}));

// Expose on window for runtime automation and inspection
if (typeof window !== 'undefined') {
  (window as any).__filterStore = useFilterStore;
}
