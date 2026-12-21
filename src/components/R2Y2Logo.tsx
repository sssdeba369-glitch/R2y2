import React from 'react';

interface R2Y2LogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const R2Y2Logo: React.FC<R2Y2LogoProps> = ({ size = 'md' }) => {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const textClass =
    size === 'sm'
      ? 'text-lg font-extrabold tracking-tight'
      : size === 'lg'
        ? 'text-2xl font-extrabold tracking-tight'
        : 'text-xl font-extrabold tracking-tight';

  return (
    <span className="inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="r2y2-g1" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="55%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="r2y2-g2" x1="8" y1="10" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <path
          d="M5 6.5C5 5.2 6.4 4.4 7.5 5.1L30.2 18.2C31.3 18.8 31.3 20.4 30.2 21.1L7.5 31.4C6.3 31.9 5 31.1 5 29.8V21.5L18.5 19.6L5 14.8V6.5Z"
          fill="url(#r2y2-g1)"
        />
        <path
          d="M9 12.2L22.5 18.8L9 25.2V20.6L16.2 18.8L9 16.5V12.2Z"
          fill="url(#r2y2-g2)"
          opacity="0.9"
        />
      </svg>
      <span className={`font-display text-slate-900 dark:text-white ${textClass}`}>R2Y2</span>
    </span>
  );
};
