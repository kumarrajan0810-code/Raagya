import React from 'react';
import {
  AudioLines,
  Heart,
  ListMusic,
  MessageSquareQuote,
  Pause,
  Play,
  Scissors,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, SidePanelTab, Track } from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';

interface FloatingGlassDockProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isLiked: boolean;
  hookLoopActive: boolean;
  repeat: RepeatMode;
  drawerOpen: boolean;
  drawerTab: SidePanelTab;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleLike: () => void;
  onToggleHookLoop: () => void;
  onToggleDrawerTab: (tab: SidePanelTab) => void;
  onOpenTurntable: () => void;
}

export const FloatingGlassDock: React.FC<FloatingGlassDockProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isLiked,
  hookLoopActive,
  drawerOpen,
  drawerTab,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onChangeVolume,
  onToggleLike,
  onToggleHookLoop,
  onToggleDrawerTab,
  onOpenTurntable,
}) => {
  const safeDuration = Math.max(1, duration || track.duration || 1);
  const progressPct = Math.min(100, (currentTime / safeDuration) * 100);

  return (
    <div className="fixed bottom-5 inset-x-0 z-40 px-4 pointer-events-none">
      <div className="max-w-3xl mx-auto pointer-events-auto glass-pill backdrop-blur-2xl backdrop-saturate-150 transform-gpu rounded-full px-4 py-2 flex items-center justify-between gap-3">
        {/* Left: Transport Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={onPrev}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Previous"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-full bg-white text-[#111216] flex items-center justify-center shadow-md hover:scale-105 transition cursor-pointer"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={onNext}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Next"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>

        {/* Center: Translucent Mini Now-Playing Card (Image 2 style!) */}
        <div className="flex-1 min-w-0 max-w-sm rounded-2xl bg-black/35 border border-white/15 px-2.5 py-1.5 flex items-center gap-2.5 relative overflow-hidden">
          <button
            onClick={onOpenTurntable}
            className="w-9 h-9 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-white/15"
            title="Go to Home"
          >
            <AlbumArtCard track={track} />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={onOpenTurntable}
                className="text-sm font-semibold text-white truncate hover:underline cursor-pointer"
              >
                {track.title.split('//')[0].trim()}
              </button>
              <AudioLines className={`w-3.5 h-3.5 shrink-0 ${isPlaying ? 'text-white' : 'text-white/40'}`} />
            </div>
            <div className="text-sm text-white/60 truncate">{track.artist}</div>

            {/* Ultra-thin interactive progress bar */}
            <div
              className="mt-1 h-1 w-full bg-white/15 rounded-full overflow-hidden cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                onSeek(ratio * safeDuration);
              }}
              title="Seek"
            >
              <div
                className="h-full bg-white rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Lyrics, Queue, Hook, EQ, Volume */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={onToggleLike}
            className="hidden sm:flex p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer"
            title="Like"
          >
            <Heart
              className={`w-4 h-4 ${isLiked ? 'fill-[#E12D39] text-[#E12D39]' : 'text-white/75'}`}
            />
          </button>

          <button
            onClick={onToggleHookLoop}
            className={`hidden md:flex p-1.5 rounded-full transition cursor-pointer ${
              hookLoopActive
                ? 'bg-white text-[#111216]'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
            title="15s Hook Preview Loop"
          >
            <Scissors className="w-4 h-4" />
          </button>

          <button
            onClick={() => onToggleDrawerTab('lyrics')}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              drawerOpen && drawerTab === 'lyrics'
                ? 'bg-white text-[#111216]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
            title="Synced Lyrics & Sing"
          >
            <MessageSquareQuote className="w-4 h-4" />
          </button>

          <button
            onClick={() => onToggleDrawerTab('queue')}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              drawerOpen && drawerTab === 'queue'
                ? 'bg-white text-[#111216]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
            title="Up Next Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="hidden lg:flex items-center gap-1.5 pl-1.5 border-l border-white/15 w-24">
            <button
              onClick={() => onChangeVolume(volume > 0 ? 0 : 0.8)}
              className="text-white/75 hover:text-white cursor-pointer"
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-full lux-slider"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
