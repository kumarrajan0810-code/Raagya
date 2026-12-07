import React, { useEffect, useState } from 'react';
import { Track } from '../types/music';

interface AlbumArtCardProps {
  track: Track;
  className?: string;
  showTitleOverlay?: boolean;
  variant?: 'square' | 'portrait';
}

const PALETTES: Record<
  string,
  { bg: string; glow1: string; glow2: string; outline: string; motif: 'silhouette' | 'prism' | 'sun' | 'waves' | 'crimson' }
> = {
  'trk-negroni': {
    bg: 'linear-gradient(155deg, #0b192c 0%, #1b3b5f 48%, #0c0e14 100%)',
    glow1: '#38bdf8',
    glow2: '#d4af37',
    outline: 'rgba(186,230,253,0.45)',
    motif: 'silhouette',
  },
  'trk-shark-b00719': {
    bg: 'linear-gradient(150deg, #2d0710 0%, #990f2b 45%, #0b0b0e 100%)',
    glow1: '#ff2a6d',
    glow2: '#fb7185',
    outline: 'rgba(255,150,175,0.45)',
    motif: 'crimson',
  },
  'trk-koleda-03': {
    bg: 'linear-gradient(160deg, #271209 0%, #c2410c 52%, #0e0e11 100%)',
    glow1: '#fb923c',
    glow2: '#facc15',
    outline: 'rgba(253,186,116,0.45)',
    motif: 'sun',
  },
  'trk-bandra-rain': {
    bg: 'linear-gradient(155deg, #1a1829 0%, #3d3556 48%, #161210 100%)',
    glow1: '#f59e0b',
    glow2: '#818cf8',
    outline: 'rgba(253,230,138,0.4)',
    motif: 'waves',
  },
  'trk-punjab-velocity': {
    bg: 'linear-gradient(150deg, #2a1810 0%, #9a3412 45%, #111216 100%)',
    glow1: '#f97316',
    glow2: '#38bdf8',
    outline: 'rgba(254,215,170,0.42)',
    motif: 'prism',
  },
  'trk-marina-wave': {
    bg: 'linear-gradient(160deg, #071e26 0%, #0e7490 50%, #090d16 100%)',
    glow1: '#22d3ee',
    glow2: '#3b82f6',
    outline: 'rgba(165,243,252,0.45)',
    motif: 'waves',
  },
  'trk-shibuya-ghost': {
    bg: 'linear-gradient(155deg, #181024 0%, #581c87 48%, #090a0f 100%)',
    glow1: '#f43f5e',
    glow2: '#a855f7',
    outline: 'rgba(233,213,255,0.4)',
    motif: 'silhouette',
  },
  'trk-velvet-orbit': {
    bg: 'linear-gradient(155deg, #171717 0%, #3f3f46 48%, #09090b 100%)',
    glow1: '#e4d8c6',
    glow2: '#60a5fa',
    outline: 'rgba(228,216,198,0.45)',
    motif: 'sun',
  },
  'trk-jaipur-gold': {
    bg: 'linear-gradient(155deg, #3b0d1e 0%, #be185d 45%, #1c1018 100%)',
    glow1: '#f472b6',
    glow2: '#fbbf24',
    outline: 'rgba(251,207,232,0.45)',
    motif: 'sun',
  },
  'trk-overclock-99': {
    bg: 'linear-gradient(155deg, #111810 0%, #365314 48%, #090b08 100%)',
    glow1: '#a3e635',
    glow2: '#fb923c',
    outline: 'rgba(217,249,157,0.4)',
    motif: 'prism',
  },
};

