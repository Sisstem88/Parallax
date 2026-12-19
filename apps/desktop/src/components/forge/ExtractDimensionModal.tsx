import React, { useState, useMemo } from 'react';
import {
  X,
  GitFork,
  Check,
  Code2,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { useCatalogStore } from '../../store/catalogStore';
import { useRelationshipStore } from '../../store/relationshipStore';
import { useThemeStore } from '../../store/themeStore';
import { quoteIdent } from '@parallax/query-client';

interface ExtractDimensionModalProps {
  tableName: string;
  onClose: () => void;
}

export const ExtractDimensionModal: React.FC<ExtractDimensionModalProps> = ({
  tableName,
  onClose,
}) => {
  const { tables, extractDimension } = useCatalogStore();
  const { addRelationship, ensureNodesExist, autoLayoutStarSchema, autoDetectRelationships } = useRelationshipStore();
  const { setToast } = useThemeStore();

  const sourceTable = tables.find((t) => t.name === tableName);
  const columns = sourceTable?.columns || [];

  // Default PK to first ID column or first column
  const defaultPk = useMemo(() => {
    const idCol = columns.find(
      (c) =>
        c.isPrimaryKey ||
        c.name.toLowerCase().endsWith('_id') ||
        c.name.toLowerCase().startsWith('id_') ||
        c.name.toLowerCase() === 'id'
    );
    return idCol?.name || columns[0]?.name || '';
  }, [columns]);

  const [primaryKey, setPrimaryKey] = useState<string>(defaultPk);
  const [selectedCols, setSelectedCols] = useState<Set<string>>(
    new Set(defaultPk ? [defaultPk] : [])
  );
  const [dimName, setDimName] = useState<string>(() => {
    const clean = defaultPk
      .replace(/_id$/i, '')
      .replace(/^id_/i, '')
      .replace(/[^a-z0-9_]/gi, '_')
      .toLowerCase();
    return clean ? `dim_${clean}s` : `dim_${tableName}_sub`;
  });
  const [removeFromSource, setRemoveFromSource] = useState<boolean>(true);
  const [autoWire, setAutoWire] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showSqlPreview, setShowSqlPreview] = useState<boolean>(false);

  // Update suggested dimName when PK changes
  const handlePkChange = (newPk: string) => {
    const oldPk = primaryKey;
    setPrimaryKey(newPk);
    setSelectedCols((prev) => {
      const next = new Set(prev);
      if (oldPk && oldPk !== newPk) {
        next.delete(oldPk);
      }
      next.add(newPk);
      return next;
    });

    const clean = newPk
      .replace(/_id$/i, '')
      .replace(/^id_/i, '')
      .replace(/[^a-z0-9_]/gi, '_')
      .toLowerCase();
    if (clean) {
      setDimName(`dim_${clean}s`);
    }
  };

  const toggleColumn = (colName: string) => {
    if (colName === primaryKey) return; // PK is mandatory
    setSelectedCols((prev) => {
      const next = new Set(prev);
      if (next.has(colName)) {
        next.delete(colName);
      } else {
        next.add(colName);
      }
      return next;
    });
  };

  // Helper to auto-select all text columns or attributes related to the PK
  const handleSelectTextAttributes = () => {
    const next = new Set<string>([primaryKey]);
    columns.forEach((c) => {
      if (c.type === 'VARCHAR' || c.type === 'BOOLEAN') {
        next.add(c.name);
      }
    });
    setSelectedCols(next);
  };

  // Generated DuckDB SQL string for preview
  const generatedSql = useMemo(() => {
    const colsArray = Array.from(selectedCols);
    const colsSql = colsArray.map((c) => quoteIdent(c)).join(', ');
    const qDim = quoteIdent(dimName);
    const qTable = quoteIdent(tableName);
    const qPk = quoteIdent(primaryKey);
    let sql = `-- 1. Extract Unique Records into Dimension Satellite\nCREATE OR REPLACE TABLE ${qDim} AS\nSELECT DISTINCT ${colsSql}\nFROM ${qTable}\nWHERE ${qPk} IS NOT NULL;`;

    if (removeFromSource) {
      const dropped = colsArray.filter((c) => c !== primaryKey);
      const remaining = columns
        .map((c) => c.name)
        .filter((c) => !dropped.includes(c));
      const remSql = remaining.map((c) => quoteIdent(c)).join(', ');
      sql += `\n\n-- 2. Clean Source Table to Lean Fact Table (Retaining FK ${qPk})\nCREATE OR REPLACE TABLE ${qTable} AS\nSELECT ${remSql}\nFROM ${qTable};`;
    }

    return sql;
  }, [dimName, tableName, primaryKey, selectedCols, removeFromSource, columns]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dimName.trim()) {
      setToast('Dimension table name cannot be empty');
      return;
    }
    if (!primaryKey) {
      setToast('Please select a Primary Key');
      return;
    }
    if (selectedCols.size <= 1 && removeFromSource) {
      setToast('Please select at least one descriptive attribute column to extract with the key');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await extractDimension({
        sourceTableName: tableName,
        dimensionTableName: dimName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        primaryKey,
        selectedColumns: Array.from(selectedCols),
        removeFromSource,
        autoWire,
      });

      if (!res.success) {
        setToast(`Error: ${res.error}`);
        setIsSubmitting(false);
        return;
      }

      // Auto-wire in Constellation
      if (autoWire) {
        const latestTables = useCatalogStore.getState().tables;
        useRelationshipStore.getState().pruneOrphanedRelationships(latestTables);
        ensureNodesExist(latestTables.map((t) => ({ name: t.name, type: t.type })));
        addRelationship({
          fromTable: tableName,
          fromColumn: primaryKey,
          toTable: res.newTableName || dimName,
          toColumn: primaryKey,
          cardinality: 'N:1',
          joinType: 'LEFT',
        });
        autoDetectRelationships(latestTables);
        autoLayoutStarSchema(latestTables.map((t) => ({ name: t.name, type: t.type })));
      }

      setToast(
        `Successfully extracted '${res.newTableName || dimName}' (${res.rowCount || 0} unique records) & wired to '${tableName}'!`
      );
      onClose();
    } catch (err: any) {
      setToast(`Extraction failed: ${err.message || err}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150 select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="extract-dimension-modal-title"
        className="w-full max-w-2xl rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--prism-secondary)]/15 border border-[var(--prism-secondary)]/30 flex items-center justify-center text-[var(--prism-secondary)]">
              <GitFork className="w-4 h-4 rotate-90" />
            </div>
            <div>
              <h3 id="extract-dimension-modal-title" className="font-display font-bold text-sm text-[var(--plx-text)] tracking-wide">
                Extract Dimension
              </h3>
              <p className="font-mono text-[10px] text-[var(--plx-text-muted)] mt-0.5">
                From <strong className="text-[var(--prism-primary)]">{tableName}</strong> ({sourceTable?.rowCount.toLocaleString()} rows)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Extract Dimension modal"
            className="p-1.5 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Scrollable Form Body */}
          <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 font-mono text-xs">
            {/* Dimension Table Name */}
            <div>
              <label className="block text-[11px] text-[var(--plx-text-muted)] mb-1.5 font-semibold">
                Dimension Name
              </label>
              <input
                type="text"
                value={dimName}
                onChange={(e) => setDimName(e.target.value)}
                placeholder="e.g. dim_customers"
                className="w-full px-3 py-2 bg-[var(--plx-card)] text-[var(--prism-secondary)] font-bold rounded-lg border border-[var(--plx-border)] focus:border-[var(--prism-secondary)] outline-none transition-colors"
                required
              />
            </div>

            {/* Primary Key Selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] text-[var(--plx-text-muted)] font-semibold">
                  Primary Key
                </label>
                <span className="text-[10px] text-[var(--plx-text-muted)]">Foreign key in {tableName}</span>
              </div>
              <div className="relative">
                <select
                  value={primaryKey}
                  onChange={(e) => handlePkChange(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 bg-[var(--plx-surface)] text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--prism-primary)] outline-none cursor-pointer appearance-none text-xs font-mono transition-colors"
                  style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}
                >
                  {columns.map((c) => (
                    <option
                      key={c.name}
                      value={c.name}
                      className="bg-[var(--plx-surface)] text-[var(--plx-text)]"
                      style={{ backgroundColor: 'var(--plx-surface)', color: 'var(--plx-text)' }}
                    >
                      {c.name} ({c.type} • {c.distinctCount} distinct)
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--plx-text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Column Selection for Dimension */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] text-[var(--plx-text-muted)] font-semibold">
                  Attributes ({selectedCols.size} of {columns.length})
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectTextAttributes}
                    className="px-2 py-0.5 rounded bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[10px] text-[var(--prism-primary)] transition-colors cursor-pointer"
                  >
                    Text attributes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCols(new Set([primaryKey]))}
                    className="px-2 py-0.5 rounded bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[10px] text-[var(--plx-text-muted)] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto p-2 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)]">
                {columns.map((col) => {
                  const isPk = col.name === primaryKey;
                  const isChecked = selectedCols.has(col.name);

                  return (
                    <div
                      key={col.name}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleColumn(col.name)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleColumn(col.name);
                        }
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-[var(--prism-secondary)]/15 border-[var(--prism-secondary)]/50 text-[var(--plx-text)]'
                          : 'bg-[var(--plx-card)]/40 border-[var(--plx-border)]/50 text-[var(--plx-text-muted)] hover:border-[var(--plx-border)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                            isChecked
                              ? 'bg-[var(--prism-secondary)] border-[var(--prism-secondary)] text-black'
                              : 'border-[var(--plx-border)]'
                          }`}
                        >
                          {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <div className="truncate">
                          <span className={`font-semibold text-xs ${isPk ? 'text-[var(--prism-primary)]' : ''}`}>
                            {col.name}
                          </span>
                          {isPk && (
                            <span className="ml-1 text-[8px] px-1 py-0.2 rounded bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] font-bold">
                              PK
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--plx-surface)] text-[var(--plx-text-muted)] shrink-0">
                        {col.type}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Star Schema Automation Options */}
            <div className="p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-[var(--plx-text)]">
                  Remove extracted columns from {tableName}
                </span>
                <input
                  type="checkbox"
                  checked={removeFromSource}
                  onChange={(e) => setRemoveFromSource(e.target.checked)}
                  className="rounded border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer border-t border-[var(--plx-border)] pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--plx-text)]">
                    Auto-connect relationship in Constellation
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-[var(--prism-success)]/15 text-[var(--prism-success)] text-[9px] font-bold">
                    RECOMMENDED
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoWire}
                  onChange={(e) => setAutoWire(e.target.checked)}
                  className="rounded border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0 cursor-pointer"
                />
              </label>
            </div>

            {/* Live DuckDB SQL Preview Toggle */}
            <div>
              <button
                type="button"
                onClick={() => setShowSqlPreview(!showSqlPreview)}
                className="flex items-center gap-1.5 text-[11px] text-[var(--plx-text-muted)] hover:text-[var(--prism-secondary)] transition-colors cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showSqlPreview ? 'Hide SQL Preview' : 'Show SQL Preview'}</span>
              </button>
              {showSqlPreview && (
                <pre className="mt-2 p-3 rounded-lg bg-black/60 border border-[var(--plx-border)] text-[10px] text-[var(--prism-primary)] overflow-x-auto leading-relaxed">
                  {generatedSql}
                </pre>
              )}
            </div>
          </div>

          {/* Sticky Modal Footer Controls */}
          <div className="px-6 py-3.5 flex items-center justify-between border-t border-[var(--plx-border)] bg-[var(--plx-card-header)]/90 backdrop-blur-md shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--plx-text)] text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--prism-secondary)] hover:opacity-90 text-black text-xs font-bold font-mono transition-all shadow-lg active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
              <span>{isSubmitting ? 'Extracting...' : 'Extract Dimension'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
