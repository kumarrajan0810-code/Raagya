import React from 'react';
import { ArrowDown, ArrowUp, Loader2, Mic2, Play, Radio, Trash2, X } from 'lucide-react';
import { SidePanelTab, Track } from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';
import { formatTime } from './TrackRow';

interface GlassDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: SidePanelTab;
  onChangeTab: (tab: SidePanelTab) => void;
  currentTrack: Track;
  lyricsSource?: string;
  loadingLyrics?: boolean;
  currentTime: number;
  vocalLevel: number;
  onChangeVocalLevel: (val: number) => void;
  onSeek: (sec: number) => void;
  queue: Track[];
  relatedTracks: Track[];
  onPlayTrack: (track: Track) => void;
  onMoveQueueItem: (idx: number, dir: -1 | 1) => void;
  onRemoveQueueItem: (idx: number) => void;
  onClearQueue: () => void;
  onAddToQueue: (track: Track) => void;
}

export const GlassDrawer: React.FC<GlassDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onChangeTab,
  currentTrack,
  lyricsSource,
  loadingLyrics,
  currentTime,
  vocalLevel,
  onChangeVocalLevel,
  onSeek,
  queue,
  relatedTracks,
  onPlayTrack,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onAddToQueue,
}) => {
  if (!isOpen) return null;

  const lyrics = currentTrack.lyrics;
  const activeLyricIdx = lyrics.reduce((acc, line, idx) => (currentTime >= line.time ? idx : acc), 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} />
      <aside className="w-full max-w-md h-full glass-panel-dark border-l border-white/15 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-full">
            {(
              [
                { id: 'lyrics', label: 'Lyrics' },
                { id: 'queue', label: `Up Next (${queue.length})` },
                { id: 'related', label: 'Related' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`px-3.5 py-1 rounded-full text-sm font-medium transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#111216] font-semibold'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'lyrics' && (
            <>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-white">
                    <Mic2 className="w-3.5 h-3.5 text-[#E12D39]" />
                    Vocal Mix (Sing Mode)
                  </span>
                  <span className="font-mono-clean text-white/65">{Math.round(vocalLevel * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={vocalLevel}
                  onChange={(e) => onChangeVocalLevel(Number(e.target.value))}
                  className="w-full lux-slider"
                />
                <div className="flex items-center justify-between text-sm text-white/45">
                  <span>
                    {loadingLyrics ? (
                      <span className="inline-flex items-center gap-1 text-white/70">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Fetching synced lyrics from LRCLIB...
                      </span>
                    ) : lyricsSource === 'lrclib-synced' ? (
                      'Time-Synced via LRCLIB'
                    ) : lyricsSource === 'lrclib-plain' ? (
                      'Lyrics via LRCLIB'
                    ) : (
                      'Studio / Track Lyrics'
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pb-12">
                {lyrics.map((line, idx) => {
                  const isActive = idx === activeLyricIdx;
                  return (
                    <button
                      key={`${line.time}-${idx}`}
                      onClick={() => onSeek(line.time)}
                      className={`w-full text-left px-4 py-3 rounded-2xl transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white/12 text-white shadow-lg'
                          : 'text-white/45 hover:text-white/80 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className={`leading-snug ${isActive ? 'text-lg font-semibold' : 'text-sm'}`}>
                          {line.text}
                        </span>
                        <span className="font-mono-clean text-sm opacity-55 shrink-0">
                          {formatTime(line.time)}
                        </span>
                      </div>
                      {line.subtext && (
                        <p className="text-sm opacity-60 mt-0.5">{line.subtext}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'queue' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm text-white/50">
                <span>Now Playing</span>
                {queue.length > 0 && (
                  <button
                    onClick={onClearQueue}
                    className="inline-flex items-center gap-1 text-[#E12D39] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear Queue
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/15">
                <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
                  <AlbumArtCard track={currentTrack} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white truncate">
                    {currentTrack.title.split('//')[0].trim()}
                  </div>
                  <div className="text-sm text-white/60 truncate">{currentTrack.artist}</div>
                </div>
              </div>

              <div className="pt-2 text-sm text-white/50">Up Next</div>

              {queue.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-white/15 text-sm text-white/45">
                  Queue is empty. Add songs or start Track Radio.
                </div>
              ) : (
                queue.map((trk, idx) => (
                  <div
                    key={`${trk.id}-${idx}`}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition"
                  >
                    <button
                      onClick={() => onPlayTrack(trk)}
                      className="w-10 h-10 rounded-lg overflow-hidden shrink-0 cursor-pointer"
                    >
                      <AlbumArtCard track={trk} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => onPlayTrack(trk)}
                        className="text-sm font-semibold text-white truncate block w-full text-left cursor-pointer"
                      >
                        {trk.title.split('//')[0].trim()}
                      </button>
                      <div className="text-sm text-white/50 truncate">
                        {trk.artist} • {formatTime(trk.duration)}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => onMoveQueueItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-white/45 hover:text-white disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onMoveQueueItem(idx, 1)}
                        disabled={idx === queue.length - 1}
                        className="p-1 text-white/45 hover:text-white disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onRemoveQueueItem(idx)}
                        className="p-1 text-white/45 hover:text-[#E12D39] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'related' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm text-white/55 mb-2">
                <Radio className="w-3.5 h-3.5 text-[#E12D39]" />
                Similar Mood &amp; Radio Matches
              </div>
              {relatedTracks.map((trk) => (
                <div
                  key={trk.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                      <AlbumArtCard track={trk} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {trk.title.split('//')[0].trim()}
                      </div>
                      <div className="text-sm text-white/50 truncate">
                        {trk.artist} • {trk.language}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onPlayTrack(trk)}
                      className="w-7 h-7 rounded-full bg-white text-[#111216] flex items-center justify-center cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    </button>
                    <button
                      onClick={() => onAddToQueue(trk)}
                      className="px-2.5 py-1 rounded-full border border-white/20 text-sm text-white/75 hover:text-white cursor-pointer"
                    >
                      +Queue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
