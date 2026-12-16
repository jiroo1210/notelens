import React from 'react';
import {
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type {InstrumentVoice} from '../types/music';
import {formatTimeMMSS} from '../lib/musicTheory';

interface PlaybackControlsProps {
  isPlaying: boolean;
  canPlay: boolean;
  tempo: number;
  voice: InstrumentVoice;
  transpose: number;
  loop: boolean;
  metronome: boolean;
  showNoteLabels: boolean;
  totalDurationSec: number;
  activeNoteNumber: number | null;
  totalNotes: number;
  onTogglePlay: () => void;
  onStop: () => void;
  onRestart: () => void;
  onTempoChange: (bpm: number) => void;
  onVoiceChange: (voice: InstrumentVoice) => void;
  onTransposeChange: (semitones: number) => void;
  onLoopToggle: () => void;
  onMetronomeToggle: () => void;
  onToggleNoteLabels: () => void;
}

const VOICES: Array<{id: InstrumentVoice; label: string}> = [
  {id: 'piano', label: 'Grand Piano'},
  {id: 'choir', label: 'Choir Ensemble'},
  {id: 'guitar', label: 'Acoustic Guitar'},
  {id: 'flute', label: 'Concert Flute'},
  {id: 'strings', label: 'Warm Strings'},
  {id: 'marimba', label: 'Marimba'},
];

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  isPlaying,
  canPlay,
  tempo,
  voice,
  transpose,
  loop,
  metronome,
  showNoteLabels,
  totalDurationSec,
  activeNoteNumber,
  totalNotes,
  onTogglePlay,
  onStop,
  onRestart,
  onTempoChange,
  onVoiceChange,
  onTransposeChange,
  onLoopToggle,
  onMetronomeToggle,
  onToggleNoteLabels,
}) => {
  return (
    <div className="rounded-2xl border border-[#E6E3DC] bg-white p-4 sm:p-5 flex flex-col gap-5">
      {/* Primary Transport Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!canPlay}
            className="inline-flex min-h-[48px] min-w-[128px] items-center justify-center gap-2.5 rounded-xl bg-[#2451D6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D44B8] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play Notes'}</span>
          </button>

          <button
            type="button"
            onClick={onStop}
            disabled={!isPlaying}
            aria-label="Stop playback"
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] transition cursor-pointer disabled:opacity-40"
          >
            <Square className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            disabled={!canPlay}
            aria-label="Restart from beginning"
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] transition cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Tabular Progress & Toggle Actions */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-[#66635C] tabular-nums pr-1">
            {activeNoteNumber !== null ? `${activeNoteNumber}/${totalNotes}` : `${totalNotes} notes`}
            {' · '}
            {formatTimeMMSS(totalDurationSec)}
          </span>

          <button
            type="button"
            onClick={onLoopToggle}
            aria-pressed={loop}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
              loop
                ? 'bg-[#171614] text-white'
                : 'border border-[#E6E3DC] bg-[#F8F7F4] text-[#4A4843] hover:bg-[#EFECE5]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>Loop</span>
          </button>

          <button
            type="button"
            onClick={onMetronomeToggle}
            aria-pressed={metronome}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
              metronome
                ? 'bg-[#171614] text-white'
                : 'border border-[#E6E3DC] bg-[#F8F7F4] text-[#4A4843] hover:bg-[#EFECE5]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Click</span>
          </button>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px w-full bg-[#EFECE5]" />

      {/* Instrument, Tempo, and Transpose Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        {/* Instrument Voice */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="instrument-voice"
            className="text-xs font-medium text-[#66635C]"
          >
            Instrument
          </label>
          <select
            id="instrument-voice"
            value={voice}
            onChange={(e) => onVoiceChange(e.target.value as InstrumentVoice)}
            className="h-11 w-full rounded-xl border border-[#E6E3DC] bg-[#F8F7F4] px-3 text-sm font-medium text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2451D6]/30"
          >
            {VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* Tempo BPM Slider */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="tempo-slider" className="font-medium text-[#66635C]">
              Tempo
            </label>
            <span className="font-mono font-semibold text-[#171614] tabular-nums">
              {tempo} BPM
            </span>
          </div>
          <div className="flex h-11 items-center gap-2">
            <input
              id="tempo-slider"
              type="range"
              min={45}
              max={190}
              step={2}
              value={tempo}
              onChange={(e) => onTempoChange(Number(e.target.value))}
              className="w-full accent-[#2451D6] cursor-pointer"
            />
          </div>
        </div>

        {/* Transpose Semitones & Labels */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#66635C]">Transpose</span>
            <button
              type="button"
              onClick={onToggleNoteLabels}
              className="font-medium text-[#2451D6] hover:underline cursor-pointer"
            >
              {showNoteLabels ? 'Hide note names' : 'Show note names'}
            </button>
          </div>
          <div className="flex h-11 items-center justify-between rounded-xl border border-[#E6E3DC] bg-[#F8F7F4] px-1.5">
            <button
              type="button"
              onClick={() => onTransposeChange(Math.max(-12, transpose - 1))}
              aria-label="Transpose down one semitone"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#171614] hover:bg-white transition cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs font-semibold text-[#171614] tabular-nums">
              {transpose > 0 ? `+${transpose} st` : transpose === 0 ? 'Original' : `${transpose} st`}
            </span>
            <button
              type="button"
              onClick={() => onTransposeChange(Math.min(12, transpose + 1))}
              aria-label="Transpose up one semitone"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#171614] hover:bg-white transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
