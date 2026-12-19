import React, { useState } from 'react';
import { X, Save, FileBox, CheckCircle, Info } from 'lucide-react';
import { exportProjectToFile } from '../../services/projectService';
import { useThemeStore } from '../../store/themeStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useMeasureStore } from '../../store/measureStore';

interface SaveProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultName?: string;
  onSaved?: (projectName: string) => void;
}

export const SaveProjectModal: React.FC<SaveProjectModalProps> = ({
  isOpen,
  onClose,
  defaultName = 'Parallax_Analytics',
  onSaved,
}) => {
  const [projectName, setProjectName] = useState(defaultName);
  const [isSaving, setIsSaving] = useState(false);
  const { setToast } = useThemeStore();
  const { tables } = useCatalogStore();
  const { pages, widgets } = useCanvasStore();
  const { measures } = useMeasureStore();

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setIsSaving(true);
    try {
      const res = await exportProjectToFile(projectName.trim());
      if (res.success) {
        setToast(`Saved project file "${res.fileName}"`);
        if (onSaved) onSaved(projectName.trim());
        onClose();
      } else {
        setToast(`Save failed: ${res.error}`);
      }
    } catch (err: any) {
      setToast(`Error saving project: ${err.message || err}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-project-modal-title"
        className="w-full max-w-md rounded-2xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl overflow-hidden font-display flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] flex items-center justify-between bg-[var(--plx-card)]/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--prism-primary)]/10 text-[var(--prism-primary)] border border-[var(--prism-primary)]/20">
              <Save className="w-5 h-5" />
            </div>
            <div>
              <h2 id="save-project-modal-title" className="text-base font-bold text-[var(--plx-text)] tracking-tight">Save Project (.plx)</h2>
              <p className="text-xs text-[var(--plx-text-muted)] font-mono">
                Local-first portable analytics package
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close save project modal"
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 flex flex-col gap-5">
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
              Project Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Q4_Executive_Sales"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)] focus:border-[var(--prism-primary)] text-sm text-[var(--plx-text)] outline-none font-mono transition-colors shadow-inner"
                autoFocus
                required
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--plx-text-muted)]">
                .plx
              </span>
            </div>
          </div>

          {/* Bundle Content Manifest Preview */}
          <div className="p-3.5 rounded-xl bg-[var(--plx-card)]/60 border border-[var(--plx-border)] flex flex-col gap-2 font-mono text-xs">
            <div className="flex items-center gap-2 text-[var(--prism-primary)] font-semibold text-[11px] uppercase tracking-wider">
              <FileBox className="w-3.5 h-3.5" />
              <span>Project Package Contents</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--plx-text-muted)]">
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-[var(--prism-success)]" />
                <span>{tables.length} DuckDB {tables.length === 1 ? 'Table' : 'Tables'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-[var(--prism-success)]" />
                <span>{pages.length} Canvas {pages.length === 1 ? 'Page' : 'Pages'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-[var(--prism-success)]" />
                <span>{widgets.length} Active {widgets.length === 1 ? 'Widget' : 'Widgets'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-[var(--prism-success)]" />
                <span>{Object.keys(measures).length} Vault Measures</span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--prism-primary)]/5 border border-[var(--prism-primary)]/20 text-xs text-[var(--plx-text-muted)]">
            <Info className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5" />
            <span>
              All table rows, calculated metrics, pivot structures, and custom themes are bundled into this file. You can open it on any computer running Parallax with 0 cloud dependencies.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !projectName.trim()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-bold hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer shadow-md"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Packaging .plx...' : 'Download .plx Project'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

