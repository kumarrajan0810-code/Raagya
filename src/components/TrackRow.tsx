import React, { useState } from 'react';
import { Heart, ListPlus, Pause, Play, Plus, Radio, Scissors } from 'lucide-react';
import { Playlist, Track } from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface TrackRowProps {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  playlists: Playlist[];
  onPlay: (track: Track) => void;
  onTogglePlay: () => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onHookPreview: (track: Track) => void;
  onStartRadio: (track: Track) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isCurrent,
  isPlaying,
  isLiked,
  playlists,
  onPlay,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onHookPreview,
  onStartRadio,
}) => {
  const [showPlMenu, setShowPlMenu] = useState(false);

  return (
    <div
      className={`group relative flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl transition-all ${
        isCurrent
          ? 'bg-white/[0.1] border border-white/20 shadow-lg'
          : 'bg-white/[0.025] border border-transparent hover:bg-white/[0.06] hover:border-white/10'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <span
          className={`hidden sm:inline-block w-6 font-mono-clean text-sm ${
            isCurrent ? 'text-[#E6DAC8] font-semibold' : 'text-white/35'
          }`}
        >
          {String(index + 1).padStart(2, '0')}
        </span>

        <button
          onClick={() => (isCurrent ? onTogglePlay() : onPlay(track))}
          className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 cursor-pointer border border-white/10"
        >
          <AlbumArtCard track={track} />
          <div
            className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity ${
              isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isCurrent && isPlaying ? (
              <Pause className="w-4 h-4 text-white fill-current" />
            ) : (
              <Play className="w-4 h-4 text-white fill-current ml-0.5" />
            )}
          </div>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <button
              onClick={() => (isCurrent ? onTogglePlay() : onPlay(track))}
              className={`text-sm font-medium truncate text-left cursor-pointer ${
                isCurrent ? 'text-white font-semibold' : 'text-white/90 hover:text-white'
              }`}
            >
              {track.title.split('//')[0].trim()}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-white/50 truncate">
            <span className="truncate">{track.artist}</span>
            <span>•</span>
            <span>{track.language}</span>
            <span className="hidden md:inline">•</span>
            <span className="hidden md:inline truncate">{track.album}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          onClick={() => onHookPreview(track)}
          title="15s Chorus Hook"
          className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <Scissors className="w-3 h-3 text-[#E12D39]" />
          Hook
        </button>

        <button
          onClick={() => onStartRadio(track)}
          title="Start Radio"
          className="hidden sm:inline-flex p-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <Radio className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onAddToQueue(track)}
          title="Add to Queue"
          className="p-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            onClick={() => setShowPlMenu((prev) => !prev)}
            title="Add to Playlist"
            className="p-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>

          {showPlMenu && (
            <div
              onMouseLeave={() => setShowPlMenu(false)}
              className="absolute right-0 top-9 z-30 w-52 rounded-2xl border border-white/15 bg-[#17181f]/95 backdrop-blur-xl shadow-2xl p-1.5"
            >
              <div className="px-2.5 py-1 text-sm text-white/45 uppercase tracking-wider">
                Add to Playlist
              </div>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => {
                    onAddToPlaylist(pl.id, track.id);
                    setShowPlMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 rounded-xl text-sm text-white/85 hover:bg-white hover:text-[#111216] font-medium transition cursor-pointer flex items-center justify-between"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="text-sm opacity-60">{pl.trackIds.length}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => onToggleLike(track.id)}
          className="p-1.5 rounded-full transition cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              isLiked ? 'fill-[#E12D39] text-[#E12D39]' : 'text-white/45 hover:text-white'
            }`}
          />
        </button>

        <span className="w-10 text-right font-mono-clean text-sm text-white/45">
          {formatTime(track.duration)}
        </span>
      </div>
    </div>
  );
};
