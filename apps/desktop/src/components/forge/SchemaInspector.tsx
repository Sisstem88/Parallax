import React, { useState } from 'react';
import { Key, Link, Plus, BarChart2, ShieldCheck, Database, Layers, RefreshCw } from 'lucide-react';
import { TableSummary, useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';
import { getTypeColor, MicroHistogram } from './DataPreviewGrid';

interface SchemaInspectorProps {
  table: TableSummary;
  onOpenComputedColumnModal: () => void;
}

export const SchemaInspector: React.FC<SchemaInspectorProps> = ({ table, onOpenComputedColumnModal }) => {
  const { castColumnType } = useCatalogStore();
  const { setToast } = useThemeStore();
  const [castingCol, setCastingCol] = useState<string | null>(null);
  return (
    <div className="flex-1 flex flex-col h-full bg-transparent overflow-auto p-5 space-y-5">
      {/* Schema Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60 shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Storage Format</span>
            <Database className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)] uppercase">{table.format}</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1 truncate" title={table.sourceFile}>
            {table.sourceFile}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60 shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Total Columns</span>
            <Layers className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)]">{table.columnCount} fields</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1">
            {table.columns.filter((c) => c.isPrimaryKey).length} PK • {table.columns.filter((c) => c.isForeignKey).length} FK
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60 shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Catalog Cardinality</span>
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--prism-success)]" />
          </div>
          <div className="font-mono text-base font-bold text-[var(--plx-text)]">{table.rowCount.toLocaleString()} rows</div>
          <div className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-1">Memory: {table.memorySize}</div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/60 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--plx-text-muted)] mb-1">
            <span>Schema Mutation</span>
            <BarChart2 className="w-3.5 h-3.5 text-[var(--prism-tertiary)]" />
          </div>
          <button
            onClick={onOpenComputedColumnModal}
            className="flex items-center justify-center gap-2 w-full py-1.5 px-3 rounded-lg bg-[var(--plx-surface)] hover:bg-[var(--plx-card)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-xs font-mono text-[var(--plx-text)] transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Create Computed Column</span>
          </button>
        </div>
      </div>

      {/* Schema Detail Table */}
      <div className="rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/40 overflow-hidden shadow-lg flex-1 flex flex-col">
        <div className="px-4 py-2.5 bg-[var(--plx-card-header)]/90 border-b border-[var(--plx-border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--plx-text)]">
              DuckDB Catalog Schema Definition
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-primary)]">
              {table.name}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[var(--prism-primary)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)]" />
            ANSI SQL DDL Registered
          </span>
        </div>

        <div className="overflow-auto flex-1 bg-[var(--plx-surface)]">
          <table className="w-full text-left font-mono text-xs border-separate border-spacing-0">
            <thead className="sticky top-0 z-20 shadow-md">
              <tr>
                <th className="sticky top-0 z-20 py-2.5 px-4 w-12 text-center text-[10px] border-r border-b-2 border-[var(--plx-border)]/40 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  #
                </th>
                <th className="sticky top-0 z-20 py-2.5 px-4 border-r border-b-2 border-[var(--plx-border)]/40 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  Column Name
                </th>
                <th className="sticky top-0 z-20 py-2.5 px-4 border-r border-b-2 border-[var(--plx-border)]/40 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  Physical Type
                </th>
                <th className="sticky top-0 z-20 py-2.5 px-4 border-r border-b-2 border-[var(--plx-border)]/40 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  Constraint
                </th>
                <th className="sticky top-0 z-20 py-2.5 px-4 border-r border-b-2 border-[var(--plx-border)]/40 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  Distinct Count
                </th>
                <th className="sticky top-0 z-20 py-2.5 px-4 border-b-2 border-b-[var(--prism-primary)]/50 bg-[var(--plx-surface)] text-[var(--plx-text-muted)] select-none">
                  Value Distribution & Range
                </th>
              </tr>
            </thead>
            <tbody>
              {table.columns.map((col, idx) => {
                const colorInfo = getTypeColor(col.type);

                return (
                  <tr
                    key={col.name}
                    className={`transition-colors ${
                      idx % 2 === 1 ? 'bg-[var(--plx-surface)]/20' : 'bg-transparent'
                    } hover:bg-[var(--plx-card)]/50`}
                  >
                    {/* Index */}
                    <td className="py-2.5 px-4 text-center text-[10px] text-[var(--plx-text-muted)]/70 border-r border-b border-[var(--plx-border)]/30">
                      {idx + 1}
                    </td>

                    {/* Column Name with Key Badges */}
                    <td className="py-2.5 px-4 border-r border-b border-[var(--plx-border)]/30">
                      <div className="flex items-center gap-2">
                        {col.isPrimaryKey && (
                          <span
                            title="Primary Key"
                            className="flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] border border-[var(--prism-warning)]/30"
                          >
                            <Key className="w-2.5 h-2.5" />
                            PK
                          </span>
                        )}
                        {col.isForeignKey && (
                          <span
                            title={`Foreign Key references ${col.fkTarget || ''}`}
                            className="flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] border border-[var(--prism-secondary)]/30"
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

                    {/* Physical Type (Interactive Cast Override) */}
                    <td className="py-2.5 px-4 border-r border-b border-[var(--plx-border)]/30">
                      <div className="flex items-center gap-2">
                        <select
                          disabled={castingCol === col.name}
                          value={col.type.toUpperCase()}
                          onChange={async (e) => {
                            const newType = e.target.value;
                            if (newType === col.type.toUpperCase()) return;
                            setCastingCol(col.name);
                            setToast(`Casting column '${col.name}' to ${newType} in DuckDB...`);
                            const res = await castColumnType(table.name, col.name, newType);
                            setCastingCol(null);
                            if (res.success) {
                              setToast(`Converted '${col.name}' to ${newType} in '${table.name}'`);
                            } else {
                              setToast(`Cast failed: ${res.error || 'Type mismatch'}`);
                            }
                          }}
                          title="Click to cast or override column data type in DuckDB"
                          className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border uppercase tracking-wider bg-[var(--plx-surface)] hover:bg-[var(--plx-card)] cursor-pointer outline-none transition-colors ${colorInfo.text} ${colorInfo.border}`}
                          style={{ backgroundColor: 'var(--plx-surface)', color: 'inherit' }}
                        >
                          <option value="VARCHAR" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>VARCHAR</option>
                          <option value="INT" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>INT (32-bit)</option>
                          <option value="BIGINT" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>BIGINT (64-bit)</option>
                          <option value="FLOAT" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>FLOAT</option>
                          <option value="DOUBLE" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>DOUBLE</option>
                          <option value="DECIMAL(12,2)" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>DECIMAL(12,2)</option>
                          <option value="DATE" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>DATE</option>
                          <option value="TIMESTAMP" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>TIMESTAMP</option>
                          <option value="BOOLEAN" className="bg-[var(--plx-surface)] text-[var(--plx-text)]" style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}>BOOLEAN</option>
                        </select>
                        {castingCol === col.name && (
                          <RefreshCw className="w-3 h-3 text-[var(--prism-primary)] animate-spin" />
                        )}
                      </div>
                    </td>

                    {/* Constraint */}
                    <td className="py-2.5 px-4 border-r border-b border-[var(--plx-border)]/30">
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
                    <td className="py-2.5 px-4 text-[var(--plx-text)] border-r border-b border-[var(--plx-border)]/30">
                      <span>{col.distinctCount.toLocaleString()}</span>
                      <span className="text-[10px] text-[var(--plx-text-muted)] ml-1.5">
                        ({Math.round((col.distinctCount / Math.max(table.rowCount, 1)) * 100)}%)
                      </span>
                    </td>

                    {/* Distribution & Range */}
                    <td className="py-2.5 px-4 min-w-[220px] border-b border-[var(--plx-border)]/30">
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
