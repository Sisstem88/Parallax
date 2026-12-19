import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Filter, Search, RotateCcw, SlidersHorizontal, Check } from 'lucide-react';
import { WidgetBounds } from '../../canvas/canvasTypes';
import { useFilterStore } from '../../../store/filterStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { ParallaxEngine } from '@parallax/query-client';

interface CategorySlicerProps {
  widget: WidgetBounds;
  onOpenConfig?: () => void;
}

interface CategoryItem {
  name: string;
  count: number;
}

export const CategorySlicer: React.FC<CategorySlicerProps> = ({ widget, onOpenConfig }) => {
  const { config } = widget;
  const { activeFilters, setFilter, clearFilter } = useFilterStore();
  const { tables } = useCatalogStore();

  const table = config?.table || tables[0]?.name || '';
  const fieldKey = config?.dimensionField || '';
  const filterKey = `${table}.${fieldKey}`;

  // Current active filter from store
  const currentFilter = activeFilters[filterKey];
  const activeValues = useMemo(() => {
    if (!currentFilter) return new Set<string>();
    return new Set(currentFilter.values.map(String));
  }, [currentFilter]);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // 1. Fetch distinct categories and counts from DuckDB
  useEffect(() => {
    let isCancelled = false;

    const fetchCategories = async () => {
      if (!table || !fieldKey || !tables.some((t) => t.name === table)) {
        setCategories([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      try {
        const engine = ParallaxEngine.getInstance();
        await engine.init();

        const cleanCol = (fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey).replace(/"/g, '""');
        const safeTable = table.replace(/"/g, '""');

        const sql = `
          SELECT 
            CAST("${cleanCol}" AS VARCHAR) as category,
            COUNT(*)::INT as cnt
          FROM "${safeTable}"
          WHERE "${cleanCol}" IS NOT NULL
          GROUP BY category
          ORDER BY cnt DESC
          LIMIT 100;
        `;

        const res = await engine.rawQuery(sql);

        if (!isCancelled) {
          setCategories(
            res.rows.map((r: any) => ({
              name: String(r.category || ''),
              count: Number(r.cnt || 0),
            }))
          );
          setIsLoading(false);
        }
      } catch (err) {
        console.warn('Failed to fetch categories for slicer:', err);
        if (!isCancelled) setIsLoading(false);
      }
    };

    fetchCategories();

    return () => {
      isCancelled = true;
    };
  }, [table, fieldKey, tables]);

  // Toggle a single category
  const toggleCategory = useCallback(
    (catName: string) => {
      const cleanCol = fieldKey.includes('.') ? fieldKey.split('.').pop()! : fieldKey;
      const allNames = categories.map((c) => c.name);

      let nextSelected: string[];

      if (activeValues.size === 0) {
        // If currently nothing is filtered (meaning all are active), clicking one means "only this one"
        nextSelected = [catName];
      } else if (activeValues.has(catName)) {
        // Deselect it
        nextSelected = Array.from(activeValues).filter((v) => v !== catName);
      } else {
        // Add to active
        nextSelected = [...Array.from(activeValues), catName];
      }

      // If user selected all, or deselected all, clear the filter to include all records
      if (nextSelected.length === 0 || nextSelected.length >= allNames.length) {
        clearFilter(filterKey);
      } else {
        setFilter({
          sourceWidgetId: widget.id,
          table,
          column: cleanCol,
          operator: 'IN',
          values: nextSelected,
        });
      }
    },
    [activeValues, categories, clearFilter, fieldKey, filterKey, setFilter, table, widget.id]
  );

  const handleSelectAll = () => {
    clearFilter(filterKey);
  };

  const handleClear = () => {
    clearFilter(filterKey);
  };

  const isFilterActive = activeValues.size > 0 && activeValues.size < categories.length;

  // Filtered categories by search
  const visibleCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const q = searchQuery.toLowerCase();
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  return (
    <div className="h-full w-full flex flex-col justify-between p-3 select-none font-mono text-xs">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Filter className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
          <span className="font-semibold text-[var(--plx-text)] truncate">
            {widget.title || `${fieldKey} Slicer`}
          </span>
          {isFilterActive && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 animate-in fade-in">
              {activeValues.size} OF {categories.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isFilterActive && (
            <button
              onClick={handleClear}
              title="Clear Filter (Select All)"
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

      {/* Search Input */}
      <div className="relative my-2 shrink-0">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--plx-text-muted)]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search ${categories.length} items...`}
          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors"
        />
      </div>

      {/* Scrollable Checkbox List */}
      <div
        data-scrollable="true"
        onWheel={(e) => e.stopPropagation()}
        className="flex-1 overflow-y-auto overscroll-contain pr-1 flex flex-col gap-1 min-h-0"
      >
        {isLoading ? (
          <div className="text-center py-6 text-xs text-[var(--plx-text-muted)] animate-pulse">
            Loading categories...
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className="text-center py-6 text-xs text-[var(--plx-text-muted)]">
            No matching items
          </div>
        ) : (
          visibleCategories.map((cat) => {
            // Checked if either:
            // 1. Specific items are active and this item is in it
            // 2. No filter is active (meaning all items are selected by default)
            const isChecked = activeValues.size === 0 || activeValues.has(cat.name);

            return (
              <div
                key={cat.name}
                role="button"
                tabIndex={0}
                onClick={() => toggleCategory(cat.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleCategory(cat.name);
                  }
                }}
                className={`flex items-center justify-between p-1.5 px-2 rounded-lg cursor-pointer transition-colors border ${
                  isChecked && activeValues.size > 0
                    ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)]/40 text-[var(--plx-text)] font-semibold'
                    : 'border-transparent hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-colors shrink-0 ${
                      isChecked && activeValues.size > 0
                        ? 'bg-[var(--prism-primary)] border-[var(--prism-primary)] text-[var(--plx-bg)]'
                        : isChecked
                        ? 'bg-[var(--plx-border)]/40 border-[var(--plx-border)] text-[var(--plx-text-muted)]'
                        : 'border-[var(--plx-border)]'
                    }`}
                  >
                    {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                  <span className="truncate text-xs">{cat.name}</span>
                </div>

                <span className="text-[10px] font-mono opacity-70 px-1.5 py-0.5 rounded bg-[var(--plx-surface)] shrink-0">
                  {cat.count}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Action Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--plx-border)] text-[10px] text-[var(--plx-text-muted)] shrink-0">
        <button
          onClick={handleSelectAll}
          className="hover:text-[var(--prism-primary)] transition-colors cursor-pointer"
        >
          Select All
        </button>
        <span>
          {isFilterActive
            ? `${activeValues.size} selected`
            : `All ${categories.length} active`}
        </span>
      </div>
    </div>
  );
};
