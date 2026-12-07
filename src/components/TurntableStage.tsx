import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Heart,
  KeyRound,
  ListMusic,
  ListPlus,
  Loader2,
  LogIn,
  MessageSquareQuote,
  Pause,
  Play,
  Radio,
  Scissors,
  Search,
  Sparkles,
} from 'lucide-react';
import { fetchCollectionTracks, SpotifyCreds } from '../services/musicApi';
import { startSpotifyPkceLogin } from '../services/spotifyAuth';
import { DiscoverItem, MusicPlatform, Playlist, Track } from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';
import { PlatformLogo } from './PlatformLogo';
import { formatTime } from './TrackRow';

interface TurntableStageProps {
  tracks: Track[];
  playlists: Playlist[];
  remotePlaylists: DiscoverItem[];
  platform: MusicPlatform;
  spotifyNeedsAuth: boolean;
  spotifyCreds: SpotifyCreds | null;
  currentTrack: Track | null;
  sameSingerRecs: Track[];
  loadingSingerRecs: boolean;
  loadingPlatform: boolean;
  isPlaying: boolean;
  hookLoopActive?: boolean;
  resonateLoading?: boolean;
  likedIds: string[];
  onChangePlatform: (p: MusicPlatform) => void;
  onSaveSpotifyCreds: (creds: SpotifyCreds) => void;
  onPlayTrack: (track: Track) => void;
  onPlayCollection: (items: Track[], label: string) => void;
  onTogglePlay: () => void;
  onToggleLike: (id: string) => void;
  onAddToQueue: (track: Track) => void;
  onStartRadio: (track: Track) => void;
  onHookPreview: (track: Track) => void;
  onResonatePlay: () => void;
  onOpenLyrics: () => void;
}

interface CollectionEntry {
  id: string;
  title: string;
  subtitle: string;
  tracks?: Track[];
  remoteItem?: DiscoverItem;
  coverTrack?: Track;
  remoteCoverUrl?: string;
}

