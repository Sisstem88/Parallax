import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  MoreVertical,
  Layers,
  Check,
  X,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';
import { PageSettingsModal } from './PageSettingsModal';

export const CanvasPageTabBar: React.FC = () => {
  const {
    pages,
    activePageId,
    setActivePage,
    addPage,
    renamePage,
  } = useCanvasStore();

  const { setToast } = useThemeStore();

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [settingsModalPageId, setSettingsModalPageId] = useState<string | null>(null);

  const editInputRef = useRef<HTMLInputElement>(null);

  // Focus input when editing starts
  useEffect(() => {
    if (editingPageId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingPageId]);

  const handleStartRename = (pageId: string, currentTitle: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingPageId(pageId);
    setEditTitle(currentTitle);
  };

  const handleCommitRename = (pageId: string) => {
    if (editTitle.trim()) {
      renamePage(pageId, editTitle.trim());
      setToast(`Page renamed to "${editTitle.trim()}"`);
    }
    setEditingPageId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, pageId: string) => {
    if (e.key === 'Enter') {
      handleCommitRename(pageId);
    } else if (e.key === 'Escape') {
      setEditingPageId(null);
    }
  };

  const handleAddPage = () => {
    const newTitle = `Page ${pages.length + 1}`;
    const newId = addPage(newTitle);
    setToast(`Created new page "${newTitle}"`);
    // Prompt rename modal for convenience
    setSettingsModalPageId(newId);
  };

  return (
    <div
      className="flex items-center gap-1.5 overflow-hidden max-w-full text-xs font-mono select-none"
      role="tablist"
      aria-label="Canvas Workspace Pages"
    >
      {/* Tab Items Container */}
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5 px-0.5 max-w-full">
        {pages.map((page) => {
          const isActive = page.id === activePageId;
          const isEditing = page.id === editingPageId;

          return (
            <div
              key={page.id}
              role="tab"
              tabIndex={0}
              aria-selected={isActive}
              onClick={() => {
                if (!isEditing && !isActive) {
                  setActivePage(page.id);
                }
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isEditing && !isActive) {
                  e.preventDefault();
                  setActivePage(page.id);
                }
              }}
              onDoubleClick={(e) => handleStartRename(page.id, page.title, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSettingsModalPageId(page.id);
              }}
              className={`group relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[var(--plx-card)] border-[var(--prism-primary)]/40 text-[var(--plx-text)] shadow-sm font-medium'
                  : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface-hover)]'
              }`}
            >
              {/* Active Indicator Beacon */}
              {isActive ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] shadow-sm shadow-[var(--prism-primary)] shrink-0" />
              ) : (
                <Layers className="w-3.5 h-3.5 opacity-50 shrink-0" />
              )}

              {/* Title or Inline Edit Input */}
              {isEditing ? (
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    ref={editInputRef}
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, page.id)}
                    onBlur={() => handleCommitRename(page.id)}
                    className="w-28 px-1.5 py-0.5 rounded bg-[var(--plx-bg)] border border-[var(--prism-primary)] text-xs text-[var(--plx-text)] font-mono outline-none"
                  />
                  <button
                    onClick={() => handleCommitRename(page.id)}
                    title="Save title"
                    className="p-0.5 text-[var(--prism-success)] hover:text-[var(--prism-primary)]"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setEditingPageId(null)}
                    title="Cancel"
                    className="p-0.5 text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <span className="truncate max-w-[160px] text-xs font-medium">
                  {page.title}
                </span>
              )}

              {/* Tab Options & Settings Menu Button (opens popout Page Settings modal) */}
              {!isEditing && (
                <button
                  type="button"
                  data-tab-menu-button="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsModalPageId(page.id);
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  title="Page settings & options (Right-click or click)"
                  className={`p-1 -mr-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-all cursor-pointer ${
                    isActive ? 'opacity-80 hover:opacity-100' : 'opacity-0 group-hover:opacity-80 hover:opacity-100'
                  }`}
                >
                  <MoreVertical className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="h-4 w-px bg-[var(--plx-border)] mx-1 shrink-0" />

      {/* Add New Page Button */}
      <button
        onClick={handleAddPage}
        title="Add New Workspace Page (Multi-Page)"
        className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-all cursor-pointer font-medium shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        <span className="hidden sm:inline text-xs">New Page</span>
      </button>

      {/* Page Settings & Options Popout Window */}
      <PageSettingsModal
        isOpen={Boolean(settingsModalPageId)}
        pageId={settingsModalPageId}
        onClose={() => setSettingsModalPageId(null)}
      />
    </div>
  );
};

