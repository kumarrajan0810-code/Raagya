import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Home,
  Library,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import {
  initMediaSessionHandlers,
  updateMediaSessionMetadata,
  updateMediaSessionPosition,
} from './audio/mediaSession';
import { youtubeBridge } from './audio/youtubeBridge';
import {
  fetchDiscoverHub,
  fetchPlatformFeed,
  fetchSameSingerRecommendations,
  fetchSyncedLyrics,
  fetchUpNextRadio,
  resolveTrackPlayable,
  SpotifyCreds,
} from './services/musicApi';
import {
  clearSpotifyOAuthToken,
  handleSpotifyPkceCallback,
  loadStoredSpotifyOAuthToken,
  refreshSpotifyOAuthToken,
} from './services/spotifyAuth';
import {
  AudioMode,
  DiscoverItem,
  MainTab,
  MusicPlatform,
  Playlist,
  RepeatMode,
  SidePanelTab,
  Track,
} from './types/music';
import { EqualizerModal } from './components/EqualizerModal';
import { FloatingGlassDock } from './components/FloatingGlassDock';
import { RaagyaLogo } from './components/RaagyaLogo';
import { GlassDrawer } from './components/GlassDrawer';
import { LibraryAndPlaylists } from './components/LibraryAndPlaylists';
import { LyricsTheater } from './components/LyricsTheater';
import { SearchAndDiscover } from './components/SearchAndDiscover';
import { TurntableStage } from './components/TurntableStage';
import {
  CoverPalette,
  extractCoverPalette,
  fallbackPaletteFromColors,
} from './utils/coverPalette';

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    loadStorage('raagya_playlists_v2', [])
  );
  const [likedIds, setLikedIds] = useState<string[]>(() =>
    loadStorage('raagya_liked_v2', [])
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    loadStorage('raagya_recent_v2', [])
  );
  const [followedArtistIds, setFollowedArtistIds] = useState<string[]>(() =>
    loadStorage('raagya_artists_v2', [])
  );

  // Platform & Spotify Auth (PKCE + Client Credentials)
  const [platform, setPlatform] = useState<MusicPlatform>('ytmusic');
  const [spotifyCreds, setSpotifyCreds] = useState<SpotifyCreds | null>(() => {
    const storedCreds = loadStorage<SpotifyCreds | null>('raagya_spotify_creds_v2', null);
    const oauth = loadStoredSpotifyOAuthToken();
    if (oauth?.accessToken) {
      return { ...(storedCreds || {}), accessToken: oauth.accessToken };
    }
    return storedCreds;
  });
  const [spotifyNeedsAuth, setSpotifyNeedsAuth] = useState(false);

  // Navigation, Search & Drawers
  const [mainTab, setMainTab] = useState<MainTab>('home');
  const [discoverDetailOpen, setDiscoverDetailOpen] = useState(false);
  const [topSearch, setTopSearch] = useState('');
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<SidePanelTab>('lyrics');
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);

  // Live Music APIs State
  const [loadingPlatform, setLoadingPlatform] = useState(true);
  const [lyricsSource, setLyricsSource] = useState<string>('lrclib');
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [remotePlaylists, setRemotePlaylists] = useState<DiscoverItem[]>([]);
  const [discoveredArtists, setDiscoveredArtists] = useState<DiscoverItem[]>([]);
  const [sameSingerRecs, setSameSingerRecs] = useState<Track[]>([]);
  const [loadingSingerRecs, setLoadingSingerRecs] = useState(false);
  const didAutoHydrateRef = useRef(false);

  // Playback State (restores user's last played track cleanly across visits)
  const [currentTrack, setCurrentTrack] = useState<Track | null>(() => {
    const saved = loadStorage<Track | null>('raagya_last_track_v1', null);
    return saved && !saved.isLocalUpload ? saved : null;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(() => {
    const saved = loadStorage<Track | null>('raagya_last_track_v1', null);
    return saved && !saved.isLocalUpload ? saved.duration : 0;
  });
  const [queue, setQueue] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [volume, setVolume] = useState(0.82);
  const [hookLoopActive, setHookLoopActive] = useState(false);
  const [resonateLoading, setResonateLoading] = useState(false);
  const currentTrackRef = useRef<Track | null>(currentTrack);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
    if (currentTrack && !currentTrack.isLocalUpload) {
      try {
        localStorage.setItem('raagya_last_track_v1', JSON.stringify(currentTrack));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [currentTrack]);

  // Audio DSP
  const [eqGains, setEqGains] = useState<number[]>([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const [vocalLevel, setVocalLevel] = useState(1);
  const [audioMode, setAudioMode] = useState<AudioMode>('HI-RES');
  const [crossfadeSec, setCrossfadeSec] = useState(3);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [coverPalette, setCoverPalette] = useState<CoverPalette>(() =>
    fallbackPaletteFromColors('#E12D39', '#E6DAC8')
  );

  useEffect(() => {
    let cancelled = false;
    setCoverPalette(
      fallbackPaletteFromColors(currentTrack?.accentColor, currentTrack?.secondaryColor)
    );
    if (currentTrack) {
      void extractCoverPalette(
        currentTrack.artworkUrl,
        currentTrack.accentColor,
        currentTrack.secondaryColor
      ).then((pal) => {
        if (!cancelled) setCoverPalette(pal);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.artworkUrl, currentTrack?.accentColor, currentTrack?.secondaryColor]);

  const showToast = useCallback((msg: string) => setToastMsg(msg), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    youtubeBridge.mount('raagya-yt-player');
    void handleSpotifyPkceCallback().then(async ({ token, error }) => {
      if (error) {
        setPlatform('spotify');
        showToast(error);
        return;
      }
      if (token?.accessToken) {
        setSpotifyCreds((prev) => ({
          ...(prev || {}),
          clientId: token.clientId || prev?.clientId,
          accessToken: token.accessToken,
        }));
        setPlatform('spotify');
        showToast('Signed in to Spotify');
        return;
      }
      // If stored access token expired, try silent PKCE refresh_token renewal
      if (!loadStoredSpotifyOAuthToken()) {
        const refreshed = await refreshSpotifyOAuthToken();
        if (refreshed?.accessToken) {
          setSpotifyCreds((prev) => ({
            ...(prev || {}),
            clientId: refreshed.clientId || prev?.clientId,
            accessToken: refreshed.accessToken,
          }));
        }
      }
    });
  }, [showToast]);

  const loadPlatform = useCallback(
    async (targetPlatform: MusicPlatform, creds: SpotifyCreds | null, selectFirstIfIdle = false) => {
      setLoadingPlatform(true);
      try {
        const [feed, hub] = await Promise.all([
          fetchPlatformFeed(targetPlatform, creds),
          fetchDiscoverHub(targetPlatform, creds).catch(() => null),
        ]);

        setRemotePlaylists(feed.playlists);
        setSpotifyNeedsAuth(feed.requiresAuth);
        if (hub?.artists?.length) {
          setDiscoveredArtists(hub.artists);
        }

        if (feed.tracks.length > 0) {
          setTracks((prev) => {
            const localOrCustom = prev.filter((t) => t.isLocalUpload);
            const merged = [...localOrCustom, ...feed.tracks, ...prev];
            const seen = new Set<string>();
            return merged.filter((t) => {
              if (seen.has(t.id)) return false;
              seen.add(t.id);
              return true;
            });
          });

          if (selectFirstIfIdle && !currentTrackRef.current) {
            const first = feed.tracks[0];
            setCurrentTrack(first);
            setDuration(first.duration);
            setQueue(feed.tracks.slice(1, 8));
          } else if (selectFirstIfIdle && currentTrackRef.current) {
            setQueue((prev) =>
              prev.length === 0
                ? feed.tracks.filter((t) => t.id !== currentTrackRef.current?.id).slice(0, 7)
                : prev
            );
          }
        }
      } catch {
        // Keep current loaded tracks on error
      } finally {
        setLoadingPlatform(false);
      }
    },
    []
  );

  useEffect(() => {
    const isInitial = !didAutoHydrateRef.current;
    didAutoHydrateRef.current = true;
    void loadPlatform(platform, spotifyCreds, isInitial && !isPlaying);
  }, [platform, spotifyCreds, loadPlatform]);

  // Fetch Synced Lyrics & Exact Same-Singer(s) Recommendations when currentTrack changes
  useEffect(() => {
    if (!currentTrack) return;
    let cancelled = false;
    const targetTrack = currentTrack;

    if (!targetTrack.isLocalUpload) {
      setLoadingLyrics(true);
      void fetchSyncedLyrics(targetTrack.title, targetTrack.artist, targetTrack.ytVideoId)
        .then((res) => {
          if (cancelled) return;
          setLyricsSource(res.source);
          if (res.lines.length > 0) {
            setCurrentTrack((prev) =>
              prev && prev.id === targetTrack.id ? { ...prev, lyrics: res.lines } : prev
            );
          }
        })
        .catch(() => {
          if (!cancelled) setLyricsSource('fallback');
        })
        .finally(() => {
          if (!cancelled) setLoadingLyrics(false);
        });

      setLoadingSingerRecs(true);
      void fetchSameSingerRecommendations(targetTrack.artist, targetTrack.title)
        .then((res) => {
          if (!cancelled) setSameSingerRecs(res.tracks);
        })
        .catch(() => {
          if (!cancelled) setSameSingerRecs([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingSingerRecs(false);
        });
    } else {
      setLyricsSource('local');
      setLoadingLyrics(false);
      setSameSingerRecs([]);
    }

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  useEffect(() => {
    localStorage.setItem('raagya_playlists_v2', JSON.stringify(playlists));
  }, [playlists]);

  useEffect(() => {
    localStorage.setItem('raagya_liked_v2', JSON.stringify(likedIds));
  }, [likedIds]);

  useEffect(() => {
    localStorage.setItem('raagya_recent_v2', JSON.stringify(recentIds));
  }, [recentIds]);

  useEffect(() => {
    localStorage.setItem('raagya_artists_v2', JSON.stringify(followedArtistIds));
  }, [followedArtistIds]);

  const playNextRef = useRef<() => void>(() => {});
  const preResolvedStreamRef = useRef<Map<string, { ytVideoId: string; duration?: number | null }>>(
    new Map()
  );
  const preResolvingIdsRef = useRef<Set<string>>(new Set());

  const recordRecent = useCallback((trackId: string) => {
    setRecentIds((prev) => [trackId, ...prev.filter((id) => id !== trackId)].slice(0, 20));
  }, []);

  const playTrack = useCallback(
    async (track: Track, options?: { hookLoop?: boolean }) => {
      let playable = track;

      if (!playable.ytVideoId && !playable.audioUrl) {
        const preResolved = preResolvedStreamRef.current.get(playable.id);
        if (preResolved?.ytVideoId) {
          playable = {
            ...playable,
            ytVideoId: preResolved.ytVideoId,
            duration: preResolved.duration || playable.duration,
          };
        } else {
          setCurrentTrack(playable);
          setDuration(playable.duration);
          setCurrentTime(0);
          setIsPlaying(true);
          const resolved = await resolveTrackPlayable(playable.title, playable.artist);
          if (resolved.ytVideoId) {
            preResolvedStreamRef.current.set(playable.id, {
              ytVideoId: resolved.ytVideoId,
              duration: resolved.duration,
            });
            playable = {
              ...playable,
              ytVideoId: resolved.ytVideoId,
              duration: resolved.duration || playable.duration,
            };
            setTracks((prev) => prev.map((t) => (t.id === playable.id ? playable : t)));
          }
        }
      }

      setCurrentTrack(playable);
      setDuration(playable.duration);
      setCurrentTime(0);
      setIsPlaying(true);
      setHookLoopActive(Boolean(options?.hookLoop));
      recordRecent(playable.id);
      audioEngine.loadTrack(playable, true);
      if (options?.hookLoop) {
        audioEngine.seek(playable.hookStart);
        showToast(`15s Hook Loop: ${playable.title}`);
      }
    },
    [recordRecent, showToast]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      if (currentTime === 0) {
        void playTrack(currentTrack);
      } else {
        audioEngine.play();
        setIsPlaying(true);
      }
    }
  }, [currentTrack, currentTime, isPlaying, playTrack]);

  const handleNext = useCallback(() => {
    if (!currentTrack) return;
    if (repeat === 'one') {
      audioEngine.seek(0);
      audioEngine.play();
      setIsPlaying(true);
      return;
    }

    if (queue.length > 0) {
      const nextIdx = shuffle ? Math.floor(Math.random() * queue.length) : 0;
      const nextTrack = queue[nextIdx];
      setQueue((prev) => prev.filter((_, i) => i !== nextIdx));
      void playTrack(nextTrack);
      return;
    }

    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    if (shuffle && tracks.length > 0) {
      const rand = tracks[Math.floor(Math.random() * tracks.length)];
      if (rand) void playTrack(rand);
      return;
    }
    const nextIdx = idx + 1;
    if (nextIdx < tracks.length) {
      void playTrack(tracks[nextIdx]);
    } else if (sameSingerRecs.length > 0) {
      const nextRec =
        sameSingerRecs.find((r) => r.id !== currentTrack.id && !recentIds.slice(0, 6).includes(r.id)) ||
        sameSingerRecs[0];
      if (nextRec) {
        void playTrack(nextRec);
        return;
      }
    } else if (tracks.length > 1) {
      void playTrack(tracks[0]);
    } else if (repeat === 'all' && tracks.length > 0) {
      void playTrack(tracks[0]);
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, playTrack, queue, recentIds, repeat, sameSingerRecs, shuffle, tracks]);

  const handlePrev = useCallback(() => {
    if (!currentTrack || tracks.length === 0) return;
    if (currentTime > 4) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx > 0 ? idx - 1 : tracks.length - 1;
    if (tracks[prevIdx]) {
      void playTrack(tracks[prevIdx]);
    }
  }, [currentTime, currentTrack, playTrack, tracks]);

  const prevVolumeRef = useRef(0.82);
  const durationRef = useRef(0);
  const currentTimeRef = useRef(0);
  const mediaHandlersRef = useRef({
    play: () => {},
    pause: () => {},
    prev: () => {},
    next: () => {},
    seekTo: (_sec: number) => {},
    seekBy: (_delta: number) => {},
  });

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    mediaHandlersRef.current = {
      play: () => {
        if (!currentTrack) return;
        if (currentTime === 0) {
          void playTrack(currentTrack);
        } else {
          audioEngine.play();
          setIsPlaying(true);
        }
      },
      pause: () => {
        audioEngine.pause();
        setIsPlaying(false);
      },
      prev: handlePrev,
      next: handleNext,
      seekTo: (sec: number) => {
        const clamped = Math.max(0, Math.min(sec, durationRef.current || sec));
        audioEngine.seek(clamped);
        setCurrentTime(clamped);
      },
      seekBy: (delta: number) => {
        const dur = durationRef.current || 0;
        const target = Math.max(0, Math.min(currentTimeRef.current + delta, dur || currentTimeRef.current + delta));
        audioEngine.seek(target);
        setCurrentTime(target);
      },
    };
  }, [currentTime, currentTrack, handleNext, handlePrev, playTrack]);

  useEffect(() => {
    initMediaSessionHandlers({
      onPlay: () => mediaHandlersRef.current.play(),
      onPause: () => mediaHandlersRef.current.pause(),
      onPrev: () => mediaHandlersRef.current.prev(),
      onNext: () => mediaHandlersRef.current.next(),
      onSeekTo: (sec) => mediaHandlersRef.current.seekTo(sec),
      onSeekBy: (delta) => mediaHandlersRef.current.seekBy(delta),
    });
  }, []);

  useEffect(() => {
    updateMediaSessionMetadata(currentTrack, isPlaying);
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    playNextRef.current = handleNext;
  }, [handleNext]);

  // Pre-resolve the next 2 upcoming tracks while the current track plays so auto-advance in background has 0 async gap
  useEffect(() => {
    if (!currentTrack) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const upcoming: Track[] = [
      ...queue.slice(0, 2),
      ...(idx >= 0 ? tracks.slice(idx + 1, idx + 3) : tracks.slice(0, 2)),
      ...sameSingerRecs.slice(0, 1),
    ];

    for (const candidate of upcoming) {
      if (
        !candidate ||
        candidate.ytVideoId ||
        candidate.audioUrl ||
        preResolvedStreamRef.current.has(candidate.id) ||
        preResolvingIdsRef.current.has(candidate.id)
      ) {
        continue;
      }
      preResolvingIdsRef.current.add(candidate.id);
      void resolveTrackPlayable(candidate.title, candidate.artist)
        .then((res) => {
          if (!res.ytVideoId) return;
          preResolvedStreamRef.current.set(candidate.id, {
            ytVideoId: res.ytVideoId,
            duration: res.duration,
          });
          const applyPatch = (list: Track[]) =>
            list.map((item) =>
              item.id === candidate.id
                ? {
                    ...item,
                    ytVideoId: item.ytVideoId || res.ytVideoId!,
                    duration: res.duration || item.duration,
                  }
                : item
            );
          setQueue(applyPatch);
          setTracks(applyPatch);
        })
        .finally(() => {
          preResolvingIdsRef.current.delete(candidate.id);
        });
    }
  }, [currentTrack, queue, sameSingerRecs, tracks]);

  useEffect(() => {
    audioEngine.setCallbacks(
      (sec) => {
        setCurrentTime(sec);
        const realDur = audioEngine.getDuration();
        if (realDur > 0) setDuration(realDur);
        updateMediaSessionPosition(realDur > 0 ? realDur : durationRef.current, sec);
      },
      () => {
        playNextRef.current();
      },
      (playing) => {
        setIsPlaying(playing);
      }
    );
  }, []);

  useEffect(() => {
    if (!currentTrack || !hookLoopActive || !isPlaying) return;
    const hookEnd = currentTrack.hookStart + currentTrack.hookDuration;
    if (currentTime >= hookEnd || currentTime < currentTrack.hookStart - 1) {
      audioEngine.seek(currentTrack.hookStart);
    }
  }, [currentTime, currentTrack, hookLoopActive, isPlaying]);

  useEffect(() => {
    if (sleepMinutes === null) return;
    const timer = setTimeout(() => {
      audioEngine.pause();
      setIsPlaying(false);
      setSleepMinutes(null);
      showToast('Sleep timer paused playback.');
    }, sleepMinutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [sleepMinutes, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'Escape' && lyricsOpen) {
        setLyricsOpen(false);
      } else if (e.code === 'ArrowUp' || e.key === '=' || e.key === '+') {
        e.preventDefault();
        setVolume((v) => {
          const next = Math.min(1, Math.round((v + 0.05) * 100) / 100);
          audioEngine.setVolume(next);
          if (next > 0) prevVolumeRef.current = next;
          showToast(`Volume ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (e.code === 'ArrowDown' || e.key === '-') {
        e.preventDefault();
        setVolume((v) => {
          const next = Math.max(0, Math.round((v - 0.05) * 100) / 100);
          audioEngine.setVolume(next);
          showToast(`Volume ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setVolume((v) => {
          const next = v > 0 ? 0 : prevVolumeRef.current || 0.82;
          if (v > 0) prevVolumeRef.current = v;
          audioEngine.setVolume(next);
          showToast(next === 0 ? 'Muted' : `Volume ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        mediaHandlersRef.current.seekBy(-10);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        mediaHandlersRef.current.seekBy(10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, lyricsOpen, showToast]);

  const relatedTracks = useMemo(() => {
    if (sameSingerRecs.length > 0) return sameSingerRecs;
    if (!currentTrack) return tracks.slice(0, 6);
    return tracks.filter((t) => t.id !== currentTrack.id).slice(0, 6);
  }, [currentTrack, sameSingerRecs, tracks]);

  const handleResonatePlay = useCallback(async () => {
    const seed = currentTrack || tracks[0];
    if (!seed) return;
    setResonateLoading(true);
    try {
      const recentSlice = new Set(recentIds.slice(0, 4));
      let candidates: Track[] = [];

      let vid = seed.ytVideoId;
      if (!vid) {
        const resolved = await resolveTrackPlayable(seed.title, seed.artist);
        vid = resolved.ytVideoId ?? undefined;
      }

      if (vid) {
        const upNexts = await fetchUpNextRadio(vid);
        candidates.push(...upNexts);
      }

      if (sameSingerRecs.length > 0) {
        candidates.push(...sameSingerRecs);
      }

      // Add mood / language / genre affinity tracks from loaded library
      const affinity = tracks
        .filter((t) => t.id !== seed.id)
        .map((t) => {
          let score = 0;
          if (t.language === seed.language) score += 3;
          score += t.moods.filter((m) => seed.moods.includes(m)).length * 2;
          if (t.artist.toLowerCase().includes(seed.artist.split(/[,&]/)[0].trim().toLowerCase())) {
            score += 3;
          }
          return { t, score };
        })
        .sort((a, b) => b.score - a.score)
        .map((x) => x.t);

      candidates.push(...affinity);

      const seenTitles = new Set<string>([seed.title.trim().toLowerCase()]);
      const freshPool = candidates.filter((t) => {
        if (t.id === seed.id) return false;
        const clean = t.title.trim().toLowerCase();
        if (seenTitles.has(clean)) return false;
        seenTitles.add(clean);
        return !recentSlice.has(t.id);
      });

      const finalPool =
        freshPool.length > 0
          ? freshPool
          : candidates.filter((t) => t.id !== seed.id && t.title.trim().toLowerCase() !== seed.title.trim().toLowerCase());

      if (finalPool.length === 0) {
        showToast('No similar songs found yet—try loading more tracks');
        return;
      }

      const topSlice = finalPool.slice(0, Math.min(6, finalPool.length));
      const chosen = topSlice[Math.floor(Math.random() * topSlice.length)];

      setTracks((prev) => (prev.some((t) => t.id === chosen.id) ? prev : [chosen, ...prev]));
      void playTrack(chosen);
      showToast(`Resonating with "${seed.title}" • ${chosen.title}`);
    } finally {
      setResonateLoading(false);
    }
  }, [currentTrack, playTrack, recentIds, sameSingerRecs, showToast, tracks]);

  const handleStartRadio = async (seed: Track) => {
    void playTrack(seed);
    setDrawerOpen(true);
    setDrawerTab('queue');

    if (seed.ytVideoId) {
      showToast(`Loading Radio for ${seed.title}...`);
      const upNexts = await fetchUpNextRadio(seed.ytVideoId);
      if (upNexts.length > 0) {
        setQueue(upNexts);
        showToast(`Radio queued ${upNexts.length} full tracks`);
        return;
      }
    }

    const matches = tracks.filter(
      (t) =>
        t.id !== seed.id &&
        (t.language === seed.language ||
          t.moods.some((m) => seed.moods.includes(m)) ||
          t.genre === seed.genre)
    );
    const radioQueue = matches.length > 0 ? matches : tracks.filter((t) => t.id !== seed.id);
    setQueue(radioQueue);
    showToast(`Started Radio from ${seed.title}`);
  };

  const handleImportLocalFiles = (files: FileList) => {
    const newTracks: Track[] = Array.from(files).map((file, idx) => {
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const blobUrl = URL.createObjectURL(file);
      return {
        id: `local-${Date.now()}-${idx}`,
        catalogCode: `LOC-0${idx + 1}`,
        title: cleanName,
        scriptSubtitle: 'Local',
        artist: 'Imported Audio',
        artistId: 'local-user',
        album: 'Local Files',
        year: 2026,
        duration: 180,
        genre: 'Local Audio',
        language: 'English',
        moods: ['Chill'],
        audioBadge: 'HI-RES 24-BIT',
        accentColor: '#38bdf8',
        secondaryColor: '#e4d8c6',
        discPattern: 'cobalt',
        hookStart: 20,
        hookDuration: 15,
        editorialNote: `Imported local audio (${file.name}).`,
        ringText: `${cleanName} • Local Import`,
        audioUrl: blobUrl,
        sourceLabel: 'STUDIO',
        isLocalUpload: true,
        lyrics: [{ time: 0, text: `Playing Local Track: ${cleanName}`, subtext: 'Imported File' }],
        synthConfig: {
          bpm: 110,
          rootMidi: 57,
          scale: [0, 2, 4, 7, 9],
          chords: [[0, 4, 7]],
          groove: 'lofi-boom',
          timbre: 'lofi-rhodes',
        },
      };
    });

    if (newTracks.length > 0) {
      setTracks((prev) => [...newTracks, ...prev]);
      void playTrack(newTracks[0]);
      showToast(`Imported ${newTracks.length} track(s)`);
    }
  };

  const handleToggleLike = (id: string) => {
    setLikedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  };

  const handleAddToQueue = (trk: Track) => {
    setQueue((prev) => [...prev, trk]);
    showToast(`Queued: ${trk.title}`);
  };

  const handleAddToPlaylist = (plId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === plId && !pl.trackIds.includes(trackId)
          ? { ...pl, trackIds: [...pl.trackIds, trackId] }
          : pl
      )
    );
    showToast('Added to playlist');
  };

  const handlePlayPlaylist = (pl: Playlist) => {
    const map = new Map(tracks.map((t) => [t.id, t]));
    const items = pl.trackIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
    if (items.length === 0) return;
    setQueue(items.slice(1));
    void playTrack(items[0]);
    showToast(`Playing: ${pl.name}`);
  };

  const [topGlowR, topGlowG, topGlowB] = coverPalette.primaryRgb;
  const [secGlowR, secGlowG, secGlowB] = coverPalette.secondaryRgb;

  return (
    <div className={`min-h-screen bg-[#111216] text-[#F5F2EC] ${mainTab === 'home' ? 'lg:pb-4 pb-24' : 'pb-28'}`}>
      <div
        className="fixed top-0 inset-x-0 h-[460px] pointer-events-none blur-3xl transition-all duration-1000"
        style={{
          background: `radial-gradient(ellipse 85% 60% at 50% -10%, rgba(${topGlowR}, ${topGlowG}, ${topGlowB}, 0.52) 0%, rgba(${secGlowR}, ${secGlowG}, ${secGlowB}, 0.24) 48%, transparent 82%)`,
        }}
      />

      {/* Hidden Persistent Audio Engine Host for Full-Song Playback */}
      <div className="fixed bottom-0 right-0 w-px h-px opacity-0 pointer-events-none -z-10">
        <div id="raagya-yt-player" className="w-full h-full" />
      </div>

      {/* Top Translucent Glass Pill — hidden on dedicated Artist/Album/Playlist detail page */}
      {!(mainTab === 'discover' && discoverDetailOpen) && (
        <header className="sticky top-3 z-30 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto glass-pill rounded-full px-4 py-2 grid grid-cols-[auto_1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex items-center justify-start">
            <button
              onClick={() => setMainTab('home')}
              className="flex items-center gap-2.5 cursor-pointer pl-1 shrink-0"
            >
              <RaagyaLogo className="w-8 h-8 shrink-0 shadow rounded-full" variant="light" />
              <span className="font-display-lux font-bold tracking-tight text-base text-white">
                raagya
              </span>
            </button>
          </div>

          <nav className="flex items-center justify-center justify-self-center gap-1 bg-black/25 p-1 rounded-full border border-white/10">
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'discover', label: 'Discover', icon: Compass },
                { id: 'library', label: 'Library', icon: Library },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mainTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setMainTab(item.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 md:px-0 md:w-28 py-1.5 rounded-full text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#111216] shadow'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {mainTab !== 'discover' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const term = topSearch.trim();
                  if (!term) {
                    setDiscoverQuery('');
                    return;
                  }
                  setDiscoverQuery(term);
                  setMainTab('discover');
                }}
                className="hidden lg:flex items-center gap-2 bg-black/30 border border-white/15 rounded-full px-3.5 py-1.5 w-48 focus-within:border-white/40 transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-white/50 shrink-0" />
                <input
                  type="text"
                  value={topSearch}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTopSearch(next);
                    if (!next.trim()) setDiscoverQuery('');
                  }}
                  placeholder="Search songs..."
                  className="bg-transparent outline-none text-sm text-white placeholder:text-white/50 w-full min-w-0"
                />
                {topSearch.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setTopSearch('');
                      setDiscoverQuery('');
                    }}
                    className="text-white/50 hover:text-white transition cursor-pointer shrink-0"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            )}

            <div className="flex items-center gap-1 pr-1 shrink-0">
              {sleepMinutes !== null && (
                <span className="hidden md:inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-sm text-[#E6DAC8] font-medium">
                  {sleepMinutes}m
                </span>
              )}

              <button
                onClick={() => void handleResonatePlay()}
                disabled={resonateLoading || (!currentTrack && tracks.length === 0)}
                title="Resonate — Play Song Matching Last Played"
                aria-label="Resonate Play"
                className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer transition"
              >
                <Sparkles className={`w-4 h-4 ${resonateLoading ? 'animate-spin' : ''}`} />
              </button>

              <button
                onClick={() => setEqOpen(true)}
                title="Equalizer & Crossfade"
                aria-label="Equalizer"
                className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        </header>
      )}

      {/* Main Canvas */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {mainTab === 'home' && (
          <TurntableStage
            tracks={tracks}
            playlists={playlists}
            remotePlaylists={remotePlaylists}
            platform={platform}
            spotifyNeedsAuth={spotifyNeedsAuth}
            spotifyCreds={spotifyCreds}
            currentTrack={currentTrack}
            sameSingerRecs={sameSingerRecs}
            loadingSingerRecs={loadingSingerRecs}
            loadingPlatform={loadingPlatform}
            isPlaying={isPlaying}
            hookLoopActive={hookLoopActive}
            resonateLoading={resonateLoading}
            likedIds={likedIds}
            onChangePlatform={(p) => setPlatform(p)}
            onSaveSpotifyCreds={(creds) => {
              if (!creds.clientId && !creds.clientSecret && !creds.accessToken) {
                localStorage.removeItem('raagya_spotify_creds_v2');
                clearSpotifyOAuthToken();
                setSpotifyCreds(null);
                showToast('Disconnected Spotify');
                return;
              }
              localStorage.setItem('raagya_spotify_creds_v2', JSON.stringify(creds));
              setSpotifyCreds(creds);
              showToast('Connected Spotify API');
            }}
            onPlayTrack={(t) => void playTrack(t)}
            onPlayCollection={(items, label) => {
              if (items.length === 0) return;
              setTracks((prev) => {
                const seen = new Set(prev.map((x) => x.id));
                return [...items.filter((x) => !seen.has(x.id)), ...prev];
              });
              setQueue(items.slice(1));
              void playTrack(items[0]);
              showToast(`Playing: ${label}`);
            }}
            onTogglePlay={handleTogglePlay}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onStartRadio={(t) => void handleStartRadio(t)}
            onHookPreview={(t) => {
              if (hookLoopActive && currentTrack?.id === t.id) {
                setHookLoopActive(false);
                showToast('15s Hook loop off');
              } else {
                void playTrack(t, { hookLoop: true });
              }
            }}
            onResonatePlay={() => void handleResonatePlay()}
            onOpenLyrics={() => {
              setDrawerOpen(false);
              setLyricsOpen(true);
            }}
          />
        )}

        {mainTab === 'discover' && (
          <SearchAndDiscover
            tracks={tracks}
            platform={platform}
            spotifyCreds={spotifyCreds}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            likedIds={likedIds}
            playlists={playlists}
            initialSearchQuery={discoverQuery}
            onChangePlatform={(p) => setPlatform(p)}
            onPlay={(t) => void playTrack(t)}
            onPlayCollection={(items, label) => {
              if (items.length === 0) return;
              setTracks((prev) => {
                const seen = new Set(prev.map((x) => x.id));
                return [...items.filter((x) => !seen.has(x.id)), ...prev];
              });
              setQueue(items.slice(1));
              void playTrack(items[0]);
              showToast(`Playing: ${label}`);
            }}
            onTogglePlay={handleTogglePlay}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={handleAddToPlaylist}
            onHookPreview={(t) => void playTrack(t, { hookLoop: true })}
            onStartRadio={(t) => void handleStartRadio(t)}
            onAddLiveTrack={(liveTrack) => {
              setTracks((prev) =>
                prev.some((t) => t.id === liveTrack.id) ? prev : [liveTrack, ...prev]
              );
            }}
            onClearSearch={() => {
              setDiscoverQuery('');
              setTopSearch('');
            }}
            onConsumeInitialQuery={() => setDiscoverQuery('')}
            onDetailViewChange={setDiscoverDetailOpen}
          />
        )}

        {mainTab === 'library' && (
          <LibraryAndPlaylists
            tracks={tracks}
            playlists={playlists}
            artists={discoveredArtists}
            likedIds={likedIds}
            recentIds={recentIds}
            followedArtistIds={followedArtistIds}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlayTrack={(t) => void playTrack(t)}
            onPlayPlaylist={handlePlayPlaylist}
            onTogglePlay={handleTogglePlay}
            onToggleLike={handleToggleLike}
            onToggleFollowArtist={(artistId) =>
              setFollowedArtistIds((prev) =>
                prev.includes(artistId) ? prev.filter((id) => id !== artistId) : [...prev, artistId]
              )
            }
            onCreatePlaylist={(name) => {
              const newPl: Playlist = {
                id: `pl-${Date.now()}`,
                name,
                code: `PL-00${playlists.length + 1}`,
                description: 'Custom curated collection.',
                accentColor: '#E6DAC8',
                trackIds: currentTrack ? [currentTrack.id] : [],
                curator: 'You',
              };
              setPlaylists((prev) => [newPl, ...prev]);
              showToast(`Created playlist: ${newPl.name}`);
            }}
            onDeletePlaylist={(plId) => {
              setPlaylists((prev) => prev.filter((p) => p.id !== plId));
              showToast('Playlist deleted');
            }}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={handleAddToPlaylist}
            onHookPreview={(t) => void playTrack(t, { hookLoop: true })}
            onStartRadio={(t) => void handleStartRadio(t)}
          />
        )}
      </main>

      {toastMsg && (
        <div className="fixed bottom-24 right-6 z-50 px-4 py-2 rounded-full glass-pill text-sm font-medium text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {currentTrack && (
        <>
          <FloatingGlassDock
            track={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isLiked={likedIds.includes(currentTrack.id)}
            hookLoopActive={hookLoopActive}
            repeat={repeat}
            drawerOpen={drawerOpen || lyricsOpen}
            drawerTab={lyricsOpen ? 'lyrics' : drawerTab}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
            }}
            onChangeVolume={(vol) => {
              setVolume(vol);
              audioEngine.setVolume(vol);
            }}
            onToggleLike={() => handleToggleLike(currentTrack.id)}
            onToggleHookLoop={() => {
              if (hookLoopActive) {
                setHookLoopActive(false);
                showToast('15s Hook loop off');
              } else {
                void playTrack(currentTrack, { hookLoop: true });
              }
            }}
            onToggleDrawerTab={(tab) => {
              if (tab === 'lyrics') {
                setDrawerOpen(false);
                setLyricsOpen((prev) => !prev);
                return;
              }
              setLyricsOpen(false);
              if (drawerOpen && drawerTab === tab) {
                setDrawerOpen(false);
              } else {
                setDrawerTab(tab);
                setDrawerOpen(true);
              }
            }}
            onOpenTurntable={() => setMainTab('home')}
          />

          <LyricsTheater
            isOpen={lyricsOpen}
            onClose={() => setLyricsOpen(false)}
            track={currentTrack}
            palette={coverPalette}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            vocalLevel={vocalLevel}
            lyricsSource={lyricsSource}
            loadingLyrics={loadingLyrics}
            onTogglePlay={handleTogglePlay}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
              if (!isPlaying) {
                audioEngine.play();
                setIsPlaying(true);
              }
            }}
            onChangeVolume={(vol) => {
              setVolume(vol);
              audioEngine.setVolume(vol);
            }}
            onChangeVocalLevel={(val) => {
              setVocalLevel(val);
              audioEngine.setVocalLevel(val);
            }}
          />

          <GlassDrawer
            isOpen={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            activeTab={drawerTab}
            onChangeTab={setDrawerTab}
            currentTrack={currentTrack}
            lyricsSource={lyricsSource}
            loadingLyrics={loadingLyrics}
            currentTime={currentTime}
            vocalLevel={vocalLevel}
            onChangeVocalLevel={(val) => {
              setVocalLevel(val);
              audioEngine.setVocalLevel(val);
            }}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
              if (!isPlaying) {
                audioEngine.play();
                setIsPlaying(true);
              }
            }}
            queue={queue}
            relatedTracks={relatedTracks}
            onPlayTrack={(t) => void playTrack(t)}
            onMoveQueueItem={(idx, dir) => {
              setQueue((prev) => {
                const target = idx + dir;
                if (target < 0 || target >= prev.length) return prev;
                const copy = [...prev];
                [copy[idx], copy[target]] = [copy[target], copy[idx]];
                return copy;
              });
            }}
            onRemoveQueueItem={(idx) => setQueue((prev) => prev.filter((_, i) => i !== idx))}
            onClearQueue={() => setQueue([])}
            onAddToQueue={handleAddToQueue}
          />
        </>
      )}

      <EqualizerModal
        isOpen={eqOpen}
        onClose={() => setEqOpen(false)}
        eqGains={eqGains}
        onChangeBand={(idx, db) => {
          setEqGains((prev) => prev.map((g, i) => (i === idx ? db : g)));
          audioEngine.setEqBand(idx, db);
        }}
        onApplyPreset={(gains) => {
          setEqGains(gains);
          audioEngine.setAllEq(gains);
        }}
        audioMode={audioMode}
        onChangeAudioMode={(mode) => {
          setAudioMode(mode);
          audioEngine.setAudioMode(mode);
        }}
        crossfadeSec={crossfadeSec}
        onChangeCrossfade={(sec) => {
          setCrossfadeSec(sec);
          audioEngine.setCrossfadeSec(sec);
        }}
        sleepMinutes={sleepMinutes}
        onSetSleepTimer={setSleepMinutes}
        dspStatus={audioEngine.getDspStatus()}
      />
    </div>
  );
}

export default App;
