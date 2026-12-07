import React from 'react';
import { Clock, SlidersHorizontal, Sparkles, Volume2, X } from 'lucide-react';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../data/catalog';
import { AudioMode } from '../types/music';

interface EqualizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  eqGains: number[];
  onChangeBand: (index: number, db: number) => void;
  onApplyPreset: (gains: number[]) => void;
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  crossfadeSec: number;
  onChangeCrossfade: (sec: number) => void;
  sleepMinutes: number | null;
  onSetSleepTimer: (mins: number | null) => void;
  dspStatus: {
    eqActive: boolean;
    sourceType: 'local' | 'audius' | 'youtube' | 'synth';
    detail: string;
  };
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  isOpen,
  onClose,
  eqGains,
  onChangeBand,
  onApplyPreset,
  audioMode,
  onChangeAudioMode,
  crossfadeSec,
  onChangeCrossfade,
  sleepMinutes,
  onSetSleepTimer,
  dspStatus,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4">
      <div className="relative w-full max-w-2xl rounded-3xl glass-panel-dark border border-white/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#E12D39]" />
            <span className="text-sm font-semibold tracking-wide text-white">
              Equalizer, Crossfade &amp; Playback Controls
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Honest Live DSP Status Indicator */}
          <div
            className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl border text-sm ${
              dspStatus.eqActive
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-white/[0.04] border-white/15 text-white/75'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                dspStatus.eqActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span>{dspStatus.detail}</span>
          </div>

          {/* Output Shelf Profile */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-sm text-white/55">
              <Sparkles className="w-3.5 h-3.5 text-[#E4D8C6]" />
              Web Audio Tone Profile
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'HI-RES', label: 'Balanced Air', desc: '+1.5dB sub • +3.5dB highs' },
                  { id: 'SPATIAL', label: 'Bright Presence', desc: '+2.5dB sub • +5dB treble' },
                  { id: 'CLUB_BASS', label: 'Warm Bass', desc: '+6.5dB sub • +1dB highs' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChangeAudioMode(m.id)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    audioMode === m.id
                      ? 'border-white/50 bg-white/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">{m.label}</div>
                  <div className="text-sm text-white/55 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* EQ Presets */}
          <div className="space-y-2">
            <span className="text-sm text-white/55">Sound Presets</span>
            <div className="flex flex-wrap gap-2">
              {EQ_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => onApplyPreset(preset.gains)}
                  className="px-3.5 py-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white hover:text-[#111216] text-sm font-medium transition cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* 10-Band EQ Sliders */}
          <div className="p-4 rounded-2xl border border-white/10 bg-black/35">
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 items-end">
              {EQ_FREQUENCIES.map((freq, idx) => {
                const val = eqGains[idx] ?? 0;
                const label = freq >= 1000 ? `${freq / 1000}K` : `${freq}`;
                return (
                  <div key={freq} className="flex flex-col items-center gap-2">
                    <span className="font-mono-clean text-sm text-white/80">
                      {val > 0 ? `+${val}` : val}dB
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={val}
                      onChange={(e) => onChangeBand(idx, Number(e.target.value))}
                      className="lux-slider w-20 -rotate-90 my-8"
                    />
                    <span className="font-mono-clean text-sm text-white/45">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Crossfade & Sleep Timer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 text-white/80">
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  Smooth Crossfade
                </span>
                <span className="font-mono-clean text-white font-semibold">
                  {crossfadeSec === 0 ? 'Off' : `${crossfadeSec}s`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={crossfadeSec}
                onChange={(e) => onChangeCrossfade(Number(e.target.value))}
                className="w-full lux-slider"
              />
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 text-white/80">
                  <Clock className="w-3.5 h-3.5 text-[#E12D39]" />
                  Sleep Timer
                </span>
                <span className="font-mono-clean text-[#E12D39] font-semibold">
                  {sleepMinutes ? `${sleepMinutes}m` : 'Off'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[null, 5, 15, 30, 60].map((m) => (
                  <button
                    key={String(m)}
                    onClick={() => onSetSleepTimer(m)}
                    className={`px-3 py-1 rounded-full text-sm cursor-pointer transition ${
                      sleepMinutes === m
                        ? 'bg-white text-[#111216] font-semibold'
                        : 'bg-white/5 text-white/65 hover:bg-white/15'
                    }`}
                  >
                    {m === null ? 'Off' : `${m}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
