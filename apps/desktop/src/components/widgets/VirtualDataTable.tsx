import React, { useState, useMemo } from 'react';
import { Table, Search, ArrowUpDown, Filter } from 'lucide-react';
import { useWidgetQuery } from '../../hooks/useWidgetQuery';
import { useFilterStore } from '../../store/filterStore';
import { QuerySpec } from '@parallax/query-client';

const GRID_QUERY_SPEC: QuerySpec = {
  table: 'fact_tasks',
  joins: [{ table: 'dim_projects', on: ['project_id', 'project_id'] }],
  orderBy: [{ field: 'task_id', direction: 'ASC' }],
  limit: 100,
};

export const VirtualDataTable: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<string>('task_id');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const { rows, isLoading, latencyMs, isFiltered } = useWidgetQuery('data-grid', GRID_QUERY_SPEC);
  const { activeFilters, toggleFilter, isFilterActive } = useFilterStore();

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleRowClick = (status: string) => {
    toggleFilter('data-grid', 'fact_tasks', 'status', status);
  };

  const filteredAndSortedRows = useMemo(() => {
    let result = [...rows];

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter((r) =>
        Object.values(r).some((v) => String(v).toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return result;
  }, [rows, searchTerm, sortField, sortAsc]);

  const isStatusFiltered = Boolean(activeFilters['fact_tasks.status']);

  return (
    <div className={`h-full w-full flex flex-col justify-between text-xs font-mono transition-opacity ${isLoading ? 'opacity-85' : 'opacity-100'}`}>
      {/* Header and Live Search Bar */}
      <div className="flex items-center justify-between pb-2 mb-1 border-b border-[var(--plx-border)] gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Table className="w-3.5 h-3.5 text-[var(--prism-primary)] shrink-0" />
          <span className="font-semibold text-[var(--plx-text)] truncate">
            Live Arrow Stream
          </span>
          {isFiltered && (
            <span className="flex items-center gap-1 px-1.5 py-0.2 rounded bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 text-[9px] text-[var(--prism-primary)] shrink-0">
              <Filter className="w-2.5 h-2.5" />
              Filtered ({filteredAndSortedRows.length})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-36 sm:w-44">
            <Search className="w-3 h-3 text-[var(--plx-text-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search stream..."
              className="w-full pl-6 pr-2 py-0.5 bg-[var(--plx-surface)] text-[10px] text-[var(--plx-text)] rounded border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
            />
          </div>
          <span className="text-[9px] text-[var(--plx-text-muted)] shrink-0">
            {latencyMs}ms
          </span>
        </div>
      </div>

      {/* Virtual Table Scroll Area */}
      <div
        data-scrollable="true"
        onWheel={(e) => e.stopPropagation()}
        className="flex-1 min-h-0 overflow-auto overscroll-contain rounded border border-[var(--plx-border)]/50 bg-[var(--plx-surface)]/40"
      >
        <table className="w-full text-left text-[11px] border-collapse">
          <thead className="sticky top-0 bg-[var(--plx-surface)] border-b border-[var(--plx-border)] z-10 text-[var(--plx-text-muted)]">
            <tr>
              <th
                onClick={() => handleSort('task_id')}
                className="py-1.5 px-2.5 cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center gap-1">
                  <span>ID</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
              <th
                onClick={() => handleSort('title')}
                className="py-1.5 px-2.5 cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center gap-1">
                  <span>Title</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
              <th
                onClick={() => handleSort('project_name')}
                className="py-1.5 px-2.5 cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center gap-1">
                  <span>Project</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
              <th
                onClick={() => handleSort('orbit_level')}
                className="py-1.5 px-2.5 cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center gap-1">
                  <span>Orbit</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
              <th
                onClick={() => handleSort('burn_rate')}
                className="py-1.5 px-2.5 text-right cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Burn</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
              <th
                onClick={() => handleSort('status')}
                className="py-1.5 px-2.5 text-center cursor-pointer hover:text-[var(--plx-text)]"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Status</span>
                  <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--plx-border)]/30">
            {filteredAndSortedRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--plx-text-muted)] text-[10px]">
                  No matching tasks found
                </td>
              </tr>
            ) : (
              filteredAndSortedRows.slice(0, 50).map((row) => {
                const isSelectedStatus = isFilterActive('fact_tasks', 'status', row.status);

                return (
                  <tr
                    key={row.task_id}
                    onClick={() => handleRowClick(row.status)}
                    className={`hover:bg-[var(--plx-card)] cursor-pointer transition-colors ${
                      isSelectedStatus ? 'bg-[var(--prism-primary)]/15' : ''
                    }`}
                    title="Click row status to cross-filter dashboard"
                  >
                    <td className="py-1 px-2.5 text-[var(--prism-primary)] font-semibold">
                      #{row.task_id}
                    </td>
                    <td className="py-1 px-2.5 max-w-[180px] truncate text-[var(--plx-text)]" title={row.title}>
                      {row.title}
                    </td>
                    <td className="py-1 px-2.5 text-[var(--prism-secondary)] truncate max-w-[120px]">
                      {row.project_name || row['dim_projects.project_name'] || `Project ${row.project_id}`}
                    </td>
                    <td className="py-1 px-2.5 text-[var(--plx-text-muted)] text-[10px]">
                      {row.orbit_level}
                    </td>
                    <td className="py-1 px-2.5 text-right text-[var(--prism-success)] font-semibold">
                      {Number(row.burn_rate).toFixed(1)}
                    </td>
                    <td className="py-1 px-2.5 text-center">
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-bold border ${
                          row.status === 'DONE'
                            ? 'bg-[var(--prism-success)]/15 text-[var(--prism-success)] border-[var(--prism-success)]/30'
                            : row.status === 'IN_FLIGHT'
                            ? 'bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border-[var(--prism-primary)]/30'
                            : row.status === 'BLOCKED'
                            ? 'bg-[var(--prism-danger)]/15 text-[var(--prism-danger)] border-[var(--prism-danger)]/30'
                            : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-[var(--plx-border)]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Instructions */}
      <div className="flex items-center justify-between text-[10px] text-[var(--plx-text-muted)] pt-1 border-t border-[var(--plx-border)]/40 shrink-0">
        <span>Click row to filter dashboard by status</span>
        {isStatusFiltered && (
          <button
            onClick={() => toggleFilter('data-grid', 'fact_tasks', 'status', '')}
            className="text-[var(--prism-warning)] hover:underline"
          >
            Clear Status Filter
          </button>
        )}
      </div>
    </div>
  );
};
