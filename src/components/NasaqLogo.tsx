import React from 'react';

/**
 * Exact geometric Nasaq hourglass mark (tilted 45-deg white hourglass
 * with pixelated sand grains + bottom-left dissolving white squares).
 */
export const NasaqHourglassMark: React.FC<{ className?: string }> = ({
  className = 'w-7 h-7',
}) => (
  <svg
    viewBox="0 0 512 512"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g transform="translate(268 244) rotate(42)">
      <rect x="-112" y="-138" width="224" height="24" rx="3" fill="currentColor" />
      <rect x="-112" y="114" width="224" height="24" rx="3" fill="currentColor" />
      <path
        d="M-92 -114 L-92 -48 L-34 0 L-92 48 L-92 114 L-72 114 L-72 56 L-12 6 L-12 -6 L-72 -56 L-72 -114 Z"
        fill="currentColor"
      />
      <path
        d="M92 -114 L92 -48 L34 0 L92 48 L92 114 L72 114 L72 56 L12 6 L12 -6 L72 -56 L72 -114 Z"
        fill="currentColor"
      />
      <rect x="-46" y="-92" width="16" height="16" fill="currentColor" />
      <rect x="-24" y="-92" width="16" height="16" fill="currentColor" />
      <rect x="-32" y="-72" width="32" height="20" fill="currentColor" />
      <rect x="6" y="-88" width="20" height="20" fill="currentColor" />
      <rect x="-16" y="-48" width="32" height="20" fill="currentColor" />
      <rect x="-6" y="-16" width="12" height="12" fill="currentColor" />
      <rect x="-6" y="4" width="12" height="12" fill="currentColor" />
      <rect x="-14" y="24" width="12" height="12" fill="currentColor" />
      <rect x="-48" y="88" width="96" height="20" fill="currentColor" />
      <rect x="-34" y="68" width="68" height="20" fill="currentColor" />
      <rect x="-18" y="52" width="36" height="16" fill="currentColor" />
    </g>
    <rect x="66" y="328" width="32" height="32" fill="currentColor" />
    <rect x="128" y="348" width="28" height="28" fill="currentColor" />
    <rect x="174" y="390" width="24" height="24" fill="currentColor" />
    <rect x="122" y="400" width="20" height="20" fill="currentColor" />
    <rect x="82" y="422" width="16" height="16" fill="currentColor" />
  </svg>
);

export const NasaqAppIconBadge: React.FC<{
  sizeClass?: string;
  accentColor?: string;
}> = ({ sizeClass = 'w-9 h-9 rounded-xl', accentColor = '#EC4899' }) => (
  <div
    className={`${sizeClass} flex items-center justify-center text-white shrink-0 shadow-sm`}
    style={{ backgroundColor: accentColor }}
  >
    <NasaqHourglassMark className="w-[78%] h-[78%]" />
  </div>
);
