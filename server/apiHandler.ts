import type { IncomingMessage, ServerResponse } from 'node:http';
import YTMusic, {
  AlbumDetailed,
  ArtistDetailed,
  PlaylistDetailed,
  SongDetailed,
  VideoDetailed,
} from 'ytmusic-api';

export interface UnifiedTrack {
  id: string;
  catalogCode: string;
  title: string;
  scriptSubtitle: string;
  artist: string;
  artistId: string;
  album: string;
  year: number;
  duration: number;
  genre: string;
  language:
    | 'Hindi'
    | 'Punjabi'
    | 'English'
    | 'Tamil'
    | 'Telugu'
    | 'Malayalam'
    | 'Kannada'
    | 'Marathi'
    | 'Bengali'
    | 'Bhojpuri'
    | 'Gujarati'
    | 'Haryanvi'
    | 'Japanese'
    | 'Korean'
    | 'Spanish'
    | 'French'
    | 'Arabic'
    | 'Instrumental';
  moods: Array<'Late Night Drive' | 'Focus' | 'Workout' | 'Chill' | 'Party' | 'Commute'>;
  audioBadge: 'HI-RES 24-BIT' | 'DOLBY SPATIAL' | 'MASTER DISC';
  accentColor: string;
  secondaryColor: string;
  discPattern: 'negroni' | 'shark' | 'industrial' | 'cobalt' | 'gold' | 'prism';
  hookStart: number;
  hookDuration: number;
  editorialNote: string;
  ringText: string;
  artworkUrl?: string;
  audioUrl?: string;
  ytVideoId?: string;
  sourceLabel?:
    | 'YT MUSIC FULL'
    | 'YT VIDEO FULL'
    | 'SAAVN FULL'
    | 'SPOTIFY FULL'
    | 'AUDIUS FULL'
    | 'STUDIO';
  isLivePreview?: boolean;
  lyrics: Array<{ time: number; text: string; subtext?: string }>;
  synthConfig: {
    bpm: number;
    rootMidi: number;
    scale: number[];
    chords: number[][];
    groove: 'four-on-floor' | 'lofi-boom' | 'breakbeat' | 'trap-bounce' | 'tabla-fusion';
    timbre:
      | 'lofi-rhodes'
      | 'synthwave-neon'
      | 'raga-sitar'
      | 'shibuya-break'
      | 'midnight-jazz'
      | 'hyper-bass';
  };
}

export interface DiscoverItem {
  id: string;
  name: string;
  subtitle: string;
  artworkUrl?: string;
  type: 'playlist' | 'album' | 'artist';
  platform?: 'ytmusic' | 'saavn' | 'spotify';
}

const ACCENTS = ['#E12D39', '#38BDF8', '#F59E0B', '#A855F7', '#10B981'];
const ytClients = new Map<string, Promise<YTMusic>>();
const platformCache = new Map<string, { ts: number; data: unknown }>();
const ALLOWED_IMG_HOSTS = [
  'yt3.googleusercontent.com',
  'lh3.googleusercontent.com',
  'i.ytimg.com',
  'c.saavncdn.com',
  'i.scdn.co',
  'mosaic.scdn.co',
  'wrapped-images.spotifycdn.com',
  'image-cdn-ak.spotifycdn.com',
  'image-cdn-fa.spotifycdn.com',
  'charts-images.scdn.co',
  'pickasso.spotifycdn.com',
  'seed-mix-image.spotifycdn.com',
  'seeded-session-images.scdn.co',
  'is1-ssl.mzstatic.com',
  'upload.wikimedia.org',
];

const POPULAR_ARTIST_POOL = [
  'Arijit Singh',
  'Pritam',
  'A.R. Rahman',
  'Anirudh Ravichander',
  'Diljit Dosanjh',
  'Atif Aslam',
  'The Weeknd',
  'YOASOBI',
  'Shreya Ghoshal',
  'AP Dhillon',
  'Karan Aujla',
  'Sachin-Jigar',
  'Sonu Nigam',
  'Mohit Chauhan',
  'Sunidhi Chauhan',
  'Jubin Nautiyal',
  'KK',
  'Taylor Swift',
];

const SPOTIFY_PUBLIC_PLAYLIST_IDS = [
  '37i9dQZF1DX0XUfTFmNBRM', // Hot Hits Hindi
  '37i9dQZF1DX0ieekvzt1Ic', // Hot Hits India / Punjabi
  '37i9dQZEVXbLZ52XmnySJg', // Top 50 - India
  '37i9dQZEVXbMDoHDwVN2tF', // Top 50 - Global
  '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
  '37i9dQZF1DX5cZuAHLNjGz', // Punjabi 101
  '37i9dQZF1DX4JAvHpjipBk', // New Music Friday
  '37i9dQZF1DX0BcQWzuB7ZO', // Dance Hits
  '37i9dQZF1DWXT8uSSn6PRy', // Late Night Vibes
  '37i9dQZF1DX4dyzvuaRJ0n', // mint
  '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
  '37i9dQZF1DXd8cOUiye1o2', // Bollywood Mush
  '37i9dQZF1DX4o1oenSJRJd', // All Out 2000s
  '37i9dQZF1DWWQRwui0ExPn', // Lofi Beats
  '37i9dQZF1DXbYM3nMM0oPk', // Mega Hit Mix
  '37i9dQZF1DWXRqgorJj26U', // Rock Classics
];

const DAILY_CURATION = [
  {
    label: 'Sunday Acoustic & Classics',
    ytQuery: 'Sunday Acoustic Unplugged Bollywood Melodies Hits',
    saavnQuery: 'Arijit Singh Acoustic Unplugged Hits',
    spotifyQuery: 'Acoustic Classics Chill Hindi English',
    albumQuery: 'Arijit Singh Aashiqui 2',
  },
  {
    label: 'Monday Focus & Flow',
    ytQuery: 'Hindi Lofi Instrumental Focus Chill Hits',
    saavnQuery: 'Lofi Hindi Chill Top Songs',
    spotifyQuery: 'Deep Focus Lofi Beats Chill',
    albumQuery: 'A.R. Rahman Rockstar',
  },
  {
    label: 'Tuesday Indie & Chill',
    ytQuery: 'Indie India Prateek Kuhad Anuv Jain Chill Hits',
    saavnQuery: 'Indie India Top Romantic Hits',
    spotifyQuery: 'Indie Chill Global Vibes',
    albumQuery: 'Prateek Kuhad Anuv Jain',
  },
  {
    label: 'Wednesday Sufi & Soul',
    ytQuery: 'Sufi Rock Bollywood Soulful Hits Atif Rahat',
    saavnQuery: 'Atif Aslam Sufi Top Hits',
    spotifyQuery: 'Sufi Acoustic Soul Hits',
    albumQuery: 'Pritam Ae Dil Hai Mushkil',
  },
  {
    label: 'Thursday Throwback',
    ytQuery: '2000s Bollywood Hits KK Pritam Emraan Hashmi',
    saavnQuery: 'KK Pritam 2000s Bollywood Hits',
    spotifyQuery: 'All Out 2000s Top Hits',
    albumQuery: 'Pritam Jannat KK',
  },
  {
    label: 'New Music Friday',
    ytQuery: 'New Bollywood Punjabi Songs 2025 2026 Top Hits',
    saavnQuery: 'Latest Hindi Punjabi Hit Songs',
    spotifyQuery: 'New Music Friday Top Hits',
    albumQuery: 'Animal Kabir Singh Aashiqui',
  },
  {
    label: 'Saturday Party & Drive',
    ytQuery: 'Punjabi Party Bollywood Dance Hits Diljit AP Dhillon',
    saavnQuery: 'Diljit Dosanjh Karan Aujla Party Hits',
    spotifyQuery: 'Saturday Night Party Dance Hits',
    albumQuery: 'Diljit Dosanjh Karan Aujla',
  },
];

function rotateList<T>(items: T[], offset: number): T[] {
  if (items.length === 0) return [];
  const shift = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

export function getDailyTheme() {
  const now = new Date();
  let dayKey = now.toISOString().slice(0, 10);
  try {
    dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  } catch {
    // Fallback to UTC ISO date
  }
  const [y, m, d] = dayKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const weekday = utcDate.getUTCDay();
  const daySeed = y * 372 + m * 31 + d;
  const theme = DAILY_CURATION[weekday] || DAILY_CURATION[0];

  return {
    dayKey,
    weekday,
    ...theme,
    artists: rotateList(POPULAR_ARTIST_POOL, daySeed).slice(0, 8),
    spotifyPlaylistIds: rotateList(SPOTIFY_PUBLIC_PLAYLIST_IDS, daySeed),
  };
}

function getYtClient(region = 'in'): Promise<YTMusic> {
  const gl = region.toUpperCase();
  const existing = ytClients.get(gl);
  if (existing) return existing;

  const initPromise = (async () => {
    const yt = new YTMusic();
    await yt.initialize({ GL: gl, HL: 'en' });
    return yt;
  })();
  ytClients.set(gl, initPromise);
  return initPromise;
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  cacheControl = 'no-store'
) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(payload));
}

