declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          videoId?: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById(args: { videoId: string; startSeconds?: number } | string): void;
  cueVideoById(args: { videoId: string; startSeconds?: number } | string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
}

class YouTubePlayerBridge {
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private initStarted = false;
  private pendingVideo: { videoId: string; startSeconds: number; autoPlay: boolean } | null = null;
  private targetVolume = 82;
  private pollTimer: number | null = null;
  private active = false;

  private onTimeUpdate: ((sec: number, dur: number) => void) | null = null;
  private onEnded: (() => void) | null = null;
  private onPlayingState: ((playing: boolean) => void) | null = null;

  setCallbacks(
    onTime: (sec: number, dur: number) => void,
    onEnd: () => void,
    onState?: (playing: boolean) => void
  ) {
    this.onTimeUpdate = onTime;
    this.onEnded = onEnd;
    this.onPlayingState = onState || null;
  }

  mount(elementId: string) {
    if (this.initStarted) return;
    this.initStarted = true;

    const initPlayer = () => {
      if (!window.YT?.Player) return;
      this.player = new window.YT.Player(elementId, {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            this.ready = true;
            this.player?.setVolume(this.targetVolume);
            if (this.pendingVideo) {
              const p = this.pendingVideo;
              this.pendingVideo = null;
              this.load(p.videoId, p.startSeconds, p.autoPlay);
            }
          },
          onStateChange: (event) => {
            if (!this.active) return;
            const YTState = window.YT?.PlayerState;
            if (!YTState) return;
            if (event.data === YTState.PLAYING) {
              this.startPolling();
              this.onPlayingState?.(true);
            } else if (event.data === YTState.PAUSED) {
              this.stopPolling();
              this.onPlayingState?.(false);
            } else if (event.data === YTState.ENDED) {
              this.stopPolling();
              this.onPlayingState?.(false);
              this.onEnded?.();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      initPlayer();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }

  load(videoId: string, startSeconds = 0, autoPlay = true) {
    this.active = true;
    if (!this.ready || !this.player) {
      this.pendingVideo = { videoId, startSeconds, autoPlay };
      return;
    }

    if (autoPlay) {
      this.player.loadVideoById({ videoId, startSeconds });
      this.startPolling();
    } else {
      this.player.cueVideoById({ videoId, startSeconds });
    }
  }

  play() {
    this.active = true;
    if (!this.ready || !this.player) return;
    this.player.playVideo();
    this.startPolling();
  }

  pause() {
    if (!this.ready || !this.player) return;
    this.player.pauseVideo();
    this.stopPolling();
  }

  deactivate() {
    this.active = false;
    this.pause();
  }

  seekTo(seconds: number) {
    if (!this.ready || !this.player) return;
    this.player.seekTo(Math.max(0, seconds), true);
  }

  setVolume(vol01: number) {
    this.targetVolume = Math.round(Math.max(0, Math.min(1, vol01)) * 100);
    if (this.ready && this.player) {
      this.player.setVolume(this.targetVolume);
    }
  }

  getDuration(): number {
    if (!this.ready || !this.player) return 0;
    const d = this.player.getDuration();
    return Number.isFinite(d) && d > 0 ? d : 0;
  }

  private startPolling() {
    this.stopPolling();
    this.pollTimer = window.setInterval(() => {
      if (!this.active || !this.ready || !this.player) return;
      const cur = this.player.getCurrentTime();
      const dur = this.player.getDuration();
      if (Number.isFinite(cur)) {
        this.onTimeUpdate?.(cur, Number.isFinite(dur) && dur > 0 ? dur : 0);
      }
    }, 250);
  }

  private stopPolling() {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}

export const youtubeBridge = new YouTubePlayerBridge();