export const TurntableStage: React.FC<TurntableStageProps> = ({
  tracks,
  playlists,
  remotePlaylists,
  platform,
  spotifyNeedsAuth,
  spotifyCreds,
  currentTrack,
  sameSingerRecs,
  loadingSingerRecs,
  loadingPlatform,
  isPlaying,
  hookLoopActive = false,
  resonateLoading = false,
  likedIds,
  onChangePlatform,
  onSaveSpotifyCreds,
  onPlayTrack,
  onPlayCollection,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onStartRadio,
  onHookPreview,
  onResonatePlay,
  onOpenLyrics,
}) => {
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [selectedCollectionTitle, setSelectedCollectionTitle] = useState<string>('');
  const [remoteTracks, setRemoteTracks] = useState<Track[] | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [showSpotifyAuth, setShowSpotifyAuth] = useState(false);
  const [spotifyLinkInput, setSpotifyLinkInput] = useState('');
  const [loadingSpotifyLink, setLoadingSpotifyLink] = useState(false);
  const [spIdInput, setSpIdInput] = useState(spotifyCreds?.clientId ?? '');
  const [spSecretInput, setSpSecretInput] = useState(spotifyCreds?.clientSecret ?? '');
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const collections: CollectionEntry[] = useMemo(() => {
    const platformLabel =
      platform === 'saavn' ? 'JioSaavn' : platform === 'spotify' ? 'Spotify' : 'YT Music';

    const platformSongs = tracks.filter((t) =>
      platform === 'saavn'
        ? t.sourceLabel === 'SAAVN FULL'
        : platform === 'spotify'
        ? t.sourceLabel === 'SPOTIFY FULL'
        : t.sourceLabel === 'YT MUSIC FULL' || t.sourceLabel === 'YT VIDEO FULL'
    );

    const likedTracks = likedIds
      .map((id) => trackMap.get(id))
      .filter((t): t is Track => Boolean(t));

    const remoteEntries: CollectionEntry[] = remotePlaylists.map((rp) => ({
      id: `remote-${rp.platform || platform}-${rp.id}`,
      title: rp.name,
      subtitle: rp.subtitle || `${platformLabel} Playlist`,
      remoteItem: rp,
      remoteCoverUrl: rp.artworkUrl,
    }));

    const baseEntries: CollectionEntry[] = [
      {
        id: 'sys-platform-top',
        title: `${platformLabel} Top Songs`,
        subtitle: `${(platformSongs.length > 0 ? platformSongs : tracks).length} full tracks`,
        tracks: platformSongs.length > 0 ? platformSongs : tracks,
        coverTrack: platformSongs[0] ?? tracks[0],
      },
      {
        id: 'sys-liked',
        title: 'Liked Songs',
        subtitle: `${likedTracks.length} saved tracks`,
        tracks: likedTracks,
        coverTrack: likedTracks[0] ?? tracks[0],
      },
      {
        id: 'sys-all',
        title: 'All Loaded Songs',
        subtitle: `${tracks.length} tracks`,
        tracks,
        coverTrack: tracks[0],
      },
    ];

    const customEntries: CollectionEntry[] = playlists.map((pl) => {
      const items = pl.trackIds
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => Boolean(t));
      return {
        id: pl.id,
        title: pl.name,
        subtitle: `${items.length} tracks • ${pl.curator}`,
        tracks: items,
        coverTrack: items[0] ?? tracks[0],
      };
    });

    return [...remoteEntries, ...baseEntries, ...customEntries];
  }, [likedIds, platform, playlists, remotePlaylists, trackMap, tracks]);

  const activeLocalCollection = collections.find((c) => c.id === selectedCollectionId);

  const displayedSongs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!selectedCollectionId && q) {
      return tracks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      );
    }
    const base = remoteTracks ?? activeLocalCollection?.tracks ?? [];
    if (!q) return base;
    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [activeLocalCollection, remoteTracks, searchText, selectedCollectionId, tracks]);

  const handleOpenCollection = async (col: CollectionEntry) => {
    setSelectedCollectionId(col.id);
    setSelectedCollectionTitle(col.title);
    setSearchText('');

    if (col.remoteItem) {
      setLoadingRemote(true);
      setRemoteTracks([]);
      const fetched = await fetchCollectionTracks(
        col.remoteItem.type,
        col.remoteItem.id,
        col.remoteItem.platform || platform,
        spotifyCreds,
        col.remoteItem.name
      );
      setRemoteTracks(fetched);
      setLoadingRemote(false);
    } else {
      setRemoteTracks(null);
    }
  };

  const handleBackToCollections = () => {
    setSelectedCollectionId(null);
    setSelectedCollectionTitle('');
    setRemoteTracks(null);
    setSearchText('');
  };

  const handleSwitchPlatform = (p: MusicPlatform) => {
    handleBackToCollections();
    onChangePlatform(p);
  };

  const isInsidePlaylist = Boolean(selectedCollectionId) || searchText.trim().length > 0;

  return (
    <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#141519] shadow-[0_30px_90px_rgba(0,0,0,0.65)] lg:h-[calc(100vh-148px)] lg:min-h-[560px] flex flex-col">
      {/* Right Warm Gallery Cream Diagonal Split Backdrop */}
      <div className="hidden lg:block absolute inset-y-0 right-0 w-[51%] bg-[#E6DAC8] split-cream-panel pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch flex-1 min-h-0 px-5 sm:px-9 py-6 gap-7">
        {/* LEFT OBSIDIAN SIDE: Official Logo Platform Switcher + Playlists */}
        <div className="lg:col-span-4 flex flex-col gap-3.5 h-full min-h-0">
          {!selectedCollectionId ? (
            <div className="space-y-3 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">Playlists</h2>
                {loadingPlatform && <Loader2 className="w-4 h-4 text-white/75 animate-spin" />}
              </div>

              {/* Official Logo Switcher: YT Music | JioSaavn | Spotify */}
              <div className="grid grid-cols-3 gap-1.5 bg-white/5 rounded-2xl p-1.5 border border-white/10">
                {(
                  [
                    { id: 'ytmusic', label: 'YT Music' },
                    { id: 'saavn', label: 'Saavn' },
                    { id: 'spotify', label: 'Spotify' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleSwitchPlatform(p.id)}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      platform === p.id
                        ? 'bg-white text-[#141519] font-semibold shadow'
                        : 'text-white/75 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <PlatformLogo platform={p.id} size={18} />
                    <span className="truncate">{p.label}</span>
                  </button>
                ))}
              </div>

              {/* Public Spotify Link Importer (No Premium Required!) + Optional Own API Keys */}
              {platform === 'spotify' && (
                <div className="p-3 rounded-xl bg-[#1DB954]/10 border border-[#1DB954]/30 space-y-2">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const match = spotifyLinkInput
                        .trim()
                        .match(/spotify\.com\/(playlist|album)\/([A-Za-z0-9]+)/i);
                      if (!match) return;
                      const kind = match[1].toLowerCase() as 'playlist' | 'album';
                      const spId = match[2];
                      setLoadingSpotifyLink(true);
                      setLoadingRemote(true);
                      setRemoteTracks([]);
                      setSelectedCollectionId(`spotify-link-${spId}`);
                      setSelectedCollectionTitle(`Spotify ${kind === 'album' ? 'Album' : 'Playlist'}`);
                      const loaded = await fetchCollectionTracks(kind, spId, 'spotify', spotifyCreds);
                      if (loaded[0]?.album) setSelectedCollectionTitle(loaded[0].album);
                      setRemoteTracks(loaded);
                      setLoadingRemote(false);
                      setLoadingSpotifyLink(false);
                      setSpotifyLinkInput('');
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={spotifyLinkInput}
                      onChange={(e) => setSpotifyLinkInput(e.target.value)}
                      placeholder="Paste any Spotify playlist/album URL..."
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white placeholder:text-white/45 outline-none focus:border-[#1DB954]/60"
                    />
                    <button
                      type="submit"
                      disabled={!spotifyLinkInput.includes('spotify.com/') || loadingSpotifyLink}
                      className="px-3 py-1.5 rounded-lg bg-[#1DB954] text-[#0B0C10] text-sm font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {loadingSpotifyLink ? '...' : 'Open'}
                    </button>
                  </form>

                  {spotifyNeedsAuth && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-sm text-white/65">
                        Public charts active (no Premium needed)
                      </span>
                      <button
                        onClick={() => setShowSpotifyAuth((v) => !v)}
                        className="inline-flex items-center gap-1 text-sm text-white/70 hover:text-white cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {showSpotifyAuth ? 'Hide Keys' : 'API Keys'}
                      </button>
                    </div>
                  )}

                  {showSpotifyAuth && spotifyNeedsAuth && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={spIdInput}
                        onChange={(e) => setSpIdInput(e.target.value)}
                        placeholder="Spotify Client ID"
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white outline-none"
                      />
                      <input
                        type="password"
                        value={spSecretInput}
                        onChange={(e) => setSpSecretInput(e.target.value)}
                        placeholder="Client Secret (optional for PKCE login)"
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!spIdInput.trim()}
                          onClick={() => {
                            const cid = spIdInput.trim();
                            onSaveSpotifyCreds({
                              ...(spotifyCreds || {}),
                              clientId: cid,
                              ...(spSecretInput.trim() ? { clientSecret: spSecretInput.trim() } : {}),
                            });
                            void startSpotifyPkceLogin(cid);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#1DB954] text-[#0B0C10] text-sm font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          PKCE Login
                        </button>
                        <button
                          type="button"
                          disabled={!spIdInput.trim() || !spSecretInput.trim()}
                          onClick={() => {
                            onSaveSpotifyCreds({
                              clientId: spIdInput.trim(),
                              clientSecret: spSecretInput.trim(),
                            });
                            setShowSpotifyAuth(false);
                          }}
                          className="py-2 rounded-lg bg-white text-[#141519] text-sm font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          Use Keys
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={handleBackToCollections}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
                  title="Back to Playlists"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white truncate">{selectedCollectionTitle}</h2>
                  <p className="text-sm text-white/55">{displayedSongs.length} songs</p>
                </div>
              </div>

              {displayedSongs.length > 0 && (
                <button
                  onClick={() => onPlayCollection(displayedSongs, selectedCollectionTitle)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#111216] hover:bg-[#E6DAC8] text-sm font-semibold transition cursor-pointer shrink-0 shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play
                </button>
              )}
            </div>
          )}

          {/* Search Input */}
          <div className="relative shrink-0">
            <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={
                selectedCollectionId
                  ? 'Filter songs in playlist...'
                  : 'Filter playlists or search songs...'
              }
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white/[0.06] border border-white/12 focus:border-white/35 outline-none text-sm text-white placeholder:text-white/45"
            />
          </div>

          {/* Scrollable Full-Height Panel Body */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1.5 space-y-1.5">
            {!isInsidePlaylist ? (
              collections.map((col) => {
                const showRemoteImg = col.remoteCoverUrl && !failedCovers[col.id];
                return (
                  <button
                    key={col.id}
                    onClick={() => void handleOpenCollection(col)}
                    className="w-full group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/10 bg-white/5 flex items-center justify-center">
                        {showRemoteImg ? (
                          <img
                            src={col.remoteCoverUrl}
                            alt={col.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedCovers((prev) => ({ ...prev, [col.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : col.coverTrack ? (
                          <AlbumArtCard track={col.coverTrack} />
                        ) : (
                          <ListMusic className="w-5 h-5 text-white/50" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{col.title}</div>
                        <div className="text-sm text-white/50 truncate">{col.subtitle}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/40 group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
                  </button>
                );
              })
            ) : loadingRemote ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-white/65">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading playlist songs...
              </div>
            ) : displayedSongs.length === 0 ? (
              <div className="p-6 text-center text-sm text-white/55 border border-dashed border-white/15 rounded-xl">
                No songs found here.
              </div>
            ) : (
              displayedSongs.map((trk, idx) => {
                const active = currentTrack?.id === trk.id;
                const liked = likedIds.includes(trk.id);
                return (
                  <div
                    key={trk.id}
                    className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-all ${
                      active
                        ? 'bg-white/[0.11] shadow-lg border border-white/15'
                        : 'hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <button
                      onClick={() => (active ? onTogglePlay() : onPlayTrack(trk))}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`font-mono-clean text-sm w-6 shrink-0 ${
                          active ? 'text-[#E6DAC8] font-bold' : 'text-white/40'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                        <AlbumArtCard track={trk} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-sm truncate ${
                              active ? 'font-semibold text-white' : 'text-white/90'
                            }`}
                          >
                            {trk.title}
                          </span>
                          {active && isPlaying && (
                            <span className="w-2 h-2 rounded-full bg-[#E6DAC8] animate-pulse shrink-0" />
                          )}
                        </div>
                        <div className="text-sm text-white/50 truncate">{trk.artist}</div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onToggleLike(trk.id)}
                        title="Like"
                        className={`p-1 rounded-full transition cursor-pointer ${
                          liked
                            ? 'text-[#E12D39]'
                            : 'text-white/40 opacity-0 group-hover:opacity-100 hover:text-white'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        onClick={() => onAddToQueue(trk)}
                        title="Add to Queue"
                        className="p-1 rounded-full text-white/40 opacity-0 group-hover:opacity-100 hover:text-white transition cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onStartRadio(trk)}
                        title="Start Radio"
                        className="p-1 rounded-full text-white/40 opacity-0 group-hover:opacity-100 hover:text-white transition cursor-pointer"
                      >
                        <Radio className="w-4 h-4" />
                      </button>
                      <span className="font-mono-clean text-sm text-white/50 w-12 text-right">
                        {formatTime(trk.duration)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER VINYL & TONEARM */}
        <div className="lg:col-span-4 flex items-center justify-center relative py-2">
          <div className="relative w-[290px] h-[290px] sm:w-[350px] sm:h-[350px] flex items-center justify-center">
            <div className="absolute -inset-3 rounded-full bg-[#0B0C0F] shadow-[0_25px_70px_rgba(0,0,0,0.75)]" />

            <div
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause turntable' : 'Drop needle & play'}
              className={`relative w-full h-full rounded-full vinyl-grooves border border-white/10 shadow-2xl cursor-pointer flex items-center justify-center vinyl-spin ${
                isPlaying ? '' : 'vinyl-paused'
              }`}
            >
              <div className="relative w-[34%] h-[34%] rounded-full overflow-hidden border-4 border-[#111216] shadow-inner flex items-center justify-center bg-[#181920]">
                {currentTrack && <AlbumArtCard track={currentTrack} className="w-full h-full" />}
                <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full bg-[#E6DAC8] border-2 border-[#141519] shadow" />
                </div>
              </div>
            </div>

            <button
              onClick={onTogglePlay}
              title={isPlaying ? 'Lift needle (Pause)' : 'Drop needle (Play)'}
              className="absolute -top-6 right-1 sm:right-2 origin-[80%_14%] transition-transform duration-700 ease-out cursor-pointer z-20 focus:outline-none"
              style={{
                transform: isPlaying ? 'rotate(24deg)' : 'rotate(2deg)',
              }}
            >
              <svg width="110" height="190" viewBox="0 0 110 190" className="drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)]">
                <defs>
                  <linearGradient id="armChrome" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#d4d4d8" />
                    <stop offset="45%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#71717a" />
                  </linearGradient>
                </defs>
                <circle cx="84" cy="24" r="18" fill="#18191e" stroke="#52525b" strokeWidth="2" />
                <circle cx="84" cy="24" r="8" fill="url(#armChrome)" />
                <path
                  d="M 84 24 C 84 68, 62 96, 46 138"
                  fill="none"
                  stroke="url(#armChrome)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <g transform="translate(36, 134) rotate(24)">
                  <rect x="0" y="0" width="18" height="32" rx="3" fill="#18181b" stroke="#a1a1aa" strokeWidth="1.2" />
                  <circle cx="9" cy="25" r="2.2" fill="#E12D39" />
                </g>
              </svg>
            </button>
          </div>
        </div>

        {/* RIGHT WARM CREAM SIDE: Now Playing + Same-Singer Recommendations */}
        <div className="lg:col-span-4 lg:pl-8 flex flex-col gap-4 h-full min-h-0 text-[#1E1C1A] bg-[#E6DAC8] lg:bg-transparent rounded-2xl p-5 lg:p-0">
          {!currentTrack ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-[#1E1C1A]/65">
              <Loader2 className="w-6 h-6 animate-spin" />
              Loading live tracks...
            </div>
          ) : (
            <>
              {/* Compact Now Playing Header + Single Playing Song Art */}
              <div className="flex items-start gap-4 shrink-0">
                <div className="w-28 h-28 rounded-2xl overflow-hidden shadow-[0_14px_30px_rgba(30,28,26,0.22)] ring-1 ring-[#1E1C1A]/15 shrink-0">
                  <AlbumArtCard track={currentTrack} className="w-full h-full" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold uppercase tracking-wider text-[#1E1C1A]/60">
                      Now Playing
                    </span>
                    <button
                      onClick={() => onToggleLike(currentTrack.id)}
                      className="cursor-pointer transition hover:scale-110 shrink-0"
                    >
                      <Heart
                        className={`w-5 h-5 ${
                          likedIds.includes(currentTrack.id)
                            ? 'fill-[#E12D39] text-[#E12D39]'
                            : 'text-[#1E1C1A]/50'
                        }`}
                      />
                    </button>
                  </div>
                  <h2 className="text-xl font-bold text-[#1E1C1A] leading-snug line-clamp-2">
                    {currentTrack.title}
                  </h2>
                  <p className="text-sm font-medium text-[#1E1C1A]/80 truncate">
                    {currentTrack.artist}
                  </p>
                  <p className="text-sm text-[#1E1C1A]/60 truncate">
                    {currentTrack.album}
                  </p>
                </div>
              </div>

              {/* Clean Single-Row Action Strip (No Cluttered Wrapping) */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={onTogglePlay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E1C1A] text-[#F5F2EC] text-sm font-semibold shadow-md hover:bg-[#2B2824] hover:scale-[1.02] transition cursor-pointer whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  onClick={onResonatePlay}
                  disabled={resonateLoading}
                  title="Play a song that resonates with your last played song"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#1E1C1A] text-sm font-semibold shadow-sm hover:bg-white/90 disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className={`w-4 h-4 ${resonateLoading ? 'animate-spin' : ''}`} />
                  <span>Resonate</span>
                </button>

                <button
                  onClick={onOpenLyrics}
                  title="Open Synced Lyrics"
                  aria-label="Open Synced Lyrics"
                  className="w-9 h-9 rounded-full bg-[#1E1C1A]/10 hover:bg-[#1E1C1A]/18 flex items-center justify-center text-[#1E1C1A] transition cursor-pointer shrink-0"
                >
                  <MessageSquareQuote className="w-4 h-4" />
                </button>

                <button
                  onClick={() => onHookPreview(currentTrack)}
                  title="15s Hook Preview Loop"
                  aria-label="15s Hook Preview Loop"
                  className={`w-9 h-9 rounded-full border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    hookLoopActive
                      ? 'bg-[#1E1C1A] text-[#E6DAC8] border-[#1E1C1A]'
                      : 'border-[#1E1C1A]/25 text-[#1E1C1A]/85 hover:bg-[#1E1C1A]/10'
                  }`}
                >
                  <Scissors className="w-4 h-4" />
                </button>
              </div>

              {/* Same-Singer(s) Recommendations Utilizing Remaining Space */}
              <div className="flex-1 min-h-0 flex flex-col border-t border-[#1E1C1A]/15 pt-3">
                <div className="flex items-center justify-between gap-2 pb-2 shrink-0">
                  <span className="text-sm font-bold text-[#1E1C1A] truncate">
                    More by {currentTrack.artist}
                  </span>
                  {loadingSingerRecs && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1E1C1A]/60 shrink-0" />
                  )}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5">
                  {sameSingerRecs.length === 0 ? (
                    <div className="py-6 text-sm text-[#1E1C1A]/55">
                      {loadingSingerRecs
                        ? 'Finding songs by the same singer(s)...'
                        : 'No additional tracks found for this singer.'}
                    </div>
                  ) : (
                    sameSingerRecs.map((rec) => (
                      <div
                        key={rec.id}
                        className="group flex items-center justify-between gap-2.5 p-2 rounded-xl bg-black/[0.05] hover:bg-black/[0.11] transition"
                      >
                        <button
                          onClick={() => onPlayTrack(rec)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 ring-1 ring-[#1E1C1A]/15">
                            <AlbumArtCard track={rec} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#1E1C1A] truncate">
                              {rec.title}
                            </div>
                            <div className="text-sm text-[#1E1C1A]/65 truncate">{rec.artist}</div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onAddToQueue(rec)}
                            title="Add to Queue"
                            className="p-1 rounded-full text-[#1E1C1A]/55 hover:text-[#1E1C1A] opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          >
                            <ListPlus className="w-4 h-4" />
                          </button>
                          <span className="font-mono-clean text-sm text-[#1E1C1A]/65">
                            {formatTime(rec.duration)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
