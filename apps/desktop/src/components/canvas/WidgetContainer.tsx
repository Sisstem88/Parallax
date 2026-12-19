import React, { useState, useRef } from 'react';
import { useDrag } from '@use-gesture/react';
import {
  GripHorizontal,
  MoreHorizontal,
  Lock,
  Unlock,
  Copy,
  Trash2,
  Maximize2,
  Minimize2,
  Sliders,
  Sparkles,
  FileEdit,
} from 'lucide-react';
import { WidgetBounds } from './canvasTypes';
import { WidgetErrorBoundary } from './WidgetErrorBoundary';

interface WidgetContainerProps {
  widget: WidgetBounds;
  isSelected: boolean;
  canvasZoom: number;
  icon?: React.FC<{ className?: string }>;
  children: React.ReactNode;
  onSelect: (id: string, isMulti?: boolean, preserveIfSelected?: boolean) => void;
  onDragStart?: (widget: WidgetBounds, isMultiKey?: boolean) => void;
  onDragMove?: (proposedX: number, proposedY: number, widget: WidgetBounds) => void;
  onDragEnd?: (widget: WidgetBounds) => void;
  onResizeStart?: (widget: WidgetBounds) => void;
  onResize?: (id: string, width: number, height: number, x: number, y: number) => void;
  onLockToggle?: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onRemove?: (id: string) => void;
  onResetPosition?: (id: string) => void;
  onConfigure?: (id: string) => void;
  onAssignMeasure?: (widgetId: string, measureId: string) => void;
}

