import React, { useId } from 'react';

interface RaagyaLogoProps {
  className?: string;
  /** 'light' = white circle + dark artwork; 'dark' = black circle + white artwork */
  variant?: 'light' | 'dark';
  /** 'sculpt' = minimalist sliced geometric R; 'ribbon' = folded musical-note R (saved fallback) */
  design?: 'sculpt' | 'ribbon';
}

export const RaagyaLogo: React.FC<RaagyaLogoProps> = ({
  className = 'w-8 h-8',
  variant = 'light',
  design = 'sculpt',
}) => {
  const uid = useId().replace(/:/g, '');
  const isLight = variant === 'light';

  if (design === 'ribbon') {
    const mainId = `raagya-main-${uid}`;
    const upperId = `raagya-upper-${uid}`;
    const lowerId = `raagya-lower-${uid}`;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={mainId} x1="15%" y1="12%" x2="88%" y2="88%">
            {isLight ? (
              <>
                <stop offset="0%" stopColor="#090B10" />
                <stop offset="72%" stopColor="#141720" />
                <stop offset="100%" stopColor="#262A36" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="72%" stopColor="#F1F3F7" />
                <stop offset="100%" stopColor="#D7DCE4" />
              </>
            )}
          </linearGradient>
          <linearGradient id={upperId} x1="85%" y1="20%" x2="22%" y2="75%">
            {isLight ? (
              <>
                <stop offset="0%" stopColor="#6D7380" />
                <stop offset="55%" stopColor="#3B404C" />
                <stop offset="100%" stopColor="#111319" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#767C88" />
                <stop offset="55%" stopColor="#C8CDD6" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </>
            )}
          </linearGradient>
          <linearGradient id={lowerId} x1="25%" y1="45%" x2="80%" y2="85%">
            {isLight ? (
              <>
                <stop offset="0%" stopColor="#666C79" />
                <stop offset="60%" stopColor="#353A46" />
                <stop offset="100%" stopColor="#141720" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#7C828E" />
                <stop offset="60%" stopColor="#CFD4DC" />
                <stop offset="100%" stopColor="#F7F8FA" />
              </>
            )}
          </linearGradient>
        </defs>

        <circle
          cx="32"
          cy="32"
          r="31.5"
          fill={isLight ? '#FFFFFF' : '#07080B'}
          stroke={isLight ? 'rgba(17,18,22,0.08)' : 'rgba(255,255,255,0.16)'}
          strokeWidth="1"
        />

        <path
          d="M 43.2 17.5 C 46.8 18.8 49.0 21.8 48.0 25.0 C 46.6 29.4 36.2 29.8 31.2 32.6 C 28.4 34.2 27.6 36.6 29.4 38.6 L 27.4 35.8 C 26.2 32.8 29.4 29.8 34.2 28.0 C 39.2 26.1 43.6 24.4 43.8 21.0 C 43.9 19.3 43.0 18.2 41.6 17.6 Z"
          fill={`url(#${upperId})`}
        />
        <path
          d="M 30.8 33.4 C 36.8 33.6 43.2 36.8 48.6 43.6 C 44.6 42.8 40.4 40.4 36.2 38.4 C 33.0 36.9 30.0 36.4 28.6 35.2 Z"
          fill={`url(#${lowerId})`}
        />
        <path
          d="M 21.8 14.0 C 29.2 9.4 40.6 9.8 46.8 14.4 C 49.6 16.5 50.4 20.0 48.8 23.4 C 48.6 19.6 45.6 17.6 40.8 17.2 C 35.6 16.7 29.6 17.6 24.4 19.6 L 24.4 43.2 C 24.4 48.9 19.2 53.2 14.2 52.3 C 9.8 51.5 8.8 46.5 11.4 42.2 C 13.8 38.2 18.4 37.2 21.8 38.8 Z"
          fill={`url(#${mainId})`}
        />
        <path
          d="M 32.4 29.4 C 28.2 30.8 26.6 33.4 27.6 36.2 C 28.8 39.2 33.6 39.6 38.2 42.2 C 44.2 45.6 49.4 49.8 55.6 50.2 C 50.4 48.4 46.2 44.6 41.2 40.2 C 36.8 36.4 33.2 34.4 30.6 34.0 C 29.2 33.8 29.4 31.2 32.4 29.4 Z"
          fill={`url(#${mainId})`}
        />
      </svg>
    );
  }

  const topId = `raagya-sculpt-top-${uid}`;
  const botId = `raagya-sculpt-bot-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={topId} x1="20%" y1="12%" x2="88%" y2="82%">
          {isLight ? (
            <>
              <stop offset="0%" stopColor="#090B10" />
              <stop offset="56%" stopColor="#161922" />
              <stop offset="100%" stopColor="#525866" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="56%" stopColor="#EFF1F5" />
              <stop offset="100%" stopColor="#AEB4C0" />
            </>
          )}
        </linearGradient>
        <linearGradient id={botId} x1="25%" y1="88%" x2="80%" y2="25%">
          {isLight ? (
            <>
              <stop offset="0%" stopColor="#090B10" />
              <stop offset="55%" stopColor="#161922" />
              <stop offset="100%" stopColor="#4F5563" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#F1F3F7" />
              <stop offset="100%" stopColor="#B0B6C2" />
            </>
          )}
        </linearGradient>
      </defs>

      <circle
        cx="32"
        cy="32"
        r="31.5"
        fill={isLight ? '#FFFFFF' : '#07080B'}
        stroke={isLight ? 'rgba(17,18,22,0.08)' : 'rgba(255,255,255,0.16)'}
        strokeWidth="1"
      />

      {/* Top sculpted wing */}
      <path
        d="M 14.2 13.0 L 40.6 13.0 C 47.4 13.0 51.6 17.8 51.6 23.6 C 51.6 28.8 47.2 33.4 41.0 35.6 C 38.6 36.4 36.8 35.8 35.2 34.2 Z"
        fill={`url(#${topId})`}
      />

      {/* Bottom sculpted wing */}
      <path
        d="M 24.4 32.2 C 27.6 31.8 30.8 33.4 34.4 36.9 L 49.6 51.0 L 22.8 51.0 C 20.0 51.0 18.0 49.6 15.2 46.6 C 12.6 43.8 12.2 41.6 13.6 39.2 C 15.4 36.0 20.2 32.6 24.4 32.2 Z"
        fill={`url(#${botId})`}
      />
    </svg>
  );
};