export const AlbumArtCard: React.FC<AlbumArtCardProps> = ({
  track,
  className = '',
  showTitleOverlay = false,
  variant = 'square',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [track.artworkUrl]);

  const pal = PALETTES[track.id] ?? {
    bg: `linear-gradient(155deg, #161822 0%, ${track.accentColor}66 55%, #0c0d12 100%)`,
    glow1: track.accentColor,
    glow2: track.secondaryColor,
    outline: 'rgba(255,255,255,0.35)',
    motif: 'prism' as const,
  };

  return (
    <div
      className={`relative overflow-hidden select-none ${
        variant === 'portrait' ? 'aspect-[3/4]' : 'aspect-square'
      } ${className}`}
      style={{ background: pal.bg }}
    >
      {track.artworkUrl && !imgFailed ? (
        <img
          src={track.artworkUrl}
          alt={track.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <>
          {/* Volumetric Atmospheric Studio Lighting */}
          <div
            className="absolute -top-1/4 -left-1/4 w-[95%] h-[95%] rounded-full blur-2xl opacity-55"
            style={{ background: `radial-gradient(circle, ${pal.glow1}, transparent 70%)` }}
          />
          <div
            className="absolute -bottom-1/4 -right-1/4 w-[85%] h-[85%] rounded-full blur-2xl opacity-45"
            style={{ background: `radial-gradient(circle, ${pal.glow2}, transparent 70%)` }}
          />

          {/* Editorial Illustration / Portrait Motif */}
          <svg
            viewBox="0 0 300 360"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full"
          >
            {pal.motif === 'silhouette' && (
              <g>
                {/* Backlit rain / mist rays like STAY & Calm Your Soul */}
                <line x1="60" y1="0" x2="120" y2="360" stroke={pal.glow1} strokeOpacity="0.14" strokeWidth="26" />
                <line x1="170" y1="0" x2="210" y2="360" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="14" />
                {/* Editorial head & shoulder silhouette with rim light */}
                <circle cx="150" cy="128" r="40" fill="#090a0e" stroke={pal.glow1} strokeOpacity="0.65" strokeWidth="1.5" />
                <path
                  d="M 65 360 C 75 245 108 195 150 195 C 192 195 225 245 235 360 Z"
                  fill="#090a0e"
                  stroke={pal.glow1}
                  strokeOpacity="0.55"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {pal.motif === 'crimson' && (
              <g>
                {/* Duotone halftone graphic look like Hoy Te Toca card */}
                {Array.from({ length: 14 }).map((_, i) => (
                  <line
                    key={i}
                    x1="0"
                    y1={i * 26}
                    x2="300"
                    y2={i * 26}
                    stroke="#000000"
                    strokeOpacity="0.32"
                    strokeWidth="6"
                  />
                ))}
                <circle cx="178" cy="135" r="78" fill="none" stroke="#ff2a6d" strokeWidth="1.5" strokeOpacity="0.55" />
                <path d="M 110 360 Q 175 180 250 140 L 300 360 Z" fill="#09090c" fillOpacity="0.82" />
              </g>
            )}

            {pal.motif === 'sun' && (
              <g>
                <circle cx="150" cy="155" r="76" fill={pal.glow1} fillOpacity="0.28" />
                <circle cx="150" cy="155" r="52" fill={pal.glow2} fillOpacity="0.35" />
                <path d="M 0 235 Q 150 185 300 245 L 300 360 L 0 360 Z" fill="#0b0b0f" fillOpacity="0.88" />
              </g>
            )}

            {pal.motif === 'waves' && (
              <g fill="none">
                <path d="M -20 190 Q 80 120 165 180 T 330 160" stroke={pal.glow1} strokeOpacity="0.5" strokeWidth="2" />
                <path d="M -20 220 Q 95 150 175 210 T 330 190" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.2" />
                <path d="M -20 255 Q 110 195 190 245 T 330 225" stroke={pal.glow2} strokeOpacity="0.45" strokeWidth="1.8" />
                <circle cx="215" cy="95" r="34" fill={pal.glow1} fillOpacity="0.25" />
              </g>
            )}

            {pal.motif === 'prism' && (
              <g>
                <polygon points="150,48 250,240 50,240" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
                <polygon points="150,76 225,222 75,222" fill={pal.glow1} fillOpacity="0.18" />
                <line x1="0" y1="210" x2="150" y2="145" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.5" />
                <line x1="150" y1="145" x2="300" y2="175" stroke={pal.glow2} strokeOpacity="0.65" strokeWidth="4" />
              </g>
            )}
          </svg>
        </>
      )}

      {/* Subtle Film Grain + Vignette */}
      <div className="absolute inset-0 film-grain opacity-40 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/20 pointer-events-none" />

      {/* Image-2 Style Giant Outlined Editorial Typography + Clean Footer */}
      {showTitleOverlay && (
        <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-5 pointer-events-none">
          <div
            className="font-display-lux font-extrabold uppercase tracking-tight leading-none text-3xl sm:text-4xl text-transparent select-none mb-2 truncate"
            style={{ WebkitTextStroke: `1.2px ${pal.outline}` }}
          >
            {track.scriptSubtitle}
          </div>
          <div className="text-white font-semibold text-base sm:text-lg leading-tight truncate">
            {track.title.split('//')[0].trim()}
          </div>
          <div className="text-white/75 text-sm sm:text-sm truncate">{track.artist}</div>
        </div>
      )}
    </div>
  );
};