type ResizeDirection = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const WidgetContainer: React.FC<WidgetContainerProps> = ({
  widget,
  isSelected,
  canvasZoom,
  icon: Icon,
  children,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  onResizeStart,
  onResize,
  onLockToggle,
  onDuplicate,
  onRemove,
  onResetPosition,
  onConfigure,
  onAssignMeasure,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isMetricDragOver, setIsMetricDragOver] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isEditorial =
    widget.config?.chartType === 'annotation_text' ||
    widget.config?.chartType === 'annotation_callout' ||
    widget.config?.chartType === 'annotation_divider' ||
    widget.config?.chartType?.startsWith('annotation_');
  const isDivider = widget.config?.chartType === 'annotation_divider';

  const handleCardDragOver = (e: React.DragEvent) => {
    if (
      e.dataTransfer.types.includes('text/parallax-measure-id') ||
      e.dataTransfer.types.includes('text/plain')
    ) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      if (!isMetricDragOver) {
        setIsMetricDragOver(true);
      }
    }
  };

  const handleCardDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsMetricDragOver(false);
    }
  };

  const handleCardDrop = (e: React.DragEvent) => {
    const measureId = e.dataTransfer.getData('text/parallax-measure-id');
    if (measureId) {
      e.preventDefault();
      e.stopPropagation();
      setIsMetricDragOver(false);
      onAssignMeasure?.(widget.id, measureId);
    }
  };

  // Drag tracking refs
  const dragStartPos = useRef({ x: widget.x, y: widget.y });
  const isDraggingRef = useRef(false);

  // 1. Drag Gesture for Translation via Header Bar
  const bindDrag = useDrag(
    ({ first, last, movement: [mx, my], event }) => {
      event?.stopPropagation();

      if (widget.locked) return;

      if (first) {
        isDraggingRef.current = true;
        dragStartPos.current = { x: widget.x, y: widget.y };
        const nativeEv = event as MouseEvent | TouchEvent | undefined;
        const isMultiKey = Boolean(
          nativeEv && 'shiftKey' in nativeEv && (nativeEv.shiftKey || nativeEv.ctrlKey || nativeEv.metaKey)
        );
        onSelect(widget.id, isMultiKey, true);
        onDragStart?.(widget, isMultiKey);
      }

      // Convert screen delta to canvas zoom space
      const proposedX = Math.round(dragStartPos.current.x + mx / canvasZoom);
      const proposedY = Math.round(dragStartPos.current.y + my / canvasZoom);

      onDragMove?.(proposedX, proposedY, widget);

      if (last) {
        isDraggingRef.current = false;
        onDragEnd?.(widget);
      }
    },
    {
      pointer: { capture: true },
      filterTaps: true,
    }
  );

  // 2. Resize Gesture Handling for 8-point handles
  const handleResizeStart = (e: React.PointerEvent, dir: ResizeDirection) => {
    e.stopPropagation();
    e.preventDefault();

    if (widget.locked) return;

    onResizeStart?.(widget);
    const startX = e.clientX;
    const startY = e.clientY;
    const initialBounds = { ...widget };

    const minW = 280;
    const minH = 150;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = (moveEvent.clientX - startX) / canvasZoom;
      const deltaY = (moveEvent.clientY - startY) / canvasZoom;

      let newW = initialBounds.width;
      let newH = initialBounds.height;
      let newX = initialBounds.x;
      let newY = initialBounds.y;

      if (dir.includes('e')) {
        newW = Math.max(minW, Math.round(initialBounds.width + deltaX));
      }
      if (dir.includes('s')) {
        newH = Math.max(minH, Math.round(initialBounds.height + deltaY));
      }
      if (dir.includes('w')) {
        const proposedW = Math.round(initialBounds.width - deltaX);
        if (proposedW >= minW) {
          newW = proposedW;
          newX = Math.round(initialBounds.x + deltaX);
        }
      }
      if (dir.includes('n')) {
        const proposedH = Math.round(initialBounds.height - deltaY);
        if (proposedH >= minH) {
          newH = proposedH;
          newY = Math.round(initialBounds.y + deltaY);
        }
      }

      onResize?.(widget.id, newW, newH, newX, newY);
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const resizeHandles: { dir: ResizeDirection; cursor: string; className: string }[] = [
    { dir: 'nw', cursor: 'nwse-resize', className: 'top-0 left-0 -translate-x-1/2 -translate-y-1/2' },
    { dir: 'n', cursor: 'ns-resize', className: 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2' },
    { dir: 'ne', cursor: 'nesw-resize', className: 'top-0 right-0 translate-x-1/2 -translate-y-1/2' },
    { dir: 'e', cursor: 'ew-resize', className: 'top-1/2 right-0 translate-x-1/2 -translate-y-1/2' },
    { dir: 'se', cursor: 'nwse-resize', className: 'bottom-0 right-0 translate-x-1/2 translate-y-1/2' },
    { dir: 's', cursor: 'ns-resize', className: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2' },
    { dir: 'sw', cursor: 'nesw-resize', className: 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2' },
    { dir: 'w', cursor: 'ew-resize', className: 'top-1/2 left-0 -translate-x-1/2 -translate-y-1/2' },
  ];

  const handleAutoFit = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (widget.locked) return;

    const chartType = widget.config?.chartType;
    let targetH = widget.height;

    if (chartType === 'annotation_callout') {
      const text = widget.config?.textContent || '';
      const w = widget.width || 380;
      const charsPerLine = Math.max(18, Math.floor((w - 56) / 7.2));
      const lines = text.split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
      targetH = Math.max(100, Math.min(360, 92 + lines * 20));
    } else if (chartType === 'annotation_text') {
      const text = widget.config?.textContent || '';
      const w = widget.width || 500;
      const charsPerLine = Math.max(22, Math.floor((w - 48) / 7.8));
      const lines = text.split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
      targetH = Math.max(120, Math.min(500, 84 + lines * 22));
    } else if (chartType === 'annotation_divider') {
      targetH = 80;
    } else {
      const contentEl = containerRef.current?.querySelector('.flex-1');
      if (contentEl) {
        const measured = contentEl.scrollHeight + 56;
        targetH = Math.max(120, Math.min(600, measured));
      }
    }

    if (targetH && targetH !== widget.height) {
      onResize?.(widget.id, widget.width, targetH, widget.x, widget.y);
    }
  };

  return (
    <div
      ref={containerRef}
      data-widget-container="true"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(widget.id, e.shiftKey || e.ctrlKey || e.metaKey);
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        transform: `translate3d(${widget.x}px, ${widget.y}px, 0)`,
        width: `${widget.width}px`,
        height: widget.height ? `${widget.height}px` : undefined,
      }}
      className={`absolute left-0 top-0 select-none ${isSelected ? 'z-30' : 'z-10'}`}
    >
      {/* Quick Action Toolbar on Hover / Selection with Seamless Hover Bridge */}
      {(isHovered || isSelected) && (
        <div className="absolute -top-10 right-1 pt-2 pb-2 z-40">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--plx-surface)]/95 backdrop-blur-md border border-[var(--plx-border)] shadow-xl text-xs font-mono animate-in fade-in duration-100">
            {/* Auto-Fit Height to Content */}
            <button
              onClick={handleAutoFit}
              aria-label="Auto-Fit Height to Content"
              title="Auto-Fit Height to Content (or double-click bottom resize handle)"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>

            {/* Lock / Unlock Toggle */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onLockToggle?.(widget.id);
              }}
              title={widget.locked ? 'Unlock Position' : 'Lock Position'}
              className={`p-1 rounded transition-colors cursor-pointer ${
                widget.locked
                  ? 'text-[var(--prism-warning)] bg-[var(--prism-warning)]/15 hover:bg-[var(--prism-warning)]/25'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)]'
              }`}
            >
              {widget.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>

            {/* Duplicate Card */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate?.(widget.id);
              }}
              title="Duplicate Card"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            {/* Remove Card */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove?.(widget.id);
              }}
              title="Remove Card"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Inner Card Container (Handles Rounded Corners, Surface Fill, and Content Clipping) */}
      <div
        onDragOver={handleCardDragOver}
        onDragLeave={handleCardDragLeave}
        onDrop={handleCardDrop}
        style={{
          boxShadow: isMetricDragOver
            ? '0 0 28px -2px var(--plx-accent-glow), 0 16px 36px -8px rgba(0, 0, 0, 0.6)'
            : isSelected
            ? '0 16px 36px -8px rgba(0, 0, 0, 0.6), 0 0 22px 0px rgba(255, 107, 74, 0.28)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.4)',
        }}
        className={`w-full h-full rounded-xl bg-[var(--plx-card)] backdrop-blur-md transition-all duration-150 border flex flex-col overflow-hidden relative ${
          isMetricDragOver
            ? 'border-[var(--prism-primary)] ring-2 ring-[var(--prism-primary)] scale-[1.01]'
            : isSelected
            ? 'border-[var(--prism-primary)] ring-2 ring-[var(--prism-primary)]/50'
            : 'border-[var(--plx-border)] hover:border-[var(--plx-border-hover)]'
        }`}
      >
        {/* Metric Drag-Over Drop Target Overlay */}
        {isMetricDragOver && (
          <div className="absolute inset-0 z-50 bg-[var(--plx-surface)]/90 backdrop-blur-xs rounded-xl flex flex-col items-center justify-center gap-2 border-2 border-[var(--prism-primary)] pointer-events-none animate-in fade-in duration-100 font-mono">
            <div className="w-10 h-10 rounded-full bg-[var(--prism-primary)]/20 border border-[var(--prism-primary)] flex items-center justify-center text-[var(--prism-primary)]">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <span className="font-bold text-xs text-[var(--plx-text)] tracking-wider">
              DROP TO ASSIGN MEASURE
            </span>
            <span className="text-[10px] text-[var(--prism-primary)]">
              Apply to {widget.title}
            </span>
          </div>
        )}
        {/* Header Bar: Drag Handle */}
        <div
          {...(widget.locked ? {} : bindDrag())}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(widget.id, e.shiftKey || e.ctrlKey || e.metaKey);
          }}
          className={`h-10 px-3.5 flex items-center justify-between border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] rounded-t-xl shrink-0 transition-colors ${
            widget.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          {/* Left: Grip & Title */}
          <div className="flex items-center gap-2">
            {!widget.locked ? (
              <GripHorizontal className="w-4 h-4 text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors" />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLockToggle?.(widget.id);
                }}
                title="Locked (Click to Unlock)"
                className="p-1 -m-1 rounded-md text-[var(--prism-warning)] hover:bg-[var(--prism-warning)]/20 transition-all cursor-pointer group flex items-center justify-center"
              >
                <Lock className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              </button>
            )}
            {isSelected && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] shadow-[0_0_8px_var(--prism-primary)] mr-0.5 animate-in zoom-in-50 duration-100 flex-shrink-0" />
            )}
            {Icon && <Icon className="w-4 h-4 text-[var(--prism-primary)]" />}
            {isDivider ? (
              <span className="font-mono text-[11px] text-[var(--plx-text-muted)] tracking-wider uppercase font-semibold">
                Section Divider
              </span>
            ) : (
              <span className="font-display font-medium text-xs tracking-wide text-[var(--plx-text)]">
                {widget.title}
              </span>
            )}
            {widget.badge && !isEditorial && (
              <span
                className="px-1.5 py-0.5 text-[9px] font-mono tracking-wider font-semibold rounded bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border border-[var(--plx-border)]"
                style={{ color: widget.badgeColor }}
              >
                {widget.badge}
              </span>
            )}
          </div>

          {/* Right: Coordinates & Context Menu */}
          <div className="flex items-center gap-1.5 relative">
            <span className="text-[10px] font-mono text-[var(--plx-text-muted)] opacity-70 mr-1">
              {Math.round(widget.x)},{Math.round(widget.y)}
            </span>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onConfigure?.(widget.id);
              }}
              title={isEditorial ? "Configure Text & Styling" : "Configure Chart Dimensions & Metrics"}
              className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors"
            >
              {isEditorial ? (
                <FileEdit className="w-3.5 h-3.5" />
              ) : (
                <Sliders className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(!isMenuOpen);
              }}
              className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-7 w-48 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl py-1 z-50 text-xs">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfigure?.(widget.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
                >
                  {isEditorial ? (
                    <>
                      <FileEdit className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      Configure Text & Styling
                    </>
                  ) : (
                    <>
                      <Sliders className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      Configure Chart
                    </>
                  )}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onResetPosition?.(widget.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                  Reset Coordinates
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onLockToggle?.(widget.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
                >
                  {widget.locked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      Unlock Widget
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
                      Lock Widget
                    </>
                  )}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicate?.(widget.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                  Duplicate Card
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove?.(widget.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--prism-danger)] hover:bg-[var(--plx-card)] flex items-center gap-2 border-t border-[var(--plx-border)]/50 mt-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Card
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Card Content Body */}
        <div
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 min-h-0 p-4 flex flex-col overflow-hidden"
        >
          <WidgetErrorBoundary widget={widget} onConfigure={onConfigure} onRemove={onRemove}>
            {children}
          </WidgetErrorBoundary>
        </div>
      </div>

      {/* 8-Point Resize Handles (Full, Unclipped Circles Positioned Centered on the Boundary) */}
      {isSelected && !widget.locked && (
        <>
          {resizeHandles.map(({ dir, cursor, className }) => (
            <div
              key={dir}
              style={{ cursor }}
              onPointerDown={(e) => handleResizeStart(e, dir)}
              onDoubleClick={(e) => {
                if (dir === 's' || dir === 'se' || dir === 'sw' || dir === 'n') {
                  handleAutoFit(e);
                }
              }}
              title="Drag to resize, or double-click to Auto-Fit Height to Content"
              className={`absolute w-3.5 h-3.5 rounded-full bg-[var(--prism-primary)] border-2 border-[var(--plx-surface)] shadow-lg z-50 transition-transform hover:scale-130 active:scale-95 ${className}`}
            />
          ))}
        </>
      )}
    </div>
  );
};
