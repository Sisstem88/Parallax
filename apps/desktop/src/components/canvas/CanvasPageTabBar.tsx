import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  MoreVertical,
  Copy,
  Trash2,
  Edit2,
  Layers,
  Check,
  X,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';

export const CanvasPageTabBar: React.FC = () => {
  const {
    pages,
    activePageId,
    setActivePage,
    addPage,
    renamePage,
    duplicatePage,
    removePage,
  } = useCanvasStore();

  const { setToast } = useThemeStore();

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [openMenuPageId, setOpenMenuPageId] = useState<string | null>(null);

  const editInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Focus input when editing starts
  useEffect(() => {
    if (editingPageId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingPageId]);

  // Close context menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        menuRef.current &&
        !menuRef.current.contains(target as Node) &&
        !target?.closest('[data-tab-menu-button]')
      ) {
        setOpenMenuPageId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleStartRename = (pageId: string, currentTitle: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingPageId(pageId);
    setEditTitle(currentTitle);
    setOpenMenuPageId(null);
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
    // Immediately prompt for rename
    setTimeout(() => {
      handleStartRename(newId, newTitle);
    }, 100);
  };

  const handleDuplicate = (pageId: string, pageTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newId = duplicatePage(pageId);
    setOpenMenuPageId(null);
    if (newId) {
      setToast(`Duplicated "${pageTitle}"`);
    }
  };

  const handleDelete = (pageId: string, pageTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (pages.length <= 1) {
      setToast('Cannot delete the last remaining page.');
      setOpenMenuPageId(null);
      return;
    }
    removePage(pageId);
    setOpenMenuPageId(null);
    setToast(`Deleted page "${pageTitle}"`);
  };

  return (
    <div
      className="absolute bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-540px)] flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--plx-surface)]/95 backdrop-blur-md border border-[var(--plx-border)] shadow-2xl text-xs font-mono select-none"
      role="tablist"
      aria-label="Canvas Workspace Pages"
    >
      {/* Tab Items Container */}
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5 px-0.5 max-w-full">
        {pages.map((page) => {
          const isActive = page.id === activePageId;
          const isEditing = page.id === editingPageId;
          const isMenuOpen = page.id === openMenuPageId;

          return (
            <div
              key={page.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                if (!isEditing && !isActive) {
                  setActivePage(page.id);
                }
              }}
              onDoubleClick={(e) => handleStartRename(page.id, page.title, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpenMenuPageId(page.id);
              }}
              className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[var(--plx-card)] border-[var(--prism-primary)]/40 text-[var(--plx-text)] shadow-sm shadow-[var(--prism-primary)]/10 font-medium'
                  : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface-hover)]'
              }`}
            >
              {/* Active Indicator Beacon */}
              {isActive ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] shadow-sm shadow-[var(--prism-primary)] animate-pulse shrink-0" />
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
                <span className="truncate max-w-[140px] text-xs font-medium">
                  {page.title}
                </span>
              )}

              {/* Widget Count Pill */}
              {!isEditing && (
                <span
                  className={`text-[10px] px-1 py-0.2 rounded-full font-mono ${
                    isActive
                      ? 'bg-[var(--prism-primary)]/15 text-[var(--prism-primary)]'
                      : 'bg-[var(--plx-surface)] text-[var(--plx-text-muted)] opacity-70'
                  }`}
                  title={`${page.widgets?.length || 0} widgets`}
                >
                  {page.widgets?.length || 0}
                </span>
              )}

              {/* Direct Tab Delete Button (1-Click Remove) */}
              {!isEditing && pages.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => handleDelete(page.id, page.title, e)}
                  onPointerDown={(e) => e.stopPropagation()}
                  title={`Delete page "${page.title}"`}
                  className={`p-1 rounded-md text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)] hover:bg-[var(--prism-danger)]/20 transition-all cursor-pointer ${
                    isActive ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <X className="w-3 h-3 stroke-[2.5]" />
                </button>
              )}

              {/* Tab Options Menu Button (shows on hover or when open) */}
              {!isEditing && (
                <button
                  data-tab-menu-button="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuPageId(isMenuOpen ? null : page.id);
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  title="Page options (Right-click)"
                  className={`p-0.5 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-opacity cursor-pointer ${
                    isActive || isMenuOpen ? 'opacity-80' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <MoreVertical className="w-3 h-3" />
                </button>
              )}

              {/* Tab Dropdown Menu */}
              {isMenuOpen && (
                <div
                  ref={menuRef}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-full mb-2 left-0 z-50 w-44 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-2xl p-1.5 flex flex-col gap-0.5 font-mono text-xs animate-in fade-in slide-in-from-bottom-1 duration-150"
                >
                  <div className="px-2 py-1 text-[10px] font-semibold text-[var(--plx-text-muted)] uppercase tracking-wider border-b border-[var(--plx-border)]/50 mb-1">
                    Page Options
                  </div>

                  {/* Rename */}
                  <button
                    onClick={(e) => handleStartRename(page.id, page.title, e)}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                    <span>Rename Page</span>
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={(e) => handleDuplicate(page.id, page.title, e)}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[var(--prism-secondary)] hover:bg-[var(--plx-surface)] transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                    <span>Duplicate Page</span>
                  </button>

                  {/* Delete */}
                  {pages.length > 1 && (
                    <button
                      onClick={(e) => handleDelete(page.id, page.title, e)}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[var(--prism-danger)] hover:bg-[var(--prism-danger)]/15 transition-colors cursor-pointer font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Page</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="h-4 w-px bg-[var(--plx-border)] mx-0.5" />

      {/* Add New Page Button */}
      <button
        onClick={handleAddPage}
        title="Add New Workspace Page (Multi-Page)"
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-all cursor-pointer font-medium"
      >
        <Plus className="w-3.5 h-3.5" />
        <span className="hidden md:inline text-xs">New Page</span>
      </button>
    </div>
  );
};

