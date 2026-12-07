import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Globe,
  Heart,
  Languages,
  ListPlus,
  Loader2,
  Music,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  fetchCollectionTracks,
  fetchDiscoverHub,
  searchDiscoverFull,
  SpotifyCreds,
} from '../services/musicApi';
import {
  DiscoverItem,
  LanguageTag,
  MoodTag,
  MusicPlatform,
  Playlist,
  Track,
} from '../types/music';
import { AlbumArtCard } from './AlbumArtCard';
import { PlatformLogo } from './PlatformLogo';
import { TrackRow } from './TrackRow';

const MOOD_CHIPS: Array<'All' | MoodTag> = [
  'All',
  'Chill',
  'Late Night Drive',
  'Workout',
  'Party',
  'Focus',
  'Commute',
];

const MOOD_SEARCH_TERMS: Record<MoodTag, string> = {
  Chill: 'Chill Acoustic Lofi Relaxing Hits',
  'Late Night Drive': 'Late Night Drive Synth R&B Slowed Hits',
  Workout: 'Workout Gym Pump Energy Bass Hits',
  Party: 'Party Dance Club DJ Remix Hits',
  Focus: 'Focus Study Instrumental Lofi Beats',
  Commute: 'Road Trip Feel Good Hits',
};

const LANGUAGES: Array<'All' | LanguageTag> = [
  'All',
  'Hindi',
  'Punjabi',
  'English',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Marathi',
  'Bengali',
  'Bhojpuri',
  'Gujarati',
  'Haryanvi',
  'Japanese',
  'Korean',
  'Spanish',
  'French',
  'Arabic',
  'Instrumental',
];

interface SearchAndDiscoverProps {
  tracks: Track[];
  platform: MusicPlatform;
  spotifyCreds: SpotifyCreds | null;
  currentTrack: Track | null;
  isPlaying: boolean;
  likedIds: string[];
  playlists: Playlist[];
  initialSearchQuery?: string;
  onChangePlatform: (p: MusicPlatform) => void;
  onPlay: (track: Track) => void;
  onPlayCollection: (items: Track[], label: string) => void;
  onTogglePlay: () => void;
  onToggleLike: (id: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onHookPreview: (track: Track) => void;
  onStartRadio: (track: Track) => void;
  onAddLiveTrack: (track: Track) => void;
  onClearSearch?: () => void;
  onConsumeInitialQuery?: () => void;
  onDetailViewChange?: (open: boolean) => void;
}

export const SearchAndDiscover: React.FC<SearchAndDiscoverProps> = ({
  tracks,
  platform,
  spotifyCreds,
  currentTrack,
  isPlaying,
  likedIds,
  playlists,
  initialSearchQuery = '',
  onChangePlatform,
  onPlay,
  onPlayCollection,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onHookPreview,
  onStartRadio,
  onAddLiveTrack,
  onClearSearch,
  onConsumeInitialQuery,
  onDetailViewChange,
}) => {
  const [query, setQuery] = useState(initialSearchQuery);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'ytmusic' | 'saavn' | 'audius'>('all');
  const [selectedLang, setSelectedLang] = useState<'All' | LanguageTag>('All');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [selectedMood, setSelectedMood] = useState<'All' | MoodTag>('All');
  const langDropdownRef = useRef<HTMLDivElement | null>(null);

  const [songMixes, setSongMixes] = useState<Track[]>([]);
  const [featuredPlaylists, setFeaturedPlaylists] = useState<DiscoverItem[]>([]);
  const [featuredAlbums, setFeaturedAlbums] = useState<DiscoverItem[]>([]);
  const [popularArtists, setPopularArtists] = useState<DiscoverItem[]>([]);
  const [dailyLabel, setDailyLabel] = useState<string>('');
  const [spotifyNeedsAuth, setSpotifyNeedsAuth] = useState(false);
  const [loadingHub, setLoadingHub] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Dedicated Collection / Artist Detail Page State
  const [selectedDetail, setSelectedDetail] = useState<DiscoverItem | null>(null);
  const [collectionTracks, setCollectionTracks] = useState<Track[]>([]);
  const [loadingCollection, setLoadingCollection] = useState(false);

  const [liveResults, setLiveResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<DiscoverItem[]>([]);
  const [searchPlaylists, setSearchPlaylists] = useState<DiscoverItem[]>([]);
  const [searchAlbums, setSearchAlbums] = useState<DiscoverItem[]>([]);
  const [activeSearchLabel, setActiveSearchLabel] = useState<string>('');
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const clearAllSearchResults = () => {
    setLiveResults([]);
    setSearchArtists([]);
    setSearchPlaylists([]);
    setSearchAlbums([]);
    setActiveSearchLabel('');
    setLiveError(null);
  };

  // Close language dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingHub(true);
    void fetchDiscoverHub(platform, spotifyCreds)
      .then((hub) => {
        if (cancelled) return;
        setSongMixes(hub.songMixes);
        setFeaturedPlaylists(hub.playlists);
        setFeaturedAlbums(hub.albums);
        setPopularArtists(hub.artists);
        setDailyLabel(hub.dailyLabel || '');
        setSpotifyNeedsAuth(Boolean(hub.requiresAuth));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingHub(false);
      });
    return () => {
      cancelled = true;
    };
  }, [platform, spotifyCreds]);

