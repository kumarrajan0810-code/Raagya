import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  X,
} from 'lucide-react';
import { Track } from '../types/music';
import {
  CoverPalette,
  extractCoverPalette,
  fallbackPaletteFromColors,
} from '../utils/coverPalette';
import { AlbumArtCard } from './AlbumArtCard';
import { formatTime } from './TrackRow';

interface LyricsTheaterProps {
  isOpen: boolean;
  onClose: () => void;
  track: Track;
  palette?: CoverPalette;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  vocalLevel: number;
  lyricsSource?: string;
  loadingLyrics: boolean;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onChangeVolume: (vol: number) => void;
  onChangeVocalLevel: (val: number) => void;
}

export const LyricsTheater: React.FC<LyricsTheaterProps> = ({
  isOpen,
  onClose,
  track,
  palette: propPalette,
  isPlaying,
  currentTime,
  duration,
  volume,
  vocalLevel,
  loadingLyrics,
  onTogglePlay,
  onSeek,
  onChangeVolume,
  onChangeVocalLevel,
}) => {
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [localPalette, setLocalPalette] = useState<CoverPalette>(() =>
    propPalette ?? fallbackPaletteFromColors(track.accentColor, track.secondaryColor)
  );

  const palette = propPalette ?? localPalette;
  const lyrics = track.lyrics;
  const activeLyricIdx = lyrics.reduce(
    (acc, line, idx) => (currentTime >= line.time ? idx : acc),
    0
  );

  const safeDuration = Math.max(1, duration || track.duration || 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  useEffect(() => {
    if (propPalette) return;
    let cancelled = false;
    setLocalPalette(fallbackPaletteFromColors(track.accentColor, track.secondaryColor));
    void extractCoverPalette(track.artworkUrl, track.accentColor, track.secondaryColor).then(
      (extracted) => {
        if (!cancelled) setLocalPalette(extracted);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [propPalette, track.id, track.artworkUrl, track.accentColor, track.secondaryColor]);

  // Scroll ONLY the internal lyrics pane (never the whole window/screen!)
  useEffect(() => {
    if (!isOpen) return;
    const container = lyricsScrollRef.current;
    const lineEl = activeLineRef.current;
    if (!container || !lineEl) return;

    const targetTop = Math.max(
      0,
      lineEl.offsetTop - container.clientHeight * 0.42 + lineEl.offsetHeight / 2
    );
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [activeLyricIdx, isOpen]);

  // Lock background page scroll + handle Escape while Theater is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const [pR, pG, pB] = palette.primaryRgb;
  const [sR, sG, sB] = palette.secondaryRgb;

  return (
    <div
      className="fixed inset-0 z-50 h-screen w-screen overflow-hidden overscroll-none text-white flex flex-col transition-colors duration-700"
      style={{ backgroundColor: palette.deepBg }}
    >
      {/* Dynamic Cover Art Color-Driven Atmosphere */}
      {track.artworkUrl && (
        <img
          src={track.artworkUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-[95px] opacity-35 pointer-events-none transition-all duration-1000"
        />
      )}

      {/* Dual Cover-Color Ambient Glow Orbs */}
      <div
        className="absolute -top-24 -left-24 w-[65vw] h-[65vw] max-w-[820px] max-h-[820px] rounded-full blur-[120px] pointer-events-none animate-ambient-float transition-all duration-1000"
        style={{
          background: `radial-gradient(circle, rgba(${pR}, ${pG}, ${pB}, 0.56) 0%, rgba(${pR}, ${pG}, ${pB}, 0.14) 55%, transparent 75%)`,
        }}
      />
      <div
        className="absolute -bottom-28 -right-20 w-[62vw] h-[62vw] max-w-[780px] max-h-[780px] rounded-full blur-[130px] pointer-events-none transition-all duration-1000"
        style={{
          background: `radial-gradient(circle, rgba(${sR}, ${sG}, ${sB}, 0.44) 0%, rgba(${sR}, ${sG}, ${sB}, 0.1) 55%, transparent 75%)`,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, transparent 15%, rgba(6, 7, 10, 0.58) 100%)',
        }}
      />

      {/* Minimal Floating Circular Glass Dismiss Button */}
      <button
        onClick={onClose}
        className="fixed top-6 right-6 z-30 w-11 h-11 rounded-full bg-white/10 hover:bg-white/22 backdrop-blur-2xl border border-white/20 shadow-[0_10px_35px_rgba(0,0,0,0.45)] flex items-center justify-center text-white/90 hover:text-white hover:scale-105 transition cursor-pointer"
        title="Close Lyrics (Esc)"
        aria-label="Close Lyrics"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Main Split Full-Height Locked Canvas */}
      <div className="relative z-10 flex-1 min-h-0 max-w-7xl w-full mx-auto px-6 sm:px-10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* LEFT STAGE: Locked Hero Cover Artwork + Sculpted Translucent Controls */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-start justify-center space-y-5">
          <div className="w-full max-w-[340px] space-y-5">
            <div
              className="relative w-full aspect-square rounded-[28px] overflow-hidden ring-1 ring-white/20 transition-all duration-700"
              style={{
                boxShadow: `0 28px 80px -12px rgba(${pR}, ${pG}, ${pB}, 0.58), 0 12px 32px rgba(0, 0, 0, 0.55)`,
              }}
            >
              <AlbumArtCard track={track} className="w-full h-full" />
            </div>

            <div className="space-y-1 text-center lg:text-left">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight line-clamp-1">
                {track.title}
              </h2>
              <p className="text-base text-white/70 truncate font-medium">{track.artist}</p>
            </div>

            {/* Scrubbable Progress Bar */}
            <div className="space-y-1.5">
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  onSeek(ratio * safeDuration);
                }}
                className="group relative h-2 w-full rounded-full bg-white/15 cursor-pointer overflow-hidden"
                title="Click to seek"
              >
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${progressPct}%`,
                    background: `linear-gradient(90deg, rgba(255,255,255,0.92), rgba(${pR}, ${pG}, ${pB}, 0.95))`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-sm font-mono-clean text-white/60">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(safeDuration)}</span>
              </div>
            </div>

            {/* Translucent Pill Controls */}
            <div className="space-y-2.5">
              <div className="relative h-12 rounded-full bg-white/10 backdrop-blur-xl border border-white/15 px-4 flex items-center gap-3 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-white/15 rounded-full transition-all duration-150 pointer-events-none"
                  style={{ width: `${Math.max(16, volume * 100)}%` }}
                />
                <span className="relative z-10 inline-flex items-center gap-2 text-sm font-semibold text-white shrink-0">
                  <Volume2 className="w-4 h-4" />
                  Volume
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="relative z-10 flex-1 lux-slider min-w-0"
                />
                <span className="relative z-10 font-mono-clean text-sm font-semibold text-white w-9 text-right shrink-0">
                  {Math.round(volume * 100)}
                </span>
              </div>

              <div className="relative h-12 rounded-full bg-white/10 backdrop-blur-xl border border-white/15 px-4 flex items-center gap-3 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-white/15 rounded-full transition-all duration-150 pointer-events-none"
                  style={{ width: `${Math.max(16, vocalLevel * 100)}%` }}
                />
                <span className="relative z-10 inline-flex items-center gap-2 text-sm font-semibold text-white shrink-0">
                  <Mic2 className="w-4 h-4" />
                  Vocals
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={vocalLevel}
                  onChange={(e) => onChangeVocalLevel(Number(e.target.value))}
                  className="relative z-10 flex-1 lux-slider min-w-0"
                />
                <span className="relative z-10 font-mono-clean text-sm font-semibold text-white w-16 text-right shrink-0">
                  {vocalLevel <= 0.25 ? 'Karaoke' : `${Math.round(vocalLevel * 100)}%`}
                </span>
              </div>
            </div>

            {/* Fused Transport Cluster */}
            <div className="flex items-center justify-center pt-1">
              <div className="inline-flex items-center gap-2.5 p-1.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl">
                <button
                  onClick={() => onSeek(Math.max(0, currentTime - 10))}
                  className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
                  title="Back 10s"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={onTogglePlay}
                  className="w-14 h-14 rounded-full bg-white text-[#121318] flex items-center justify-center shadow-xl hover:scale-105 transition cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  onClick={() => onSeek(Math.min(safeDuration, currentTime + 10))}
                  className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
                  title="Forward 10s"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT STAGE: Self-Contained Scrolling Synced Lyrics (Zero Screen Movement) */}
        <div
          ref={lyricsScrollRef}
          className="relative lg:col-span-7 h-[52vh] lg:h-[80vh] overflow-y-auto overflow-x-hidden overscroll-contain no-scrollbar px-2 sm:px-4"
          style={{
            maskImage:
              'linear-gradient(to bottom, transparent 0%, black 14%, black 84%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 14%, black 84%, transparent 100%)',
          }}
        >
          {loadingLyrics && lyrics.length <= 1 ? (
            <div className="h-full flex items-center justify-center gap-3 text-xl text-white/75">
              <Loader2 className="w-6 h-6 animate-spin" />
              Loading synchronized lyrics...
            </div>
          ) : (
            <div className="py-[22vh] space-y-6">
              {lyrics.map((line, idx) => {
                const isActive = idx === activeLyricIdx;
                const isNext = idx === activeLyricIdx + 1;
                const distance = Math.abs(idx - activeLyricIdx);
                const isFar = distance >= 4;

                return (
                  <button
                    key={`${line.time}-${idx}`}
                    ref={isActive ? activeLineRef : null}
                    onClick={() => onSeek(line.time)}
                    className={`group w-full text-left block py-1.5 transition-all duration-500 cursor-pointer ${
                      isActive
                        ? 'text-white opacity-100'
                        : isNext
                        ? 'text-white/65 hover:text-white opacity-95'
                        : isFar
                        ? 'text-white/30 hover:text-white/80 blur-[0.6px] hover:blur-0'
                        : 'text-white/40 hover:text-white/85'
                    }`}
                  >
                    <div
                      className={`font-extrabold tracking-tight leading-[1.18] transition-all duration-500 ${
                        isActive
                          ? 'text-3xl sm:text-4xl xl:text-[42px]'
                          : 'text-xl sm:text-2xl xl:text-[26px]'
                      }`}
                      style={
                        isActive
                          ? {
                              textShadow: `0 6px 32px rgba(${pR}, ${pG}, ${pB}, 0.72), 0 2px 12px rgba(255, 255, 255, 0.28)`,
                            }
                          : undefined
                      }
                    >
                      {line.text}
                    </div>
                    {line.subtext && (
                      <div className="text-sm text-white/60 mt-1.5 font-medium">
                        {line.subtext}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