function decodeHtml(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function proxyImg(url?: string): string | undefined {
  if (!url) return undefined;
  return `/api/img?url=${encodeURIComponent(url)}`;
}

function saavnHighResImg(url?: string): string | undefined {
  if (!url) return undefined;
  const upgraded = url.replace(/-150x150\./, '-500x500.').replace(/-50x50\./, '-500x500.');
  return proxyImg(upgraded);
}

function bestYtThumb(thumbnails?: Array<{ url: string; width: number; height: number }>): string | undefined {
  if (!thumbnails || thumbnails.length === 0) return undefined;
  const sorted = [...thumbnails].sort((a, b) => (b.width || 0) - (a.width || 0));
  const best = sorted[0]?.url;
  if (!best) return undefined;
  const upgraded = best.includes('googleusercontent.com')
    ? best.replace(/=w\d+-h\d+[^&]*/, '=w544-h544-l90-rj')
    : best;
  return proxyImg(upgraded);
}

function guessLanguage(text: string): UnifiedTrack['language'] {
  const lower = text.toLowerCase();
  if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(text) || lower.includes('j-pop') || lower.includes('yoasobi') || lower.includes('anime')) {
    return 'Japanese';
  }
  if (/[\uac00-\ud7af]/.test(text) || lower.includes('k-pop') || lower.includes('bts') || lower.includes('blackpink') || lower.includes('korean')) {
    return 'Korean';
  }
  if (lower.includes('punjabi') || lower.includes('diljit') || lower.includes('ap dhillon') || lower.includes('karan aujla') || lower.includes('sidhu')) {
    return 'Punjabi';
  }
  if (lower.includes('tamil') || lower.includes('anirudh') || lower.includes('kollywood')) return 'Tamil';
  if (lower.includes('telugu') || lower.includes('tollywood') || lower.includes('devi sri') || lower.includes('thaman')) return 'Telugu';
  if (lower.includes('malayalam') || lower.includes('mollywood')) return 'Malayalam';
  if (lower.includes('kannada') || lower.includes('sandalwood')) return 'Kannada';
  if (lower.includes('marathi') || lower.includes('ajay-atul')) return 'Marathi';
  if (lower.includes('bengali') || lower.includes('rabindra')) return 'Bengali';
  if (lower.includes('bhojpuri')) return 'Bhojpuri';
  if (lower.includes('gujarati')) return 'Gujarati';
  if (lower.includes('haryanvi')) return 'Haryanvi';
  if (lower.includes('spanish') || lower.includes('reggaeton') || lower.includes('bad bunny')) return 'Spanish';
  if (lower.includes('french')) return 'French';
  if (lower.includes('arabic')) return 'Arabic';
  if (lower.includes('bollywood') || lower.includes('hindi') || lower.includes('arijit') || lower.includes('pritam') || lower.includes('aashiqui')) {
    return 'Hindi';
  }
  if (lower.includes('instrumental')) return 'Instrumental';
  return 'English';
}

function guessMoods(
  text: string,
  idx: number
): UnifiedTrack['moods'] {
  const lower = text.toLowerCase();
  const moods: UnifiedTrack['moods'] = [];

  if (
    /workout|gym|pump|beast|power|cardio|run|fitness|phonk|hype|bass|rap|hip\s*hop|trap|sidhu|karan aujla|badshah|divine|raftaar/.test(
      lower
    )
  ) {
    moods.push('Workout');
  }
  if (/party|dance|club|dj|remix|bhangra|garba|nach|disco|holi|shadi|honey singh|diljit/.test(lower)) {
    moods.push('Party');
  }
  if (/focus|study|instrumental|piano|flute|classical|meditation|ambient|lofi|lo-fi|beats/.test(lower)) {
    moods.push('Focus');
  }
  if (/night|drive|midnight|weeknd|synth|r&b|cruis|slowed|reverb|sufi|atif|rahat|road/.test(lower)) {
    moods.push('Late Night Drive');
  }
  if (/chill|acoustic|unplugged|romantic|love|mush|ishq|arijit|anuv|prateek|indie|soul|sad/.test(lower)) {
    moods.push('Chill');
  }
  if (/commute|travel|trip|vibe|feel good|morning|sunshine|hits|bollywood/.test(lower)) {
    moods.push('Commute');
  }

  if (moods.length === 0) {
    const cycle: UnifiedTrack['moods'] = [
      'Chill',
      'Commute',
      'Late Night Drive',
      'Party',
      'Focus',
      'Workout',
    ];
    moods.push(cycle[idx % cycle.length], cycle[(idx + 2) % cycle.length]);
  }
  return Array.from(new Set(moods));
}

function parseLrc(lrc: string): Array<{ time: number; text: string }> {
  const lines: Array<{ time: number; text: string }> = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  for (const rawLine of lrc.split('\n')) {
    const match = rawLine.trim().match(regex);
    if (!match) continue;
    const min = Number(match[1]);
    const sec = Number(match[2]);
    const msPart = match[3] ? Number(match[3].padEnd(3, '0')) / 1000 : 0;
    const text = match[4].trim();
    if (text) {
      lines.push({ time: Math.round((min * 60 + sec + msPart) * 10) / 10, text });
    }
  }
  return lines;
}

async function fetchJsonWithTimeout<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function mapYtSong(
  item: SongDetailed,
  idx: number,
  label: UnifiedTrack['sourceLabel'] = 'YT MUSIC FULL'
): UnifiedTrack {
  const dur = item.duration && item.duration > 0 ? item.duration : 210;
  const artistName = item.artist?.name || item.artists?.[0]?.name || 'YouTube Music Artist';
  const albumName = item.album?.name || 'Single';
  const accent = ACCENTS[idx % ACCENTS.length];

  return {
    id: `yt-${item.videoId}`,
    catalogCode: `YTM-${String(idx + 1).padStart(2, '0')}`,
    title: item.name,
    scriptSubtitle: artistName.split(/[ ,&]/)[0] || 'Track',
    artist: artistName,
    artistId: item.artist?.artistId || `yt-art-${idx}`,
    album: albumName,
    year: 2026,
    duration: dur,
    genre: 'YouTube Music',
    language: guessLanguage(`${item.name} ${artistName} ${albumName}`),
    moods: guessMoods(`${item.name} ${artistName} ${albumName}`, idx),
    audioBadge: 'HI-RES 24-BIT',
    accentColor: accent,
    secondaryColor: '#E6DAC8',
    discPattern: idx % 2 === 0 ? 'negroni' : 'shark',
    hookStart: Math.min(45, Math.floor(dur * 0.28)),
    hookDuration: 15,
    editorialNote: `Full-length track from "${albumName}" by ${artistName}.`,
    ringText: `${item.name} • ${artistName} • FULL TRACK • `,
    artworkUrl: bestYtThumb(item.thumbnails),
    ytVideoId: item.videoId,
    sourceLabel: label,
    isLivePreview: false,
    lyrics: [{ time: 0, text: item.name, subtext: `${artistName} — ${albumName}` }],
    synthConfig: {
      bpm: 112,
      rootMidi: 57,
      scale: [0, 2, 4, 7, 9],
      chords: [[0, 4, 7]],
      groove: 'lofi-boom',
      timbre: 'lofi-rhodes',
    },
  };
}

function mapYtVideo(item: VideoDetailed, idx: number): UnifiedTrack {
  const dur = item.duration && item.duration > 0 ? item.duration : 225;
  const artistName = item.artist?.name || item.artists?.[0]?.name || 'Artist';
  const accent = ACCENTS[(idx + 2) % ACCENTS.length];

  return {
    id: `ytv-${item.videoId}`,
    catalogCode: `MV-${String(idx + 1).padStart(2, '0')}`,
    title: item.name,
    scriptSubtitle: 'Full',
    artist: artistName,
    artistId: item.artist?.artistId || `ytv-art-${idx}`,
    album: 'YouTube Music',
    year: 2026,
    duration: dur,
    genre: 'Music',
    language: guessLanguage(`${item.name} ${artistName}`),
    moods: guessMoods(`${item.name} ${artistName} party drive`, idx),
    audioBadge: 'DOLBY SPATIAL',
    accentColor: accent,
    secondaryColor: '#E6DAC8',
    discPattern: 'prism',
    hookStart: Math.min(40, Math.floor(dur * 0.25)),
    hookDuration: 15,
    editorialNote: `Full-length stream by ${artistName}.`,
    ringText: `${item.name} • ${artistName} • `,
    artworkUrl: bestYtThumb(item.thumbnails),
    ytVideoId: item.videoId,
    sourceLabel: 'YT MUSIC FULL',
    isLivePreview: false,
    lyrics: [{ time: 0, text: item.name, subtext: artistName }],
    synthConfig: {
      bpm: 118,
      rootMidi: 55,
      scale: [0, 2, 3, 5, 7, 10],
      chords: [[0, 3, 7]],
      groove: 'four-on-floor',
      timbre: 'synthwave-neon',
    },
  };
}