  const runLiveSearch = async (
    term: string,
    src: 'all' | 'ytmusic' | 'saavn' | 'audius' = sourceFilter,
    displayLabel?: string
  ) => {
    const q = term.trim();
    if (!q) return;
    setSearchingLive(true);
    setLiveError(null);
    setActiveSearchLabel(displayLabel || q);
    try {
      const res = await searchDiscoverFull(q, src, spotifyCreds);
      setLiveResults(res.tracks);
      setSearchArtists(res.artists);
      setSearchPlaylists(res.playlists);
      setSearchAlbums(res.albums);
      if (
        res.tracks.length === 0 &&
        res.artists.length === 0 &&
        res.playlists.length === 0 &&
        res.albums.length === 0
      ) {
        setLiveError('No results returned for that query.');
      }
    } catch {
      setLiveError('Could not reach music APIs right now.');
    } finally {
      setSearchingLive(false);
    }
  };

  useEffect(() => {
    if (initialSearchQuery.trim()) {
      const term = initialSearchQuery.trim();
      setQuery(term);
      setSelectedDetail(null);
      void runLiveSearch(term, sourceFilter);
      onConsumeInitialQuery?.();
    }
  }, [initialSearchQuery]);

  const handleOpenDetailPage = async (item: DiscoverItem) => {
    setSelectedDetail(item);
    setCollectionTracks([]);
    setLoadingCollection(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const items = await fetchCollectionTracks(
      item.type,
      item.id,
      item.platform || platform,
      spotifyCreds,
      item.name
    );
    setCollectionTracks(items);
    setLoadingCollection(false);
  };

  const triggerFilteredSearch = (
    nextText: string,
    nextLang: 'All' | LanguageTag,
    nextMood: 'All' | MoodTag,
    src: 'all' | 'ytmusic' | 'saavn' | 'audius' = sourceFilter
  ) => {
    const q = nextText.trim();
    const parts: string[] = [];
    const labelParts: string[] = [];

    if (q) {
      parts.push(q);
      labelParts.push(q);
    }
    if (nextLang !== 'All') {
      parts.push(nextLang);
      labelParts.push(nextLang);
    }
    if (nextMood !== 'All') {
      parts.push(MOOD_SEARCH_TERMS[nextMood]);
      labelParts.push(nextMood);
    } else if (!q && nextLang !== 'All') {
      parts.push('Top Hit Songs');
    }

    if (parts.length === 0) {
      clearAllSearchResults();
      return;
    }

    void runLiveSearch(parts.join(' '), src, labelParts.join(' • '));
  };

  const handleSelectLanguage = (lang: 'All' | LanguageTag) => {
    setSelectedLang(lang);
    setLangMenuOpen(false);
    triggerFilteredSearch(query, lang, selectedMood, sourceFilter);
  };

  const handleSelectMood = (mood: 'All' | MoodTag) => {
    setSelectedMood(mood);
    triggerFilteredSearch(query, selectedLang, mood, sourceFilter);
  };

  const filteredLocal = tracks.filter((t) => {
    const matchesLang = selectedLang === 'All' || t.language === selectedLang;
    const matchesMood = selectedMood === 'All' || t.moods.includes(selectedMood);
    return matchesLang && matchesMood;
  });

  const filteredMixes = (songMixes.length > 0 ? songMixes : tracks).filter((t) => {
    const matchesLang = selectedLang === 'All' || t.language === selectedLang;
    const matchesMood = selectedMood === 'All' || t.moods.includes(selectedMood);
    return matchesLang && matchesMood;
  });

  const hasActiveSearch =
    Boolean(activeSearchLabel) &&
    (liveResults.length > 0 ||
      searchArtists.length > 0 ||
      searchPlaylists.length > 0 ||
      searchAlbums.length > 0);

  const trendingToShow =
    hasActiveSearch && liveResults.length > 0
      ? liveResults.slice(0, 6)
      : filteredLocal.slice(0, 6);

  const mixesToShow =
    hasActiveSearch && liveResults.length > 0
      ? (liveResults.length > 6 ? liveResults.slice(6, 18) : liveResults.slice(0, 12))
      : (filteredMixes.length > 0 ? filteredMixes : filteredLocal).slice(0, 12);

  const artistsToShow =
    hasActiveSearch && searchArtists.length > 0 ? searchArtists : popularArtists;

  const collectionsToShow =
    hasActiveSearch && (searchAlbums.length > 0 || searchPlaylists.length > 0)
      ? [...searchAlbums, ...searchPlaylists].slice(0, 12)
      : [...featuredAlbums, ...featuredPlaylists].slice(0, 12);

  useEffect(() => {
    onDetailViewChange?.(Boolean(selectedDetail));
  }, [selectedDetail, onDetailViewChange]);

  useEffect(() => {
    return () => {
      onDetailViewChange?.(false);
    };
  }, [onDetailViewChange]);

  // =========================================================================
  // DEDICATED DETAIL PAGE VIEW (Artist / Album / Playlist Screen)
  // =========================================================================
  if (selectedDetail) {
    const detailImgOk = selectedDetail.artworkUrl && !failedImages[`detail-${selectedDetail.id}`];
    const isArtist = selectedDetail.type === 'artist';

    return (
      <div className="space-y-6 pb-10">
        {/* Minimal Back Icon Only */}
        <div>
          <button
            onClick={() => setSelectedDetail(null)}
            aria-label="Back"
            title="Back"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/15 flex items-center justify-center text-white shadow-lg hover:scale-105 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#151720] p-6 sm:p-8 shadow-2xl">
          {detailImgOk && (
            <img
              src={selectedDetail.artworkUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30 pointer-events-none"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0e1016]/90 via-[#12141c]/75 to-[#0e1016]/90 pointer-events-none" />

          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-6">
            {/* Artwork (Circle for Artist, Vinyl-Peek Cover for Album/Playlist) */}
            <div className="relative shrink-0">
              {!isArtist && (
                <div className="hidden sm:block absolute -right-6 top-3 bottom-3 w-36 rounded-full vinyl-grooves border border-white/15 shadow-2xl" />
              )}
              <div
                className={`relative z-10 w-40 h-40 sm:w-48 sm:h-48 overflow-hidden shadow-2xl ring-1 ring-white/20 bg-white/5 flex items-center justify-center ${
                  isArtist ? 'rounded-full' : 'rounded-2xl'
                }`}
              >
                {detailImgOk ? (
                  <img
                    src={selectedDetail.artworkUrl}
                    alt={selectedDetail.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [`detail-${selectedDetail.id}`]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Music className="w-12 h-12 text-white/40" />
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sm font-semibold uppercase tracking-wider text-white/90">
                {selectedDetail.type}
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
                {selectedDetail.name}
              </h1>

              <p className="text-base text-white/70">
                {selectedDetail.subtitle} • {loadingCollection ? 'Loading songs...' : `${collectionTracks.length} full tracks`}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1">
                <button
                  onClick={() => onPlayCollection(collectionTracks, selectedDetail.name)}
                  disabled={loadingCollection || collectionTracks.length === 0}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-[#111216] hover:bg-[#E6DAC8] text-sm font-bold shadow-lg hover:scale-105 disabled:opacity-45 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play All
                </button>

                <button
                  onClick={() => {
                    collectionTracks.forEach((t) => {
                      onAddLiveTrack(t);
                      onAddToQueue(t);
                    });
                  }}
                  disabled={loadingCollection || collectionTracks.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-sm font-semibold text-white disabled:opacity-45 transition cursor-pointer"
                >
                  <ListPlus className="w-4 h-4" />
                  Queue All
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Full Tracklist */}
        <section className="space-y-2">
          {loadingCollection ? (
            <div className="flex items-center justify-center gap-2.5 py-16 text-base text-white/70">
              <Loader2 className="w-5 h-5 animate-spin" />
              Fetching full tracklist...
            </div>
          ) : collectionTracks.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-white/15 text-sm text-white/60">
              No tracks were returned for this selection. Try another artist or playlist!
            </div>
          ) : (
            collectionTracks.map((trk, idx) => (
              <TrackRow
                key={trk.id}
                track={trk}
                index={idx}
                isCurrent={currentTrack?.id === trk.id}
                isPlaying={isPlaying}
                isLiked={likedIds.includes(trk.id)}
                playlists={playlists}
                onPlay={(t) => {
                  onAddLiveTrack(t);
                  onPlay(t);
                }}
                onTogglePlay={onTogglePlay}
                onToggleLike={onToggleLike}
                onAddToQueue={(t) => {
                  onAddLiveTrack(t);
                  onAddToQueue(t);
                }}
                onAddToPlaylist={(plId, tId) => {
                  onAddLiveTrack(trk);
                  onAddToPlaylist(plId, tId);
                }}
                onHookPreview={(t) => {
                  onAddLiveTrack(t);
                  onHookPreview(t);
                }}
                onStartRadio={onStartRadio}
              />
            ))
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // MAIN DISCOVER FEED
  // =========================================================================
  return (
    <div className="space-y-9">
      {/* Clean 2-Row Search, Platform & Custom Glass Language Filter Bar */}
      <section className="space-y-3.5">
        <div className="flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
          {/* Integrated Search Pill */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              triggerFilteredSearch(query, selectedLang, selectedMood, sourceFilter);
            }}
            className="relative flex-1 flex items-center rounded-full bg-[#1C1E26] border border-white/15 focus-within:border-white/45 transition-colors pr-1.5"
          >
            <Search className="w-4 h-4 text-white/50 ml-4 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (!next.trim()) {
                  onClearSearch?.();
                  triggerFilteredSearch('', selectedLang, selectedMood, sourceFilter);
                }
              }}
              placeholder="Search songs, artists, albums..."
              className="flex-1 px-3 py-2.5 bg-transparent outline-none text-sm text-white placeholder:text-white/45 min-w-0"
            />
            {query.trim() && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onClearSearch?.();
                  triggerFilteredSearch('', selectedLang, selectedMood, sourceFilter);
                }}
                className="p-1.5 mr-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={!query.trim() || searchingLive}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-[#111216] hover:bg-[#E6DAC8] disabled:opacity-40 text-sm font-semibold transition cursor-pointer shrink-0"
            >
              {searchingLive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>Search</span>
            </button>
          </form>

          {/* Platform Switcher + Custom Dark Glass Language Dropdown + Local Import */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.06] border border-white/15">
              {(
                [
                  { id: 'ytmusic', label: 'YT Music', src: 'ytmusic' as const },
                  { id: 'saavn', label: 'Saavn', src: 'saavn' as const },
                  { id: 'spotify', label: 'Spotify', src: 'all' as const },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onChangePlatform(p.id);
                    setSourceFilter(p.src);
                    triggerFilteredSearch(query, selectedLang, selectedMood, p.src);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                    platform === p.id
                      ? 'bg-white text-[#111216] font-semibold shadow'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <PlatformLogo platform={p.id} size={16} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>

            {/* Custom Frosted Dark Glass Language Selector */}
            <div ref={langDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-medium transition cursor-pointer ${
                  langMenuOpen || selectedLang !== 'All'
                    ? 'bg-white text-[#111216] border-white font-semibold'
                    : 'bg-[#1C1E26] border-white/15 hover:border-white/35 text-white'
                }`}
              >
                <Languages className="w-4 h-4 shrink-0" />
                <span>{selectedLang === 'All' ? 'All Languages' : selectedLang}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 z-50 w-72 sm:w-80 rounded-2xl border border-white/20 bg-[#15171F]/95 backdrop-blur-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] p-2.5">
                  <div className="px-2 pb-2 text-sm font-semibold text-white/60 border-b border-white/10 mb-2">
                    Select Music Language
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-72 overflow-y-auto pr-1">
                    {LANGUAGES.map((lang) => {
                      const active = selectedLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => handleSelectLanguage(lang)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm transition cursor-pointer text-left ${
                            active
                              ? 'bg-white text-[#111216] font-semibold'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="truncate">
                            {lang === 'All' ? 'All Languages' : lang}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {platform === 'spotify' && spotifyNeedsAuth && featuredPlaylists.length === 0 && (
          <div className="p-4 rounded-2xl border border-[#1DB954]/35 bg-[#1DB954]/10 text-sm text-white/85">
            Paste any public Spotify playlist or album URL into Search above to open and play its tracks immediately.
          </div>
        )}

        {/* Single Clean Mood Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {MOOD_CHIPS.map((mood) => (
            <button
              key={mood}
              onClick={() => handleSelectMood(mood)}
              className={`px-4 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                selectedMood === mood
                  ? 'bg-white text-[#111216] font-semibold'
                  : 'bg-white/[0.07] text-white/80 hover:bg-white/[0.14]'
              }`}
            >
              {mood === 'All' ? 'All Moods' : mood}
            </button>
          ))}
        </div>
      </section>

      {/* Live Search / Language / Mood Filter Results */}
      {(liveResults.length > 0 || liveError) && (
        <section className="space-y-3 p-5 rounded-3xl border border-white/15 bg-[#171920]">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              {activeSearchLabel
                ? `${activeSearchLabel} (${liveResults.length})`
                : `Search Results (${liveResults.length})`}
            </h3>
            <button
              onClick={() => {
                setQuery('');
                setSelectedLang('All');
                setSelectedMood('All');
                clearAllSearchResults();
                onClearSearch?.();
              }}
              className="text-sm text-white/60 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          {liveError && <p className="text-sm text-white/70">{liveError}</p>}
          <div className="space-y-1.5">
            {liveResults.map((trk, idx) => (
              <TrackRow
                key={trk.id}
                track={trk}
                index={idx}
                isCurrent={currentTrack?.id === trk.id}
                isPlaying={isPlaying}
                isLiked={likedIds.includes(trk.id)}
                playlists={playlists}
                onPlay={(t) => {
                  onAddLiveTrack(t);
                  onPlay(t);
                }}
                onTogglePlay={onTogglePlay}
                onToggleLike={onToggleLike}
                onAddToQueue={(t) => {
                  onAddLiveTrack(t);
                  onAddToQueue(t);
                }}
                onAddToPlaylist={(plId, tId) => {
                  onAddLiveTrack(trk);
                  onAddToPlaylist(plId, tId);
                }}
                onHookPreview={(t) => {
                  onAddLiveTrack(t);
                  onHookPreview(t);
                }}
                onStartRadio={onStartRadio}
              />
            ))}
          </div>
        </section>
      )}

      {/* SECTION 1: Editorial Full-Bleed Poster Cards */}
      {trendingToShow.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">
              {hasActiveSearch ? `Trending for "${activeSearchLabel}"` : 'Trending songs'}
            </h2>
            {(loadingHub || searchingLive) && (
              <Loader2 className="w-4 h-4 animate-spin text-white/60" />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {trendingToShow.map((trk, idx) => {
              const isCurrent = trk.id === currentTrack?.id;
              return (
                <div
                  key={trk.id}
                  onClick={() => {
                    onAddLiveTrack(trk);
                    isCurrent ? onTogglePlay() : onPlay(trk);
                  }}
                  className={`group relative aspect-[3/4] rounded-3xl overflow-hidden cursor-pointer shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-all duration-300 hover:-translate-y-1.5 ${
                    isCurrent ? 'ring-2 ring-white/60' : ''
                  }`}
                >
                  <AlbumArtCard track={trk} className="w-full h-full scale-105 group-hover:scale-110 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/35 pointer-events-none" />

                  {/* Oversized Editorial Index */}
                  <span className="absolute top-3 left-4 font-display-lux font-extrabold text-3xl text-white/30 group-hover:text-white/65 transition-colors select-none">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  {/* Bottom Overlay Info + Frosted Play Orb */}
                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{trk.title}</div>
                      <div className="text-sm text-white/75 truncate">{trk.artist}</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddLiveTrack(trk);
                        isCurrent ? onTogglePlay() : onPlay(trk);
                      }}
                      className={`w-10 h-10 rounded-full border backdrop-blur-xl flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer ${
                        isCurrent
                          ? 'bg-white text-[#111216] border-white shadow-[0_6px_22px_rgba(255,255,255,0.4)] scale-105'
                          : 'bg-black/45 border-white/25 text-white group-hover:bg-white group-hover:text-[#111216] group-hover:border-white group-hover:shadow-lg group-hover:scale-105'
                      }`}
                    >
                      {isCurrent && isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 2: Song Mixes */}
      {mixesToShow.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-white">
              {hasActiveSearch ? `Mixes for "${activeSearchLabel}"` : 'Song mixes'}
            </h2>
            {!hasActiveSearch && dailyLabel && (
              <span className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-sm text-white/70">
                {dailyLabel}
              </span>
            )}
          </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-2">
          {mixesToShow.map((trk) => {
            const liked = likedIds.includes(trk.id);
            return (
              <div
                key={trk.id}
                className="group flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-white/[0.06] transition"
              >
                <button
                  onClick={() => {
                    onAddLiveTrack(trk);
                    onPlay(trk);
                  }}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0">
                    <AlbumArtCard track={trk} />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                      <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{trk.title}</div>
                    <div className="text-sm text-white/55 truncate">
                      {trk.artist} • {trk.album}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition">
                  <button
                    onClick={() => onToggleLike(trk.id)}
                    className={`p-1.5 rounded-full cursor-pointer ${
                      liked ? 'text-[#E12D39]' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    onClick={() => {
                      onAddLiveTrack(trk);
                      onAddToQueue(trk);
                    }}
                    className="p-1.5 rounded-full text-white/60 hover:text-white cursor-pointer"
                  >
                    <ListPlus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </section>
      )}

      {/* SECTION 3: Popular Artists — Atmospheric Halo Portraits */}
      {artistsToShow.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">
            {hasActiveSearch && searchArtists.length > 0
              ? `Artists for "${activeSearchLabel}"`
              : 'Popular artists'}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-5">
            {artistsToShow.map((art) => {
              const showImg = art.artworkUrl && !failedImages[`art-${art.id}`];
              return (
                <button
                  key={art.id}
                  onClick={() => void handleOpenDetailPage(art)}
                  className="group relative w-full flex flex-col items-center text-center cursor-pointer space-y-3"
                >
                  <div className="relative w-full pb-[100%] h-0 shrink-0">
                    <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-[#E12D39]/55 via-sky-400/40 to-amber-300/40 blur-lg opacity-0 group-hover:opacity-80 transition duration-500" />
                    <div className="absolute inset-0 z-10 rounded-full overflow-hidden shadow-2xl bg-white/5 ring-1 ring-white/15 group-hover:ring-white/45 transition">
                      {showImg ? (
                        <img
                          src={art.artworkUrl}
                          alt={art.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [`art-${art.id}`]: true }))
                          }
                          className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition duration-500"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-xl font-bold text-white/75">
                          {art.name[0]}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="w-full px-1">
                    <div className="text-sm font-semibold text-white truncate group-hover:text-[#E6DAC8] transition">
                      {art.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 4: Stacked-Glass Poster Cards */}
      {collectionsToShow.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl font-bold text-white">
            {hasActiveSearch && (searchAlbums.length > 0 || searchPlaylists.length > 0)
              ? `Albums & playlists for "${activeSearchLabel}"`
              : 'Popular albums & playlists'}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {collectionsToShow.map((item) => {
              const imgKey = `${item.type}-${item.id}`;
              const showImg = item.artworkUrl && !failedImages[imgKey];
              return (
                <button
                  key={imgKey}
                  onClick={() => void handleOpenDetailPage(item)}
                  className="group relative aspect-[4/5] text-left cursor-pointer focus:outline-none"
                >
                  {/* Stacked Rotated Translucent Back Plates (Image 5 Inspiration) */}
                  <div className="absolute inset-0 rounded-[26px] bg-white/[0.06] border border-white/10 -rotate-3 scale-[0.96] group-hover:-rotate-6 group-hover:-translate-x-1 transition-all duration-500" />
                  <div className="absolute inset-0 rounded-[26px] bg-white/[0.04] border border-white/10 rotate-2 scale-[0.97] group-hover:rotate-4 group-hover:translate-x-1 transition-all duration-500" />

                  {/* Main Full-Bleed Glass Poster */}
                  <div className="relative z-10 w-full h-full rounded-[26px] overflow-hidden shadow-[0_24px_55px_rgba(0,0,0,0.72)] ring-1 ring-white/20 bg-[#12141A] flex flex-col justify-end">
                    {showImg ? (
                      <img
                        src={item.artworkUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Music className="w-10 h-10 text-white/35" />
                      </div>
                    )}

                    {/* Frosted Bottom Glass Ribbon (Image 3 & 5 Vibe) */}
                    <div className="relative z-10 m-2.5 p-3 rounded-2xl bg-black/55 backdrop-blur-xl border border-white/15 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{item.name}</div>
                        <div className="text-sm text-white/70 truncate">{item.subtitle}</div>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-white text-[#111216] flex items-center justify-center shrink-0 shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
