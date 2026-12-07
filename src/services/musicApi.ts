import { ArtistBio, DiscoverItem, LyricLine, MusicPlatform, Track } from '../types/music';

const lyricsCache = new Map<string, { lines: LyricLine[]; source: string }>();
const artistBioCache = new Map<string, ArtistBio | null>();
const singerRecsCache = new Map<string, { singers: string[]; tracks: Track[] }>();

function getTodayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA').format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

interface DailyCacheEntry<T> {
  dayKey: string;
  ts: number;
  data: T;
}

function readDailyCache<T>(key: string): DailyCacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as DailyCacheEntry<T>) : null;
  } catch {
    return null;
  }
}

function writeDailyCache<T>(key: string, dayKey: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ dayKey, ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

function readPersistentLyrics(key: string): { lines: LyricLine[]; source: string } | null {
  const mem = lyricsCache.get(key);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem('raagya_lyrics_cache_v1');
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, { lines: LyricLine[]; source: string }>;
    if (map[key]) {
      lyricsCache.set(key, map[key]);
      return map[key];
    }
  } catch {
    // ignore
  }
  return null;
}

function writePersistentLyrics(key: string, val: { lines: LyricLine[]; source: string }): void {
  lyricsCache.set(key, val);
  try {
    const raw = localStorage.getItem('raagya_lyrics_cache_v1');
    const map = raw ? (JSON.parse(raw) as Record<string, { lines: LyricLine[]; source: string }>) : {};
    const keys = Object.keys(map);
    if (keys.length >= 30) {
      delete map[keys[0]];
    }
    map[key] = val;
    localStorage.setItem('raagya_lyrics_cache_v1', JSON.stringify(map));
  } catch {
    // ignore quota
  }
}

export interface SpotifyCreds {
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
}

function spotifyHeaders(creds?: SpotifyCreds | null): Record<string, string> {
  const headers: Record<string, string> = {};
  if (creds?.accessToken) headers['x-spotify-access-token'] = creds.accessToken;
  if (creds?.clientId) headers['x-spotify-client-id'] = creds.clientId;
  if (creds?.clientSecret) headers['x-spotify-client-secret'] = creds.clientSecret;
  return headers;
}

