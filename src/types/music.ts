export type AudioBadge = 'HI-RES 24-BIT' | 'DOLBY SPATIAL' | 'MASTER DISC';

export type LanguageTag =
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

export type MoodTag =
  | 'Late Night Drive'
  | 'Focus'
  | 'Workout'
  | 'Chill'
  | 'Party'
  | 'Commute';

export type SynthTimbre =
  | 'lofi-rhodes'
  | 'synthwave-neon'
  | 'raga-sitar'
  | 'shibuya-break'
  | 'midnight-jazz'
  | 'hyper-bass';

export type MusicPlatform = 'ytmusic' | 'saavn' | 'spotify';
export type ChartRegion = 'in' | 'us' | 'jp';

export interface LyricLine {
  time: number; // seconds
  text: string;
  subtext?: string;
}

export interface SynthConfig {
  bpm: number;
  rootMidi: number;
  scale: number[];
  chords: number[][];
  groove: 'four-on-floor' | 'lofi-boom' | 'breakbeat' | 'trap-bounce' | 'tabla-fusion';
  timbre: SynthTimbre;
}

export interface Track {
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
  language: LanguageTag;
  moods: MoodTag[];
  audioBadge: AudioBadge;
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
  ytMusicVideoId?: string;
  sourceLabel?: 'YT MUSIC FULL' | 'YT VIDEO FULL' | 'SAAVN FULL' | 'SPOTIFY FULL' | 'AUDIUS FULL' | 'STUDIO';
  isLocalUpload?: boolean;
  isLivePreview?: boolean;
  lyrics: LyricLine[];
  synthConfig: SynthConfig;
}

export interface Playlist {
  id: string;
  name: string;
  code: string;
  description: string;
  accentColor: string;
  trackIds: string[];
  isSystem?: boolean;
  curator: string;
}

export interface ArtistProfile {
  id: string;
  name: string;
  handle: string;
  roleTitle: string;
  origin: string;
  monthlyListeners: string;
  bio: string;
  accentColor: string;
  discPattern: Track['discPattern'];
  tags: string[];
}

export type AudioMode = 'HI-RES' | 'SPATIAL' | 'CLUB_BASS';
export type RepeatMode = 'off' | 'all' | 'one';
export type StageViewMode = 'disc' | 'visual';
export type MainTab = 'home' | 'discover' | 'library';
export type SidePanelTab = 'queue' | 'lyrics' | 'related';

export interface EqPreset {
  id: string;
  name: string;
  gains: number[];
}

export interface ArtistBio {
  title: string;
  description: string;
  extract: string;
  image: string | null;
}

export interface DiscoverItem {
  id: string;
  name: string;
  subtitle: string;
  artworkUrl?: string;
  type: 'playlist' | 'album' | 'artist';
  platform?: MusicPlatform;
}
