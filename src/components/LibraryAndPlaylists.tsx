import React, { useMemo, useState } from 'react';
import { Heart, History, Play, Plus, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { DiscoverItem, Playlist, Track } from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';
import { TrackRow } from './TrackRow';

interface LibraryAndPlaylistsProps {
  tracks: Track[];
  playlists: Playlist[];
  artists: DiscoverItem[];
  likedIds: string[];
  recentIds: string[];
  followedArtistIds: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onTogglePlay: () => void;
  onToggleLike: (trackId: string) => void;
  onToggleFollowArtist: (artistId: string) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onHookPreview: (track: Track) => void;
  onStartRadio: (track: Track) => void;
}

export const LibraryAndPlaylists: React.FC<LibraryAndPlaylistsProps> = ({
  tracks,
  playlists,
  artists,
  likedIds,
  recentIds,
  followedArtistIds,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onPlayPlaylist,
  onTogglePlay,
  onToggleLike,
  onToggleFollowArtist,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddToQueue,
  onAddToPlaylist,
  onHookPreview,
  onStartRadio,
}) => {
  const [newPlName, setNewPlName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(playlists[0]?.id ?? '');
  const [subView, setSubView] = useState<'playlists' | 'liked' | 'recent' | 'artists'>('playlists');

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const likedTracks = likedIds.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t));
  const recentTracks = recentIds.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t));
  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? playlists[0];
  const playlistTracks = (activePlaylist?.trackIds ?? [])
    .map((id) => trackMap.get(id))
    .filter((t): t is Track => Boolean(t));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlName.trim()) return;
    onCreatePlaylist(newPlName.trim());
    setNewPlName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-full bg-white/[0.05] border border-white/10">
          {(
            [
              { id: 'playlists', label: `Playlists (${playlists.length})` },
              { id: 'liked', label: `Liked (${likedTracks.length})` },
              { id: 'recent', label: `History (${recentTracks.length})` },
              { id: 'artists', label: `Artists (${artists.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubView(tab.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                subView === tab.id
                  ? 'bg-white text-[#111216] font-semibold'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            placeholder="New playlist title..."
            className="px-4 py-2 rounded-full bg-white/[0.05] border border-white/15 focus:border-white/45 outline-none text-sm text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#111216] text-sm font-semibold hover:bg-[#E6DAC8] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </form>
      </div>

      {subView === 'playlists' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2.5">
            {playlists.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-white/15 text-sm text-white/55">
                No custom playlists yet. Create one above!
              </div>
            ) : (
              playlists.map((pl) => {
                const firstTrack = trackMap.get(pl.trackIds[0] ?? '') ?? tracks[0];
                const isSelected = activePlaylist?.id === pl.id;
                return (
                  <div
                    key={pl.id}
                    onClick={() => setSelectedPlaylistId(pl.id)}
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition ${
                      isSelected
                        ? 'bg-white/10 border-white/30 shadow-lg'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/10">
                        {firstTrack && <AlbumArtCard track={firstTrack} />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{pl.name}</div>
                        <div className="text-sm text-white/50 truncate">
                          {pl.trackIds.length} tracks • {pl.curator}
                        </div>
                      </div>
                    </div>
                    {!pl.isSystem && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeletePlaylist(pl.id);
                        }}
                        className="p-1.5 text-white/40 hover:text-[#E12D39] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-white/12 bg-white/[0.03] p-6 space-y-5">
            {activePlaylist ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-sm text-white/45">{activePlaylist.curator}</span>
                    <h3 className="text-2xl font-bold text-white mt-0.5">{activePlaylist.name}</h3>
                    <p className="text-sm text-white/60 mt-1">{activePlaylist.description}</p>
                  </div>
                  <button
                    onClick={() => onPlayPlaylist(activePlaylist)}
                    disabled={playlistTracks.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#111216] font-semibold text-sm disabled:opacity-40 cursor-pointer hover:bg-[#E6DAC8] transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play Collection
                  </button>
                </div>

                <div className="space-y-1.5">
                  {playlistTracks.length === 0 ? (
                    <div className="p-8 text-center text-sm text-white/45 border border-dashed border-white/15 rounded-2xl">
                      No tracks in this playlist yet. Use + on any track row to add songs here.
                    </div>
                  ) : (
                    playlistTracks.map((trk, idx) => (
                      <TrackRow
                        key={trk.id}
                        track={trk}
                        index={idx}
                        isCurrent={currentTrack?.id === trk.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.includes(trk.id)}
                        playlists={playlists}
                        onPlay={onPlayTrack}
                        onTogglePlay={onTogglePlay}
                        onToggleLike={onToggleLike}
                        onAddToQueue={onAddToQueue}
                        onAddToPlaylist={onAddToPlaylist}
                        onHookPreview={onHookPreview}
                        onStartRadio={onStartRadio}
                      />
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="p-10 text-center text-sm text-white/50">
                Create a playlist to start organizing your favorite songs.
              </div>
            )}
          </div>
        </div>
      )}

      {subView === 'liked' && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-[#E12D39] px-1">
            <Heart className="w-4 h-4 fill-current" />
            Liked Songs ({likedTracks.length})
          </div>
          {likedTracks.map((trk, idx) => (
            <TrackRow
              key={trk.id}
              track={trk}
              index={idx}
              isCurrent={currentTrack?.id === trk.id}
              isPlaying={isPlaying}
              isLiked
              playlists={playlists}
              onPlay={onPlayTrack}
              onTogglePlay={onTogglePlay}
              onToggleLike={onToggleLike}
              onAddToQueue={onAddToQueue}
              onAddToPlaylist={onAddToPlaylist}
              onHookPreview={onHookPreview}
              onStartRadio={onStartRadio}
            />
          ))}
        </div>
      )}

      {subView === 'recent' && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-white/60 px-1">
            <History className="w-4 h-4" />
            Recently Played ({recentTracks.length})
          </div>
          {recentTracks.map((trk, idx) => (
            <TrackRow
              key={`${trk.id}-${idx}`}
              track={trk}
              index={idx}
              isCurrent={currentTrack?.id === trk.id}
              isPlaying={isPlaying}
              isLiked={likedIds.includes(trk.id)}
              playlists={playlists}
              onPlay={onPlayTrack}
              onTogglePlay={onTogglePlay}
              onToggleLike={onToggleLike}
              onAddToQueue={onAddToQueue}
              onAddToPlaylist={onAddToPlaylist}
              onHookPreview={onHookPreview}
              onStartRadio={onStartRadio}
            />
          ))}
        </div>
      )}

      {subView === 'artists' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {artists.map((art) => {
            const isFollowing = followedArtistIds.includes(art.id);
            return (
              <div
                key={art.id}
                className="rounded-3xl border border-white/12 bg-white/[0.03] p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-full overflow-hidden border border-white/15 shrink-0 bg-white/5 flex items-center justify-center">
                    {art.artworkUrl ? (
                      <img
                        src={art.artworkUrl}
                        alt={art.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-bold text-white/75">{art.name[0]}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-white truncate">{art.name}</h4>
                    <div className="text-sm text-white/55">{art.subtitle}</div>
                  </div>
                </div>

                <div className="flex items-center justify-end pt-3 border-t border-white/10">
                  <button
                    onClick={() => onToggleFollowArtist(art.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                      isFollowing
                        ? 'bg-white text-[#111216] font-semibold'
                        : 'border border-white/20 text-white hover:border-white/50'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
