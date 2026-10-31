import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Plus,
  Edit2,
  Trash2,
  Calculator,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Code2,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useMeasureStore, MetricDefinition } from '../../store/measureStore';
import { useThemeStore } from '../../store/themeStore';

export const MeasureCatalogDrawer: React.FC = () => {
  const {
    measures,
    isDrawerOpen,
    setDrawerOpen,
    openEditor,
    deleteMeasure,
    createTimeIntelligenceMeasure,
    formatMetricValue,
    compileMeasureToSql,
  } = useMeasureStore();

  const { setToast } = useThemeStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const measureList = useMemo(() => Object.values(measures), [measures]);

  const filteredMeasures = useMemo(() => {
    if (!searchQuery.trim()) return measureList;
    const q = searchQuery.toLowerCase();
    return measureList.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.description && m.description.toLowerCase().includes(q)) ||
        (m.sqlExpression && m.sqlExpression.toLowerCase().includes(q))
    );
  }, [measureList, searchQuery]);

  // Group by category
  const categories = useMemo(() => {
    const map = new Map<string, MetricDefinition[]>();
    filteredMeasures.forEach((m) => {
      const cat = m.category || 'General';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(m);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredMeasures]);

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed top-14 right-0 bottom-0 w-full max-w-md z-40 bg-[var(--plx-surface)] border-l border-[var(--plx-border)] shadow-2xl flex flex-col pointer-events-auto font-mono select-none animate-in slide-in-from-right duration-200">
      {/* Drawer Header */}
      <div className="p-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[var(--prism-primary)]" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--plx-text)] tracking-wide flex items-center gap-1.5">
                <span>The Metric Vault</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-primary)] font-bold">
                  {measureList.length}
                </span>
              </h3>
              <p className="text-[10px] text-[var(--plx-text-muted)]">
                Reusable ANSI SQL & Visual Measures
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => openEditor(null)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-bold text-xs hover:opacity-95 active:scale-95 transition-all shadow-sm"
              title="Author New Reusable Measure"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
            <button
              onClick={() => setDrawerOpen(false)}
              className="p-1 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Drag-Drop Guide */}
        <div className="p-3 border-b border-[var(--plx-border)] bg-[var(--plx-card)]/40 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--plx-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search measures by name or expression..."
              className="w-full pl-8 pr-3 py-1.5 bg-[var(--plx-surface)] text-xs text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)]/50 text-[10px] text-[var(--plx-text-muted)]">
            <GripVertical className="w-3 h-3 text-[var(--prism-primary)] shrink-0" />
            <span>Drag any metric chip directly onto a canvas card to assign it.</span>
          </div>
        </div>

        {/* Categorized Metric Tree */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {categories.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--plx-text-muted)]">
              No measures match "{searchQuery}"
            </div>
          ) : (
            categories.map(([category, items]) => {
              const isCollapsed = collapsedCategories[category];

              return (
                <div key={category} className="rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/30 overflow-hidden">
                  {/* Category Folder Header */}
                  <div
                    onClick={() => toggleCategory(category)}
                    className="px-3 py-2 bg-[var(--plx-card)]/60 hover:bg-[var(--plx-card)] flex items-center justify-between cursor-pointer transition-colors border-b border-[var(--plx-border)]/50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--plx-text-muted)] shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--prism-primary)] shrink-0" />
                      )}
                      <span className="font-semibold text-xs text-[var(--plx-text)] truncate">
                        {category}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--plx-text-muted)] font-normal">
                      {items.length} measure{items.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Category Measure Items */}
                  {!isCollapsed && (
                    <div className="p-1.5 space-y-1.5">
                      {items.map((measure) => {
                        const isSql = measure.type === 'sql';
                        const compiledSql = compileMeasureToSql(measure);
                        const samplePreview =
                          measure.format.type === 'percentage'
                            ? formatMetricValue(74.2, measure.format)
                            : formatMetricValue(184.5, measure.format);

                        return (
                          <div
                            key={measure.id}
                            draggable={true}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/parallax-measure-id', measure.id);
                              e.dataTransfer.setData('text/plain', measure.name);
                              e.dataTransfer.effectAllowed = 'copyMove';
                              setToast(`Dragging metric "${measure.name}" — drop onto any card or canvas`);
                            }}
                            className="p-2.5 rounded-lg border border-[var(--plx-border)]/60 bg-[var(--plx-surface)]/80 hover:bg-[var(--plx-card)] hover:border-[var(--plx-border-hover)] transition-all cursor-grab active:cursor-grabbing group shadow-xs relative"
                          >
                            {/* Card Top: Type badge, Name, Actions */}
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <GripVertical className="w-3 h-3 text-[var(--plx-text-muted)] opacity-30 group-hover:opacity-80 shrink-0" />
                                {isSql ? (
                                  <span
                                    title="Analytical Raw SQL Expression"
                                    className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] border border-[var(--prism-warning)]/30 flex items-center gap-1 shrink-0"
                                  >
                                    <Code2 className="w-2.5 h-2.5" />
                                    SQL
                                  </span>
                                ) : (
                                  <span
                                    title="Visual Aggregation Rule"
                                    className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 flex items-center gap-1 shrink-0"
                                  >
                                    <Layers className="w-2.5 h-2.5" />
                                    VISUAL
                                  </span>
                                )}
                                <span className="font-semibold text-xs text-[var(--plx-text)] truncate" title={measure.name}>
                                  {measure.name}
                                </span>
                              </div>

                              {/* Action Buttons */}
                              <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                                <span className="px-1.5 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)] text-[10px] font-bold text-[var(--prism-success)]">
                                  {samplePreview}
                                </span>
                                <button
                                  onClick={() => openEditor(measure.id)}
                                  className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]"
                                  title="Edit Measure"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => {
                                    deleteMeasure(measure.id);
                                    setToast(`Deleted measure "${measure.name}"`);
                                  }}
                                  className="p-1 rounded hover:bg-[var(--prism-danger)]/15 text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)]"
                                  title="Delete Measure"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Description / SQL preview */}
                            <div className="text-[10px] text-[var(--plx-text-muted)] truncate font-normal pl-4">
                              {measure.description || compiledSql}
                            </div>

                            {/* 1-Click Time Intelligence Presets */}
                            {measure.category !== 'Time Intelligence' && (
                              <div className="flex items-center gap-1.5 mt-2 pt-1.5 border-t border-[var(--plx-border)]/40 text-[9px] pl-4">
                                <span className="text-[var(--plx-text-muted)] flex items-center gap-0.5">
                                  <Zap className="w-2.5 h-2.5 text-[var(--prism-warning)]" />
                                  <span>Time Intel:</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const m = createTimeIntelligenceMeasure(measure.id, 'MOM_GROWTH');
                                    if (m) setToast(`Created "${m.name}" in The Vault`);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[var(--plx-card)] hover:bg-[var(--prism-primary)]/20 text-[var(--plx-text)] hover:text-[var(--prism-primary)] border border-[var(--plx-border)] transition-colors cursor-pointer"
                                  title="Create 1-click Month-over-Month Growth %"
                                >
                                  MoM %
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const m = createTimeIntelligenceMeasure(measure.id, 'YOY_GROWTH');
                                    if (m) setToast(`Created "${m.name}" in The Vault`);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[var(--plx-card)] hover:bg-[var(--prism-primary)]/20 text-[var(--plx-text)] hover:text-[var(--prism-primary)] border border-[var(--plx-border)] transition-colors cursor-pointer"
                                  title="Create 1-click Year-over-Year Growth %"
                                >
                                  YoY %
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const m = createTimeIntelligenceMeasure(measure.id, 'YTD');
                                    if (m) setToast(`Created "${m.name}" in The Vault`);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[var(--plx-card)] hover:bg-[var(--prism-primary)]/20 text-[var(--plx-text)] hover:text-[var(--prism-primary)] border border-[var(--plx-border)] transition-colors cursor-pointer"
                                  title="Create 1-click Year-to-Date Cumulative Total"
                                >
                                  YTD
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3 border-t border-[var(--plx-border)] bg-[var(--plx-surface)] text-[10px] text-[var(--plx-text-muted)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>DuckDB Engine Native • Zero DAX</span>
          </div>
          <button
            onClick={() => openEditor(null)}
            className="text-[var(--prism-primary)] font-semibold hover:underline"
          >
            + Create Custom Measure
          </button>
        </div>
      </div>
  );
};
