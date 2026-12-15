import React, {useMemo} from 'react';
import {midiToPitch, pitchToMidi} from '../lib/musicTheory';

interface PianoKeyboardProps {
  activePitches: string[];
  transpose: number;
  startOctave?: number;
  octaveCount?: number;
  onPressKey: (pitch: string) => void;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_KEYS: Array<{offset: number; afterWhiteIndex: number}> = [
  {offset: 1, afterWhiteIndex: 0},
  {offset: 3, afterWhiteIndex: 1},
  {offset: 6, afterWhiteIndex: 3},
  {offset: 8, afterWhiteIndex: 4},
  {offset: 10, afterWhiteIndex: 5},
];

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  activePitches,
  transpose,
  startOctave = 3,
  octaveCount = 3,
  onPressKey,
}) => {
  const activeMidiSet = useMemo(() => {
    const set = new Set<number>();
    for (const p of activePitches) {
      const m = pitchToMidi(p);
      if (m !== null) set.add(m + transpose);
    }
    return set;
  }, [activePitches, transpose]);

  const {whiteKeys, blackKeys} = useMemo(() => {
    const whites: Array<{midi: number; label: string; isC: boolean}> = [];
    const blacks: Array<{midi: number; label: string; leftPercent: number}> = [];
    const totalWhites = octaveCount * 7;

    for (let oct = 0; oct < octaveCount; oct++) {
      const octaveNum = startOctave + oct;
      const baseMidi = (octaveNum + 1) * 12;

      WHITE_OFFSETS.forEach((off) => {
        const midi = baseMidi + off;
        whites.push({
          midi,
          label: midiToPitch(midi),
          isC: off === 0,
        });
      });

      BLACK_KEYS.forEach(({offset, afterWhiteIndex}) => {
        const midi = baseMidi + offset;
        const whiteGlobalIdx = oct * 7 + afterWhiteIndex;
        const leftPercent = ((whiteGlobalIdx + 0.68) / totalWhites) * 100;
        blacks.push({
          midi,
          label: midiToPitch(midi),
          leftPercent,
        });
      });
    }
    return {whiteKeys: whites, blackKeys: blacks};
  }, [octaveCount, startOctave]);

  const blackKeyWidthPct = (0.62 / (octaveCount * 7)) * 100;

  return (
    <div className="rounded-2xl border border-[#E6E3DC] bg-white p-3">
      <div className="mb-2 flex items-center justify-between text-xs text-[#66635C]">
        <span className="font-medium text-[#3A3834]">Audition Keyboard</span>
        <span className="font-mono tabular-nums">
          C{startOctave} – B{startOctave + octaveCount - 1}
        </span>
      </div>

      <div className="relative h-24 sm:h-28 w-full select-none overflow-hidden rounded-xl border border-[#D8D4CB] bg-[#171614]">
        {/* White keys */}
        <div className="flex h-full w-full">
          {whiteKeys.map((key) => {
            const isActive = activeMidiSet.has(key.midi);
            return (
              <button
                key={key.midi}
                type="button"
                onClick={() => onPressKey(key.label)}
                aria-label={`Play ${key.label}`}
                className={`relative flex-1 h-full border-r border-[#D8D4CB] last:border-r-0 flex items-end justify-center pb-1.5 transition-colors duration-75 cursor-pointer ${
                  isActive
                    ? 'bg-[#2451D6] text-white'
                    : 'bg-white text-[#8A857C] hover:bg-[#F3F1EC] active:bg-[#E7E4DC]'
                }`}
              >
                {key.isC && (
                  <span className="font-mono text-[10px] font-medium leading-none">
                    {key.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Black keys */}
        {blackKeys.map((key) => {
          const isActive = activeMidiSet.has(key.midi);
          return (
            <button
              key={key.midi}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPressKey(key.label);
              }}
              aria-label={`Play ${key.label}`}
              style={{
                left: `${key.leftPercent}%`,
                width: `${blackKeyWidthPct}%`,
              }}
              className={`absolute top-0 h-[60%] rounded-b-md border border-[#171614] transition-colors duration-75 cursor-pointer ${
                isActive
                  ? 'bg-[#4F7BFF] shadow-sm'
                  : 'bg-[#1F1E1C] hover:bg-[#32302D] active:bg-[#2451D6]'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
