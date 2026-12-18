import React, { useId } from 'react';

interface TeardropPawnProps {
  color: string;
  darkColor: string;
  className?: string;
}

/**
 * Authentic Ludo King teardrop map-pin pawn matching the beveled white body,
 * recessed glossy colored dome, and soft shadow.
 */
export const TeardropPawn: React.FC<TeardropPawnProps> = ({
  color,
  darkColor,
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `pawn-body-${uid}`;
  const domeGradId = `pawn-dome-${uid}`;

  return (
    <svg
      viewBox="0 0 40 48"
      className={`${className} drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="20%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <radialGradient id={domeGradId} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor={color} />
          <stop offset="68%" stopColor={color} />
          <stop offset="100%" stopColor={darkColor} />
        </radialGradient>
      </defs>

      {/* White beveled map-pin teardrop */}
      <path
        d="M20 2 C10.4 2 3.8 9.2 3.8 18.2 C3.8 28.6 20 44.6 20 44.6 C20 44.6 36.2 28.6 36.2 18.2 C36.2 9.2 29.6 2 20 2 Z"
        fill={`url(#${bodyGradId})`}
        stroke="#475569"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Recessed saturated colored center circle */}
      <circle
        cx="20"
        cy="17.8"
        r="10.4"
        fill={`url(#${domeGradId})`}
        stroke={darkColor}
        strokeWidth="1.4"
      />

      {/* Subtle top gloss reflection */}
      <ellipse
        cx="17.5"
        cy="13.6"
        rx="4.2"
        ry="2.2"
        transform="rotate(-22 17.5 13.6)"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />
    </svg>
  );
};
