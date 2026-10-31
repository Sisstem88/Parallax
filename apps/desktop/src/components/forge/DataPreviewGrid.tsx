import React, { useState, useMemo } from 'react';
import { Key, Link, Search } from 'lucide-react';
import { TableSummary, ColumnDataType } from '../../store/catalogStore';

interface DataPreviewGridProps {
  table: TableSummary;
}

export const getTypeColor = (type: ColumnDataType): { text: string; bg: string; border: string; hex: string } => {
  switch (type) {
    case 'INT':
    case 'BIGINT':
      return {
        text: 'text-[var(--prism-primary)]',
        bg: 'bg-[var(--prism-primary)]/10',
        border: 'border-[var(--prism-primary)]/30',
        hex: 'var(--prism-primary)',
      };
    case 'VARCHAR':
      return {
        text: 'text-[var(--prism-secondary)]',
        bg: 'bg-[var(--prism-secondary)]/10',
        border: 'border-[var(--prism-secondary)]/30',
        hex: 'var(--prism-secondary)',
      };
    case 'FLOAT':
    case 'DOUBLE':
      return {
        text: 'text-[var(--prism-success)]',
        bg: 'bg-[var(--prism-success)]/10',
        border: 'border-[var(--prism-success)]/30',
        hex: 'var(--prism-success)',
      };
    case 'TIMESTAMP':
      return {
        text: 'text-[var(--prism-warning)]',
        bg: 'bg-[var(--prism-warning)]/10',
        border: 'border-[var(--prism-warning)]/30',
        hex: 'var(--prism-warning)',
      };
    case 'BOOLEAN':
      return {
        text: 'text-[var(--prism-danger)]',
        bg: 'bg-[var(--prism-danger)]/10',
        border: 'border-[var(--prism-danger)]/30',
        hex: 'var(--prism-danger)',
      };
    default:
      return {
        text: 'text-[var(--plx-text-muted)]',
        bg: 'bg-[var(--plx-surface)]',
        border: 'border-[var(--plx-border)]',
        hex: 'var(--plx-text-muted)',
      };
  }
};

export const MicroHistogram: React.FC<{ bins?: number[]; colorHex: string }> = ({ bins, colorHex }) => {
  if (!bins || bins.length === 0) {
    return (
      <div className="h-3.5 w-full flex items-center justify-center">
        <span className="text-[9px] font-mono text-[var(--plx-text-muted)]/50">—</span>
      </div>
    );
  }

  const maxVal = Math.max(...bins, 1);

  return (
    <div className="h-3.5 w-full flex items-end gap-[2px] px-1 py-0.5 rounded bg-[var(--plx-bg)]/60 border border-[var(--plx-border)]/40">
      {bins.map((val, idx) => {
        const heightPct = Math.max(15, Math.round((val / maxVal) * 100));
        return (
          <div
            key={idx}
            className="flex-1 rounded-[1px] transition-all hover:opacity-100 opacity-80"
            style={{
              height: `${heightPct}%`,
              backgroundColor: colorHex,
            }}
            title={`Bin ${idx + 1}: ${val}`}
          />
        );
      })}
    </div>
  );
};

