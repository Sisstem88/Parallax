import React from 'react';
import { Key, Link, Plus, BarChart2, ShieldCheck, Database, Layers } from 'lucide-react';
import { TableSummary } from '../../store/catalogStore';
import { getTypeColor, MicroHistogram } from './DataPreviewGrid';

interface SchemaInspectorProps {
  table: TableSummary;
  onOpenComputedColumnModal: () => void;
}

export const SchemaInspector: React.FC<SchemaInspectorProps> = ({ table, onOpenComputedColumnModal }) => {
  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--plx-bg)] overflow-auto p-6">
      {/* Schema Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Storage Format</span>
            <Database className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)] uppercase">{table.format}</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1 truncate" title={table.sourceFile}>
            {table.sourceFile}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Total Columns</span>
            <Layers className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)]">{table.columnCount} fields</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1">
            {table.columns.filter((c) => c.isPrimaryKey).length} PK • {table.columns.filter((c) => c.isForeignKey).length} FK
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Catalog Cardinality</span>
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--prism-success)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)]">{table.rowCount.toLocaleString()} rows</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1">Memory: {table.memorySize}</div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Schema Mutation</span>
            <BarChart2 className="w-3.5 h-3.5 text-[var(--prism-tertiary)]" />
          </div>
          <button
            onClick={onOpenComputedColumnModal}
            className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-[var(--plx-surface)] hover:bg-[var(--plx-card)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-xs font-mono text-[var(--plx-text)] transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Create Computed Column</span>
          </button>
        </div>
      </div>

      {/* Schema Detail Table */}
      <div className="rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] overflow-hidden shadow-lg">
        <div className="px-4 py-3 bg-[var(--plx-card-header)] border-b border-[var(--plx-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--plx-text)]">
              DuckDB Catalog Schema Definition
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--plx-text-muted)]">
              {table.name}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[var(--prism-primary)]">
            ANSI SQL DDL Registered
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border-b border-[var(--plx-border)]">
              <tr>
                <th className="py-2.5 px-4 w-12 text-center text-[10px]">#</th>
                <th className="py-2.5 px-4">Column Name</th>
                <th className="py-2.5 px-4">Physical Type</th>
                <th className="py-2.5 px-4">Constraint</th>
                <th className="py-2.5 px-4">Distinct Count</th>
                <th className="py-2.5 px-4">Value Distribution & Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--plx-border)]/50">
              {table.columns.map((col, idx) => {
                const colorInfo = getTypeColor(col.type);

                return (
                  <tr key={col.name} className="hover:bg-[var(--plx-surface)]/50 transition-colors">
                    {/* Index */}
                    <td className="py-3 px-4 text-center text-[10px] text-[var(--plx-text-muted)]">
                      {idx + 1}
                    </td>

                    {/* Column Name with Key Badges */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {col.isPrimaryKey && (
                          <span
                            title="Primary Key"
                            className="flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#fbbf24]/10 text-[#fbbf24] border border-[#fbbf24]/30"
                          >
                            <Key className="w-2.5 h-2.5" />
                            PK
                          </span>
                        )}
                        {col.isForeignKey && (
                          <span
                            title={`Foreign Key references ${col.fkTarget || ''}`}
                            className="flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#818cf8]/10 text-[#818cf8] border border-[#818cf8]/30"
                          >
                            <Link className="w-2.5 h-2.5" />
                            FK
                          </span>
                        )}
                        <span className="font-semibold text-[var(--plx-text)]">{col.name}</span>
                        {col.fkTarget && (
                          <span className="text-[10px] text-[var(--plx-text-muted)] italic">
                            &rarr; {col.fkTarget}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Physical Type */}
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${colorInfo.text} ${colorInfo.bg} ${colorInfo.border}`}
                      >
                        {col.type}
                      </span>
                    </td>

                    {/* Constraint */}
                    <td className="py-3 px-4">
                      {col.nullPercentage === 0 ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--prism-success)]/10 text-[var(--prism-success)] border border-[var(--prism-success)]/20">
                          NOT NULL
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--prism-warning)]/10 text-[var(--prism-warning)] border border-[var(--prism-warning)]/20">
                          NULLABLE ({col.nullPercentage}%)
                        </span>
                      )}
                    </td>

                    {/* Distinct Count / Cardinality */}
                    <td className="py-3 px-4 text-[var(--plx-text)]">
                      <span>{col.distinctCount.toLocaleString()}</span>
                      <span className="text-[10px] text-[var(--plx-text-muted)] ml-1.5">
                        ({Math.round((col.distinctCount / Math.max(table.rowCount, 1)) * 100)}%)
                      </span>
                    </td>

                    {/* Distribution & Range */}
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="flex flex-col gap-1">
                        <MicroHistogram bins={col.histogram} colorHex={colorInfo.hex} />
                        {(col.min !== undefined || col.max !== undefined) && (
                          <div className="flex items-center justify-between text-[9px] text-[var(--plx-text-muted)]">
                            <span>Min: {col.min}</span>
                            {col.mean !== undefined && <span>Mean: {col.mean}</span>}
                            <span>Max: {col.max}</span>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
