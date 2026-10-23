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
} from 'lucide-react';
import { WidgetBounds } from './canvasTypes';

interface WidgetContainerProps {
  widget: WidgetBounds;
  isSelected: boolean;
  canvasZoom: number;
  icon?: React.FC<{ className?: string }>;
  children: React.ReactNode;
  onSelect: (id: string) => void;
  onDragStart?: (widget: WidgetBounds) => void;
  onDragMove?: (proposedX: number, proposedY: number, widget: WidgetBounds) => void;
  onDragEnd?: (widget: WidgetBounds) => void;
  onResize?: (id: string, width: number, height: number, x: number, y: number) => void;
  onLockToggle?: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onRemove?: (id: string) => void;
  onResetPosition?: (id: string) => void;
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
  onResize,
  onLockToggle,
  onDuplicate,
  onRemove,
  onResetPosition,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
        onSelect(widget.id);
        onDragStart?.(widget);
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

  return (
    <div
      ref={containerRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(widget.id);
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
      {/* Quick Action Toolbar on Hover / Selection */}
      {(isHovered || isSelected) && (
        <div className="absolute -top-9 right-1 flex items-center gap-1 p-1 rounded-lg bg-[var(--plx-surface)]/95 backdrop-blur-md border border-[var(--plx-border)] shadow-xl z-40 text-xs font-mono animate-in fade-in duration-100">
          {/* Lock / Unlock Toggle */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLockToggle?.(widget.id);
            }}
            title={widget.locked ? 'Unlock Position' : 'Lock Position'}
            className={`p-1 rounded transition-colors ${
              widget.locked
                ? 'text-[var(--prism-warning)] bg-[var(--prism-warning)]/15'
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
            className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] hover:bg-[var(--plx-card)] transition-colors"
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
            className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)] hover:bg-[var(--plx-card)] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inner Card Container (Handles Rounded Corners, Surface Fill, and Content Clipping) */}
      <div
        style={{
          boxShadow: isSelected
            ? '0 16px 36px -8px rgba(0, 0, 0, 0.6), 0 0 20px -2px var(--plx-accent-glow)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.4)',
        }}
        className={`w-full h-full rounded-xl bg-[var(--plx-card)] backdrop-blur-md transition-shadow duration-150 border flex flex-col overflow-hidden ${
          isSelected
            ? 'border-[var(--plx-border-focus)] ring-1 ring-[var(--plx-border-focus)]'
            : 'border-[var(--plx-border)] hover:border-[var(--plx-border-hover)]'
        }`}
      >
        {/* Header Bar: Drag Handle */}
        <div
          {...(widget.locked ? {} : bindDrag())}
          className={`h-10 px-3.5 flex items-center justify-between border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] rounded-t-xl shrink-0 transition-colors ${
            widget.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          {/* Left: Grip & Title */}
          <div className="flex items-center gap-2">
            {!widget.locked ? (
              <GripHorizontal className="w-4 h-4 text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
            )}
            {Icon && <Icon className="w-4 h-4 text-[var(--prism-primary)]" />}
            <span className="font-display font-medium text-xs tracking-wide text-[var(--plx-text)]">
              {widget.title}
            </span>
            {widget.badge && (
              <span
                className="px-1.5 py-0.5 text-[9px] font-mono tracking-wider font-semibold rounded bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border border-[var(--plx-border)]"
                style={{ color: widget.badgeColor }}
              >
                {widget.badge}
              </span>
            )}
          </div>

          {/* Right: Coordinates & Context Menu */}
          <div className="flex items-center gap-2 relative">
            <span className="text-[10px] font-mono text-[var(--plx-text-muted)] opacity-70">
              {Math.round(widget.x)},{Math.round(widget.y)}
            </span>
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
              <div className="absolute right-0 top-7 w-44 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl py-1 z-50 text-xs">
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
        <div className="flex-1 min-h-0 p-4 flex flex-col overflow-hidden">{children}</div>
      </div>

      {/* 8-Point Resize Handles (Full, Unclipped Circles Positioned Centered on the Boundary) */}
      {isSelected && !widget.locked && (
        <>
          {resizeHandles.map(({ dir, cursor, className }) => (
            <div
              key={dir}
              style={{ cursor }}
              onPointerDown={(e) => handleResizeStart(e, dir)}
              className={`absolute w-3.5 h-3.5 rounded-full bg-[var(--prism-primary)] border-2 border-[var(--plx-surface)] shadow-lg z-50 transition-transform hover:scale-130 active:scale-95 ${className}`}
            />
          ))}
        </>
      )}
    </div>
  );
};