export async function fetchPlatformFeed(
  platform: MusicPlatform,
  spotifyCreds?: SpotifyCreds | null
): Promise<{
  platform: MusicPlatform;
  dailyLabel?: string;
  dayKey?: string;
  requiresAuth: boolean;
  tracks: Track[];
  playlists: DiscoverItem[];
  albums: DiscoverItem[];
}> {
  type FeedResp = {
    platform: MusicPlatform;
    dailyLabel?: string;
    dayKey?: string;
    requiresAuth: boolean;
    tracks: Track[];
    playlists: DiscoverItem[];
    albums: DiscoverItem[];
  };
  const todayKey = getTodayKey();
  const hasPersonalSp = platform === 'spotify' && Boolean(spotifyCreds?.accessToken || spotifyCreds?.clientId);
  const cacheKey = `raagya_feed_v3_${platform}`;
  const cached = !hasPersonalSp ? readDailyCache<FeedResp>(cacheKey) : null;

  if (cached && cached.dayKey === todayKey && Date.now() - cached.ts < 3 * 60 * 60 * 1000) {
    return cached.data;
  }

  try {
    const res = await fetch(`/api/platform?platform=${encodeURIComponent(platform)}`, {
      headers: spotifyHeaders(spotifyCreds),
    });
    if (!res.ok) throw new Error('Platform API failed');
    const data = (await res.json()) as FeedResp;
    if (!hasPersonalSp && (data.tracks.length > 0 || data.playlists.length > 0)) {
      writeDailyCache(cacheKey, data.dayKey || todayKey, data);
    }
    return data;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

export async function fetchDiscoverHub(
  platform: MusicPlatform,
  spotifyCreds?: SpotifyCreds | null
): Promise<{
  dailyLabel?: string;
  dayKey?: string;
  songMixes: Track[];
  playlists: DiscoverItem[];
  albums: DiscoverItem[];
  artists: DiscoverItem[];
  requiresAuth?: boolean;
}> {
  type HubResp = {
    dailyLabel?: string;
    dayKey?: string;
    songMixes: Track[];
    playlists: DiscoverItem[];
    albums: DiscoverItem[];
    artists: DiscoverItem[];
    requiresAuth?: boolean;
  };
  const todayKey = getTodayKey();
  const hasPersonalSp = platform === 'spotify' && Boolean(spotifyCreds?.accessToken || spotifyCreds?.clientId);
  const cacheKey = `raagya_discover_v3_${platform}`;
  const cached = !hasPersonalSp ? readDailyCache<HubResp>(cacheKey) : null;

  if (cached && cached.dayKey === todayKey && Date.now() - cached.ts < 3 * 60 * 60 * 1000) {
    return cached.data;
  }

  try {
    const res = await fetch(`/api/discover?platform=${encodeURIComponent(platform)}`, {
      headers: spotifyHeaders(spotifyCreds),
    });
    if (!res.ok) throw new Error('Discover API failed');
    const data = (await res.json()) as HubResp;
    if (!hasPersonalSp && (data.playlists.length > 0 || data.songMixes.length > 0)) {
      writeDailyCache(cacheKey, data.dayKey || todayKey, data);
    }
    return data;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

export async function fetchCollectionTracks(
  type: 'playlist' | 'album' | 'artist',
  id: string,
  platform: MusicPlatform = 'ytmusic',
  spotifyCreds?: SpotifyCreds | null,
  nameHint?: string
): Promise<Track[]> {
  const res = await fetch(
    `/api/collection?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}&platform=${encodeURIComponent(
      platform
    )}&name=${encodeURIComponent(nameHint || '')}`,
    { headers: spotifyHeaders(spotifyCreds) }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { tracks: Track[] };
  return data.tracks ?? [];
}

export async function fetchSameSingerRecommendations(
  artists: string,
  excludeTitle: string
): Promise<{ singers: string[]; tracks: Track[] }> {
  const key = `${artists.toLowerCase()}::${excludeTitle.toLowerCase()}`;
  const cached = singerRecsCache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch(
      `/api/singer-recs?artists=${encodeURIComponent(artists)}&excludeTitle=${encodeURIComponent(
        excludeTitle
      )}`
    );
    if (!res.ok) return { singers: [], tracks: [] };
    const data = (await res.json()) as { singers: string[]; tracks: Track[] };
    singerRecsCache.set(key, data);
    return data;
  } catch {
    return { singers: [], tracks: [] };
  }
}

export async function resolveTrackPlayable(
  title: string,
  artist: string
): Promise<{ ytVideoId: string | null; duration: number | null }> {
  try {
    const res = await fetch(
      `/api/resolve-play?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`
    );
    if (!res.ok) return { ytVideoId: null, duration: null };
    return (await res.json()) as { ytVideoId: string | null; duration: number | null };
  } catch {
    return { ytVideoId: null, duration: null };
  }
}

export async function searchDiscoverFull(
  query: string,
  source: 'all' | 'ytmusic' | 'saavn' | 'audius' = 'all',
  spotifyCreds?: SpotifyCreds | null
): Promise<{
  tracks: Track[];
  artists: DiscoverItem[];
  playlists: DiscoverItem[];
  albums: DiscoverItem[];
}> {
  const res = await fetch(
    `/api/search?q=${encodeURIComponent(query)}&source=${encodeURIComponent(source)}`,
    { headers: spotifyHeaders(spotifyCreds) }
  );
  if (!res.ok) throw new Error('Search API failed');
  const data = (await res.json()) as {
    tracks?: Track[];
    artists?: DiscoverItem[];
    playlists?: DiscoverItem[];
    albums?: DiscoverItem[];
  };
  return {
    tracks: data.tracks ?? [],
    artists: data.artists ?? [],
    playlists: data.playlists ?? [],
    albums: data.albums ?? [],
  };
}

export async function searchAllMusic(
  query: string,
  source: 'all' | 'ytmusic' | 'saavn' | 'audius' = 'all'
): Promise<Track[]> {
  const res = await fetch(
    `/api/search?q=${encodeURIComponent(query)}&source=${encodeURIComponent(source)}`
  );
  if (!res.ok) throw new Error('Search API failed');
  const data = (await res.json()) as { tracks: Track[] };
  return data.tracks ?? [];
}

export async function fetchUpNextRadio(videoId: string): Promise<Track[]> {
  const res = await fetch(`/api/upnext?videoId=${encodeURIComponent(videoId)}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { tracks: Track[] };
  return data.tracks ?? [];
}

export async function fetchSyncedLyrics(
  title: string,
  artist: string,
  videoId?: string
): Promise<{ lines: LyricLine[]; source: string }> {
  const key = `${title.toLowerCase()}::${artist.toLowerCase()}::${videoId || ''}`;
  const cached = readPersistentLyrics(key);
  if (cached) return cached;

  const res = await fetch(
    `/api/lyrics?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}&videoId=${encodeURIComponent(
      videoId || ''
    )}`
  );
  if (!res.ok) return { lines: [], source: 'error' };
  const data = (await res.json()) as { lines: LyricLine[]; source: string };
  if (data.lines.length > 0) {
    writePersistentLyrics(key, data);
  }
  return data;
}

export async function fetchArtistBio(name: string): Promise<ArtistBio | null> {
  const clean = name.trim().split(/[,&]/)[0].trim();
  if (!clean) return null;
  if (artistBioCache.has(clean)) return artistBioCache.get(clean) ?? null;

  try {
    const res = await fetch(`/api/artist?name=${encodeURIComponent(clean)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as ArtistBio;
    if (!data.extract) {
      artistBioCache.set(clean, null);
      return null;
    }
    artistBioCache.set(clean, data);
    return data;
  } catch {
    return null;
  }
}
