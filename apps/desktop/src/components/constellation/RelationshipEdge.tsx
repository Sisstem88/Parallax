import React, { useState } from 'react';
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
}

export const RelationshipEdge: React.FC<RelationshipEdgeProps> = ({
  relationship,
  startPoint,
  endPoint,
  isSelected,
  onSelect,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // Calculate smooth cubic bezier path
  const dx = Math.max(Math.abs(endPoint.x - startPoint.x) * 0.5, 50);
  const c1x = startPoint.x + (endPoint.x >= startPoint.x ? dx : -dx);
  const c2x = endPoint.x - (endPoint.x >= startPoint.x ? dx : -dx);

  const pathD = `M ${startPoint.x} ${startPoint.y} C ${c1x} ${startPoint.y}, ${c2x} ${endPoint.y}, ${endPoint.x} ${endPoint.y}`;

  // Midpoint for cardinality badge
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
        strokeWidth={26}
        data-edge-element="true"
        className="cursor-pointer pointer-events-auto"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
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
        x={midX - 42}
        y={midY - 14}
        width={84}
        height={28}
        data-edge-element="true"
        className="overflow-visible pointer-events-auto"
      >
        <div
          data-edge-element="true"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full border cursor-pointer font-mono text-[10px] font-bold shadow-md transition-all select-none ${
            isHighlighted
              ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)] scale-110 shadow-[0_0_14px_rgba(56,189,248,0.5)]'
              : 'bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)] hover:scale-105'
          }`}
          title={`Click to configure relationship\nJoin: ${relationship.joinType} JOIN\n${relationship.fromTable}.${relationship.fromColumn} -> ${relationship.toTable}.${relationship.toColumn}`}
        >
          <span>{relationship.cardinality}</span>
          <span className="text-[8px] opacity-80 font-normal uppercase">
            {relationship.joinType}
          </span>
          {isSelected && (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--plx-bg)] animate-pulse" />
          )}
        </div>
      </foreignObject>
    </g>
  );
};
