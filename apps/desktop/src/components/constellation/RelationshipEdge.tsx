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

      {/* Interactive Cardinality & Join Type Badge at Midpoint (Pure SVG - immune to foreignObject layout bugs) */}
      {(() => {
        const isInner = relationship.joinType === 'INNER';
        const pillWidth = isInner ? 78 : 70;
        const halfW = pillWidth / 2;

        return (
          <g
            transform={`translate(${midX}, ${midY})`}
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
          >
            <title>{`Click to configure relationship\nJoin: ${relationship.joinType} JOIN\n${relationship.fromTable}.${relationship.fromColumn} -> ${relationship.toTable}.${relationship.toColumn}`}</title>

            {/* Background Outer Glow when highlighted */}
            {isHighlighted && (
              <rect
                x={-halfW - 3}
                y={-14}
                width={pillWidth + 6}
                height={28}
                rx={14}
                ry={14}
                fill="var(--prism-primary)"
                fillOpacity={0.25}
                className="blur-[2px] pointer-events-none"
              />
            )}

            {/* Pill Background */}
            <rect
              x={-halfW}
              y={-12}
              width={pillWidth}
              height={24}
              rx={12}
              ry={12}
              fill={isHighlighted ? 'var(--prism-primary)' : 'var(--plx-surface)'}
              stroke={isHighlighted ? 'var(--prism-primary)' : 'var(--plx-border)'}
              strokeWidth={isHighlighted ? 2 : 1.25}
              className="transition-all"
            />

            {/* Unified Text: Cardinality + Join Type */}
            <text
              x={isSelected ? -3 : 0}
              y={1}
              textAnchor="middle"
              dominantBaseline="middle"
              className="select-none pointer-events-none"
              style={{
                fontFamily: 'var(--plx-font-mono, monospace)',
                fontSize: '10px',
                fontWeight: 700,
                fill: isHighlighted ? 'var(--plx-bg)' : 'var(--plx-text)',
              }}
            >
              {relationship.cardinality}
              <tspan
                dx={4}
                style={{
                  fontSize: '8px',
                  fontWeight: 400,
                  opacity: 0.85,
                  fill: isHighlighted ? 'var(--plx-bg)' : 'var(--plx-text-muted)',
                }}
              >
                {relationship.joinType}
              </tspan>
            </text>

            {/* Selected Pulse Indicator */}
            {isSelected && (
              <circle
                cx={halfW - 8}
                cy={0}
                r={2.5}
                fill={isHighlighted ? 'var(--plx-bg)' : 'var(--prism-primary)'}
                className="animate-pulse pointer-events-none"
              />
            )}
          </g>
        );
      })()}
    </g>
  );
};
