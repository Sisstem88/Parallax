import React from 'react';

export const PrismLogo: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 22 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Outer Prism Triangle */}
      <polygon
        points="12,2 2,21 22,21"
        stroke="var(--plx-accent)"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="rgba(56, 189, 248, 0.08)"
      />
      {/* Incident White / Slate Beam */}
      <line
        x1="1"
        y1="12"
        x2="10"
        y2="14"
        stroke="var(--plx-text-muted)"
        strokeWidth="1.5"
        strokeDasharray="2 1.5"
      />
      {/* Refracted Dispersion Rays */}
      <line
        x1="10"
        y1="14"
        x2="23"
        y2="10"
        stroke="var(--prism-primary)"
        strokeWidth="1.6"
      />
      <line
        x1="10"
        y1="14"
        x2="23"
        y2="15"
        stroke="var(--prism-secondary)"
        strokeWidth="1.6"
      />
      <line
        x1="10"
        y1="14"
        x2="23"
        y2="20"
        stroke="var(--prism-tertiary)"
        strokeWidth="1.6"
      />
    </svg>
  );
};
