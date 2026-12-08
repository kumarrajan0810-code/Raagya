import { EQ_FREQUENCIES } from '../data/catalog';
import { AudioMode, SynthConfig, Track } from '../types/music';
import { youtubeBridge } from './youtubeBridge';

type TimeCallback = (time: number) => void;
type EndCallback = () => void;
type PlayStateCallback = (playing: boolean) => void;

const IS_MOBILE_BROWSER =
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

class RaagyaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private vocalDipFilter: BiquadFilterNode | null = null;
  private modeLowShelf: BiquadFilterNode | null = null;
  private modeHighShelf: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;

  private mediaEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private usingMediaElement = false;
  private usingYouTube = false;
  private mediaCorsBypassed = false;

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private currentTime = 0;
  private duration = 180;
  private volume = 0.82;
  private eqGains = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private vocalLevel = 1.0;
  private audioMode: AudioMode = 'HI-RES';
  private crossfadeSec = 3;
  private fadeMultiplier = 1;
  private crossfadeOutFired = false;
  private nextTrackFadeInPending = false;
  private fadeInTimer: number | null = null;
  private attemptedCorsAudio = false;

  private schedulerId: number | null = null;
  private lastTickPerf = 0;
  private lastStepIndex = -1;
  private onTimeUpdate: TimeCallback | null = null;
  private onEnded: EndCallback | null = null;
  private onPlayStateChange: PlayStateCallback | null = null;
  private advancingTrack = false;
  private lastLoadPerf = 0;
  private visibilityHooked = false;

  private hookVisibility() {
    if (this.visibilityHooked || typeof document === 'undefined') return;
    this.visibilityHooked = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (this.ctx && this.ctx.state === 'suspended' && this.isPlaying) {
          void this.ctx.resume().catch(() => {});
        }
        if (this.fadeMultiplier !== 1 && !this.fadeInTimer) {
          this.fadeMultiplier = 1;
          this.applyEffectiveOutputVolume();
        }
      }
    });
  }

  private ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;

    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.2;
      filter.gain.value = this.eqGains[idx] ?? 0;
      return filter;
    });

    this.vocalDipFilter = this.ctx.createBiquadFilter();
    this.vocalDipFilter.type = 'peaking';
    this.vocalDipFilter.frequency.value = 1450;
    this.vocalDipFilter.Q.value = 0.9;
    this.vocalDipFilter.gain.value = 0;

    this.modeLowShelf = this.ctx.createBiquadFilter();
    this.modeLowShelf.type = 'lowshelf';
    this.modeLowShelf.frequency.value = 95;

    this.modeHighShelf = this.ctx.createBiquadFilter();
    this.modeHighShelf.type = 'highshelf';
    this.modeHighShelf.frequency.value = 9500;

    for (let i = 0; i < this.eqFilters.length - 1; i++) {
      this.eqFilters[i].connect(this.eqFilters[i + 1]);
    }
    this.eqFilters[this.eqFilters.length - 1].connect(this.vocalDipFilter);
    this.vocalDipFilter.connect(this.modeLowShelf);
    this.modeLowShelf.connect(this.modeHighShelf);
    this.modeHighShelf.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyAudioModeDSP();
    this.applyVocalLevel();
  }

  private getChainInput(): AudioNode {
    this.ensureContext();
    return this.eqFilters[0];
  }

  setCallbacks(onTime: TimeCallback, onEnd: EndCallback, onPlayState?: PlayStateCallback) {
    this.onTimeUpdate = onTime;
    this.onEnded = onEnd;
    this.onPlayStateChange = onPlayState || null;
    this.hookVisibility();

    youtubeBridge.setCallbacks(
      (sec, dur) => {
        if (!this.usingYouTube) return;
        this.currentTime = sec;
        if (dur > 0) this.duration = dur;
        this.handleCrossfadeTail(sec, this.duration);
        this.onTimeUpdate?.(sec);
      },
      () => {
        if (!this.usingYouTube) return;
        if (this.crossfadeOutFired) return;
        this.advancingTrack = true;
        this.isPlaying = false;
        this.onEnded?.();
      },
      (playing, externalChange) => {
        if (!this.usingYouTube) return;
        if (playing) {
          if (!this.isPlaying) {
            this.isPlaying = true;
            this.onPlayStateChange?.(true);
          }
          return;
        }
        if (this.advancingTrack || performance.now() - this.lastLoadPerf < 1500) return;
        if (externalChange && this.isPlaying) {
          this.isPlaying = false;
          this.stopLoop();
          this.onPlayStateChange?.(false);
        }
      }
    );
  }

  private applyEffectiveOutputVolume() {
    const eff = Math.max(0, Math.min(1, this.volume * this.fadeMultiplier));
    youtubeBridge.setVolume(eff);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(eff, this.ctx.currentTime, 0.03);
    }
    if (this.mediaEl) {
      this.mediaEl.volume = eff;
    }
  }

  private clearFadeInTimer() {
    if (this.fadeInTimer !== null) {
      window.clearInterval(this.fadeInTimer);
      this.fadeInTimer = null;
    }
  }

  private startCrossfadeIn() {
    this.clearFadeInTimer();
    if (typeof document !== 'undefined' && document.hidden) {
      this.fadeMultiplier = 1;
      this.applyEffectiveOutputVolume();
      return;
    }
    const fadeInMs = Math.min(3500, Math.max(800, this.crossfadeSec * 650));
    const startAt = performance.now();
    this.fadeMultiplier = 0.12;
    this.applyEffectiveOutputVolume();

    this.fadeInTimer = window.setInterval(() => {
      if (!this.isPlaying || (typeof document !== 'undefined' && document.hidden)) {
        this.clearFadeInTimer();
        this.fadeMultiplier = 1;
        this.applyEffectiveOutputVolume();
        return;
      }
      const progress = Math.min(1, (performance.now() - startAt) / fadeInMs);
      this.fadeMultiplier = 0.12 + 0.88 * progress;
      this.applyEffectiveOutputVolume();
      if (progress >= 1) {
        this.fadeMultiplier = 1;
        this.applyEffectiveOutputVolume();
        this.clearFadeInTimer();
      }
    }, 80);
  }

  private handleCrossfadeTail(sec: number, dur: number) {
    // In backgrounded tabs timers/rAF throttle heavily; skip volume attenuation so native `ended` transitions cleanly at 100% volume.
    if (
      this.crossfadeSec <= 0 ||
      dur <= 14 ||
      !this.isPlaying ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      if (this.fadeMultiplier !== 1 && !this.fadeInTimer) {
        this.fadeMultiplier = 1;
        this.applyEffectiveOutputVolume();
      }
      return;
    }

    const remaining = dur - sec;
    if (remaining > 0 && remaining <= this.crossfadeSec) {
      this.clearFadeInTimer();
      this.fadeMultiplier = Math.max(0.08, Math.min(1, remaining / this.crossfadeSec));
      this.applyEffectiveOutputVolume();

      if (remaining <= 0.6 && !this.crossfadeOutFired) {
        this.crossfadeOutFired = true;
        this.nextTrackFadeInPending = true;
        this.advancingTrack = true;
        this.isPlaying = false;
        this.stopLoop();
        this.onEnded?.();
      }
    } else if (!this.fadeInTimer && this.fadeMultiplier !== 1) {
      this.fadeMultiplier = 1;
      this.applyEffectiveOutputVolume();
    }
  }

  loadTrack(track: Track, autoPlay = true, videoOverrideId?: string) {
    const inBackground = typeof document !== 'undefined' && document.hidden;
    const shouldFadeIn = !inBackground && this.nextTrackFadeInPending && this.crossfadeSec > 0 && autoPlay;
    this.nextTrackFadeInPending = false;
    this.advancingTrack = true;
    this.lastLoadPerf = performance.now();
    this.stopInternal();
    this.crossfadeOutFired = false;
    this.currentTrack = track;
    this.currentTime = 0;
    this.duration = track.duration || 180;
    this.lastStepIndex = -1;
    this.fadeMultiplier = shouldFadeIn ? 0.12 : 1;

    const ytId = videoOverrideId || track.ytVideoId;
    if (ytId) {
      this.usingYouTube = true;
      this.usingMediaElement = false;
      this.isPlaying = autoPlay;
      this.applyEffectiveOutputVolume();
      youtubeBridge.load(ytId, 0, autoPlay);
      if (shouldFadeIn) this.startCrossfadeIn();
      this.advancingTrack = false;
      this.onTimeUpdate?.(0);
      return;
    }

    this.usingYouTube = false;
    youtubeBridge.deactivate();

    if (track.audioUrl) {
      this.usingMediaElement = true;
      this.setupMediaElement(track.audioUrl);
    } else {
      this.usingMediaElement = false;
    }

    if (autoPlay) {
      this.play();
      if (shouldFadeIn) this.startCrossfadeIn();
    } else {
      this.onTimeUpdate?.(0);
    }
    this.advancingTrack = false;
  }

  /**
   * Swap active YouTube stream between Audio Song and Official Music Video at the exact same timestamp!
   */
  swapYouTubeStream(videoId: string, resumeAtSec: number, autoPlay: boolean) {
    this.usingYouTube = true;
    this.usingMediaElement = false;
    this.stopLoop();
    if (this.mediaEl) this.mediaEl.pause();
    this.isPlaying = autoPlay;
    youtubeBridge.load(videoId, resumeAtSec, autoPlay);
  }

  private setupMediaElement(url: string) {
    if (!IS_MOBILE_BROWSER) {
      this.ensureContext();
    }
    if (!this.mediaEl) {
      this.mediaEl = document.createElement('audio');
      this.mediaEl.preload = 'auto';
      this.mediaEl.setAttribute('playsinline', '');
      this.mediaEl.setAttribute('webkit-playsinline', '');
      this.mediaEl.style.cssText = 'position:fixed;width:0;height:0;opacity:0;pointer-events:none;';
      document.body?.appendChild(this.mediaEl);

      this.mediaEl.addEventListener('loadedmetadata', () => {
        if (this.mediaEl && Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0) {
          this.duration = this.mediaEl.duration;
        }
      });
      // Native timeupdate keeps progress and end transitions running in background even when rAF pauses
      this.mediaEl.addEventListener('timeupdate', () => {
        if (!this.usingMediaElement || !this.mediaEl || !this.isPlaying) return;
        this.currentTime = this.mediaEl.currentTime;
        if (Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0) {
          this.duration = this.mediaEl.duration;
        }
        this.handleCrossfadeTail(this.currentTime, this.duration);
        if (this.isPlaying) {
          this.onTimeUpdate?.(this.currentTime);
        }
      });
      this.mediaEl.addEventListener('play', () => {
        if (!this.usingMediaElement || this.advancingTrack) return;
        if (!this.isPlaying) {
          this.isPlaying = true;
          this.startLoop();
          this.onPlayStateChange?.(true);
        }
      });
      this.mediaEl.addEventListener('pause', () => {
        if (!this.usingMediaElement || this.advancingTrack || !this.mediaEl) return;
        if (performance.now() - this.lastLoadPerf < 1000) return;
        // Ignore browser pause event right at end of stream when `ended` fires immediately after
        if (this.mediaEl.ended) return;
        if (this.isPlaying) {
          this.isPlaying = false;
          this.stopLoop();
          this.onPlayStateChange?.(false);
        }
      });
      this.mediaEl.addEventListener('ended', () => {
        if (this.crossfadeOutFired) return;
        this.advancingTrack = true;
        this.isPlaying = false;
        this.onEnded?.();
      });
      this.mediaEl.addEventListener('error', () => {
        // If remote CDN lacks CORS headers, automatically fall back to direct non-CORS playback
        if (this.mediaEl && this.attemptedCorsAudio && this.mediaEl.src) {
          const src = this.mediaEl.src;
          this.attemptedCorsAudio = false;
          this.mediaCorsBypassed = true;
          this.mediaEl.removeAttribute('crossorigin');
          this.mediaEl.src = src;
          if (this.isPlaying) {
            void this.mediaEl.play().catch(() => {});
          }
        }
      });
    }

    if (IS_MOBILE_BROWSER) {
      // Keep native OS background playback active on iOS/Android without Web AudioContext suspension
      this.attemptedCorsAudio = false;
      this.mediaCorsBypassed = true;
      this.mediaEl.removeAttribute('crossorigin');
    } else {
      this.attemptedCorsAudio = true;
      this.mediaCorsBypassed = false;
      this.mediaEl.crossOrigin = 'anonymous';
    }
    this.mediaEl.src = url;
    this.applyEffectiveOutputVolume();

    if (!IS_MOBILE_BROWSER && this.ctx && !this.mediaSource) {
      try {
        this.mediaSource = this.ctx.createMediaElementSource(this.mediaEl);
        this.mediaSource.connect(this.getChainInput());
      } catch {
        this.mediaCorsBypassed = true;
      }
    }
  }

  play() {
    if (!this.currentTrack) return;
    this.isPlaying = true;

    if (this.usingYouTube) {
      youtubeBridge.play();
      return;
    }

    if (!this.usingMediaElement || !IS_MOBILE_BROWSER) {
      this.ensureContext();
    }
    this.lastTickPerf = performance.now();

    if (this.usingMediaElement && this.mediaEl) {
      void this.mediaEl.play().catch(() => {});
    }

    this.startLoop();
  }

  pause() {
    this.isPlaying = false;
    if (this.usingYouTube) {
      youtubeBridge.pause();
      return;
    }
    if (this.usingMediaElement && this.mediaEl) {
      this.mediaEl.pause();
    }
    this.stopLoop();
  }

  seek(seconds: number) {
    const clamped = Math.max(0, Math.min(seconds, this.duration));
    this.currentTime = clamped;
    this.lastStepIndex = -1;
    this.crossfadeOutFired = false;
    this.nextTrackFadeInPending = false;
    this.clearFadeInTimer();
    this.fadeMultiplier = 1;
    this.applyEffectiveOutputVolume();

    if (this.usingYouTube) {
      youtubeBridge.seekTo(clamped);
      this.onTimeUpdate?.(clamped);
      return;
    }

    if (this.usingMediaElement && this.mediaEl) {
      this.mediaEl.currentTime = clamped;
    }
    this.onTimeUpdate?.(this.currentTime);
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.clearFadeInTimer();
    this.fadeMultiplier = 1;
    this.applyEffectiveOutputVolume();
  }

  setCrossfadeSec(sec: number) {
    this.crossfadeSec = Math.max(0, Math.min(12, Math.round(sec)));
    if (this.crossfadeSec === 0) {
      this.clearFadeInTimer();
      this.fadeMultiplier = 1;
      this.applyEffectiveOutputVolume();
    }
  }

  getDspStatus(): {
    eqActive: boolean;
    sourceType: 'local' | 'audius' | 'youtube' | 'synth';
    detail: string;
  } {
    if (this.usingYouTube) {
      return {
        eqActive: false,
        sourceType: 'youtube',
        detail:
          'YouTube stream active: Volume, Crossfade & Sleep Timer work on all tracks; browser sandboxing restricts EQ on iframe audio.',
      };
    }
    if (this.usingMediaElement) {
      const isLocal = Boolean(this.currentTrack?.isLocalUpload);
      if (IS_MOBILE_BROWSER) {
        return {
          eqActive: false,
          sourceType: isLocal ? 'local' : 'audius',
          detail:
            'Mobile background audio active: native stream runs directly through OS audio so playback and lockscreen controls stay alive when minimized.',
        };
      }
      if (this.mediaCorsBypassed) {
        return {
          eqActive: false,
          sourceType: 'audius',
          detail:
            'Stream CORS restricted: Volume, Crossfade & Sleep Timer active; EQ disabled for this CDN.',
        };
      }
      return {
        eqActive: true,
        sourceType: isLocal ? 'local' : 'audius',
        detail: isLocal
          ? 'Live 10-band Web Audio DSP active on local audio file.'
          : 'Live 10-band Web Audio DSP active on Audius direct stream.',
      };
    }
    return {
      eqActive: true,
      sourceType: 'synth',
      detail: 'Web Audio DSP engine active.',
    };
  }

  setEqBand(index: number, gainDb: number) {
    this.eqGains[index] = gainDb;
    if (this.eqFilters[index] && this.ctx) {
      this.eqFilters[index].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.03);
    }
  }

  setAllEq(gains: number[]) {
    gains.forEach((g, idx) => this.setEqBand(idx, g));
  }

  setVocalLevel(level: number) {
    this.vocalLevel = Math.max(0, Math.min(1, level));
    this.applyVocalLevel();
  }

  private applyVocalLevel() {
    if (!this.vocalDipFilter || !this.ctx) return;
    const gainDb = (this.vocalLevel - 1) * 13;
    this.vocalDipFilter.gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.04);
  }

  setAudioMode(mode: AudioMode) {
    this.audioMode = mode;
    this.applyAudioModeDSP();
  }

  private applyAudioModeDSP() {
    if (!this.modeLowShelf || !this.modeHighShelf || !this.ctx) return;
    if (this.audioMode === 'HI-RES') {
      this.modeLowShelf.gain.setTargetAtTime(1.5, this.ctx.currentTime, 0.05);
      this.modeHighShelf.gain.setTargetAtTime(3.5, this.ctx.currentTime, 0.05);
    } else if (this.audioMode === 'SPATIAL') {
      this.modeLowShelf.gain.setTargetAtTime(2.5, this.ctx.currentTime, 0.05);
      this.modeHighShelf.gain.setTargetAtTime(5.0, this.ctx.currentTime, 0.05);
    } else {
      this.modeLowShelf.gain.setTargetAtTime(6.5, this.ctx.currentTime, 0.05);
      this.modeHighShelf.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.05);
    }
  }

  getDuration(): number {
    if (this.usingYouTube) {
      const d = youtubeBridge.getDuration();
      if (d > 0) this.duration = d;
    }
    return this.duration;
  }

  getFrequencyData(target: Uint8Array) {
    if (
      this.analyser &&
      this.isPlaying &&
      !this.usingYouTube &&
      !(this.usingMediaElement && this.mediaCorsBypassed)
    ) {
      this.analyser.getByteFrequencyData(target);
      return;
    }

    if (!this.isPlaying) {
      for (let i = 0; i < target.length; i++) {
        target[i] = Math.max(0, target[i] * 0.85);
      }
      return;
    }

    const t = performance.now() * 0.0045;
    for (let i = 0; i < target.length; i++) {
      const wave = Math.sin(t * 2.4 + i * 0.38) * 0.5 + 0.5;
      const bassBias = Math.max(0.22, 1 - i / target.length);
      target[i] = Math.floor(48 + wave * 180 * bassBias);
    }
  }

  private stopInternal() {
    this.isPlaying = false;
    this.clearFadeInTimer();
    this.stopLoop();
    if (this.mediaEl) {
      this.mediaEl.pause();
    }
  }

  private stopLoop() {
    if (this.schedulerId !== null) {
      cancelAnimationFrame(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private startLoop() {
    this.stopLoop();
    const tick = (now: number) => {
      if (!this.isPlaying || !this.currentTrack || this.usingYouTube) return;

      if (this.usingMediaElement && this.mediaEl) {
        this.currentTime = this.mediaEl.currentTime;
        if (Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0) {
          this.duration = this.mediaEl.duration;
        }
        this.handleCrossfadeTail(this.currentTime, this.duration);
        if (!this.isPlaying) return;
        this.onTimeUpdate?.(this.currentTime);
      } else {
        const dt = Math.min(0.1, (now - this.lastTickPerf) / 1000);
        this.lastTickPerf = now;
        this.currentTime += dt;

        if (this.currentTime >= this.duration) {
          this.currentTime = this.duration;
          this.onTimeUpdate?.(this.currentTime);
          this.isPlaying = false;
          this.onEnded?.();
          return;
        }

        this.triggerSynthForTime(this.currentTrack.synthConfig, this.currentTime);
        this.onTimeUpdate?.(this.currentTime);
      }

      this.schedulerId = requestAnimationFrame(tick);
    };

    this.lastTickPerf = performance.now();
    this.schedulerId = requestAnimationFrame(tick);
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private triggerSynthForTime(cfg: SynthConfig, timeSec: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const stepDuration = 60 / cfg.bpm / 4;
    const step = Math.floor(timeSec / stepDuration);
    if (step === this.lastStepIndex) return;
    this.lastStepIndex = step;

    const stepInBar = step % 16;
    const barIndex = Math.floor(step / 16) % cfg.chords.length;
    const chord = cfg.chords[barIndex];
    const now = this.ctx.currentTime;

    this.playGrooveStep(cfg.groove, stepInBar, now);

    if (stepInBar === 0) {
      this.playChord(
        chord.map((offset) => cfg.rootMidi + offset),
        stepDuration * 13,
        cfg.timbre,
        now
      );
    }

    if (
      stepInBar === 0 ||
      stepInBar === 6 ||
      stepInBar === 10 ||
      (cfg.groove === 'four-on-floor' && stepInBar % 4 === 2)
    ) {
      const bassNote = cfg.rootMidi - 12 + chord[0];
      this.playBass(bassNote, stepDuration * 3.2, now);
    }

    const melodyPattern = [0, -1, 2, -1, 4, 3, -1, 2, 5, -1, 4, 2, 1, -1, 3, -1];
    const scaleIdx = melodyPattern[(stepInBar + barIndex * 3) % melodyPattern.length];
    if (scaleIdx >= 0) {
      const octaveBoost = cfg.timbre === 'raga-sitar' ? 24 : 12;
      const semitone = cfg.scale[scaleIdx % cfg.scale.length];
      const leadMidi = cfg.rootMidi + octaveBoost + semitone;
      this.playLead(leadMidi, stepDuration * 1.9, cfg.timbre, now);
    }
  }

  private playChord(midis: number[], dur: number, timbre: SynthConfig['timbre'], startTime: number) {
    if (!this.ctx) return;
    const dest = this.getChainInput();
    const oscType: OscillatorType =
      timbre === 'synthwave-neon' || timbre === 'hyper-bass' ? 'sawtooth' : 'triangle';

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      timbre === 'lofi-rhodes' || timbre === 'midnight-jazz' ? 1400 : 2400,
      startTime
    );

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.065, startTime + 0.06);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    filter.connect(env);
    env.connect(dest);

    midis.forEach((m) => {
      const osc = this.ctx!.createOscillator();
      osc.type = oscType;
      osc.frequency.setValueAtTime(this.midiToFreq(m), startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    });
  }

  private playBass(midi: number, dur: number, startTime: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.midiToFreq(midi), startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.22, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(env);
    env.connect(this.getChainInput());
    osc.start(startTime);
    osc.stop(startTime + dur + 0.03);
  }

  private playLead(midi: number, dur: number, timbre: SynthConfig['timbre'], startTime: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = timbre === 'raga-sitar' ? 'sawtooth' : timbre === 'midnight-jazz' ? 'sine' : 'triangle';
    const freq = this.midiToFreq(midi);
    osc.frequency.setValueAtTime(freq, startTime);

    if (timbre === 'raga-sitar') {
      osc.frequency.setValueAtTime(freq * 0.96, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.055);
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(timbre === 'raga-sitar' ? 3200 : 2100, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.085, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.getChainInput());
    osc.start(startTime);
    osc.stop(startTime + dur + 0.03);
  }

  private playGrooveStep(groove: SynthConfig['groove'], step: number, now: number) {
    const kickSteps =
      groove === 'four-on-floor'
        ? [0, 4, 8, 12]
        : groove === 'breakbeat'
        ? [0, 3, 10]
        : groove === 'trap-bounce'
        ? [0, 6, 10]
        : [0, 5, 10];

    const snareSteps = groove === 'trap-bounce' ? [8] : [4, 12];

    if (kickSteps.includes(step)) this.playKick(now);
    if (snareSteps.includes(step)) this.playSnare(now, groove === 'tabla-fusion');
    if (step % 2 === 0 || (groove === 'trap-bounce' && (step === 13 || step === 14 || step === 15))) {
      this.playHat(now, step % 4 === 2 ? 0.06 : 0.025);
    }
  }

  private playKick(now: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.getChainInput());
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playSnare(now: number, isTablaRim: boolean) {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 0.11;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = isTablaRim ? 'bandpass' : 'highpass';
    filter.frequency.value = isTablaRim ? 980 : 1200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getChainInput());
    noise.start(now);
  }

  private playHat(now: number, level: number) {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 0.04;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getChainInput());
    noise.start(now);
  }
}

export const audioEngine = new RaagyaAudioEngine();
