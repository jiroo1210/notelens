import React, {useEffect, useMemo, useRef} from 'react';
import type {
  ClefType,
  MusicNote,
  NoteDuration,
  SatbMixState,
  SatbVoicePart,
} from '../types/music';
import {DEFAULT_SATB_MIX} from '../types/music';
import {isSatbPartAudible} from '../lib/audioEngine';
import {
  DURATION_LABELS,
  durationToBeats,
  formatPitchLabel,
  getStaffStep,
  parseBeatsPerMeasure,
  parsePitch,
  transposePitch,
} from '../lib/musicTheory';
import {ArrowDown, ArrowUp, Trash2} from 'lucide-react';

interface SheetStaffProps {
  notes: MusicNote[];
  clef: ClefType;
  timeSignature: string;
  activeNoteIndex: number | null;
  selectedNoteIndex: number | null;
  transpose: number;
  showNoteLabels: boolean;
  satbMix?: SatbMixState;
  onSelectNote: (index: number) => void;
  onUpdateNote: (index: number, updated: Partial<MusicNote>) => void;
  onDeleteNote: (index: number) => void;
}

const DURATIONS: NoteDuration[] = [
  'whole',
  'dotted-half',
  'half',
  'dotted-quarter',
  'quarter',
  'eighth',
  'sixteenth',
];

const VOICE_COLORS: Record<SatbVoicePart, string> = {
  soprano: '#171614',
  alto: '#2B6E4F',
  tenor: '#B45309',
  bass: '#1E3A5F',
};

const VOICE_LABELS: Array<{id: SatbVoicePart; short: string; name: string}> = [
  {id: 'soprano', short: 'S', name: 'Soprano'},
  {id: 'alto', short: 'A', name: 'Alto'},
  {id: 'tenor', short: 'T', name: 'Tenor'},
  {id: 'bass', short: 'B', name: 'Bass'},
];