function mapSaavnSong(item: Record<string, unknown>, idx: number): UnifiedTrack {
  const id = String(item.id ?? idx);
  const title = decodeHtml(String(item.title ?? item.song ?? 'Untitled'));
  const moreInfo = (item.more_info ?? {}) as Record<string, unknown>;
  const artistMap = (moreInfo.artistMap ?? {}) as Record<string, Array<{ name?: string }>>;
  const primaryArtists = artistMap.primary_artists?.map((a) => a.name).filter(Boolean).join(', ');
  const subtitle = decodeHtml(String(item.subtitle ?? ''));
  const artist = decodeHtml(primaryArtists || subtitle.split(' - ')[0] || 'JioSaavn Artist');
  const album = decodeHtml(String(moreInfo.album ?? subtitle.split(' - ')[1] ?? 'JioSaavn'));
  const dur = Math.max(30, Number(moreInfo.duration ?? 200));
  const langRaw = String(item.language ?? 'hindi');
  const lang = (langRaw.charAt(0).toUpperCase() + langRaw.slice(1)) as UnifiedTrack['language'];

  return {
    id: `saavn-${id}`,
    catalogCode: `SVN-${String(idx + 1).padStart(2, '0')}`,
    title,
    scriptSubtitle: artist.split(/[ ,&]/)[0] || 'Saavn',
    artist,
    artistId: `saavn-art-${idx}`,
    album,
    year: Number(item.year ?? 2026) || 2026,
    duration: dur,
    genre: 'JioSaavn',
    language: [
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
    ].includes(lang)
      ? lang
      : guessLanguage(`${title} ${artist}`),
    moods: guessMoods(`${title} ${artist} ${album}`, idx),
    audioBadge: 'HI-RES 24-BIT',
    accentColor: '#10B981',
    secondaryColor: '#E6DAC8',
    discPattern: 'gold',
    hookStart: Math.min(40, Math.floor(dur * 0.25)),
    hookDuration: 15,
    editorialNote: `From "${album}" via JioSaavn (${langRaw}). Plays full track.`,
    ringText: `${title} • ${artist} • JIOSAAVN • `,
    artworkUrl: saavnHighResImg(String(item.image ?? '')),
    sourceLabel: 'SAAVN FULL',
    isLivePreview: false,
    lyrics: [{ time: 0, text: title, subtext: `${artist} — ${album}` }],
    synthConfig: {
      bpm: 110,
      rootMidi: 55,
      scale: [0, 2, 4, 7, 9],
      chords: [[0, 4, 7]],
      groove: 'tabla-fusion',
      timbre: 'raga-sitar',
    },
  };
}

function mapAudiusTrack(t: Record<string, unknown>, idx: number): UnifiedTrack | null {
  const id = String(t.id ?? '');
  if (!id) return null;
  const user = (t.user ?? {}) as Record<string, unknown>;
  const artworkObj = (t.artwork ?? {}) as Record<string, unknown>;
  const artUrl =
    (artworkObj['480x480'] as string) ||
    (artworkObj['1000x1000'] as string) ||
    (artworkObj['150x150'] as string) ||
    undefined;
  const title = String(t.title ?? 'Untitled');
  const artist = String(user.name ?? user.handle ?? 'Audius Artist');
  const dur = Math.max(30, Number(t.duration ?? 180));
  const genre = String(t.genre ?? 'Electronic');
  const accent = ACCENTS[(idx + 3) % ACCENTS.length];

  return {
    id: `audius-${id}`,
    catalogCode: `AUD-${String(idx + 1).padStart(2, '0')}`,
    title,
    scriptSubtitle: artist.split(' ')[0] || 'Audius',
    artist,
    artistId: `audius-user-${String(user.id ?? idx)}`,
    album: genre,
    year: t.release_date ? new Date(String(t.release_date)).getFullYear() : 2026,
    duration: dur,
    genre,
    language: guessLanguage(`${title} ${genre} ${String(t.tags ?? '')}`),
    moods: guessMoods(`${title} ${genre} ${String(t.tags ?? '')}`, idx),
    audioBadge: 'MASTER DISC',
    accentColor: accent,
    secondaryColor: '#E6DAC8',
    discPattern: 'cobalt',
    hookStart: Math.min(30, Math.floor(dur * 0.25)),
    hookDuration: 15,
    editorialNote:
      String(t.description || '').slice(0, 180) ||
      `Full-length direct audio stream via Audius (${genre}).`,
    ringText: `${title} • ${artist} • AUDIUS FULL • `,
    artworkUrl: artUrl,
    audioUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=RAAGYA`,
    sourceLabel: 'AUDIUS FULL',
    isLivePreview: false,
    lyrics: [{ time: 0, text: title, subtext: artist }],
    synthConfig: {
      bpm: 118,
      rootMidi: 55,
      scale: [0, 2, 3, 5, 7, 10],
      chords: [[0, 3, 7]],
      groove: 'four-on-floor',
      timbre: 'synthwave-neon',
    },
  };
}

async function getSpotifyToken(clientId: string, clientSecret: string): Promise<string> {
  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`Spotify auth HTTP ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function resolveSpotifyBearer(req: IncomingMessage): Promise<string | null> {
  const oauthToken = req.headers['x-spotify-access-token'] as string | undefined;
  if (oauthToken) return oauthToken;
  const spClientId = req.headers['x-spotify-client-id'] as string | undefined;
  const spClientSecret = req.headers['x-spotify-client-secret'] as string | undefined;
  if (spClientId && spClientSecret) {
    return await getSpotifyToken(spClientId, spClientSecret);
  }
  return null;
}

async function fetchPublicSpotifyEmbed(
  kind: 'playlist' | 'album',
  itemId: string
): Promise<{ item: DiscoverItem; tracks: UnifiedTrack[] } | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    let html = '';
    try {
      const res = await fetch(
        `https://open.spotify.com/embed/${kind}/${encodeURIComponent(itemId)}`,
        {
          signal: ctrl.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml',
          },
        }
      );
      if (!res.ok) return null;
      html = await res.text();
    } finally {
      clearTimeout(timer);
    }

    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match?.[1]) return null;
    const parsed = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          state?: {
            data?: {
              entity?: {
                name?: string;
                title?: string;
                subtitle?: string;
                coverArt?: { sources?: Array<{ url?: string }> };
                trackList?: Array<{
                  title?: string;
                  subtitle?: string;
                  duration?: number;
                  uid?: string;
                  uri?: string;
                }>;
              };
            };
          };
        };
      };
    };

    const entity = parsed.props?.pageProps?.state?.data?.entity;
    const plName = entity?.name || entity?.title;
    if (!plName) return null;

    const proxiedCover = proxyImg(entity?.coverArt?.sources?.[0]?.url);
    const tracks: UnifiedTrack[] = (entity?.trackList || [])
      .filter((t) => Boolean(t.title))
      .slice(0, 25)
      .map((t, idx) => {
        const title = String(t.title || 'Untitled');
        const artist = String(t.subtitle || 'Spotify Artist').replace(/\u00a0/g, ' ');
        const durSec = Math.max(30, Math.round((t.duration || 200000) / 1000));
        const trackIdPart = t.uri?.split(':').pop() || t.uid || `${itemId}-${idx}`;
        return {
          id: `sp-${trackIdPart}`,
          catalogCode: `SPT-${String(idx + 1).padStart(2, '0')}`,
          title,
          scriptSubtitle: artist.split(/[,&]/)[0].trim() || 'Spotify',
          artist,
          artistId: `sp-art-${idx}`,
          album: plName,
          year: 2026,
          duration: durSec,
          genre: 'Spotify',
          language: guessLanguage(`${title} ${artist}`),
          moods: ['Chill', 'Party'],
          audioBadge: 'HI-RES 24-BIT',
          accentColor: '#1DB954',
          secondaryColor: '#E6DAC8',
          discPattern: 'prism',
          hookStart: Math.min(35, Math.floor(durSec * 0.25)),
          hookDuration: 15,
          editorialNote: `From Spotify "${plName}".`,
          ringText: `${title} • ${artist} • SPOTIFY • `,
          artworkUrl: proxiedCover,
          sourceLabel: 'SPOTIFY FULL',
          lyrics: [{ time: 0, text: title, subtext: artist }],
          synthConfig: {
            bpm: 118,
            rootMidi: 55,
            scale: [0, 2, 4, 7, 9],
            chords: [[0, 4, 7]],
            groove: 'four-on-floor',
            timbre: 'lofi-rhodes',
          },
        };
      });

    return {
      item: {
        id: itemId,
        name: plName,
        subtitle: entity?.subtitle || `${tracks.length} tracks • Spotify`,
        artworkUrl: proxiedCover,
        type: kind,
        platform: 'spotify',
      },
      tracks,
    };
  } catch {
    return null;
  }
}

async function fetchPublicSpotifyCatalog(
  playlistIds: string[]
): Promise<{ playlists: DiscoverItem[]; tracks: UnifiedTrack[] }> {
  const results = await Promise.allSettled(
    playlistIds.map((id) => fetchPublicSpotifyEmbed('playlist', id))
  );
  const playlists: DiscoverItem[] = [];
  const tracks: UnifiedTrack[] = [];
  const seenTrack = new Set<string>();

  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) {
      playlists.push(r.value.item);
      for (const trk of r.value.tracks.slice(0, 4)) {
        const key = `${trk.title.toLowerCase()}::${trk.artist.toLowerCase()}`;
        if (!seenTrack.has(key)) {
          seenTrack.add(key);
          tracks.push(trk);
        }
      }
    }
  }
  return { playlists: playlists.slice(0, 14), tracks: tracks.slice(0, 18) };
}

