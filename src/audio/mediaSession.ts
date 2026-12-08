import { Track } from '../types/music';

interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekTo: (sec: number) => void;
  onSeekBy: (deltaSec: number) => void;
}

export function initMediaSessionHandlers(handlers: MediaSessionHandlers) {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;

  const safeSet = (action: MediaSessionAction, fn: MediaSessionActionHandler) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // Unsupported action in this browser
    }
  };

  safeSet('play', () => handlers.onPlay());
  safeSet('pause', () => handlers.onPause());
  safeSet('previoustrack', () => handlers.onPrev());
  safeSet('nexttrack', () => handlers.onNext());
  safeSet('seekto', (details) => {
    if (typeof details.seekTime === 'number') handlers.onSeekTo(details.seekTime);
  });
  safeSet('seekbackward', (details) => {
    handlers.onSeekBy(-(details.seekOffset || 10));
  });
  safeSet('seekforward', (details) => {
    handlers.onSeekBy(details.seekOffset || 10);
  });
}

export function updateMediaSessionMetadata(track: Track | null, isPlaying: boolean) {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;

  if (!track) {
    ms.playbackState = 'none';
    return;
  }

  const artSrc = track.artworkUrl
    ? track.artworkUrl.startsWith('http')
      ? track.artworkUrl
      : `${window.location.origin}${track.artworkUrl}`
    : undefined;

  ms.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.album,
    artwork: artSrc
      ? [
          { src: artSrc, sizes: '256x256', type: 'image/jpeg' },
          { src: artSrc, sizes: '512x512', type: 'image/jpeg' },
        ]
      : [],
  });

  ms.playbackState = isPlaying ? 'playing' : 'paused';
}

export function updateMediaSessionPosition(duration: number, position: number) {
  if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
  if (!Number.isFinite(duration) || duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: 1,
      position: Math.max(0, Math.min(position, duration)),
    });
  } catch {
    // Ignore transient position bounds
  }
}
