import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Layers, Copy, Trash2, Check, AlertCircle } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';

interface PageSettingsModalProps {
  isOpen: boolean;
  pageId: string | null;
  onClose: () => void;
}

export const PageSettingsModal: React.FC<PageSettingsModalProps> = ({
  isOpen,
  pageId,
  onClose,
}) => {
  const { pages, renamePage, duplicatePage, removePage } = useCanvasStore();
  const { setToast } = useThemeStore();

  const targetPage = pages.find((p) => p.id === pageId);
  const [title, setTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && targetPage) {
      setTitle(targetPage.title);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen, targetPage]);

  // Keyboard shortcut listener (Escape to close)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !targetPage) return null;

  const handleSave = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== targetPage.title) {
      renamePage(targetPage.id, trimmed);
      setToast(`Page renamed to "${trimmed}"`);
    }
    onClose();
  };

  const handleDuplicate = () => {
    const newId = duplicatePage(targetPage.id);
    if (newId) {
      setToast(`Duplicated "${targetPage.title}"`);
    }
    onClose();
  };

  const handleDelete = () => {
    if (pages.length <= 1) {
      setToast('Cannot delete the last remaining page.');
      return;
    }
    removePage(targetPage.id);
    setToast(`Deleted page "${targetPage.title}"`);
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-mono select-none animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="page-settings-modal-title"
        className="relative w-full max-w-md bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 flex items-center justify-center text-[var(--prism-primary)]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 id="page-settings-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)] tracking-wide">
                Page Settings
              </h3>
              <p className="text-[11px] text-[var(--plx-text-muted)] font-mono">
                Rename workspace page and manage layout options
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Page Settings"
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 flex flex-col gap-4">
          {/* Title Field */}
          <div>
            <label className="text-[11px] font-semibold text-[var(--plx-text-muted)] uppercase tracking-wider mb-1.5 block">
              Page Title
            </label>
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="e.g. Executive Overview"
              className="w-full px-3 py-2 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)] focus:border-[var(--prism-primary)] text-sm text-[var(--plx-text)] outline-none transition-colors"
            />
          </div>

          {/* Page Metadata Pill */}
          <div className="p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] flex items-center justify-between text-xs text-[var(--plx-text-muted)]">
            <span>Canvas Widgets</span>
            <span className="font-semibold text-[var(--prism-primary)] font-mono px-2 py-0.5 rounded bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/30">
              {targetPage.widgets?.length || 0} widgets
            </span>
          </div>

          {/* Quick Page Actions */}
          <div className="pt-2 border-t border-[var(--plx-border)]/60 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleDuplicate}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text)] transition-colors cursor-pointer"
              title="Duplicate this page and its widgets"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
              <span>Duplicate Page</span>
            </button>

            {pages.length > 1 ? (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--prism-danger,#ff5555)]/40 bg-[var(--prism-danger,#ff5555)]/10 hover:bg-[var(--prism-danger,#ff5555)]/20 text-xs text-[var(--prism-danger,#ff5555)] transition-colors cursor-pointer"
                title="Delete this page"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <div
                className="flex items-center gap-1 text-[10px] text-[var(--plx-text-muted)] opacity-60"
                title="At least one page is required"
              >
                <AlertCircle className="w-3 h-3" />
                <span>Default Page</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-[var(--plx-border)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--prism-primary)] text-xs text-white font-semibold hover:opacity-90 shadow-md shadow-[var(--prism-primary)]/20 transition-all cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
