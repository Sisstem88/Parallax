import React from 'react';

/**
 * Concept 4: Kinetic Aperture / Rotational Triad
 * Dynamically styled with active theme CSS variables (--prism-primary, --prism-secondary)
 * Echoes Apogee's orbital core architecture with nested rotational triangles.
 */
export const PrismLogo: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 22,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`block overflow-visible ${className}`}
    >
      <defs>
        <filter id="prism-core-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Outer Orbit Triangle (0° Orientation - Base telemetry orbit) */}
      <polygon
        points="32,7 57,50.4 7,50.4"
        stroke="var(--prism-primary)"
        strokeWidth="3.2"
        strokeLinejoin="round"
        opacity="0.45"
      />

      {/* Middle Orbit Triangle (Scaled 0.68, Rotated 14° around centroid 32, 35) */}
      <polygon
        points="32,16.5 49,45.8 15,45.8"
        stroke="var(--prism-secondary)"
        strokeWidth="3.6"
        strokeLinejoin="round"
        opacity="0.85"
        transform="rotate(14 32 35)"
      />

      {/* Inner Core Triangle (Scaled 0.40, Rotated 28° around centroid 32, 35) */}
      <polygon
        points="32,24.5 42,41.8 22,41.8"
        stroke="var(--prism-primary)"
        strokeWidth="4.2"
        strokeLinejoin="round"
        fill="var(--prism-primary)"
        fillOpacity="0.22"
        transform="rotate(28 32 35)"
        filter="url(#prism-core-glow)"
      />

      {/* Central Analytical Core Node */}
      <circle cx="32" cy="35" r="3.2" fill="var(--prism-primary)" />
    </svg>
  );
};
