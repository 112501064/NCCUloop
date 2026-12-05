import React, { useId } from 'react';

interface NccuLoopLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  layout?: 'row' | 'column';
  className?: string;
}

export const NccuLoopLogo: React.FC<NccuLoopLogoProps> = ({
  size = 'sm',
  showWordmark = true,
  layout = 'row',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradLeftId = `loopGlassL-${uid}`;
  const gradRightId = `loopGlassR-${uid}`;
  const specId = `loopGlassSpec-${uid}`;
  const shadowId = `loopGlassShadow-${uid}`;

  const svgDimensions =
    size === 'lg' ? 'w-14 h-9' : size === 'md' ? 'w-11 h-7' : 'w-9 h-6';

  const wordmarkClass =
    size === 'lg'
      ? 'text-sm tracking-[0.24em]'
      : size === 'md'
        ? 'text-xs tracking-[0.2em]'
        : 'text-[11px] tracking-[0.18em]';

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${
        layout === 'column' ? 'flex-col gap-2' : 'flex-row gap-2.5'
      } ${className}`}
    >
      {/* Pure SVG Overlapping Liquid Glass Double-Ring Emblem */}
      <svg
        viewBox="0 0 60 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${svgDimensions} shrink-0 overflow-visible`}
        aria-hidden="true"
      >
        <defs>
          <filter id={shadowId} x="-25%" y="-25%" width="150%" height="165%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#0f172a" floodOpacity="0.16" />
          </filter>

          <linearGradient id={gradLeftId} x1="6" y1="4" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
            <stop offset="48%" stopColor="#BAE6FD" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.22" />
          </linearGradient>

          <linearGradient id={gradRightId} x1="26" y1="4" x2="54" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.78" />
            <stop offset="52%" stopColor="#7DD3FC" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.28" />
          </linearGradient>

          <linearGradient id={specId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        <g filter={`url(#${shadowId})`}>
          {/* Left Translucent Glass Ring */}
          <path
            d="M21 5.5C13.5442 5.5 7.5 11.5442 7.5 19C7.5 26.4558 13.5442 32.5 21 32.5C28.4558 32.5 34.5 26.4558 34.5 19C34.5 11.5442 28.4558 5.5 21 5.5ZM21 11.4C25.1974 11.4 28.6 14.8026 28.6 19C28.6 23.1974 25.1974 26.6 21 26.6C16.8026 26.6 13.4 23.1974 13.4 19C13.4 14.8026 16.8026 11.4 21 11.4Z"
            fillRule="evenodd"
            clipRule="evenodd"
            fill={`url(#${gradLeftId})`}
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="1.15"
          />

          {/* Top Specular Gloss Arc on Left Glass Ring */}
          <path
            d="M12.6 12.6C14.7 9.5 17.8 7.8 21.4 7.8"
            stroke={`url(#${specId})`}
            strokeWidth="1.25"
            strokeLinecap="round"
          />

          {/* Right Overlapping Liquid Glass Ring */}
          <path
            d="M39 5.5C31.5442 5.5 25.5 11.5442 25.5 19C25.5 26.4558 31.5442 32.5 39 32.5C46.4558 32.5 52.5 26.4558 52.5 19C52.5 11.5442 46.4558 5.5 39 5.5ZM39 11.4C43.1974 11.4 46.6 14.8026 46.6 19C46.6 23.1974 43.1974 26.6 39 26.6C34.8026 26.6 31.4 23.1974 31.4 19C31.4 14.8026 34.8026 11.4 39 11.4Z"
            fillRule="evenodd"
            clipRule="evenodd"
            fill={`url(#${gradRightId})`}
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="1.15"
          />

          {/* Top Specular Gloss Arc on Right Glass Ring */}
          <path
            d="M30.8 12.4C33 9.4 36.1 7.8 39.6 7.8"
            stroke={`url(#${specId})`}
            strokeWidth="1.25"
            strokeLinecap="round"
          />

          {/* Subtle Interlocking Crossover Highlight */}
          <path
            d="M27.4 25.5C29.7 23.8 31.2 21.3 31.4 18.4"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {showWordmark && (
        <span
          className={`font-bold uppercase text-slate-900 dark:text-slate-50 leading-none whitespace-nowrap ${wordmarkClass}`}
        >
          LOOP NCCU
        </span>
      )}
    </div>
  );
};
