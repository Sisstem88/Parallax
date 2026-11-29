import React, { useState, useMemo, useCallback } from 'react';
import {
  Table as TableIcon,
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  Search,
  SlidersHorizontal,
  Flame,
  ArrowUpDown,
  Layers,
} from 'lucide-react';
import { WidgetBounds } from '../canvas/canvasTypes';
import { useWidgetQuery } from '../../hooks/useWidgetQuery';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasureStore } from '../../store/measureStore';
import { QuerySpec } from '@parallax/query-client';

interface PivotMatrixWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

interface MatrixCell {
  value: number;
  formatted: string;
}

interface MatrixChildRow {
  key: string;
  label: string;
  cells: Record<string, MatrixCell>;
  rowTotal: number;
}

interface MatrixGroupRow {
  key: string;
  label: string;
  cells: Record<string, MatrixCell>;
  children: MatrixChildRow[];
  rowTotal: number;
  hasChildren: boolean;
}

export const PivotMatrixWidget: React.FC<PivotMatrixWidgetProps> = ({
  widget,
  onOpenConfig,
}) => {
  const { config } = widget;
  const { tables } = useCatalogStore();
  const { measures, formatMetricValue } = useMeasureStore();

  const activeTable = config?.table || tables[0]?.name || '';
  const tableMeta = tables.find((t) => t.name === activeTable);

  // 1. Resolve row hierarchy fields (default to top 2 categorical columns if not explicitly configured)
  const rowFields = useMemo(() => {
    if (config?.rowFields && config.rowFields.length > 0) {
      return config.rowFields;
    }
    if (config?.dimensionField) {
      // Find a secondary categorical column for natural 2-level hierarchy
      const secondaryCol = tableMeta?.columns.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== config.dimensionField &&
          !/id$|_id$/i.test(c.name)
      )?.name;
      return secondaryCol ? [config.dimensionField, secondaryCol] : [config.dimensionField];
    }
    // Fallback: pick first two string columns
    const strCols = (tableMeta?.columns || [])
      .filter((c) => (c.type === 'VARCHAR' || c.type === 'BOOLEAN') && !/id$|_id$/i.test(c.name))
      .map((c) => c.name);
    return strCols.slice(0, 2);
  }, [config?.dimensionField, config?.rowFields, tableMeta?.columns]);

  // 2. Resolve column pivot field (default to a 3rd categorical column if available)
  const columnPivotField = useMemo(() => {
    if (config?.columnPivotField) return config.columnPivotField;
    const available = (tableMeta?.columns || []).find(
      (c) =>
        (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
        !rowFields.includes(c.name) &&
        !/id$|_id$/i.test(c.name)
    );
    return available?.name;
  }, [config?.columnPivotField, rowFields, tableMeta?.columns]);

  // 3. Resolve metric & aggregation
  const metricField = useMemo(() => {
    if (config?.metricField) return config.metricField;
    const numCol = (tableMeta?.columns || []).find(
      (c) =>
        ['INT', 'BIGINT', 'FLOAT', 'DOUBLE'].includes(c.type.toUpperCase()) &&
        !/id$|_id$/i.test(c.name)
    );
    return numCol?.name || 'total_amount';
  }, [config?.metricField, tableMeta?.columns]);

  const aggregation = config?.aggregation || 'SUM';
  const showSubtotals = config?.showSubtotals ?? true;
  const showGrandTotals = config?.showGrandTotals ?? true;

  // Local UI state
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [showHeatmap, setShowHeatmap] = useState(config?.showHeatmap ?? true);
  const [sortCol, setSortCol] = useState<string>('__row_label__');
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC'>('ASC');

  // Format helper
  const assignedMeasure = widget.measureId ? measures[widget.measureId] : undefined;
  const isCurrency =
    config?.format === 'currency' ||
    assignedMeasure?.format?.type === 'currency' ||
    /amount|revenue|price|cost|spend|sales/i.test(metricField);

  const formatVal = useCallback(
    (num: number): string => {
      if (num === 0) return '-';
      if (assignedMeasure) {
        return formatMetricValue(num, assignedMeasure.format);
      }
      if (isCurrency) {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 0,
        }).format(num);
      }
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 1,
      }).format(num);
    },
    [assignedMeasure, formatMetricValue, isCurrency]
  );

  // 4. Construct QuerySpec for DuckDB execution
  const querySpec = useMemo<QuerySpec>(() => {
    const dimensions: string[] = [...rowFields];
    if (columnPivotField && !dimensions.includes(columnPivotField)) {
      dimensions.push(columnPivotField);
    }

    return {
      table: tableMeta ? activeTable : '',
      dimensions: dimensions.length > 0 ? dimensions : (tableMeta?.columns[0]?.name ? [tableMeta.columns[0].name] : []),
      measures: [
        {
          field: metricField,
          aggregation,
          alias: 'val',
        },
      ],
      limit: 1000,
    };
  }, [activeTable, aggregation, columnPivotField, metricField, rowFields, tableMeta]);

  // Execute in DuckDB with self-filter exclusion and active filters
  const { rows: rawRows, isLoading, error, latencyMs } = useWidgetQuery(
    widget.id,
    querySpec
  );

  // 5. Transform flat tuples into Pivot Tree Hierarchy & Transposed Columns
  const { columnHeaders, matrixGroups, grandColumnTotals, grandTotalAll, maxCellValue } = useMemo(() => {
    if (!rawRows || rawRows.length === 0) {
      return {
        columnHeaders: [] as string[],
        matrixGroups: [] as MatrixGroupRow[],
        grandColumnTotals: {} as Record<string, number>,
        grandTotalAll: 0,
        maxCellValue: 1,
      };
    }

    const primaryRowKey = rowFields[0];
    const secondaryRowKey = rowFields[1];
    const pivotKey = columnPivotField;

    // Collect distinct column pivot headers
    const colSet = new Set<string>();
    if (pivotKey) {
      for (const row of rawRows) {
        const pVal = row[pivotKey];
        if (pVal !== null && pVal !== undefined) {
          colSet.add(String(pVal));
        }
      }
    }
    const cols = Array.from(colSet).sort();
    if (cols.length === 0) {
      cols.push('Total');
    }

    // Build hierarchical tree: Map<GroupLabel, Map<ChildLabel, Map<ColHeader, number>>>
    const groupMap = new Map<
      string,
      {
        children: Map<string, Record<string, number>>;
        groupTotals: Record<string, number>;
      }
    >();

    let maxVal = 1;

    for (const row of rawRows) {
      const gLabel = String(row[primaryRowKey] ?? 'Unknown');
      const cLabel = secondaryRowKey ? String(row[secondaryRowKey] ?? 'All') : null;
      const colHeader = pivotKey ? String(row[pivotKey] ?? 'Total') : 'Total';
      const cellNum = Number(row.val ?? 0);

      if (cellNum > maxVal) maxVal = cellNum;

      if (!groupMap.has(gLabel)) {
        groupMap.set(gLabel, {
          children: new Map(),
          groupTotals: {},
        });
      }

      const groupEntry = groupMap.get(gLabel)!;

      // Add to group aggregate
      groupEntry.groupTotals[colHeader] = (groupEntry.groupTotals[colHeader] || 0) + cellNum;

      // Add to child row aggregate if 2nd level exists
      if (cLabel) {
        if (!groupEntry.children.has(cLabel)) {
          groupEntry.children.set(cLabel, {});
        }
        const childCols = groupEntry.children.get(cLabel)!;
        childCols[colHeader] = (childCols[colHeader] || 0) + cellNum;
      }
    }

    // Compile into structured matrix groups
    const groups: MatrixGroupRow[] = [];
    const colTotals: Record<string, number> = {};
    let totalAll = 0;

    for (const [gLabel, gData] of groupMap.entries()) {
      const groupCells: Record<string, MatrixCell> = {};
      let groupRowTotal = 0;

      for (const col of cols) {
        const val = gData.groupTotals[col] || 0;
        groupCells[col] = { value: val, formatted: formatVal(val) };
        groupRowTotal += val;
        colTotals[col] = (colTotals[col] || 0) + val;
      }
      totalAll += groupRowTotal;

      const children: MatrixChildRow[] = [];
      for (const [cLabel, cCols] of gData.children.entries()) {
        const childCells: Record<string, MatrixCell> = {};
        let childRowTotal = 0;
        for (const col of cols) {
          const val = cCols[col] || 0;
          childCells[col] = { value: val, formatted: formatVal(val) };
          childRowTotal += val;
        }
        children.push({
          key: `${gLabel}__${cLabel}`,
          label: cLabel,
          cells: childCells,
          rowTotal: childRowTotal,
        });
      }

      groups.push({
        key: gLabel,
        label: gLabel,
        cells: groupCells,
        children,
        rowTotal: groupRowTotal,
        hasChildren: children.length > 0,
      });
    }

    return {
      columnHeaders: cols,
      matrixGroups: groups,
      grandColumnTotals: colTotals,
      grandTotalAll: totalAll,
      maxCellValue: maxVal,
    };
  }, [columnPivotField, formatVal, rawRows, rowFields]);

  // Initial expand: all groups expanded by default
  React.useEffect(() => {
    if (matrixGroups.length > 0 && expandedRows.size === 0) {
      setExpandedRows(new Set(matrixGroups.map((g) => g.key)));
    }
  }, [matrixGroups, expandedRows.size]);

  // Toggle row expansion
  const toggleRow = (key: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleExpandAll = () => {
    setExpandedRows(new Set(matrixGroups.map((g) => g.key)));
  };

  const handleCollapseAll = () => {
    setExpandedRows(new Set());
  };

  // Sorting and Filtering
  const filteredGroups = useMemo(() => {
    let result = matrixGroups;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result
        .map((group) => {
          const matchGroup = group.label.toLowerCase().includes(q);
          const matchedChildren = group.children.filter((c) =>
            c.label.toLowerCase().includes(q)
          );
          if (matchGroup) return group;
          if (matchedChildren.length > 0) {
            return {
              ...group,
              children: matchedChildren,
            };
          }
          return null;
        })
        .filter((g): g is MatrixGroupRow => g !== null);
    }

    // Sort groups
    const sorted = [...result].sort((a, b) => {
      if (sortCol === '__row_label__') {
        const cmp = a.label.localeCompare(b.label);
        return sortDirection === 'ASC' ? cmp : -cmp;
      }
      if (sortCol === '__total__') {
        return sortDirection === 'ASC' ? a.rowTotal - b.rowTotal : b.rowTotal - a.rowTotal;
      }
      const valA = a.cells[sortCol]?.value || 0;
      const valB = b.cells[sortCol]?.value || 0;
      return sortDirection === 'ASC' ? valA - valB : valB - valA;
    });

    return sorted;
  }, [matrixGroups, searchQuery, sortCol, sortDirection]);

  const handleSort = (colKey: string) => {
    if (sortCol === colKey) {
      setSortDirection((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortCol(colKey);
      setSortDirection('DESC');
    }
  };

  return (
    <div className="h-full w-full flex flex-col justify-between p-3 select-none font-mono text-xs overflow-hidden">
      {/* 1. Header Toolbar */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)] shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <TableIcon className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
          <span className="font-semibold text-[var(--plx-text)] truncate">
            {rowFields.map((f) => f.replace(/_/g, ' ')).join(' / ')}
            {columnPivotField && ` × ${columnPivotField.replace(/_/g, ' ')}`}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[9px] bg-[var(--prism-primary)]/10 text-[var(--prism-primary)] border border-[var(--prism-primary)]/20 uppercase tracking-wider font-semibold">
            PIVOT MATRIX
          </span>
          {latencyMs !== undefined && (
            <span className="text-[10px] text-[var(--plx-text-muted)] hidden sm:inline">
              {latencyMs.toFixed(1)}ms
            </span>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Search */}
          <div className="relative hidden md:block">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[var(--plx-text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter matrix..."
              className="w-28 pl-6 pr-2 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[10px] text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden"
            />
          </div>

          {/* Expand / Collapse All */}
          <button
            onClick={expandedRows.size > 0 ? handleCollapseAll : handleExpandAll}
            title={expandedRows.size > 0 ? 'Collapse All Groups' : 'Expand All Groups'}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] transition-colors cursor-pointer"
          >
            <ChevronsUpDown className="w-3 h-3" />
            <span className="hidden sm:inline">
              {expandedRows.size > 0 ? 'Collapse' : 'Expand'}
            </span>
          </button>

          {/* Heatmap Glow Toggle */}
          <button
            onClick={() => setShowHeatmap((prev) => !prev)}
            title="Toggle Cell Density Heatmap Glow"
            className={`p-1 rounded border transition-colors cursor-pointer ${
              showHeatmap
                ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)]/40 text-[var(--prism-primary)]'
                : 'text-[var(--plx-text-muted)] border-[var(--plx-border)] hover:bg-[var(--plx-surface)]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
          </button>

          {/* Slicer / Widget Config Modal */}
          {onOpenConfig && (
            <button
              onClick={() => onOpenConfig(widget)}
              title="Configure Pivot Matrix"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Interactive Matrix Grid */}
      <div
        data-scrollable="true"
        onWheel={(e) => e.stopPropagation()}
        className="flex-1 overflow-auto overscroll-contain mt-2 border border-[var(--plx-border)] rounded-lg bg-[var(--plx-surface)]/40 min-h-0 relative select-text"
      >
        {isLoading && rawRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-xs text-[var(--plx-text-muted)] animate-pulse">
            <Layers className="w-6 h-6 text-[var(--prism-primary)]" />
            <span>Computing multidimensional rollup in DuckDB...</span>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-full text-xs text-[var(--prism-warning)] p-4 text-center">
            {error}
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-xs text-[var(--plx-text-muted)] p-4">
            <span>No records matching active filters or search.</span>
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            {/* Sticky Column Headers */}
            <thead className="sticky top-0 z-20 bg-[var(--plx-surface)] border-b border-[var(--plx-border)] shadow-xs">
              <tr>
                {/* Frozen Row Hierarchy Header */}
                <th
                  onClick={() => handleSort('__row_label__')}
                  className="sticky left-0 z-30 bg-[var(--plx-surface)] py-2 px-3 font-semibold text-[var(--plx-text-muted)] uppercase tracking-wider text-[10px] cursor-pointer hover:text-[var(--plx-text)] min-w-[200px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {rowFields.map((f) => f.replace(/_/g, ' ')).join(' → ')}
                    </span>
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </div>
                </th>

                {/* Transposed Column Headers */}
                {columnHeaders.map((col) => (
                  <th
                    key={col}
                    onClick={() => handleSort(col)}
                    className="py-2 px-3 font-semibold text-[var(--plx-text-muted)] text-right uppercase tracking-wider text-[10px] cursor-pointer hover:text-[var(--plx-text)] border-l border-[var(--plx-border)]/50 min-w-[110px]"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>{col}</span>
                      {sortCol === col && (
                        <span className="text-[var(--prism-primary)] font-bold">
                          {sortDirection === 'ASC' ? '▲' : '▼'}
                        </span>
                      )}
                    </div>
                  </th>
                ))}

                {/* Matrix Grand Total Header */}
                {showGrandTotals && (
                  <th
                    onClick={() => handleSort('__total__')}
                    className="py-2 px-3 font-bold text-[var(--prism-primary)] text-right uppercase tracking-wider text-[10px] border-l-2 border-[var(--plx-border)] bg-[var(--plx-card)] min-w-[120px] cursor-pointer"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Total</span>
                      {sortCol === '__total__' && (
                        <span>{sortDirection === 'ASC' ? '▲' : '▼'}</span>
                      )}
                    </div>
                  </th>
                )}
              </tr>
            </thead>

            {/* Matrix Body with Expandable Hierarchies */}
            <tbody>
              {filteredGroups.map((group) => {
                const isExpanded = expandedRows.has(group.key);

                return (
                  <React.Fragment key={group.key}>
                    {/* Level 0: Group Row Header */}
                    <tr
                      onClick={() => group.hasChildren && toggleRow(group.key)}
                      className={`border-b border-[var(--plx-border)]/40 hover:bg-[var(--plx-card)]/80 transition-colors group ${
                        group.hasChildren ? 'cursor-pointer' : ''
                      }`}
                    >
                      {/* Group Name & Tree Toggle */}
                      <td className="sticky left-0 z-10 bg-[var(--plx-surface)] group-hover:bg-[var(--plx-card)] py-2 px-3 font-semibold text-[var(--plx-text)] whitespace-nowrap transition-colors">
                        <div className="flex items-center gap-1.5">
                          {group.hasChildren ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRow(group.key);
                              }}
                              className="p-0.5 rounded hover:bg-[var(--plx-border)] text-[var(--prism-primary)] transition-colors cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="w-3.5" />
                          )}
                          <span className="truncate">{group.label}</span>
                          {group.hasChildren && (
                            <span className="text-[10px] text-[var(--plx-text-muted)] font-normal opacity-70">
                              ({group.children.length})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Group Cells per Column */}
                      {columnHeaders.map((col) => {
                        const cell = group.cells[col];
                        const val = cell?.value || 0;
                        const heatOpacity =
                          showHeatmap && maxCellValue > 0
                            ? Math.min(0.35, Math.max(0.04, (val / maxCellValue) * 0.4))
                            : 0;

                        return (
                          <td
                            key={col}
                            style={{
                              backgroundColor:
                                heatOpacity > 0
                                  ? `rgba(56, 189, 248, ${heatOpacity})`
                                  : undefined,
                            }}
                            className="py-2 px-3 text-right font-semibold text-[var(--plx-text)] border-l border-[var(--plx-border)]/40 whitespace-nowrap"
                          >
                            {cell?.formatted || '-'}
                          </td>
                        );
                      })}

                      {/* Group Row Total */}
                      {showGrandTotals && (
                        <td className="py-2 px-3 text-right font-bold text-[var(--prism-primary)] border-l-2 border-[var(--plx-border)] bg-[var(--plx-card)]/50 whitespace-nowrap">
                          {formatVal(group.rowTotal)}
                        </td>
                      )}
                    </tr>

                    {/* Level 1: Expandable Children Rows */}
                    {isExpanded &&
                      group.children.map((child) => (
                        <tr
                          key={child.key}
                          className="border-b border-[var(--plx-border)]/20 hover:bg-[var(--plx-card)]/50 transition-colors"
                        >
                          {/* Child Label Indented */}
                          <td className="sticky left-0 z-10 bg-[var(--plx-surface)]/90 py-1.5 pl-8 pr-3 text-[11px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] whitespace-nowrap transition-colors border-l-2 border-[var(--prism-primary)]/40">
                            <span className="truncate">{child.label}</span>
                          </td>

                          {/* Child Cells per Column */}
                          {columnHeaders.map((col) => {
                            const cell = child.cells[col];
                            const val = cell?.value || 0;
                            const heatOpacity =
                              showHeatmap && maxCellValue > 0
                                ? Math.min(0.25, Math.max(0.02, (val / maxCellValue) * 0.3))
                                : 0;

                            return (
                              <td
                                key={col}
                                style={{
                                  backgroundColor:
                                    heatOpacity > 0
                                      ? `rgba(56, 189, 248, ${heatOpacity})`
                                      : undefined,
                                }}
                                className="py-1.5 px-3 text-right text-[11px] text-[var(--plx-text-muted)] border-l border-[var(--plx-border)]/20 whitespace-nowrap"
                              >
                                {cell?.formatted || '-'}
                              </td>
                            );
                          })}

                          {/* Child Row Total */}
                          {showGrandTotals && (
                            <td className="py-1.5 px-3 text-right text-[11px] font-semibold text-[var(--plx-text)] border-l-2 border-[var(--plx-border)] bg-[var(--plx-card)]/30 whitespace-nowrap">
                              {formatVal(child.rowTotal)}
                            </td>
                          )}
                        </tr>
                      ))}

                    {/* Group Subtotal Row (if subtotals enabled and group expanded) */}
                    {isExpanded && showSubtotals && group.hasChildren && (
                      <tr className="border-b border-[var(--plx-border)]/60 bg-[var(--plx-card)]/30 text-[10px] font-bold text-[var(--plx-text-muted)]">
                        <td className="sticky left-0 z-10 bg-[var(--plx-surface)] py-1.5 pl-6 pr-3 italic uppercase tracking-wider text-[var(--plx-text-muted)]">
                          Subtotal {group.label}
                        </td>
                        {columnHeaders.map((col) => (
                          <td
                            key={col}
                            className="py-1.5 px-3 text-right border-l border-[var(--plx-border)]/40 text-[var(--plx-text)]"
                          >
                            {group.cells[col]?.formatted || '-'}
                          </td>
                        ))}
                        {showGrandTotals && (
                          <td className="py-1.5 px-3 text-right text-[var(--prism-primary)] border-l-2 border-[var(--plx-border)]">
                            {formatVal(group.rowTotal)}
                          </td>
                        )}
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>

            {/* 3. Sticky Grand Total Footer */}
            {showGrandTotals && (
              <tfoot className="sticky bottom-0 z-20 bg-[var(--plx-surface)] border-t-2 border-[var(--prism-primary)]/50 shadow-md">
                <tr className="font-bold text-xs text-[var(--plx-text)]">
                  <td className="sticky left-0 z-30 bg-[var(--plx-surface)] py-2.5 px-3 uppercase tracking-wider text-[var(--prism-primary)]">
                    Grand Total ({matrixGroups.length} Groups)
                  </td>

                  {columnHeaders.map((col) => (
                    <td
                      key={col}
                      className="py-2.5 px-3 text-right border-l border-[var(--plx-border)] text-[var(--plx-text)] whitespace-nowrap"
                    >
                      {formatVal(grandColumnTotals[col] || 0)}
                    </td>
                  ))}

                  <td className="py-2.5 px-3 text-right text-[var(--prism-primary)] border-l-2 border-[var(--plx-border)] bg-[var(--plx-card)] whitespace-nowrap text-sm font-display">
                    {formatVal(grandTotalAll)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>

      {/* 4. Matrix Status Footer */}
      <div className="flex items-center justify-between text-[10px] text-[var(--plx-text-muted)] pt-2 border-t border-[var(--plx-border)] mt-2 shrink-0">
        <div className="flex items-center gap-2">
          <span>
            {matrixGroups.length} row groups • {columnHeaders.length} pivot columns
          </span>
          {showHeatmap && (
            <span className="flex items-center gap-1 text-[var(--prism-primary)] opacity-80">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] animate-pulse" />
              Heatmap on
            </span>
          )}
        </div>
        <div>
          <span>Metric: </span>
          <span className="text-[var(--plx-text)] font-semibold">
            {aggregation}({metricField})
          </span>
        </div>
      </div>
    </div>
  );
};
