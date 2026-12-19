import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';

interface ComputedColumnModalProps {
  tableName: string;
  onClose: () => void;
}

export const ComputedColumnModal: React.FC<ComputedColumnModalProps> = ({ tableName, onClose }) => {
  const { createComputedColumn } = useCatalogStore();
  const { setToast } = useThemeStore();
  const [colName, setColName] = useState('velocity_index');
  const [expression, setExpression] = useState('burn_rate * 1.25');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const suggestions = [
    { label: 'Burn Rate 1.25x Factor', expr: 'burn_rate * 1.25', name: 'velocity_index' },
    { label: 'Priority Escalation Score', expr: 'priority * 25.0', name: 'escalation_score' },
    { label: 'Log Normalized Burn', expr: 'ROUND(LOG(burn_rate + 1), 2)', name: 'log_burn_norm' },
    { label: 'Status Tier Label', expr: "CASE WHEN priority = 1 THEN 'CRITICAL' ELSE 'STANDARD' END", name: 'priority_tier' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colName.trim()) {
      setToast('Column name cannot be blank');
      return;
    }
    if (!expression.trim()) {
      setToast('SQL expression cannot be blank');
      return;
    }

    setIsSubmitting(true);
    try {
      await createComputedColumn(tableName, colName.trim(), expression.trim());
      setToast(`Added computed column '${colName.trim()}' to table '${tableName}' in DuckDB`);
      onClose();
    } catch (err: any) {
      setToast(`Computed Column Error: ${err.message || 'Invalid SQL expression'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="computed-column-modal-title"
        className="w-full max-w-lg rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[var(--prism-primary)]" />
            </div>
            <div>
              <h3 id="computed-column-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)]">
                Create DuckDB Computed Column
              </h3>
              <p className="font-mono text-[10px] text-[var(--plx-text-muted)]">
                Target table: <strong className="text-[var(--prism-primary)]">{tableName}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close computed column modal"
            className="p-1 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Column Name */}
          <div>
            <label className="block font-mono text-xs text-[var(--plx-text-muted)] mb-1.5">
              Column Identifier (DuckDB Physical Name)
            </label>
            <input
              type="text"
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="e.g. adjusted_burn_rate"
              className="w-full px-3 py-2 bg-[var(--plx-card)] font-mono text-xs text-[var(--plx-text)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
              required
            />
          </div>

          {/* SQL Expression */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block font-mono text-xs text-[var(--plx-text-muted)]">
                DuckDB SQL Transformation Expression
              </label>
              <span className="font-mono text-[10px] text-[var(--prism-secondary)]">ANSI DuckDB Dialect</span>
            </div>
            <div className="relative">
              <textarea
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                rows={3}
                className="w-full p-3 bg-[var(--plx-bg)] font-mono text-xs text-[var(--prism-primary)] rounded-lg border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none resize-none"
                required
              />
            </div>
          </div>

          {/* Quick Formula Suggestions */}
          <div>
            <span className="block font-mono text-[11px] text-[var(--plx-text-muted)] mb-2">
              Quick Formula Presets:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setColName(s.name);
                    setExpression(s.expr);
                  }}
                  className="p-2 rounded-lg border border-[var(--plx-border)]/60 bg-[var(--plx-card)]/40 hover:bg-[var(--plx-card)] hover:border-[var(--prism-primary)]/40 text-left transition-all"
                >
                  <div className="font-mono text-[10px] font-semibold text-[var(--plx-text)]">{s.label}</div>
                  <div className="font-mono text-[9px] text-[var(--prism-secondary)] truncate">{s.expr}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-card)]/80 text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] font-mono text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-mono text-xs font-semibold hover:opacity-95 active:scale-95 transition-all shadow-md ${
                isSubmitting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
              <span>{isSubmitting ? 'Evaluating Expression...' : 'Evaluate & Append Column'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