export const SheetStaff: React.FC<SheetStaffProps> = ({
  notes,
  clef,
  timeSignature,
  activeNoteIndex,
  selectedNoteIndex,
  transpose,
  showNoteLabels,
  satbMix = DEFAULT_SATB_MIX,
  onSelectNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isSatb = clef === 'satb';

  const lineSpacing = 14;
  const trebleTop = 56;
  const trebleBottom = trebleTop + lineSpacing * 4; // 112
  const bassTop = isSatb ? 176 : trebleTop;
  const bassBottom = bassTop + lineSpacing * 4; // 232 for SATB
  const svgHeight = isSatb ? 304 : 190;

  const leftMargin = 22;
  const headerWidth = 92;
  const noteSlotWidth = isSatb ? 62 : 54;

  const beatsPerMeasure = useMemo(
    () => parseBeatsPerMeasure(timeSignature),
    [timeSignature]
  );

  const layout = useMemo(() => {
    const items: Array<{
      index: number;
      note: MusicNote;
      x: number;
      barlineAfterX: number | null;
      measureStartNumber: number | null;
    }> = [];

    let cursorX = leftMargin + headerWidth;
    let beatAcc = 0;
    let measureNum = 1;

    notes.forEach((note, index) => {
      const isMeasureStart = beatAcc < 0.01;
      const x = cursorX + noteSlotWidth * 0.5;
      beatAcc += durationToBeats(note.duration);

      let barlineAfterX: number | null = null;
      if (beatAcc >= beatsPerMeasure - 0.01 && index < notes.length - 1) {
        barlineAfterX = cursorX + noteSlotWidth;
        cursorX += noteSlotWidth + 14;
        beatAcc = 0;
        measureNum += 1;
      } else {
        cursorX += noteSlotWidth;
      }

      items.push({
        index,
        note,
        x,
        barlineAfterX,
        measureStartNumber: isMeasureStart ? measureNum : null,
      });
    });

    const totalWidth = Math.max(560, cursorX + 36);
    return {items, totalWidth};
  }, [beatsPerMeasure, noteSlotWidth, notes]);

  useEffect(() => {
    if (activeNoteIndex === null || !scrollContainerRef.current) return;
    const item = layout.items[activeNoteIndex];
    if (!item) return;

    const container = scrollContainerRef.current;
    const targetScroll = item.x - container.clientWidth * 0.38;
    container.scrollTo({
      left: Math.max(0, targetScroll),
      behavior: 'smooth',
    });
  }, [activeNoteIndex, layout.items]);

  const [timeNum, timeDen] = timeSignature.split('/');
  const selectedNote =
    selectedNoteIndex !== null && notes[selectedNoteIndex]
      ? notes[selectedNoteIndex]
      : null;

  const renderNoteHead = (
    pitch: string,
    duration: NoteDuration,
    targetClef: 'treble' | 'bass',
    staffBottomY: number,
    x: number,
    color: string,
    keySuffix: string,
    opacity = 1
  ) => {
    const displayPitch = transposePitch(pitch, transpose);
    const step = getStaffStep(displayPitch, targetClef);
    const y = staffBottomY - step * (lineSpacing / 2);
    const parsed = parsePitch(displayPitch);
    const isHollow =
      duration === 'whole' || duration === 'half' || duration === 'dotted-half';

    const ledgerSteps: number[] = [];
    if (step <= -2) {
      for (let s = -2; s >= step; s -= 2) ledgerSteps.push(s);
    } else if (step >= 10) {
      for (let s = 10; s <= step; s += 2) ledgerSteps.push(s);
    }

    return (
      <g key={keySuffix} opacity={opacity}>
        {ledgerSteps.map((s) => {
          const ly = staffBottomY - s * (lineSpacing / 2);
          return (
            <line
              key={`l-${s}`}
              x1={x - 13}
              y1={ly}
              x2={x + 13}
              y2={ly}
              stroke="#2C2A27"
              strokeWidth="1.4"
            />
          );
        })}

        {parsed?.accidental && (
          <text
            x={x - 12}
            y={y + 5}
            textAnchor="end"
            fontSize="15"
            fontWeight="600"
            fill={color}
          >
            {parsed.accidental === '#' ? '♯' : '♭'}
          </text>
        )}

        <ellipse
          cx={x}
          cy={y}
          rx={7.0}
          ry={4.9}
          transform={`rotate(-18 ${x} ${y})`}
          fill={isHollow ? '#FFFFFF' : color}
          stroke={color}
          strokeWidth={isHollow ? 2.1 : 1.2}
        />

        {(duration === 'dotted-half' || duration === 'dotted-quarter') && (
          <circle
            cx={x + 12}
            cy={step % 2 === 0 ? y - 3.5 : y}
            r={2.2}
            fill={color}
          />
        )}
      </g>
    );
  };

  const renderSatbVoice = (
    pitch: string | undefined,
    part: SatbVoicePart,
    duration: NoteDuration,
    x: number,
    isActive: boolean,
    isSelected: boolean,
    keyPrefix: string
  ) => {
    if (!pitch || pitch.toUpperCase() === 'REST') return null;

    const targetClef: 'treble' | 'bass' =
      part === 'soprano' || part === 'alto' ? 'treble' : 'bass';
    const staffBottomY = targetClef === 'treble' ? trebleBottom : bassBottom;
    const stemUp = part === 'soprano' || part === 'tenor';
    const audible = isSatbPartAudible(part, satbMix);
    const opacity = audible ? 1 : 0.22;

    const color = isActive
      ? '#2451D6'
      : isSelected
        ? '#C87D18'
        : VOICE_COLORS[part];

    const displayPitch = transposePitch(pitch, transpose);
    const step = getStaffStep(displayPitch, targetClef);
    const y = staffBottomY - step * (lineSpacing / 2);
    const stemX = stemUp ? x + 6.4 : x - 6.4;
    const stemEndY = stemUp ? y - 33 : y + 33;

    return (
      <g key={`${keyPrefix}-${part}`} opacity={opacity}>
        {duration !== 'whole' && (
          <g>
            <line
              x1={stemX}
              y1={y}
              x2={stemX}
              y2={stemEndY}
              stroke={color}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            {(duration === 'eighth' || duration === 'sixteenth') && (
              <path
                d={
                  stemUp
                    ? `M ${stemX} ${stemEndY} C ${stemX + 9} ${stemEndY + 5}, ${stemX + 11} ${stemEndY + 12}, ${stemX + 5} ${stemEndY + 18}`
                    : `M ${stemX} ${stemEndY} C ${stemX + 9} ${stemEndY - 5}, ${stemX + 11} ${stemEndY - 12}, ${stemX + 5} ${stemEndY - 18}`
                }
                fill="none"
                stroke={color}
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            )}
          </g>
        )}
        {renderNoteHead(pitch, duration, targetClef, staffBottomY, x, color, `${keyPrefix}-${part}-head`, 1)}
      </g>
    );
  };

  if (notes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E6E3DC] bg-white px-6 py-12 text-center">
        <p className="font-display text-lg font-medium text-[#171614]">
          No notes loaded yet
        </p>
        <p className="mt-1 text-sm text-[#66635C]">
          Scan a sheet music page with the camera or open a piece from the library.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={scrollContainerRef}
        className="w-full overflow-x-auto rounded-2xl border border-[#E6E3DC] bg-white"
      >
        <svg
          width={layout.totalWidth}
          height={svgHeight}
          viewBox={`0 0 ${layout.totalWidth} ${svgHeight}`}
          role="img"
          aria-label={isSatb ? 'Interactive SATB grand staff notation' : 'Interactive musical staff notation'}
          className="block select-none"
        >
          {/* Upper staff lines (Treble for SATB/treble, Bass for bass-only) */}
          {[0, 1, 2, 3, 4].map((i) => {
            const y = trebleTop + i * lineSpacing;
            return (
              <line
                key={`top-${i}`}
                x1={leftMargin}
                y1={y}
                x2={layout.totalWidth - 20}
                y2={y}
                stroke="#3A3834"
                strokeWidth="1.2"
              />
            );
          })}

          {/* Lower Bass staff lines for SATB Grand Staff */}
          {isSatb &&
            [0, 1, 2, 3, 4].map((i) => {
              const y = bassTop + i * lineSpacing;
              return (
                <line
                  key={`bot-${i}`}
                  x1={leftMargin}
                  y1={y}
                  x2={layout.totalWidth - 20}
                  y2={y}
                  stroke="#3A3834"
                  strokeWidth="1.2"
                />
              );
            })}

          {/* Opening & closing barlines (continuous across grand staff for SATB) */}
          <line
            x1={leftMargin}
            y1={trebleTop}
            x2={leftMargin}
            y2={isSatb ? bassBottom : trebleBottom}
            stroke="#171614"
            strokeWidth={isSatb ? '2.6' : '2'}
          />
          {isSatb && (
            <path
              d={`M ${leftMargin - 3} ${trebleTop - 2} L ${leftMargin - 8} ${trebleTop - 2} L ${leftMargin - 8} ${bassBottom + 2} L ${leftMargin - 3} ${bassBottom + 2}`}
              fill="none"
              stroke="#171614"
              strokeWidth="2.2"
            />
          )}
          <line
            x1={layout.totalWidth - 25}
            y1={trebleTop}
            x2={layout.totalWidth - 25}
            y2={isSatb ? bassBottom : trebleBottom}
            stroke="#171614"
            strokeWidth="1.4"
          />
          <line
            x1={layout.totalWidth - 20}
            y1={trebleTop}
            x2={layout.totalWidth - 20}
            y2={isSatb ? bassBottom : trebleBottom}
            stroke="#171614"
            strokeWidth="3.2"
          />

          {/* Clef glyph(s) */}
          <text
            x={leftMargin + 8}
            y={clef === 'bass' ? trebleTop + 44 : trebleTop + 48}
            fontSize={clef === 'bass' ? '52' : '62'}
            fill="#171614"
            fontFamily="Georgia, serif"
          >
            {clef === 'bass' ? '𝄢' : '𝄞'}
          </text>
          {isSatb && (
            <text
              x={leftMargin + 8}
              y={bassTop + 44}
              fontSize="52"
              fill="#171614"
              fontFamily="Georgia, serif"
            >
              𝄢
            </text>
          )}

          {/* Time signature */}
          <text
            x={leftMargin + 64}
            y={trebleTop + 23}
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fill="#171614"
            fontFamily="Fraunces, Georgia, serif"
          >
            {timeNum || '4'}
          </text>
          <text
            x={leftMargin + 64}
            y={trebleTop + 49}
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fill="#171614"
            fontFamily="Fraunces, Georgia, serif"
          >
            {timeDen || '4'}
          </text>
          {isSatb && (
            <>
              <text
                x={leftMargin + 64}
                y={bassTop + 23}
                textAnchor="middle"
                fontSize="22"
                fontWeight="700"
                fill="#171614"
                fontFamily="Fraunces, Georgia, serif"
              >
                {timeNum || '4'}
              </text>
              <text
                x={leftMargin + 64}
                y={bassTop + 49}
                textAnchor="middle"
                fontSize="22"
                fontWeight="700"
                fill="#171614"
                fontFamily="Fraunces, Georgia, serif"
              >
                {timeDen || '4'}
              </text>
            </>
          )}

          {/* Notes / Beats & barlines */}
          {layout.items.map(({index, note, x, barlineAfterX, measureStartNumber}) => {
            const isActive = activeNoteIndex === index;
            const isSelected = selectedNoteIndex === index;

            if (isSatb && note.voices) {
              const v = note.voices;
              const allRest =
                (!v.soprano || v.soprano === 'REST') &&
                (!v.alto || v.alto === 'REST') &&
                (!v.tenor || v.tenor === 'REST') &&
                (!v.bass || v.bass === 'REST');

              return (
                <g
                  key={note.id}
                  onClick={() => onSelectNote(index)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Beat ${index + 1}: Soprano ${v.soprano || 'rest'}, Alto ${v.alto || 'rest'}, Tenor ${v.tenor || 'rest'}, Bass ${v.bass || 'rest'}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNote(index);
                    }
                  }}
                >
                  {measureStartNumber !== null && (
                    <text
                      x={x - 20}
                      y={trebleTop - 18}
                      fontSize="10"
                      fill="#8A857C"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {measureStartNumber}
                    </text>
                  )}

                  {(isActive || isSelected) && (
                    <rect
                      x={x - 24}
                      y={22}
                      width={48}
                      height={svgHeight - 36}
                      rx={10}
                      fill={
                        isActive
                          ? 'rgba(36, 81, 214, 0.10)'
                          : 'rgba(200, 125, 24, 0.10)'
                      }
                    />
                  )}

                  <rect x={x - 28} y={14} width={56} height={svgHeight - 20} fill="transparent" />

                  {allRest ? (
                    <>
                      <text x={x} y={trebleTop + 37} textAnchor="middle" fontSize="26" fill="#171614" fontFamily="Georgia, serif">
                        𝄽
                      </text>
                      <text x={x} y={bassTop + 37} textAnchor="middle" fontSize="26" fill="#171614" fontFamily="Georgia, serif">
                        𝄽
                      </text>
                    </>
                  ) : (
                    <>
                      {renderSatbVoice(v.soprano, 'soprano', note.duration, x, isActive, isSelected, note.id)}
                      {renderSatbVoice(v.alto, 'alto', note.duration, x, isActive, isSelected, note.id)}
                      {renderSatbVoice(v.tenor, 'tenor', note.duration, x, isActive, isSelected, note.id)}
                      {renderSatbVoice(v.bass, 'bass', note.duration, x, isActive, isSelected, note.id)}
                    </>
                  )}

                  {/* Lyric syllable centered between treble & bass staves */}
                  {note.lyric && (
                    <text
                      x={x}
                      y={trebleBottom + 36}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={isActive ? '600' : '400'}
                      fill={isActive ? '#2451D6' : '#3A3834'}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {note.lyric}
                    </text>
                  )}

                  {/* Compact S/B pitch hints below bass staff */}
                  {showNoteLabels && (
                    <text
                      x={x}
                      y={svgHeight - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isActive ? '600' : '500'}
                      fill={isActive ? '#2451D6' : '#7A766E'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {v.soprano && v.soprano !== 'REST'
                        ? formatPitchLabel(transposePitch(v.soprano, transpose))
                        : '—'}
                    </text>
                  )}

                  {barlineAfterX !== null && (
                    <line
                      x1={barlineAfterX}
                      y1={trebleTop}
                      x2={barlineAfterX}
                      y2={bassBottom}
                      stroke="#6B6760"
                      strokeWidth="1.2"
                    />
                  )}
                </g>
              );
            }

            // Standard single-staff rendering
            const isRest = note.pitch.toUpperCase() === 'REST';
            const noteColor = isActive
              ? '#2451D6'
              : isSelected
                ? '#C87D18'
                : '#171614';

            const singleClef: 'treble' | 'bass' = clef === 'bass' ? 'bass' : 'treble';
            const allPitches = isRest
              ? []
              : Array.from(new Set([note.pitch, ...(note.chord ?? [])])).filter(
                  (p) => p.toUpperCase() !== 'REST'
                );

            const steps = allPitches.map((p) =>
              getStaffStep(transposePitch(p, transpose), singleClef)
            );
            const minStep = steps.length ? Math.min(...steps) : 4;
            const maxStep = steps.length ? Math.max(...steps) : 4;
            const avgStep = steps.length ? (minStep + maxStep) / 2 : 4;
            const stemUp = avgStep < 4;

            const lowestY = trebleBottom - minStep * (lineSpacing / 2);
            const highestY = trebleBottom - maxStep * (lineSpacing / 2);
            const stemX = stemUp ? x + 6.5 : x - 6.5;
            const stemStartY = stemUp ? lowestY : highestY;
            const stemEndY = stemUp ? highestY - 36 : lowestY + 36;

            return (
              <g
                key={note.id}
                onClick={() => onSelectNote(index)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Note ${index + 1}: ${
                  isRest ? 'Rest' : formatPitchLabel(transposePitch(note.pitch, transpose))
                }, ${DURATION_LABELS[note.duration]}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNote(index);
                  }
                }}
              >
                {measureStartNumber !== null && (
                  <text
                    x={x - 18}
                    y={trebleTop - 16}
                    fontSize="10"
                    fill="#8A857C"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {measureStartNumber}
                  </text>
                )}

                {(isActive || isSelected) && (
                  <rect
                    x={x - 20}
                    y={26}
                    width={40}
                    height={146}
                    rx={10}
                    fill={isActive ? 'rgba(36, 81, 214, 0.11)' : 'rgba(200, 125, 24, 0.10)'}
                  />
                )}

                <rect x={x - 24} y={16} width={48} height={162} fill="transparent" />

                {isRest ? (
                  <text
                    x={x}
                    y={trebleTop + 37}
                    textAnchor="middle"
                    fontSize="28"
                    fill={noteColor}
                    fontFamily="Georgia, serif"
                  >
                    {note.duration === 'eighth' || note.duration === 'sixteenth'
                      ? '𝄾'
                      : '𝄽'}
                  </text>
                ) : (
                  <>
                    {note.duration !== 'whole' && (
                      <g>
                        <line
                          x1={stemX}
                          y1={stemStartY}
                          x2={stemX}
                          y2={stemEndY}
                          stroke={noteColor}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        {(note.duration === 'eighth' || note.duration === 'sixteenth') && (
                          <path
                            d={
                              stemUp
                                ? `M ${stemX} ${stemEndY} C ${stemX + 10} ${stemEndY + 6}, ${stemX + 12} ${stemEndY + 14}, ${stemX + 5} ${stemEndY + 21}`
                                : `M ${stemX} ${stemEndY} C ${stemX + 10} ${stemEndY - 6}, ${stemX + 12} ${stemEndY - 14}, ${stemX + 5} ${stemEndY - 21}`
                            }
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                        {note.duration === 'sixteenth' && (
                          <path
                            d={
                              stemUp
                                ? `M ${stemX} ${stemEndY + 7} C ${stemX + 10} ${stemEndY + 13}, ${stemX + 12} ${stemEndY + 21}, ${stemX + 5} ${stemEndY + 28}`
                                : `M ${stemX} ${stemEndY - 7} C ${stemX + 10} ${stemEndY - 13}, ${stemX + 12} ${stemEndY - 21}, ${stemX + 5} ${stemEndY - 28}`
                            }
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                      </g>
                    )}

                    {allPitches.map((p, pIdx) =>
                      renderNoteHead(
                        p,
                        note.duration,
                        singleClef,
                        trebleBottom,
                        x,
                        noteColor,
                        `${note.id}-${pIdx}`
                      )
                    )}
                  </>
                )}

                {showNoteLabels && (
                  <text
                    x={x}
                    y={svgHeight - 16}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isActive ? '600' : '500'}
                    fill={isActive ? '#2451D6' : '#66635C'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isRest ? '—' : formatPitchLabel(transposePitch(note.pitch, transpose))}
                  </text>
                )}

                {barlineAfterX !== null && (
                  <line
                    x1={barlineAfterX}
                    y1={trebleTop}
                    x2={barlineAfterX}
                    y2={trebleBottom}
                    stroke="#6B6760"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inline Note / SATB Beat Fine-Tuner Bar */}
      {selectedNote && selectedNoteIndex !== null && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#E6E3DC] bg-white px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#171614] tabular-nums">
                {isSatb ? `Beat #${selectedNoteIndex + 1}` : `Note #${selectedNoteIndex + 1}`}
              </span>
              {!isSatb && (
                <>
                  <span className="text-[#9A958C]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#2451D6]">
                    {selectedNote.pitch.toUpperCase() === 'REST'
                      ? 'Rest'
                      : formatPitchLabel(transposePitch(selectedNote.pitch, transpose))}
                  </span>
                </>
              )}
              {selectedNote.lyric && (
                <>
                  <span className="text-[#9A958C]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs italic text-[#5C5952]">
                    &ldquo;{selectedNote.lyric}&rdquo;
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isSatb && selectedNote.pitch.toUpperCase() !== 'REST' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNote(selectedNoteIndex, {
                        pitch: transposePitch(selectedNote.pitch, -1),
                      })
                    }
                    aria-label="Lower note by one semitone"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNote(selectedNoteIndex, {
                        pitch: transposePitch(selectedNote.pitch, 1),
                      })
                    }
                    aria-label="Raise note by one semitone"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
              )}

              <select
                aria-label="Note duration"
                value={selectedNote.duration}
                onChange={(e) =>
                  onUpdateNote(selectedNoteIndex, {
                    duration: e.target.value as NoteDuration,
                  })
                }
                className="h-10 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-2.5 text-xs font-medium text-[#171614]"
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {DURATION_LABELS[d]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onDeleteNote(selectedNoteIndex)}
                aria-label="Remove beat"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#9E2A2B] hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Individual S/A/T/B pitch nudgers when editing an SATB beat */}
          {isSatb && selectedNote.voices && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#EFECE5] pt-2.5">
              {VOICE_LABELS.map(({id, name}) => {
                const rawPitch = selectedNote.voices?.[id] || 'REST';
                const isRest = rawPitch.toUpperCase() === 'REST';
                const nudgeVoice = (delta: number) => {
                  const nextPitch = isRest
                    ? id === 'soprano'
                      ? 'G4'
                      : id === 'alto'
                        ? 'D4'
                        : id === 'tenor'
                          ? 'G3'
                          : 'G2'
                    : transposePitch(rawPitch, delta);
                  const nextVoices = {...selectedNote.voices, [id]: nextPitch};
                  onUpdateNote(selectedNoteIndex, {
                    voices: nextVoices,
                    pitch:
                      nextVoices.soprano && nextVoices.soprano !== 'REST'
                        ? nextVoices.soprano
                        : selectedNote.pitch,
                  });
                };

                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-1 rounded-lg border border-[#E6E3DC] bg-[#FAF9F6] px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="block text-[11px] font-medium text-[#66635C]">
                        {name}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#171614] tabular-nums">
                        {isRest ? 'Rest' : formatPitchLabel(transposePitch(rawPitch, transpose))}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => nudgeVoice(-1)}
                        aria-label={`Lower ${name} by one semitone`}
                        className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white text-[#171614] cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeVoice(1)}
                        aria-label={`Raise ${name} by one semitone`}
                        className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white text-[#171614] cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
