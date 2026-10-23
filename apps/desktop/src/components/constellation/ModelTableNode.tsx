import React, { useRef, useState } from 'react';
import { Anchor, CircleDot, Key, Link2, GripVertical } from 'lucide-react';
import { TableSummary, ColumnDataType } from '../../store/catalogStore';
import { getTypeColor } from '../forge/DataPreviewGrid';

interface ModelTableNodeProps {
  table: TableSummary;
  x: number;
  y: number;
  zoom: number;
  isFactTable: boolean;
  isConnecting: boolean;
  connectingSource?: { tableName: string; columnName: string } | null;
  hoveredTargetPort?: { tableName: string; columnName: string; side: 'left' | 'right' } | null;
  onPositionChange: (x: number, y: number) => void;
  onStartConnect: (tableName: string, columnName: string, side: 'left' | 'right', clientX: number, clientY: number) => void;
  onPortClick: (tableName: string, columnName: string, side: 'left' | 'right') => void;
  registerPortElement?: (tableName: string, columnName: string, side: 'left' | 'right', el: HTMLDivElement | null) => void;
}

export const ModelTableNode: React.FC<ModelTableNodeProps> = ({
  table,
  x,
  y,
  zoom,
  isFactTable,
  isConnecting,
  connectingSource,
  hoveredTargetPort,
  onPositionChange,
  onStartConnect,
  onPortClick,
  registerPortElement,
}) => {
  const [isDraggingNode, setIsDraggingNode] = useState(false);
  const dragStartRef = useRef<{ startX: number; startY: number; nodeX: number; nodeY: number }>({
    startX: 0,
    startY: 0,
    nodeX: x,
    nodeY: y,
  });

  const handlePointerDownHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    setIsDraggingNode(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      nodeX: x,
      nodeY: y,
    };
  };

  const handlePointerMoveHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingNode) return;
    const deltaX = (e.clientX - dragStartRef.current.startX) / zoom;
    const deltaY = (e.clientY - dragStartRef.current.startY) / zoom;
    onPositionChange(dragStartRef.current.nodeX + deltaX, dragStartRef.current.nodeY + deltaY);
  };

  const handlePointerUpHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingNode) {
      setIsDraggingNode(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
        position: 'absolute',
        left: 0,
        top: 0,
      }}
      className={`w-64 rounded-xl border select-none transition-shadow ${
        isFactTable
          ? 'border-[var(--prism-primary)] bg-[var(--plx-card)] shadow-[0_4px_24px_rgba(56,189,248,0.18)]'
          : 'border-[var(--prism-secondary)]/70 bg-[var(--plx-card)] shadow-[0_4px_20px_rgba(129,140,248,0.14)]'
      } ${isDraggingNode ? 'cursor-grabbing shadow-2xl z-30' : 'z-10'}`}
    >
      {/* Node Header (Drag Handle) */}
      <div
        onPointerDown={handlePointerDownHeader}
        onPointerMove={handlePointerMoveHeader}
        onPointerUp={handlePointerUpHeader}
        onPointerCancel={handlePointerUpHeader}
        className={`px-3.5 py-2.5 rounded-t-xl border-b border-[var(--plx-border)] flex items-center justify-between cursor-grab active:cursor-grabbing transition-colors ${
          isFactTable
            ? 'bg-[var(--prism-primary)]/10 hover:bg-[var(--prism-primary)]/15'
            : 'bg-[var(--prism-secondary)]/10 hover:bg-[var(--prism-secondary)]/15'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-[var(--plx-text-muted)] shrink-0 opacity-40 group-hover:opacity-80" />
          {isFactTable ? (
            <div className="w-5 h-5 rounded bg-[var(--prism-primary)]/20 border border-[var(--prism-primary)] flex items-center justify-center shrink-0">
              <Anchor className="w-3 h-3 text-[var(--prism-primary)]" />
            </div>
          ) : (
            <div className="w-5 h-5 rounded bg-[var(--prism-secondary)]/20 border border-[var(--prism-secondary)] flex items-center justify-center shrink-0">
              <CircleDot className="w-3 h-3 text-[var(--prism-secondary)]" />
            </div>
          )}

          <div className="min-w-0">
            <h4 className="font-mono text-xs font-bold text-[var(--plx-text)] truncate" title={table.name}>
              {table.name}
            </h4>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] flex items-center gap-1.5">
              <span>{isFactTable ? 'Anchor (Fact)' : 'Satellite (Dim)'}</span>
              <span>•</span>
              <span className="text-[var(--plx-text)]">{table.rowCount.toLocaleString()} rows</span>
            </div>
          </div>
        </div>

        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--plx-text-muted)] shrink-0">
          {table.columns.length} cols
        </span>
      </div>

      {/* Column List with Port Handles */}
      <div className="max-h-64 overflow-y-auto divide-y divide-[var(--plx-border)]/30 p-1">
        {table.columns.map((col) => {
          const colorInfo = getTypeColor(col.type as ColumnDataType);
          const isSourceCol =
            connectingSource?.tableName === table.name && connectingSource?.columnName === col.name;

          const isTargetColLeft =
            hoveredTargetPort?.tableName === table.name &&
            hoveredTargetPort?.columnName === col.name &&
            hoveredTargetPort?.side === 'left';

          const isTargetColRight =
            hoveredTargetPort?.tableName === table.name &&
            hoveredTargetPort?.columnName === col.name &&
            hoveredTargetPort?.side === 'right';

          return (
            <div
              key={col.name}
              className={`relative px-3 py-1.5 flex items-center justify-between text-xs font-mono group hover:bg-[var(--plx-surface)]/50 transition-colors ${
                isSourceCol
                  ? 'bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] font-semibold'
                  : isTargetColLeft || isTargetColRight
                  ? 'bg-[var(--prism-success)]/20 text-[var(--prism-success)] font-semibold'
                  : ''
              }`}
            >
              {/* LEFT CONNECTION PORT HANDLE */}
              <div
                ref={(el) => registerPortElement?.(table.name, col.name, 'left', el)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartConnect(table.name, col.name, 'left', e.clientX, e.clientY);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPortClick(table.name, col.name, 'left');
                }}
                title={`Connect ${table.name}.${col.name}`}
                className={`absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all cursor-crosshair z-20 ${
                  isSourceCol
                    ? 'border-[var(--prism-primary)] bg-[var(--prism-primary)] shadow-[0_0_10px_var(--prism-primary)] scale-125'
                    : isTargetColLeft
                    ? 'border-[var(--prism-success)] bg-[var(--prism-success)] shadow-[0_0_12px_var(--prism-success)] scale-150 animate-pulse'
                    : isConnecting
                    ? 'border-[var(--prism-primary)]/80 bg-[var(--plx-surface)] hover:bg-[var(--prism-primary)] hover:scale-125'
                    : 'border-[var(--prism-primary)]/60 bg-[var(--plx-bg)] hover:bg-[var(--prism-primary)] hover:scale-125'
                }`}
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSourceCol
                      ? 'bg-[var(--plx-bg)]'
                      : isTargetColLeft
                      ? 'bg-[var(--plx-bg)]'
                      : 'bg-[var(--prism-primary)]'
                  }`}
                />
              </div>

              {/* Column Name with PK/FK Indicators */}
              <div className="flex items-center gap-1.5 min-w-0 pr-2">
                {col.isPrimaryKey ? (
                  <span title="Primary Key" className="text-[#fbbf24] shrink-0">
                    <Key className="w-2.5 h-2.5" />
                  </span>
                ) : col.isForeignKey ? (
                  <span title="Foreign Key" className="text-[#818cf8] shrink-0">
                    <Link2 className="w-2.5 h-2.5" />
                  </span>
                ) : (
                  <span className="w-2.5 h-2.5 inline-block shrink-0 opacity-20">•</span>
                )}

                <span
                  className={`truncate text-[11px] ${
                    col.isPrimaryKey
                      ? 'font-bold text-[#fbbf24]'
                      : col.isForeignKey
                      ? 'font-medium text-[#818cf8]'
                      : 'text-[var(--plx-text)]'
                  }`}
                  title={col.name}
                >
                  {col.name}
                </span>
              </div>

              {/* Data Type Badge */}
              <span
                className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded border uppercase tracking-wider shrink-0 ${colorInfo.text} ${colorInfo.bg} ${colorInfo.border}`}
              >
                {col.type}
              </span>

              {/* RIGHT CONNECTION PORT HANDLE */}
              <div
                ref={(el) => registerPortElement?.(table.name, col.name, 'right', el)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartConnect(table.name, col.name, 'right', e.clientX, e.clientY);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPortClick(table.name, col.name, 'right');
                }}
                title={`Connect ${table.name}.${col.name}`}
                className={`absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all cursor-crosshair z-20 ${
                  isSourceCol
                    ? 'border-[var(--prism-primary)] bg-[var(--prism-primary)] shadow-[0_0_10px_var(--prism-primary)] scale-125'
                    : isTargetColRight
                    ? 'border-[var(--prism-success)] bg-[var(--prism-success)] shadow-[0_0_12px_var(--prism-success)] scale-150 animate-pulse'
                    : isConnecting
                    ? 'border-[var(--prism-primary)]/80 bg-[var(--plx-surface)] hover:bg-[var(--prism-primary)] hover:scale-125'
                    : 'border-[var(--prism-primary)]/60 bg-[var(--plx-bg)] hover:bg-[var(--prism-primary)] hover:scale-125'
                }`}
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSourceCol
                      ? 'bg-[var(--plx-bg)]'
                      : isTargetColRight
                      ? 'bg-[var(--plx-bg)]'
                      : 'bg-[var(--prism-primary)]'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Card Footer Telemetry */}
      <div className="px-3 py-1.5 rounded-b-xl border-t border-[var(--plx-border)] bg-[var(--plx-surface)]/40 flex items-center justify-between text-[9px] font-mono text-[var(--plx-text-muted)]">
        <span>Format: {table.format.toUpperCase()}</span>
        <span className="text-[var(--prism-primary)]">{table.memorySize}</span>
      </div>
    </div>
  );
};
