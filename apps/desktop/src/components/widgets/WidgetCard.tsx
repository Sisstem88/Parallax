import React, { useState, useRef, useEffect } from 'react';
import { GripHorizontal, MoreHorizontal, Maximize2, RefreshCw } from 'lucide-react';

interface WidgetCardProps {
  id: string;
  title: string;
  badge?: string;
  badgeColor?: string;
  icon?: React.FC<{ className?: string }>;
  initialX: number;
  initialY: number;
  width?: number | string;
  height?: number | string;
  children: React.ReactNode;
  onPositionChange?: (id: string, x: number, y: number) => void;
  className?: string;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  id,
  title,
  badge,
  badgeColor,
  icon: Icon,
  initialX,
  initialY,
  width = 380,
  children,
  onPositionChange,
  className = '',
}) => {
  const [position, setPosition] = useState({ x: initialX, y: initialY });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Sync initial positions if changed from reset
  useEffect(() => {
    setPosition({ x: initialX, y: initialY });
  }, [initialX, initialY]);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Only drag from header, ignore buttons/menus
    if ((e.target as HTMLElement).closest('button, .no-drag')) return;

    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const nextX = Math.max(16, e.clientX - dragOffset.x);
      const nextY = Math.max(16, e.clientY - dragOffset.y);
      setPosition({ x: nextX, y: nextY });
      onPositionChange?.(id, nextX, nextY);
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, id, onPositionChange]);

  return (
    <div
      ref={cardRef}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        width: typeof width === 'number' ? `${width}px` : width,
        boxShadow: isDragging
          ? '0 20px 30px -10px rgba(0, 0, 0, 0.5), 0 0 20px 2px var(--plx-accent-glow)'
          : '0 8px 20px -6px rgba(0, 0, 0, 0.35)',
      }}
      className={`absolute left-0 top-0 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] backdrop-blur-md transition-shadow duration-150 select-none z-10 hover:border-[var(--plx-border-hover)] ${
        isDragging ? 'z-30 cursor-grabbing border-[var(--plx-border-focus)]' : ''
      } ${className}`}
    >
      {/* 1px Header Strip */}
      <div
        onMouseDown={handleMouseDown}
        className="h-10 px-3.5 flex items-center justify-between border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] rounded-t-xl cursor-grab active:cursor-grabbing transition-colors"
      >
        {/* Left: Drag grip & Title */}
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors" />
          {Icon && <Icon className="w-4 h-4 text-[var(--prism-primary)]" />}
          <span className="font-display font-medium text-xs tracking-wide text-[var(--plx-text)]">
            {title}
          </span>
          {badge && (
            <span
              className="px-1.5 py-0.5 text-[9px] font-mono tracking-wider font-semibold rounded bg-[var(--plx-surface)] text-[var(--plx-text-muted)] border border-[var(--plx-border)]"
              style={{ color: badgeColor }}
            >
              {badge}
            </span>
          )}
        </div>

        {/* Right: Telemetry coordinates & Context Menu */}
        <div className="flex items-center gap-2 relative">
          <span className="text-[10px] font-mono text-[var(--plx-text-muted)] opacity-70">
            {Math.round(position.x)},{Math.round(position.y)}
          </span>
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors no-drag"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-7 w-40 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl py-1 z-50 text-xs no-drag">
              <button
                onClick={() => setIsMenuOpen(false)}
                className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
              >
                <RefreshCw className="w-3 h-3 text-[var(--prism-primary)]" />
                Refresh Data
              </button>
              <button
                onClick={() => {
                  setPosition({ x: initialX, y: initialY });
                  setIsMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-[var(--plx-text)] hover:bg-[var(--plx-card)] flex items-center gap-2"
              >
                <Maximize2 className="w-3 h-3 text-[var(--prism-secondary)]" />
                Reset Coordinates
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Widget Body */}
      <div className="p-4">{children}</div>
    </div>
  );
};