export const DataPreviewGrid: React.FC<DataPreviewGridProps> = ({ table }) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [hoveredCol, setHoveredCol] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    if (!searchFilter.trim()) return table.previewRows;
    const query = searchFilter.toLowerCase();
    return table.previewRows.filter((row) =>
      Object.values(row).some((val) => String(val).toLowerCase().includes(query))
    );
  }, [table.previewRows, searchFilter]);

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--plx-surface)] overflow-hidden">
      {/* Search & Filter Bar */}
      <div className="px-4 py-2 border-b border-[var(--plx-border)] bg-[var(--plx-surface)] flex items-center justify-between gap-4 shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--plx-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={`Filter ${table.previewRows.length} sample rows...`}
            className="w-full pl-8 pr-3 py-1 bg-[var(--plx-card)] font-mono text-xs text-[var(--plx-text)] rounded border border-[var(--plx-border)] focus:border-[var(--prism-primary)] outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--plx-text-muted)]">
          <span>DuckDB Engine Query:</span>
          <code className="px-2 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--prism-primary)]">
            SELECT * FROM {table.name} LIMIT 100;
          </code>
        </div>
      </div>

      {/* Main Table Scroll Container */}
      <div className="flex-1 overflow-auto relative bg-[var(--plx-surface)]">
        <table className="w-full text-left font-mono text-xs border-separate border-spacing-0">
          {/* Sticky Header with Horizon Shelf */}
          <thead className="sticky top-0 z-20">
            <tr>
              {/* Row Number Header */}
              <th className="sticky top-0 z-20 py-2.5 px-3 w-12 text-center text-[10px] font-mono text-[var(--plx-text-muted)] border-r border-b-2 border-r-[var(--plx-border)]/50 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] select-none shadow-md align-top">
                <span className="inline-block pt-1">#</span>
              </th>

              {table.columns.map((col) => {
                const colorInfo = getTypeColor(col.type);
                const isHovered = hoveredCol === col.name;

                return (
                  <th
                    key={col.name}
                    onMouseEnter={() => setHoveredCol(col.name)}
                    onMouseLeave={() => setHoveredCol(null)}
                    className={`sticky top-0 z-20 py-2.5 px-3 border-r border-b-2 border-r-[var(--plx-border)]/50 border-b-[var(--prism-primary)]/50 min-w-[175px] max-w-[260px] select-none shadow-md transition-colors bg-[var(--plx-surface)] ${
                      isHovered ? 'ring-1 ring-inset ring-[var(--prism-primary)]/40 brightness-110' : ''
                    }`}
                  >
                    {/* Top Tier: Column Identity */}
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {col.isPrimaryKey && (
                          <span title="Primary Key" className="shrink-0 text-[var(--prism-warning)]">
                            <Key className="w-3 h-3" />
                          </span>
                        )}
                        {col.isForeignKey && (
                          <span title={`Foreign Key references ${col.fkTarget || ''}`} className="shrink-0 text-[var(--prism-secondary)]">
                            <Link className="w-3 h-3" />
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-[var(--plx-text)] truncate" title={col.name}>
                          {col.name}
                        </span>
                      </div>

                      {/* Data-Type Badge */}
                      <span
                        className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider shrink-0 ${colorInfo.text} ${colorInfo.bg} ${colorInfo.border}`}
                      >
                        {col.type}
                      </span>
                    </div>

                    {/* Bottom Tier: Statistical Profiling */}
                    <div className="flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] mb-1">
                      <span className={col.nullPercentage > 0 ? 'text-[var(--prism-warning)] font-semibold' : 'text-[var(--plx-text-muted)]'}>
                        {col.nullPercentage}% null
                      </span>
                      <span className="text-[var(--plx-text-muted)]/80">
                        {col.distinctCount.toLocaleString()} distinct
                      </span>
                    </div>

                    <MicroHistogram bins={col.histogram} colorHex={colorInfo.hex} />
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Table Body (Zebra-Striped) */}
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={table.columns.length + 1} className="py-12 text-center text-[var(--plx-text-muted)] font-mono text-xs">
                  No records match current filter: "{searchFilter}"
                </td>
              </tr>
            ) : (
              filteredRows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={`transition-colors group ${
                    rowIdx % 2 === 1 ? 'bg-[var(--plx-surface)]/25' : 'bg-transparent'
                  } hover:bg-[var(--plx-card)]/60`}
                >
                  {/* Row index */}
                  <td className="py-2 px-3 text-center text-[10px] font-mono text-[var(--plx-text-muted)]/70 border-r border-b border-[var(--plx-border)]/30 bg-[var(--plx-surface)]/40 group-hover:bg-[var(--plx-card)]/50">
                    {rowIdx + 1}
                  </td>

                  {/* Column cells */}
                  {table.columns.map((col) => {
                    const val = row[col.name];
                    const isNull = val === null || val === undefined;

                    return (
                      <td
                        key={col.name}
                        className={`py-2 px-3 border-r border-b border-[var(--plx-border)]/30 font-mono text-xs truncate max-w-[260px] ${
                          hoveredCol === col.name ? 'bg-[var(--plx-card)]/40' : ''
                        }`}
                        title={String(val)}
                      >
                        {isNull ? (
                          <span className="italic text-[var(--plx-text-muted)]/40 text-[10px]">null</span>
                        ) : typeof val === 'boolean' ? (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              val
                                ? 'bg-[var(--prism-success)]/15 text-[var(--prism-success)] border border-[var(--prism-success)]/30'
                                : 'bg-[var(--prism-danger)]/15 text-[var(--prism-danger)] border border-[var(--prism-danger)]/30'
                            }`}
                          >
                            {val ? 'TRUE' : 'FALSE'}
                          </span>
                        ) : typeof val === 'number' ? (
                          <span className="text-[var(--prism-primary)] font-medium">
                            {Number.isInteger(val) ? val.toLocaleString() : val.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-[var(--plx-text)]">{String(val)}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Telemetry Footer */}
      <div className="h-8 border-t border-[var(--plx-border)] bg-[var(--plx-surface)] px-4 flex items-center justify-between text-[11px] font-mono text-[var(--plx-text-muted)] shrink-0">
        <div className="flex items-center gap-3">
          <span>
            Displaying <strong className="text-[var(--plx-text)]">{filteredRows.length}</strong> of{' '}
            <strong className="text-[var(--plx-text)]">{table.rowCount.toLocaleString()}</strong> rows
          </span>
          <span className="text-[var(--plx-border)]">•</span>
          <span>
            Columns: <strong className="text-[var(--plx-text)]">{table.columnCount}</strong>
          </span>
          <span className="text-[var(--plx-border)]">•</span>
          <span>
            Memory: <strong className="text-[var(--prism-primary)]">{table.memorySize}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--prism-success)]" />
          <span>Zero-Copy Arrow IPC Pipeline</span>
        </div>
      </div>
    </div>
  );
};