function splitSingers(artistField: string): string[] {
  return artistField
    .split(/[,&]|(?:\bfeat\.?\b)|(?:\bft\.?\b)|(?:\s+x\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

function trackMatchesAnySinger(trackArtist: string, targetSingers: string[]): number {
  const normalizedTrack = trackArtist.toLowerCase();
  let score = 0;
  for (const s of targetSingers) {
    const clean = s.toLowerCase().trim();
    if (clean.length >= 2 && normalizedTrack.includes(clean)) {
      score += 1;
    }
  }
  return score;
}

async function buildPlatformPayload(platform: string, req?: IncomingMessage) {
  const daily = getDailyTheme();
  const isPrivateAuth = Boolean(
    req?.headers['x-spotify-access-token'] || req?.headers['x-spotify-client-id']
  );

  // JIOSAAVN PLATFORM
  if (platform === 'saavn') {
    const cacheKey = `${daily.dayKey}::platform-saavn`;
    const cached = platformCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 60 * 60 * 1000) {
      return { payload: cached.data, isPrivateAuth: false };
    }

    const [browse, dailyHits] = await Promise.all([
      fetchJsonWithTimeout<{
        charts?: Array<Record<string, unknown>>;
        top_playlists?: Array<Record<string, unknown>>;
        new_trending?: Array<Record<string, unknown>>;
        new_albums?: Array<Record<string, unknown>>;
      }>(
        'https://www.jiosaavn.com/api.php?__call=content.getBrowseModules&_format=json&_marker=0&api_version=4&ctx=web6dot0'
      ),
      fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
        `https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(
          daily.saavnQuery
        )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
      ),
    ]);

    const playlists: DiscoverItem[] = [];
    const seenPl = new Set<string>();
    for (const list of [browse.charts || [], browse.top_playlists || [], browse.new_trending || []]) {
      for (const item of list) {
        if (String(item.type) !== 'playlist') continue;
        const id = String(item.id ?? '');
        if (!id || seenPl.has(id)) continue;
        seenPl.add(id);
        playlists.push({
          id,
          name: decodeHtml(String(item.title ?? 'Saavn Playlist')),
          subtitle: decodeHtml(String(item.subtitle || 'JioSaavn')),
          artworkUrl: saavnHighResImg(String(item.image ?? '')),
          type: 'playlist',
          platform: 'saavn',
        });
      }
    }

    const albums: DiscoverItem[] = (browse.new_albums || []).slice(0, 8).map((alb) => ({
      id: String(alb.id ?? ''),
      name: decodeHtml(String(alb.title ?? 'Album')),
      subtitle: decodeHtml(String(alb.subtitle || 'JioSaavn Album')),
      artworkUrl: saavnHighResImg(String(alb.image ?? '')),
      type: 'album',
      platform: 'saavn',
    }));

    const tracks = (dailyHits.results || []).slice(0, 14).map((s, i) => mapSaavnSong(s, i));
    const payload = {
      platform: 'saavn',
      dailyLabel: daily.label,
      dayKey: daily.dayKey,
      requiresAuth: false,
      tracks,
      playlists: rotateList(playlists, daily.weekday).slice(0, 14),
      albums,
    };
    platformCache.set(cacheKey, { ts: Date.now(), data: payload });
    return { payload, isPrivateAuth: false };
  }

  // SPOTIFY PLATFORM
  if (platform === 'spotify') {
    const token = req ? await resolveSpotifyBearer(req) : null;
    if (token && req) {
      const isUserOAuth = Boolean(req.headers['x-spotify-access-token']);
      const [mePlaylistsRes, searchRes, newRelRes] = await Promise.allSettled([
        isUserOAuth
          ? fetchJsonWithTimeout<{
              items?: Array<{
                id: string;
                name: string;
                description?: string;
                images?: Array<{ url: string }>;
              }>;
            }>('https://api.spotify.com/v1/me/playlists?limit=12', {
              Authorization: `Bearer ${token}`,
            })
          : Promise.resolve({ items: [] }),
        fetchJsonWithTimeout<{
          playlists?: {
            items?: Array<{
              id: string;
              name: string;
              description?: string;
              images?: Array<{ url: string }>;
            }>;
          };
          tracks?: {
            items?: Array<{
              id: string;
              name: string;
              duration_ms: number;
              artists: Array<{ name: string }>;
              album: { name: string; images: Array<{ url: string }>; release_date?: string };
            }>;
          };
        }>(
          `https://api.spotify.com/v1/search?q=${encodeURIComponent(
            daily.spotifyQuery
          )}&type=playlist,track&limit=12`,
          { Authorization: `Bearer ${token}` }
        ),
        fetchJsonWithTimeout<{
          albums?: {
            items?: Array<{
              id: string;
              name: string;
              artists: Array<{ name: string }>;
              images: Array<{ url: string }>;
            }>;
          };
        }>('https://api.spotify.com/v1/browse/new-releases?limit=10', {
          Authorization: `Bearer ${token}`,
        }),
      ]);

      const userPls = mePlaylistsRes.status === 'fulfilled' ? mePlaylistsRes.value.items || [] : [];
      const searchPls = searchRes.status === 'fulfilled' ? searchRes.value.playlists?.items || [] : [];
      const playlists: DiscoverItem[] = [...userPls, ...searchPls]
        .filter(Boolean)
        .slice(0, 14)
        .map((pl) => ({
          id: pl.id,
          name: pl.name,
          subtitle: pl.description?.slice(0, 48) || 'Spotify Playlist',
          artworkUrl: proxyImg(pl.images?.[0]?.url),
          type: 'playlist',
          platform: 'spotify',
        }));

      const albums: DiscoverItem[] =
        newRelRes.status === 'fulfilled'
          ? (newRelRes.value.albums?.items || []).map((alb) => ({
              id: alb.id,
              name: alb.name,
              subtitle: alb.artists?.map((a) => a.name).join(', ') || 'Spotify Album',
              artworkUrl: proxyImg(alb.images?.[0]?.url),
              type: 'album',
              platform: 'spotify',
            }))
          : [];

      const rawTracks = searchRes.status === 'fulfilled' ? searchRes.value.tracks?.items || [] : [];
      const tracks: UnifiedTrack[] = rawTracks.map((t, idx) => ({
        id: `sp-${t.id}`,
        catalogCode: `SPT-${String(idx + 1).padStart(2, '0')}`,
        title: t.name,
        scriptSubtitle: t.artists?.[0]?.name.split(' ')[0] || 'Spotify',
        artist: t.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
        artistId: `sp-art-${idx}`,
        album: t.album?.name || 'Spotify',
        year: t.album?.release_date ? new Date(t.album.release_date).getFullYear() : 2026,
        duration: Math.round((t.duration_ms || 200000) / 1000),
        genre: 'Spotify',
        language: guessLanguage(`${t.name} ${t.artists?.[0]?.name || ''}`),
        moods: ['Chill', 'Party'],
        audioBadge: 'HI-RES 24-BIT',
        accentColor: '#1DB954',
        secondaryColor: '#E6DAC8',
        discPattern: 'prism',
        hookStart: 35,
        hookDuration: 15,
        editorialNote: `Loaded from Spotify Web API (${t.album?.name}).`,
        ringText: `${t.name} • SPOTIFY • `,
        artworkUrl: proxyImg(t.album?.images?.[0]?.url),
        sourceLabel: 'SPOTIFY FULL',
        lyrics: [{ time: 0, text: t.name, subtext: t.artists?.[0]?.name }],
        synthConfig: {
          bpm: 118,
          rootMidi: 55,
          scale: [0, 2, 4, 7, 9],
          chords: [[0, 4, 7]],
          groove: 'four-on-floor',
          timbre: 'lofi-rhodes',
        },
      }));

      return {
        payload: {
          platform: 'spotify',
          dailyLabel: daily.label,
          dayKey: daily.dayKey,
          requiresAuth: false,
          tracks,
          playlists,
          albums,
        },
        isPrivateAuth: true,
      };
    }

    const cacheKey = `${daily.dayKey}::platform-spotify-public`;
    const cached = platformCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 60 * 60 * 1000) {
      return { payload: cached.data, isPrivateAuth };
    }

    const publicSp = await fetchPublicSpotifyCatalog(daily.spotifyPlaylistIds);
    const payload = {
      platform: 'spotify',
      dailyLabel: daily.label,
      dayKey: daily.dayKey,
      requiresAuth: true,
      tracks: publicSp.tracks,
      playlists: publicSp.playlists,
      albums: [],
    };
    if (publicSp.playlists.length > 0) {
      platformCache.set(cacheKey, { ts: Date.now(), data: payload });
    }
    return { payload, isPrivateAuth: false };
  }

  // DEFAULT: YT MUSIC PLATFORM
  const cacheKey = `${daily.dayKey}::platform-ytmusic`;
  const cached = platformCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 60 * 60 * 1000) {
    return { payload: cached.data, isPrivateAuth: false };
  }

  const yt = await getYtClient('in');
  const [homeRes, topSongsRes, audiusRes] = await Promise.allSettled([
    yt.getHomeSections(),
    yt.searchSongs(daily.ytQuery),
    fetchJsonWithTimeout<{ data?: Array<Record<string, unknown>> }>(
      'https://api.audius.co/v1/tracks/trending?limit=6&app_name=RAAGYA'
    ),
  ]);

  const ytTracks: UnifiedTrack[] = [];
  const playlists: DiscoverItem[] = [];
  const seenVid = new Set<string>();
  const seenPl = new Set<string>();

  if (topSongsRes.status === 'fulfilled') {
    for (const s of topSongsRes.value.slice(0, 12)) {
      if (s.videoId && !seenVid.has(s.videoId)) {
        seenVid.add(s.videoId);
        ytTracks.push(mapYtSong(s, ytTracks.length));
      }
    }
  }

  if (homeRes.status === 'fulfilled') {
    for (const section of homeRes.value) {
      for (const item of section.contents || []) {
        if (!item || !('type' in item)) continue;
        if (item.type === 'SONG' && item.videoId && !seenVid.has(item.videoId)) {
          seenVid.add(item.videoId);
          ytTracks.push(mapYtSong(item as SongDetailed, ytTracks.length));
        } else if (item.type === 'PLAYLIST') {
          const pl = item as PlaylistDetailed;
          if (pl.playlistId && !seenPl.has(pl.playlistId)) {
            seenPl.add(pl.playlistId);
            playlists.push({
              id: pl.playlistId,
              name: pl.name,
              subtitle: pl.artist?.name || section.title,
              artworkUrl: bestYtThumb(pl.thumbnails),
              type: 'playlist',
              platform: 'ytmusic',
            });
          }
        }
      }
    }
  }

  const audiusTracks =
    audiusRes.status === 'fulfilled'
      ? (audiusRes.value.data ?? [])
          .map((t, i) => mapAudiusTrack(t, i))
          .filter((t): t is UnifiedTrack => Boolean(t))
      : [];

  const payload = {
    platform: 'ytmusic',
    dailyLabel: daily.label,
    dayKey: daily.dayKey,
    requiresAuth: false,
    tracks: [...ytTracks.slice(0, 16), ...audiusTracks],
    playlists: playlists.slice(0, 14),
    albums: [],
  };
  platformCache.set(cacheKey, { ts: Date.now(), data: payload });
  return { payload, isPrivateAuth: false };
}

async function buildDiscoverPayload(platform: string, req?: IncomingMessage) {
  const daily = getDailyTheme();
  const spToken = platform === 'spotify' && req ? await resolveSpotifyBearer(req) : null;
  const cacheKey =
    platform === 'spotify' && spToken
      ? `${daily.dayKey}::discover-spotify-auth-${spToken.slice(-8)}`
      : `${daily.dayKey}::discover-${platform}`;

  const cached = platformCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 60 * 60 * 1000) {
    return { payload: cached.data, isPrivateAuth: Boolean(spToken) };
  }

  if (platform === 'spotify') {
    const yt = await getYtClient('in');
    const artistPromise = Promise.allSettled(
      daily.artists.map((name) => yt.searchArtists(name))
    );

    let spPlaylists: DiscoverItem[] = [];
    let spAlbums: DiscoverItem[] = [];
    let spTracks: UnifiedTrack[] = [];

    if (spToken && req) {
      const [mePlRes, searchRes, newRelRes] = await Promise.allSettled([
        req.headers['x-spotify-access-token']
          ? fetchJsonWithTimeout<{
              items?: Array<{
                id: string;
                name: string;
                description?: string;
                images?: Array<{ url: string }>;
              }>;
            }>('https://api.spotify.com/v1/me/playlists?limit=12', {
              Authorization: `Bearer ${spToken}`,
            })
          : Promise.resolve({ items: [] }),
        fetchJsonWithTimeout<{
          playlists?: {
            items?: Array<{
              id: string;
              name: string;
              description?: string;
              images?: Array<{ url: string }>;
            }>;
          };
          tracks?: {
            items?: Array<{
              id: string;
              name: string;
              duration_ms: number;
              artists: Array<{ name: string }>;
              album: { name: string; images: Array<{ url: string }>; release_date?: string };
            }>;
          };
        }>(
          `https://api.spotify.com/v1/search?q=${encodeURIComponent(
            daily.spotifyQuery
          )}&type=playlist,track&limit=12`,
          { Authorization: `Bearer ${spToken}` }
        ),
        fetchJsonWithTimeout<{
          albums?: {
            items?: Array<{
              id: string;
              name: string;
              artists: Array<{ name: string }>;
              images: Array<{ url: string }>;
            }>;
          };
        }>('https://api.spotify.com/v1/browse/new-releases?limit=10', {
          Authorization: `Bearer ${spToken}`,
        }),
      ]);

      const userPls = mePlRes.status === 'fulfilled' ? mePlRes.value.items || [] : [];
      const searchPls = searchRes.status === 'fulfilled' ? searchRes.value.playlists?.items || [] : [];
      spPlaylists = [...userPls, ...searchPls]
        .filter(Boolean)
        .slice(0, 12)
        .map((pl) => ({
          id: pl.id,
          name: pl.name,
          subtitle: pl.description?.slice(0, 48) || 'Spotify Playlist',
          artworkUrl: proxyImg(pl.images?.[0]?.url),
          type: 'playlist',
          platform: 'spotify',
        }));

      spAlbums =
        newRelRes.status === 'fulfilled'
          ? (newRelRes.value.albums?.items || []).slice(0, 8).map((alb) => ({
              id: alb.id,
              name: alb.name,
              subtitle: alb.artists?.map((a) => a.name).join(', ') || 'Spotify Album',
              artworkUrl: proxyImg(alb.images?.[0]?.url),
              type: 'album',
              platform: 'spotify',
            }))
          : [];

      const rawSpTracks = searchRes.status === 'fulfilled' ? searchRes.value.tracks?.items || [] : [];
      spTracks = rawSpTracks.slice(0, 12).map((t, idx) => ({
        id: `sp-${t.id}`,
        catalogCode: `SPT-${String(idx + 1).padStart(2, '0')}`,
        title: t.name,
        scriptSubtitle: t.artists?.[0]?.name.split(' ')[0] || 'Spotify',
        artist: t.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
        artistId: `sp-art-${idx}`,
        album: t.album?.name || 'Spotify',
        year: t.album?.release_date ? new Date(t.album.release_date).getFullYear() : 2026,
        duration: Math.round((t.duration_ms || 200000) / 1000),
        genre: 'Spotify',
        language: guessLanguage(`${t.name} ${t.artists?.[0]?.name || ''}`),
        moods: ['Chill', 'Party'],
        audioBadge: 'HI-RES 24-BIT',
        accentColor: '#1DB954',
        secondaryColor: '#E6DAC8',
        discPattern: 'prism',
        hookStart: 35,
        hookDuration: 15,
        editorialNote: `Loaded from Spotify Web API (${t.album?.name}).`,
        ringText: `${t.name} • SPOTIFY • `,
        artworkUrl: proxyImg(t.album?.images?.[0]?.url),
        sourceLabel: 'SPOTIFY FULL',
        lyrics: [{ time: 0, text: t.name, subtext: t.artists?.[0]?.name }],
        synthConfig: {
          bpm: 118,
          rootMidi: 55,
          scale: [0, 2, 4, 7, 9],
          chords: [[0, 4, 7]],
          groove: 'four-on-floor',
          timbre: 'lofi-rhodes',
        },
      }));
    } else {
      const publicSp = await fetchPublicSpotifyCatalog(daily.spotifyPlaylistIds);
      spPlaylists = publicSp.playlists;
      spTracks = publicSp.tracks;
    }

    const artistResultsSp = await artistPromise;
    const artists: DiscoverItem[] = [];
    for (const resItem of artistResultsSp) {
      if (resItem.status === 'fulfilled') {
        const top = (resItem.value as ArtistDetailed[])[0];
        if (top?.artistId) {
          artists.push({
            id: top.artistId,
            name: top.name,
            subtitle: 'Artist',
            artworkUrl: bestYtThumb(top.thumbnails),
            type: 'artist',
            platform: 'ytmusic',
          });
        }
      }
    }

    const payload = {
      dailyLabel: daily.label,
      dayKey: daily.dayKey,
      songMixes: spTracks.slice(0, 12),
      playlists: spPlaylists.slice(0, 12),
      albums: spAlbums,
      artists,
      requiresAuth: !spToken,
    };
    if (spPlaylists.length > 0 || spToken) {
      platformCache.set(cacheKey, { ts: Date.now(), data: payload });
    }
    return { payload, isPrivateAuth: Boolean(spToken) };
  }

  const yt = await getYtClient('in');
  const [homeRes, albumsRes, dailySongsRes, saavnBrowse, saavnDailySongs, ...artistResults] =
    await Promise.allSettled([
      yt.getHomeSections(),
      yt.searchAlbums(daily.albumQuery),
      yt.searchSongs(daily.ytQuery),
      platform === 'saavn'
        ? fetchJsonWithTimeout<{
            charts?: Array<Record<string, unknown>>;
            top_playlists?: Array<Record<string, unknown>>;
            new_albums?: Array<Record<string, unknown>>;
          }>(
            'https://www.jiosaavn.com/api.php?__call=content.getBrowseModules&_format=json&_marker=0&api_version=4&ctx=web6dot0'
          )
        : Promise.resolve(null),
      platform === 'saavn'
        ? fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
            `https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(
              daily.saavnQuery
            )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
          )
        : Promise.resolve(null),
      ...daily.artists.map((name) => yt.searchArtists(name)),
    ]);

  const songMixes: UnifiedTrack[] = [];
  let playlists: DiscoverItem[] = [];
  const seenSong = new Set<string>();
  const seenPl = new Set<string>();

  if (platform === 'saavn' && saavnDailySongs.status === 'fulfilled' && saavnDailySongs.value?.results?.length) {
    for (const s of saavnDailySongs.value.results.slice(0, 12)) {
      songMixes.push(mapSaavnSong(s, songMixes.length));
    }
  }

  if (songMixes.length === 0 && dailySongsRes.status === 'fulfilled') {
    for (const s of dailySongsRes.value.slice(0, 6)) {
      if (s.videoId && !seenSong.has(s.videoId)) {
        seenSong.add(s.videoId);
        songMixes.push(mapYtSong(s, songMixes.length));
      }
    }
  }

  if (homeRes.status === 'fulfilled') {
    for (const section of homeRes.value) {
      for (const item of section.contents || []) {
        if (!item || !('type' in item)) continue;
        if (item.type === 'SONG' && item.videoId && !seenSong.has(item.videoId)) {
          seenSong.add(item.videoId);
          songMixes.push(mapYtSong(item as SongDetailed, songMixes.length));
        } else if (item.type === 'PLAYLIST') {
          const pl = item as PlaylistDetailed;
          if (pl.playlistId && !seenPl.has(pl.playlistId)) {
            seenPl.add(pl.playlistId);
            playlists.push({
              id: pl.playlistId,
              name: pl.name,
              subtitle: pl.artist?.name || section.title,
              artworkUrl: bestYtThumb(pl.thumbnails),
              type: 'playlist',
              platform: 'ytmusic',
            });
          }
        }
      }
    }
  }

  let albums: DiscoverItem[] =
    albumsRes.status === 'fulfilled'
      ? (albumsRes.value as AlbumDetailed[]).slice(0, 8).map((alb) => ({
          id: alb.albumId || alb.playlistId,
          name: alb.name,
          subtitle: alb.artist?.name || 'Album',
          artworkUrl: bestYtThumb(alb.thumbnails),
          type: 'album',
          platform: 'ytmusic',
        }))
      : [];

  if (albums.length === 0) {
    try {
      const fbAlbs = await yt.searchAlbums('Arijit Singh Pritam Rahman');
      albums = (fbAlbs as AlbumDetailed[]).slice(0, 8).map((alb) => ({
        id: alb.albumId || alb.playlistId,
        name: alb.name,
        subtitle: alb.artist?.name || 'Album',
        artworkUrl: bestYtThumb(alb.thumbnails),
        type: 'album',
        platform: 'ytmusic',
      }));
    } catch {
      // ignore fallback error
    }
  }

  if (saavnBrowse.status === 'fulfilled' && saavnBrowse.value) {
    const sb = saavnBrowse.value;
    const svPlaylists: DiscoverItem[] = [];
    for (const list of [sb.charts || [], sb.top_playlists || []]) {
      for (const item of list) {
        if (String(item.type) === 'playlist' && item.id) {
          svPlaylists.push({
            id: String(item.id),
            name: decodeHtml(String(item.title ?? 'Playlist')),
            subtitle: decodeHtml(String(item.subtitle || 'JioSaavn')),
            artworkUrl: saavnHighResImg(String(item.image ?? '')),
            type: 'playlist',
            platform: 'saavn',
          });
        }
      }
    }
    if (svPlaylists.length > 0) playlists = rotateList(svPlaylists, daily.weekday);
    if (sb.new_albums?.length) {
      const svAlbums: DiscoverItem[] = sb.new_albums.map((alb) => ({
        id: String(alb.id ?? ''),
        name: decodeHtml(String(alb.title ?? 'Album')),
        subtitle: decodeHtml(String(alb.subtitle || 'JioSaavn')),
        artworkUrl: saavnHighResImg(String(alb.image ?? '')),
        type: 'album',
        platform: 'saavn',
      }));
      albums = rotateList(svAlbums, daily.weekday).slice(0, 8);
    }
  }

  const artists: DiscoverItem[] = [];
  for (const resItem of artistResults) {
    if (resItem.status === 'fulfilled') {
      const top = (resItem.value as ArtistDetailed[])[0];
      if (top?.artistId) {
        artists.push({
          id: top.artistId,
          name: top.name,
          subtitle: 'Artist',
          artworkUrl: bestYtThumb(top.thumbnails),
          type: 'artist',
          platform: 'ytmusic',
        });
      }
    }
  }

  const payload = {
    dailyLabel: daily.label,
    dayKey: daily.dayKey,
    songMixes: songMixes.slice(0, 12),
    playlists: playlists.slice(0, 12),
    albums,
    artists,
  };
  platformCache.set(cacheKey, { ts: Date.now(), data: payload });
  return { payload, isPrivateAuth: false };
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const rawUrl = req.url || '';
  if (!rawUrl.startsWith('/api/')) return false;

  const parsed = new URL(rawUrl, 'http://localhost');
  const pathname = parsed.pathname;

  try {
    // 0. Image Proxy (Edge-cached 7d + browser cached 24h + CORS safe for coverPalette)
    if (pathname === '/api/img') {
      const targetUrl = parsed.searchParams.get('url') || '';
      if (!targetUrl) {
        res.statusCode = 400;
        res.end('Missing url');
        return true;
      }

      const urlObj = new URL(targetUrl);
      const allowed = ALLOWED_IMG_HOSTS.some(
        (h) => urlObj.hostname === h || urlObj.hostname.endsWith(`.${h}`)
      );
      if (!allowed) {
        res.statusCode = 403;
        res.end('Host not allowed');
        return true;
      }

      const fetchImg = async (u: string) => {
        const c = new AbortController();
        const t = setTimeout(() => c.abort(), 7000);
        try {
          return await fetch(u, {
            signal: c.signal,
            headers: { 'User-Agent': 'Mozilla/5.0' },
          });
        } finally {
          clearTimeout(t);
        }
      };

      let imgRes = await fetchImg(targetUrl);
      if (!imgRes.ok && targetUrl.includes('googleusercontent.com')) {
        const fallbackUrl = targetUrl.replace(/=w\d+-h\d+[^&]*/, '=w226-h226-l90-rj');
        imgRes = await fetchImg(fallbackUrl);
      }

      if (!imgRes.ok) {
        res.statusCode = 404;
        res.end('Not found');
        return true;
      }

      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.statusCode = 200;
      res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
      res.end(buf);
      return true;
    }

    // 0b. Vercel Daily Cron Pre-Warmer (/api/cron/refresh)
    if (pathname === '/api/cron/refresh') {
      const daily = getDailyTheme();
      await Promise.allSettled([
        buildPlatformPayload('ytmusic'),
        buildPlatformPayload('saavn'),
        buildPlatformPayload('spotify'),
        buildDiscoverPayload('ytmusic'),
        buildDiscoverPayload('saavn'),
        buildDiscoverPayload('spotify'),
      ]);
      sendJson(
        res,
        200,
        { ok: true, refreshedDay: daily.dayKey, theme: daily.label },
        'no-store'
      );
      return true;
    }

    // 1. Platform Feed: ytmusic | saavn | spotify
    if (pathname === '/api/platform') {
      const platform = (parsed.searchParams.get('platform') || 'ytmusic').toLowerCase();
      const { payload, isPrivateAuth } = await buildPlatformPayload(platform, req);
      sendJson(
        res,
        200,
        payload,
        isPrivateAuth
          ? 'private, no-store'
          : 'public, s-maxage=3600, stale-while-revalidate=86400'
      );
      return true;
    }

    // 2. Discover Hub
    if (pathname === '/api/discover') {
      const platform = (parsed.searchParams.get('platform') || 'ytmusic').toLowerCase();
      const { payload, isPrivateAuth } = await buildDiscoverPayload(platform, req);
      sendJson(
        res,
        200,
        payload,
        isPrivateAuth
          ? 'private, no-store'
          : 'public, s-maxage=3600, stale-while-revalidate=86400'
      );
      return true;
    }

    // 3. Collection Loader (YT Music, JioSaavn, or Spotify Playlists/Albums/Artists)
    if (pathname === '/api/collection') {
      const type = parsed.searchParams.get('type') || 'playlist';
      const platform = parsed.searchParams.get('platform') || 'ytmusic';
      const id = (parsed.searchParams.get('id') || '').trim();
      const collectionCacheHeader = 'public, s-maxage=21600, stale-while-revalidate=86400';
      if (!id) {
        sendJson(res, 200, { tracks: [] }, collectionCacheHeader);
        return true;
      }

      if (platform === 'saavn') {
        const call = type === 'album' ? 'album.getDetails&albumid' : 'playlist.getDetails&listid';
        const data = await fetchJsonWithTimeout<{ list?: Array<Record<string, unknown>> }>(
          `https://www.jiosaavn.com/api.php?__call=${call}=${encodeURIComponent(id)}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
        );
        const tracks = (data.list || []).slice(0, 25).map((item, i) => mapSaavnSong(item, i));
        sendJson(res, 200, { tracks }, collectionCacheHeader);
        return true;
      }

      if (platform === 'spotify') {
        const token = await resolveSpotifyBearer(req);
        if (token) {
          try {
            const endpoint =
              type === 'album'
                ? `https://api.spotify.com/v1/albums/${encodeURIComponent(id)}/tracks?limit=20`
                : `https://api.spotify.com/v1/playlists/${encodeURIComponent(id)}/tracks?limit=20`;
            const data = await fetchJsonWithTimeout<{
              items?: Array<{
                track?: {
                  id: string;
                  name: string;
                  duration_ms: number;
                  artists: Array<{ name: string }>;
                  album?: { name: string; images?: Array<{ url: string }> };
                };
                id?: string;
                name?: string;
                duration_ms?: number;
                artists?: Array<{ name: string }>;
              }>;
            }>(endpoint, { Authorization: `Bearer ${token}` });

            const tracks: UnifiedTrack[] = (data.items || [])
              .map((entry, idx) => {
                const t = entry.track ?? entry;
                if (!t?.name) return null;
                const artist = t.artists?.map((a) => a.name).join(', ') || 'Spotify Artist';
                return {
                  id: `sp-${t.id || idx}`,
                  catalogCode: `SPT-${String(idx + 1).padStart(2, '0')}`,
                  title: t.name,
                  scriptSubtitle: artist.split(' ')[0] || 'Spotify',
                  artist,
                  artistId: `sp-art-${idx}`,
                  album: ('album' in t && t.album?.name) || 'Spotify',
                  year: 2026,
                  duration: Math.round((t.duration_ms || 200000) / 1000),
                  genre: 'Spotify',
                  language: guessLanguage(`${t.name} ${artist}`),
                  moods: ['Chill'],
                  audioBadge: 'HI-RES 24-BIT',
                  accentColor: '#1DB954',
                  secondaryColor: '#E6DAC8',
                  discPattern: 'prism',
                  hookStart: 35,
                  hookDuration: 15,
                  editorialNote: `From Spotify (${artist}).`,
                  ringText: `${t.name} • SPOTIFY • `,
                  artworkUrl: 'album' in t ? proxyImg(t.album?.images?.[0]?.url) : undefined,
                  sourceLabel: 'SPOTIFY FULL',
                  lyrics: [{ time: 0, text: t.name, subtext: artist }],
                  synthConfig: {
                    bpm: 118,
                    rootMidi: 55,
                    scale: [0, 2, 4, 7, 9],
                    chords: [[0, 4, 7]],
                    groove: 'four-on-floor',
                    timbre: 'lofi-rhodes',
                  },
                } as UnifiedTrack;
              })
              .filter((x): x is UnifiedTrack => Boolean(x));

            if (tracks.length > 0) {
              sendJson(res, 200, { tracks }, 'private, no-store');
              return true;
            }
          } catch {
            // Fall through to public Spotify embed for editorial playlists
          }
        }

        if (type === 'playlist' || type === 'album') {
          const embedRes = await fetchPublicSpotifyEmbed(type, id);
          sendJson(res, 200, { tracks: embedRes?.tracks ?? [] }, collectionCacheHeader);
          return true;
        }
        sendJson(res, 200, { tracks: [] }, collectionCacheHeader);
        return true;
      }

      const yt = await getYtClient('in');
      const nameHint = (parsed.searchParams.get('name') || '').trim();
      if (type === 'artist') {
        try {
          const songs = await yt.getArtistSongs(id);
          if (songs && songs.length > 0) {
            sendJson(
              res,
              200,
              { tracks: songs.slice(0, 20).map((s, i) => mapYtSong(s, i)) },
              collectionCacheHeader
            );
            return true;
          }
        } catch {
          // fall through
        }
        try {
          const art = await yt.getArtist(id);
          if (art?.topSongs && art.topSongs.length > 0) {
            sendJson(
              res,
              200,
              { tracks: art.topSongs.slice(0, 20).map((s, i) => mapYtSong(s, i)) },
              collectionCacheHeader
            );
            return true;
          }
        } catch {
          // fall through
        }
        if (nameHint) {
          const fallbackSongs = await yt.searchSongs(nameHint);
          sendJson(
            res,
            200,
            { tracks: fallbackSongs.slice(0, 18).map((s, i) => mapYtSong(s, i)) },
            collectionCacheHeader
          );
          return true;
        }
        sendJson(res, 200, { tracks: [] }, collectionCacheHeader);
        return true;
      }

      if (type === 'album' && id.startsWith('MPREb_')) {
        const alb = await yt.getAlbum(id);
        sendJson(
          res,
          200,
          { tracks: (alb.songs || []).slice(0, 20).map((s, i) => mapYtSong(s, i)) },
          collectionCacheHeader
        );
        return true;
      }

      const vids = await yt.getPlaylistVideos(id);
      sendJson(
        res,
        200,
        { tracks: vids.slice(0, 22).map((v, i) => mapYtVideo(v, i)) },
        collectionCacheHeader
      );
      return true;
    }

    // 4b. Exact Same-Singer Recommendations
    if (pathname === '/api/singer-recs') {
      const artistsRaw = (parsed.searchParams.get('artists') || '').trim();
      const excludeTitle = (parsed.searchParams.get('excludeTitle') || '').trim().toLowerCase();
      const singers = splitSingers(artistsRaw).slice(0, 4);

      if (singers.length === 0) {
        sendJson(res, 200, { singers: [], tracks: [] });
        return true;
      }

      const yt = await getYtClient('in');
      const queries =
        singers.length > 1 ? [singers.slice(0, 2).join(' '), ...singers.slice(0, 3)] : [singers[0]];

      const results = await Promise.allSettled(queries.map((q) => yt.searchSongs(q)));
      const scored: Array<{ score: number; track: UnifiedTrack }> = [];
      const seenTitle = new Set<string>();

      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        for (const s of r.value) {
          if (!s.videoId) continue;
          const cleanName = s.name.trim().toLowerCase();
          if (excludeTitle && (cleanName === excludeTitle || cleanName.includes(excludeTitle))) continue;
          if (seenTitle.has(cleanName)) continue;

          const allArtistsStr = [
            s.artist?.name || '',
            ...(s.artists?.map((a) => a.name) || []),
          ].join(', ');
          const matchScore = trackMatchesAnySinger(allArtistsStr, singers);
          if (matchScore === 0) continue;

          seenTitle.add(cleanName);
          const mapped = mapYtSong(s, scored.length);
          if (s.artists && s.artists.length > 1) {
            mapped.artist = s.artists.map((a) => a.name).join(', ');
          }
          scored.push({ score: matchScore, track: mapped });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      sendJson(
        res,
        200,
        { singers, tracks: scored.slice(0, 8).map((x) => x.track) },
        'public, s-maxage=3600, stale-while-revalidate=86400'
      );
      return true;
    }

    // 4. Resolve Full-Length Playback VideoId
    if (pathname === '/api/resolve-play') {
      const title = (parsed.searchParams.get('title') || '').trim();
      const artist = (parsed.searchParams.get('artist') || '').trim();
      if (!title) {
        sendJson(res, 200, { ytVideoId: null });
        return true;
      }
      const yt = await getYtClient('in');
      const songs = await yt.searchSongs(`${title} ${artist.split(/[,&]/)[0]}`);
      const first = songs[0];
      sendJson(
        res,
        200,
        { ytVideoId: first?.videoId ?? null, duration: first?.duration ?? null },
        'public, s-maxage=86400, stale-while-revalidate=604800'
      );
      return true;
    }

    // 5. Full-Song + Artists + Albums + Playlists Search (plus Direct Spotify Link Support!)
    if (pathname === '/api/search') {
      const q = (parsed.searchParams.get('q') || '').trim();
      const source = parsed.searchParams.get('source') || 'all';
      if (!q) {
        sendJson(res, 200, { tracks: [], artists: [], playlists: [], albums: [] });
        return true;
      }

      const spUrlMatch = q.match(/spotify\.com\/(playlist|album)\/([A-Za-z0-9]+)/i);
      if (spUrlMatch) {
        const kind = spUrlMatch[1].toLowerCase() as 'playlist' | 'album';
        const spId = spUrlMatch[2];
        const embedData = await fetchPublicSpotifyEmbed(kind, spId);
        if (embedData) {
          sendJson(res, 200, {
            tracks: embedData.tracks,
            artists: [],
            playlists: kind === 'playlist' ? [embedData.item] : [],
            albums: kind === 'album' ? [embedData.item] : [],
          });
          return true;
        }
      }

      const yt = await getYtClient('in');
      const wantYt = source === 'all' || source === 'ytmusic';
      const wantSaavn = source === 'all' || source === 'saavn';
      const wantAudius = source === 'all' || source === 'audius';
      const spToken = await resolveSpotifyBearer(req);

      const [
        songsRes,
        artistsRes,
        playlistsRes,
        albumsRes,
        saavnRes,
        saavnAlbumRes,
        saavnPlaylistRes,
        saavnArtistRes,
        audiusRes,
        spSearchRes,
      ] = await Promise.allSettled([
        wantYt ? yt.searchSongs(q) : Promise.resolve([]),
        wantYt ? yt.searchArtists(q) : Promise.resolve([]),
        wantYt ? yt.searchPlaylists(q) : Promise.resolve([]),
        wantYt ? yt.searchAlbums(q) : Promise.resolve([]),
        wantSaavn
          ? fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
              `https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(
                q
              )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
            )
          : Promise.resolve({ results: [] }),
        wantSaavn
          ? fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
              `https://www.jiosaavn.com/api.php?__call=search.getAlbumResults&q=${encodeURIComponent(
                q
              )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
            )
          : Promise.resolve({ results: [] }),
        wantSaavn
          ? fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
              `https://www.jiosaavn.com/api.php?__call=search.getPlaylistResults&q=${encodeURIComponent(
                q
              )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
            )
          : Promise.resolve({ results: [] }),
        wantSaavn
          ? fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(
              `https://www.jiosaavn.com/api.php?__call=search.getArtistResults&q=${encodeURIComponent(
                q
              )}&_format=json&_marker=0&api_version=4&ctx=web6dot0`
            )
          : Promise.resolve({ results: [] }),
        wantAudius
          ? fetchJsonWithTimeout<{ data?: Array<Record<string, unknown>> }>(
              `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&limit=6&app_name=RAAGYA`
            )
          : Promise.resolve({ data: [] }),
        spToken
          ? fetchJsonWithTimeout<{
              playlists?: {
                items?: Array<{
                  id: string;
                  name: string;
                  description?: string;
                  images?: Array<{ url: string }>;
                }>;
              };
              albums?: {
                items?: Array<{
                  id: string;
                  name: string;
                  artists?: Array<{ name: string }>;
                  images?: Array<{ url: string }>;
                }>;
              };
            }>(
              `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=playlist,album&limit=8`,
              { Authorization: `Bearer ${spToken}` }
            )
          : Promise.resolve(null),
      ]);

      const combined: UnifiedTrack[] = [];
      const seenVid = new Set<string>();

      if (songsRes.status === 'fulfilled') {
        for (const s of songsRes.value.slice(0, 14)) {
          if (s.videoId && !seenVid.has(s.videoId)) {
            seenVid.add(s.videoId);
            combined.push(mapYtSong(s, combined.length));
          }
        }
      }

      if (saavnRes.status === 'fulfilled') {
        for (const s of (saavnRes.value.results || []).slice(0, 10)) {
          combined.push(mapSaavnSong(s, combined.length));
        }
      }

      if (audiusRes.status === 'fulfilled') {
        for (const a of audiusRes.value.data ?? []) {
          const mapped = mapAudiusTrack(a, combined.length);
          if (mapped) combined.push(mapped);
        }
      }

      const artists: DiscoverItem[] = [];
      const seenArt = new Set<string>();
      if (artistsRes.status === 'fulfilled') {
        for (const a of (artistsRes.value as ArtistDetailed[]).slice(0, 8)) {
          if (a.artistId && !seenArt.has(a.name.toLowerCase())) {
            seenArt.add(a.name.toLowerCase());
            artists.push({
              id: a.artistId,
              name: a.name,
              subtitle: 'Artist',
              artworkUrl: bestYtThumb(a.thumbnails),
              type: 'artist',
              platform: 'ytmusic',
            });
          }
        }
      }
      if (saavnArtistRes.status === 'fulfilled') {
        for (const a of (saavnArtistRes.value.results || []).slice(0, 6)) {
          const name = decodeHtml(String(a.name ?? a.title ?? '')).trim();
          const id = String(a.id ?? a.artistId ?? '');
          if (name && id && !seenArt.has(name.toLowerCase())) {
            seenArt.add(name.toLowerCase());
            artists.push({
              id,
              name,
              subtitle: 'Artist',
              artworkUrl: saavnHighResImg(String(a.image ?? '')),
              type: 'artist',
              platform: 'ytmusic',
            });
          }
        }
      }

      const playlists: DiscoverItem[] = [];
      const seenPl = new Set<string>();
      if (spSearchRes.status === 'fulfilled' && spSearchRes.value?.playlists?.items) {
        for (const pl of spSearchRes.value.playlists.items.filter(Boolean).slice(0, 6)) {
          if (!pl.id || seenPl.has(pl.id)) continue;
          seenPl.add(pl.id);
          playlists.push({
            id: pl.id,
            name: pl.name,
            subtitle: pl.description?.slice(0, 40) || 'Spotify Playlist',
            artworkUrl: proxyImg(pl.images?.[0]?.url),
            type: 'playlist',
            platform: 'spotify',
          });
        }
      }
      if (playlistsRes.status === 'fulfilled') {
        for (const pl of (playlistsRes.value as PlaylistDetailed[]).slice(0, 8)) {
          if (pl.playlistId && !seenPl.has(pl.playlistId)) {
            seenPl.add(pl.playlistId);
            playlists.push({
              id: pl.playlistId,
              name: pl.name,
              subtitle: pl.artist?.name || 'Playlist',
              artworkUrl: bestYtThumb(pl.thumbnails),
              type: 'playlist',
              platform: 'ytmusic',
            });
          }
        }
      }
      if (saavnPlaylistRes.status === 'fulfilled') {
        for (const pl of (saavnPlaylistRes.value.results || []).slice(0, 6)) {
          const id = String(pl.id ?? '');
          if (id && !seenPl.has(id)) {
            seenPl.add(id);
            playlists.push({
              id,
              name: decodeHtml(String(pl.title ?? pl.name ?? 'Playlist')),
              subtitle: decodeHtml(String(pl.subtitle || 'JioSaavn')),
              artworkUrl: saavnHighResImg(String(pl.image ?? '')),
              type: 'playlist',
              platform: 'saavn',
            });
          }
        }
      }

      const albums: DiscoverItem[] = [];
      const seenAlb = new Set<string>();
      if (spSearchRes.status === 'fulfilled' && spSearchRes.value?.albums?.items) {
        for (const alb of spSearchRes.value.albums.items.filter(Boolean).slice(0, 6)) {
          if (!alb.id || seenAlb.has(alb.id)) continue;
          seenAlb.add(alb.id);
          albums.push({
            id: alb.id,
            name: alb.name,
            subtitle: alb.artists?.map((x) => x.name).join(', ') || 'Spotify Album',
            artworkUrl: proxyImg(alb.images?.[0]?.url),
            type: 'album',
            platform: 'spotify',
          });
        }
      }
      if (albumsRes.status === 'fulfilled') {
        for (const alb of (albumsRes.value as AlbumDetailed[]).slice(0, 8)) {
          const id = alb.albumId || alb.playlistId;
          if (id && !seenAlb.has(id)) {
            seenAlb.add(id);
            albums.push({
              id,
              name: alb.name,
              subtitle: alb.artist?.name || 'Album',
              artworkUrl: bestYtThumb(alb.thumbnails),
              type: 'album',
              platform: 'ytmusic',
            });
          }
        }
      }
      if (saavnAlbumRes.status === 'fulfilled') {
        for (const alb of (saavnAlbumRes.value.results || []).slice(0, 6)) {
          const id = String(alb.id ?? '');
          if (id && !seenAlb.has(id)) {
            seenAlb.add(id);
            albums.push({
              id,
              name: decodeHtml(String(alb.title ?? alb.name ?? 'Album')),
              subtitle: decodeHtml(String(alb.subtitle || 'JioSaavn')),
              artworkUrl: saavnHighResImg(String(alb.image ?? '')),
              type: 'album',
              platform: 'saavn',
            });
          }
        }
      }

      sendJson(
        res,
        200,
        {
          tracks: combined,
          artists: artists.slice(0, 8),
          playlists: playlists.slice(0, 10),
          albums: albums.slice(0, 8),
        },
        spToken
          ? 'private, no-store'
          : 'public, s-maxage=900, stale-while-revalidate=3600'
      );
      return true;
    }

    // 6. Real YT Music Up Next / Radio Recommendations
    if (pathname === '/api/upnext') {
      const videoId = (parsed.searchParams.get('videoId') || '').trim();
      if (!videoId) {
        sendJson(res, 200, { tracks: [] });
        return true;
      }
      const yt = await getYtClient('in');
      const upNexts = await yt.getUpNexts(videoId);
      const tracks = upNexts.slice(0, 14).map((s, i) => mapYtSong(s, i));
      sendJson(res, 200, { tracks }, 'public, s-maxage=3600, stale-while-revalidate=86400');
      return true;
    }

    // 7. Real Synced Lyrics (LRCLIB -> YT Music)
    if (pathname === '/api/lyrics') {
      const title = (parsed.searchParams.get('title') || '').trim();
      const artist = (parsed.searchParams.get('artist') || '').trim();
      const videoId = (parsed.searchParams.get('videoId') || '').trim();
      const cleanTitle = title.replace(/\(.*?\)|\[.*?\]/g, '').trim();
      const cleanArtist = artist.split(/[,&]/)[0].trim();
      const lyricsCacheHeader = 'public, s-maxage=86400, stale-while-revalidate=604800';

      if (cleanTitle) {
        try {
          const candidates = await fetchJsonWithTimeout<
            Array<{ syncedLyrics?: string | null; plainLyrics?: string | null }>
          >(
            `https://lrclib.net/api/search?track_name=${encodeURIComponent(
              cleanTitle
            )}&artist_name=${encodeURIComponent(cleanArtist)}`,
            { 'User-Agent': 'RaagyaMusic/1.0 (https://raagya.vercel.app)' }
          );

          let match = candidates.find((c) => Boolean(c.syncedLyrics)) || candidates[0];
          if (!match) {
            const broad = await fetchJsonWithTimeout<
              Array<{ syncedLyrics?: string | null; plainLyrics?: string | null }>
            >(
              `https://lrclib.net/api/search?q=${encodeURIComponent(
                `${cleanTitle} ${cleanArtist}`
              )}`,
              { 'User-Agent': 'RaagyaMusic/1.0 (https://raagya.vercel.app)' }
            );
            match = broad.find((c) => Boolean(c.syncedLyrics)) || broad[0];
          }

          if (match?.syncedLyrics) {
            sendJson(
              res,
              200,
              { lines: parseLrc(match.syncedLyrics), source: 'lrclib-synced' },
              lyricsCacheHeader
            );
            return true;
          }

          if (match?.plainLyrics) {
            const plainLines = match.plainLyrics
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .slice(0, 60)
              .map((text, idx) => ({ time: idx * 4, text }));
            sendJson(res, 200, { lines: plainLines, source: 'lrclib-plain' }, lyricsCacheHeader);
            return true;
          }
        } catch {
          // fall through
        }
      }

      if (videoId) {
        try {
          const yt = await getYtClient('in');
          const timed = await yt.getTimedLyrics(videoId);
          if (timed && timed.length > 0) {
            sendJson(
              res,
              200,
              {
                lines: timed.map((l) => ({
                  time: Math.round((l.startTime / 1000) * 10) / 10,
                  text: l.text,
                })),
                source: 'ytmusic-timed',
              },
              lyricsCacheHeader
            );
            return true;
          }
          const plain = await yt.getLyrics(videoId);
          if (plain && plain.length > 0) {
            sendJson(
              res,
              200,
              {
                lines: plain.map((text, idx) => ({ time: idx * 4, text })),
                source: 'ytmusic-plain',
              },
              lyricsCacheHeader
            );
            return true;
          }
        } catch {
          // ignore
        }
      }

      sendJson(res, 200, { lines: [], source: 'not-found' });
      return true;
    }

    // 8. Real Artist Bio via Wikipedia REST API
    if (pathname === '/api/artist') {
      const name = (parsed.searchParams.get('name') || '').trim().split(/[,&]/)[0].trim();
      if (!name) {
        sendJson(res, 200, { summary: null });
        return true;
      }

      const wikiSlug = encodeURIComponent(name.replace(/\s+/g, '_'));
      const data = await fetchJsonWithTimeout<{
        title?: string;
        extract?: string;
        description?: string;
        thumbnail?: { source?: string };
      }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${wikiSlug}`, {
        'User-Agent': 'RaagyaMusic/1.0 (https://raagya.vercel.app)',
      });

      sendJson(
        res,
        200,
        {
          title: data.title ?? name,
          description: data.description ?? '',
          extract: data.extract ?? '',
          image: data.thumbnail?.source ? proxyImg(data.thumbnail.source) : null,
        },
        'public, s-maxage=86400, stale-while-revalidate=604800'
      );
      return true;
    }

    sendJson(res, 404, { error: 'Unknown API route' });
    return true;
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Upstream music API error',
    });
    return true;
  }
}
