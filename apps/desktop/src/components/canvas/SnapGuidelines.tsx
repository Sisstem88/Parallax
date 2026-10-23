import React from 'react';
import { SnapGuide } from './canvasTypes';

interface SnapGuidelinesProps {
  guides: SnapGuide[];
  canvasWidth?: number;
  canvasHeight?: number;
}

export const SnapGuidelines: React.FC<SnapGuidelinesProps> = ({ guides }) => {
  if (!guides || guides.length === 0) return null;

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none z-40 overflow-visible"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id="laserGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {guides.map((guide) => {
        const isVertical = guide.orientation === 'vertical';

        return (
          <g key={guide.id} className="transition-opacity duration-100">
            {/* Laser guideline */}
            {isVertical ? (
              <line
                x1={guide.position}
                y1={-10000}
                x2={guide.position}
                y2={10000}
                stroke="var(--plx-guide-line, #38bdf8)"
                strokeWidth="1"
                strokeDasharray={guide.type === 'center' ? '4 3' : undefined}
                filter="url(#laserGlow)"
                opacity="0.85"
              />
            ) : (
              <line
                x1={-10000}
                y1={guide.position}
                x2={10000}
                y2={guide.position}
                stroke="var(--plx-guide-line, #38bdf8)"
                strokeWidth="1"
                strokeDasharray={guide.type === 'center' ? '4 3' : undefined}
                filter="url(#laserGlow)"
                opacity="0.85"
              />
            )}

            {/* Distance / Gutter pill if labeled */}
            {guide.label && (
              <g
                transform={`translate(${
                  isVertical
                    ? guide.gapStart !== undefined && guide.gapEnd !== undefined
                      ? (guide.gapStart + guide.gapEnd) / 2 - 18
                      : guide.position - 18
                    : 120
                }, ${
                  isVertical
                    ? 120
                    : guide.gapStart !== undefined && guide.gapEnd !== undefined
                    ? (guide.gapStart + guide.gapEnd) / 2 - 10
                    : guide.position - 10
                })`}
              >
                <rect
                  x="0"
                  y="0"
                  width="36"
                  height="20"
                  rx="4"
                  fill="var(--plx-surface)"
                  stroke="var(--plx-guide-line, #38bdf8)"
                  strokeWidth="1"
                  opacity="0.95"
                />
                <text
                  x="18"
                  y="13"
                  textAnchor="middle"
                  fill="var(--plx-guide-line, #38bdf8)"
                  fontSize="10"
                  fontFamily="var(--plx-font-mono)"
                  fontWeight="600"
                >
                  {guide.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
};
