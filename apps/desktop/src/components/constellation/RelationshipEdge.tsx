import React, { useState } from 'react';
import { Trash2, GitCommit, X, Check } from 'lucide-react';
import { SchemaRelationship } from '../../store/relationshipStore';

interface Point {
  x: number;
  y: number;
}

interface RelationshipEdgeProps {
  relationship: SchemaRelationship;
  startPoint: Point;
  endPoint: Point;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onChangeJoinType: (joinType: 'LEFT' | 'INNER') => void;
}

export const RelationshipEdge: React.FC<RelationshipEdgeProps> = ({
  relationship,
  startPoint,
  endPoint,
  isSelected,
  onSelect,
  onDelete,
  onChangeJoinType,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // Calculate smooth cubic bezier path
  const dx = Math.max(Math.abs(endPoint.x - startPoint.x) * 0.5, 50);
  const c1x = startPoint.x + (endPoint.x >= startPoint.x ? dx : -dx);
  const c2x = endPoint.x - (endPoint.x >= startPoint.x ? dx : -dx);

  const pathD = `M ${startPoint.x} ${startPoint.y} C ${c1x} ${startPoint.y}, ${c2x} ${endPoint.y}, ${endPoint.x} ${endPoint.y}`;

  // Midpoint for cardinality badge and context menu
  const midX = (startPoint.x + endPoint.x) / 2;
  const midY = (startPoint.y + endPoint.y) / 2;

  const isHighlighted = isSelected || isHovered;

  return (
    <g className="transition-all select-none">
      {/* Invisible wider hit-area stroke for easy clicking/hovering */}
      <path
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        className="cursor-pointer pointer-events-auto"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      />

      {/* Background Outer Glow when highlighted */}
      {isHighlighted && (
        <path
          d={pathD}
          fill="none"
          stroke="var(--prism-primary)"
          strokeWidth={6}
          strokeOpacity={0.35}
          className="pointer-events-none blur-[2px]"
        />
      )}

      {/* Main Bezier Line */}
      <path
        d={pathD}
        fill="none"
        stroke={isHighlighted ? 'var(--prism-primary)' : 'var(--prism-secondary)'}
        strokeWidth={isHighlighted ? 2.5 : 1.75}
        strokeDasharray={relationship.joinType === 'LEFT' ? 'none' : '4 3'}
        markerEnd="url(#constellation-arrow)"
        className="transition-colors pointer-events-none"
      />

      {/* Interactive Cardinality Badge at Midpoint */}
      <foreignObject
        x={midX - 38}
        y={midY - 14}
        width={76}
        height={28}
        className="overflow-visible pointer-events-auto"
      >
        <div
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-full border cursor-pointer font-mono text-[10px] font-bold shadow-md transition-all ${
            isHighlighted
              ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)] scale-110 shadow-[0_0_12px_rgba(56,189,248,0.4)]'
              : 'bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]'
          }`}
          title={`Join: ${relationship.joinType} JOIN\n${relationship.fromTable}.${relationship.fromColumn} -> ${relationship.toTable}.${relationship.toColumn}`}
        >
          <span>{relationship.cardinality}</span>
          <span className="text-[8px] opacity-75 font-normal uppercase">
            {relationship.joinType}
          </span>
        </div>
      </foreignObject>

      {/* Floating Edge Context Menu Modal (When Selected) */}
      {isSelected && (
        <foreignObject
          x={midX - 110}
          y={midY + 20}
          width={220}
          height={160}
          className="overflow-visible pointer-events-auto z-40"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-52 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-surface)] p-3 shadow-2xl font-mono text-xs animate-in fade-in slide-in-from-top-1 duration-150 backdrop-blur-md"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--plx-border)]">
              <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold text-[11px]">
                <GitCommit className="w-3.5 h-3.5" />
                <span>Relationship Settings</span>
              </div>
              <button
                onClick={onSelect}
                className="text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] p-0.5 rounded"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {/* Relationship Endpoint Information */}
            <div className="text-[10px] text-[var(--plx-text-muted)] space-y-1 mb-3 bg-[var(--plx-card)] p-2 rounded-lg border border-[var(--plx-border)]/50">
              <div className="truncate">
                <span className="text-[var(--plx-text)]">{relationship.fromTable}</span>.{relationship.fromColumn}
              </div>
              <div className="text-[var(--prism-secondary)] text-[9px] flex items-center gap-1">
                &darr; references ({relationship.cardinality})
              </div>
              <div className="truncate">
                <span className="text-[var(--plx-text)]">{relationship.toTable}</span>.{relationship.toColumn}
              </div>
            </div>

            {/* Join Type Selector */}
            <div className="mb-3">
              <label className="block text-[9px] text-[var(--plx-text-muted)] uppercase tracking-wider mb-1">
                SQL Join Type:
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeJoinType('LEFT')}
                  className={`py-1 px-2 rounded text-[10px] font-semibold flex items-center justify-center gap-1 border transition-colors ${
                    relationship.joinType === 'LEFT'
                      ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)]'
                      : 'bg-[var(--plx-card)] text-[var(--plx-text)] border-[var(--plx-border)] hover:bg-[var(--plx-surface)]'
                  }`}
                >
                  {relationship.joinType === 'LEFT' && <Check className="w-2.5 h-2.5" />}
                  LEFT JOIN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeJoinType('INNER')}
                  className={`py-1 px-2 rounded text-[10px] font-semibold flex items-center justify-center gap-1 border transition-colors ${
                    relationship.joinType === 'INNER'
                      ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)]'
                      : 'bg-[var(--plx-card)] text-[var(--plx-text)] border-[var(--plx-border)] hover:bg-[var(--plx-surface)]'
                  }`}
                >
                  {relationship.joinType === 'INNER' && <Check className="w-2.5 h-2.5" />}
                  INNER JOIN
                </button>
              </div>
            </div>

            {/* Delete Button */}
            <button
              type="button"
              onClick={onDelete}
              className="w-full py-1.5 px-2 rounded-lg bg-[var(--prism-danger)]/15 hover:bg-[var(--prism-danger)]/25 text-[var(--prism-danger)] border border-[var(--prism-danger)]/30 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete Relationship</span>
            </button>
          </div>
        </foreignObject>
      )}
    </g>
  );
};
