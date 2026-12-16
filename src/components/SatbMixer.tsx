import React from 'react';
import {Headphones, RotateCcw, Volume2, VolumeX} from 'lucide-react';
import type {SatbMixState, SatbVoicePart, SatbVoices} from '../types/music';
import {isSatbPartAudible} from '../lib/audioEngine';
import {formatPitchLabel, transposePitch} from '../lib/musicTheory';

interface SatbMixerProps {
  mix: SatbMixState;
  currentVoices?: SatbVoices;
  transpose: number;
  onToggleSolo: (part: SatbVoicePart) => void;
  onToggleMute: (part: SatbVoicePart) => void;
  onResetMix: () => void;
  onAuditionPart: (part: SatbVoicePart) => void;
}

const PART_META: Array<{
  id: SatbVoicePart;
  label: string;
  short: string;
  clefNote: string;
  swatch: string;
}> = [
  {id: 'soprano', label: 'Soprano', short: 'S', clefNote: 'Treble · upper', swatch: '#2451D6'},
  {id: 'alto', label: 'Alto', short: 'A', clefNote: 'Treble · lower', swatch: '#2B6E4F'},
  {id: 'tenor', label: 'Tenor', short: 'T', clefNote: 'Bass · upper', swatch: '#B45309'},
  {id: 'bass', label: 'Bass', short: 'B', clefNote: 'Bass · lower', swatch: '#334155'},
];

export const SatbMixer: React.FC<SatbMixerProps> = ({
  mix,
  currentVoices,
  transpose,
  onToggleSolo,
  onToggleMute,
  onResetMix,
  onAuditionPart,
}) => {
  const isCustomMix = PART_META.some(
    ({id}) => mix[id].muted || mix[id].solo
  );

  return (
    <div className="rounded-2xl border border-[#E6E3DC] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#171614]">
            SATB Voice Mixer
          </h3>
          <p className="text-xs text-[#66635C]">
            Solo or mute individual vocal parts while rehearsing.
          </p>
        </div>

        {isCustomMix && (
          <button
            type="button"
            onClick={onResetMix}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3 py-1.5 text-xs font-medium text-[#171614] hover:bg-[#EFECE5] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>All Voices</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {PART_META.map(({id, label, clefNote, swatch}) => {
          const ctrl = mix[id];
          const audible = isSatbPartAudible(id, mix);
          const rawPitch = currentVoices?.[id];
          const pitchDisplay =
            rawPitch && rawPitch.toUpperCase() !== 'REST'
              ? formatPitchLabel(transposePitch(rawPitch, transpose))
              : '—';

          return (
            <div
              key={id}
              className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-opacity ${
                ctrl.solo
                  ? 'border-[#2451D6] bg-[#2451D6]/[0.04]'
                  : 'border-[#E6E3DC] bg-[#FAF9F6]'
              } ${audible ? 'opacity-100' : 'opacity-55'}`}
            >
              <button
                type="button"
                onClick={() => onAuditionPart(id)}
                className="flex items-start justify-between gap-2 text-left cursor-pointer"
                title={`Audition ${label} pitch`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{backgroundColor: swatch}}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[#171614] truncate">
                      {label}
                    </span>
                  </div>
                  <span className="mt-0.5 block text-[11px] text-[#7A766E]">
                    {clefNote}
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold text-[#171614] tabular-nums shrink-0">
                  {pitchDisplay}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleSolo(id)}
                  aria-pressed={ctrl.solo}
                  aria-label={`Solo ${label}`}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    ctrl.solo
                      ? 'bg-[#2451D6] text-white'
                      : 'border border-[#E2DFD7] bg-white text-[#3A3834] hover:bg-[#F1EFE9]'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>Solo</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleMute(id)}
                  aria-pressed={ctrl.muted}
                  aria-label={`Mute ${label}`}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    ctrl.muted
                      ? 'bg-[#171614] text-white'
                      : 'border border-[#E2DFD7] bg-white text-[#3A3834] hover:bg-[#F1EFE9]'
                  }`}
                >
                  {ctrl.muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>Mute</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
